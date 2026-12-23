import * as crypto from 'node:crypto';

// Import jose
import { SignJWT, jwtVerify } from 'jose';
import { getRedisClient } from '../config/redis.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';
import securityMonitor from '../utils/security-monitor.js';

// Helper to retrieve JWT secret as string and as Uint8Array
const getJWTSecretString = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  if (secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
  }
  return secret;
};

// 256-bit secret (32 chars) from env
const getSecret = () => new TextEncoder().encode(getJWTSecretString());

// Salted SHA-256 hash helper (prefix salt)
const saltedHash = (value: string): string => {
  const secret = getJWTSecretString();
  return crypto.createHash('sha256').update(secret + value).digest('hex');
};

// Feature flag to accept legacy refresh token keys (raw token stored in Redis)
const LEGACY_REFRESH_ACCEPT = (process.env.LEGACY_REFRESH_ACCEPT ?? 'true').toLowerCase() !== 'false';

// Environment-specific token settings
const ACCESS_TOKEN_EXPIRY = process.env.NODE_ENV === 'production' ? '60m' : '60m';
const REFRESH_TOKEN_EXPIRY_SECONDS = process.env.NODE_ENV === 'production' ? 7 * 24 * 60 * 60 : 30 * 24 * 60 * 60; // 7 days in production, 30 days in development

// Short grace window so a refresh token that was just rotated can still be
// accepted briefly by concurrent tabs/requests. Reuse after this window is
// still rejected (and revokes the token).
export const REFRESH_REUSE_GRACE_SECONDS = Math.max(
  0,
  parseInt(process.env.REFRESH_REUSE_GRACE_SECONDS ?? '90', 10) || 0
);

/**
 * Create a short-lived JWT access token
 * @param userId User ID to include in the token
 * @returns Signed JWT token
 */
export const createToken = async (userId: string): Promise<string> => {
  const tokenId = crypto.randomBytes(32).toString('hex'); // 256-bit ID for revocation

  // Read the current tokenVersion from MongoDB (source of truth for revocation)
  // Legacy users (no tokenVersion field) default to version 0
  let tokenVersion = 0;
  try {
    const user = await User.findById(userId).select('tokenVersion').lean();
    tokenVersion = user?.tokenVersion ?? 0;
  } catch (error) {
    logger.error(`Failed to read tokenVersion for user ${userId}: ${(error as Error).message}`);
  }

  return await new SignJWT({
    sub: userId,
    jti: tokenId, // JWT ID for revocation
    tvn: tokenVersion // Token version for revocation checks
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setNotBefore(Math.floor(Date.now() / 1000)) // Valid from now
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .setIssuer('tmr-api')
    .setAudience('tmr-client')
    .sign(getSecret());
};

/**
 * Create a refresh token for extended sessions
 * @param userId User ID to associate with the refresh token
 * @returns Secure random refresh token
 */
export const createRefreshToken = (userId: string): string => {
  const refreshToken = crypto.randomBytes(32).toString('hex');

  // Store refresh token in Redis with expiration
  try {
    const redis = getRedisClient();
    const tokenKey = `refresh:${saltedHash(refreshToken)}`;
    redis.set(tokenKey, userId, 'EX', REFRESH_TOKEN_EXPIRY_SECONDS).catch(error => {
      logger.error(`Failed to store refresh token: ${(error as Error).message}`);
    });
  } catch (error) {
    logger.error(`Redis error when storing refresh token: ${(error as Error).message}`);
  }

  return refreshToken;
};

/**
 * Verify a JWT token and check if it has been revoked
 * @param token JWT token to verify
 * @returns Payload if valid, throws error if invalid or revoked
 */
export const verifyToken = async (token: string) => {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: 'tmr-api',
      audience: 'tmr-client',
    });

    if (!payload.sub) {
      throw new Error('Invalid token: missing subject claim');
    }

    // Check if token has been revoked (MongoDB tokenVersion is source of truth)
    const isRevoked = await isTokenRevoked(payload.sub as string, payload.tvn as number | undefined);
    if (isRevoked) {
      // Track revoked token usage attempt
      securityMonitor.trackApiAnomaly(
        payload.sub as string,
        'unknown', // IP not available in this context
        `JWT_VERIFICATION:REVOKED_TOKEN:${payload.jti}`
      ).catch(error => {
        logger.error(`Error tracking revoked token usage: ${(error as Error).message}`);
      });

      throw new Error('Token has been revoked');
    }

    return payload;
  } catch (error) {
    logger.error(`Token verification error: ${(error as Error).message}`);
    throw new Error('Invalid token');
  }
};

/**
 * Check if a user's token has been revoked.
 * Uses MongoDB tokenVersion as the source of truth.
 * Fails closed: denies access when MongoDB is unreachable.
 *
 * @param userId User ID to check
 * @param tokenVersion Token version from JWT claim (undefined for legacy tokens → treated as 0)
 * @returns True if token is revoked, false otherwise
 */
export const isTokenRevoked = async (userId: string, tokenVersion?: number): Promise<boolean> => {
  const jwtVersion = tokenVersion ?? 0;

  // Source of truth: MongoDB tokenVersion.
  // (A Redis "revoked" marker must not override the version check: a new login
  // issues a token with the current tokenVersion and must be accepted.)
  try {
    const user = await User.findById(userId).select('tokenVersion').lean();
    if (!user) return true;
    return (user.tokenVersion ?? 0) > jwtVersion;
  } catch (error) {
    logger.error(`Cannot verify revocation — MongoDB unavailable: ${(error as Error).message}`);
    return true;
  }
};

/**
 * Revoke all tokens for a user.
 * Increments tokenVersion in MongoDB (source of truth).
 *
 * @param userId User ID to revoke tokens for
 */
export const revokeTokens = async (userId: string): Promise<void> => {
  // MongoDB is the authoritative source of truth
  const result = await User.updateOne(
    { _id: userId },
    { $inc: { tokenVersion: 1 } }
  );

  if (result.matchedCount === 0) {
    logger.warn(`revokeTokens called for non-existent user ${userId}`);
    return;
  }

  logger.info(`Token version incremented for user ${userId}`);
};

/**
 * Verify a refresh token and get the associated user ID
 * @param refreshToken Refresh token to verify
 * @returns User ID if valid, null if invalid
 */
export const verifyRefreshToken = async (refreshToken: string): Promise<string | null> => {
  try {
    const redis = getRedisClient();
    // Check new hashed key first
    const hashedKey = `refresh:${saltedHash(refreshToken)}`;
    let userId = await redis.get(hashedKey);

    // Fallback to legacy raw token key if enabled
    if (!userId && LEGACY_REFRESH_ACCEPT) {
      userId = await redis.get(`refresh:${refreshToken}`);
    }

    // If no user ID found, token is invalid or expired
    if (!userId) {
      return null;
    }

    return userId;
  } catch (error) {
    logger.error(`Refresh token verification error: ${(error as Error).message}`);
    // Rethrow so callers can distinguish a storage outage (5xx) from an
    // invalid token (401); a transient outage must not look like a logout.
    throw error;
  }
};

/**
 * Revoke a specific refresh token
 * @param refreshToken Refresh token to revoke
 */
export const revokeRefreshToken = async (refreshToken: string): Promise<void> => {
  try {
    const redis = getRedisClient();
    // Attempt to delete both new hashed and legacy raw keys
    const hashedKey = `refresh:${saltedHash(refreshToken)}`;
    await redis.del(hashedKey);
    await redis.del(`refresh:${refreshToken}`);
  } catch (error) {
    logger.error(`Refresh token revocation error: ${(error as Error).message}`);
    throw new Error('Failed to revoke refresh token');
  }
};

/**
 * Keep a rotated refresh token in Redis for a short grace period so that
 * concurrent requests carrying the same (just-rotated) cookie do not look
 * like token reuse. After the grace period Redis expires the key.
 * @param refreshToken Previously issued refresh token
 * @param seconds Grace window in seconds
 */
export const expireRefreshTokenSoon = async (refreshToken: string, seconds: number): Promise<void> => {
  if (seconds <= 0) return;
  try {
    const redis = getRedisClient();
    const hashedKey = `refresh:${saltedHash(refreshToken)}`;
    await redis.expire(hashedKey, seconds);
    await redis.expire(`refresh:${refreshToken}`, seconds);
  } catch (error) {
    logger.warn(`Failed to set refresh token grace expiry: ${(error as Error).message}`);
  }
};