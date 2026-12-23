import React, { useEffect, useState } from 'react';
import { Modal, Form, Input, Button, Alert, Typography } from 'antd';
import { useAuth } from '../contexts/AuthContext';

const { Text } = Typography;

const formatRemaining = (ms) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0) {
    return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
  }
  return `${seconds}s`;
};

/**
 * In-place session prompt:
 * - 'warning': shown 2 minutes before the access token expires, offering
 *   "Keep me signed in" (refresh) or "Log out".
 * - 'reauth': shown when the session truly expired; lets the user sign in
 *   again without leaving the page so unsaved form data is preserved.
 */
const SessionExpiryModal = () => {
  const {
    sessionPrompt,
    dismissSessionPrompt,
    keepSessionAlive,
    submitReauth,
    logout,
    user
  } = useAuth();
  const [form] = Form.useForm();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const mode = sessionPrompt?.mode;
  const expiresAt = sessionPrompt?.expiresAt;

  useEffect(() => {
    if (mode !== 'warning') return undefined;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [mode, expiresAt]);

  useEffect(() => {
    setBusy(false);
    setError('');
    if (mode === 'reauth') {
      form.setFieldsValue({ email: user?.email || '', password: '' });
    }
  }, [mode, user, form]);

  const handleKeep = async () => {
    setBusy(true);
    setError('');
    const result = await keepSessionAlive();
    setBusy(false);
    if (!result.success && !result.requiresReauth) {
      setError(result.message || 'Could not renew the session. Please try again.');
    }
  };

  const handleReauth = async (values) => {
    setBusy(true);
    setError('');
    const result = await submitReauth(values.email, values.password);
    setBusy(false);
    if (!result.success) {
      setError(result.message || 'Sign in failed. Please try again.');
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    await logout(true);
  };

  const remaining = expiresAt ? expiresAt - now : 0;
  const expired = mode === 'warning' && remaining <= 0;

  return (
    <Modal
      open={Boolean(sessionPrompt)}
      title={mode === 'reauth' || expired ? 'Session expired' : 'Session expiring soon'}
      closable={mode === 'warning' && !busy}
      onCancel={mode === 'warning' ? dismissSessionPrompt : undefined}
      maskClosable={false}
      keyboard={false}
      footer={null}
      zIndex={2000}
    >
      {mode === 'warning' && (
        <div className="space-y-4">
          {expired ? (
            <Text>
              Your session has expired. Click Continue to keep working without losing your data.
            </Text>
          ) : (
            <Text>
              Your session will expire in <strong>{formatRemaining(remaining)}</strong>. Keep me
              signed in to continue working without losing your data.
            </Text>
          )}

          {error && <Alert type="error" showIcon message={error} />}

          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={handleLogout} disabled={busy}>
              Log out
            </Button>
            <Button type="primary" loading={busy} onClick={handleKeep}>
              {expired ? 'Continue' : 'Keep me signed in'}
            </Button>
          </div>
        </div>
      )}

      {mode === 'reauth' && (
        <div className="space-y-4">
          <Text>
            Your session expired. Sign in to continue without losing your work on this page.
          </Text>

          {error && <Alert type="error" showIcon message={error} />}

          <Form form={form} layout="vertical" onFinish={handleReauth} requiredMark={false} preserve={false}>
            <Form.Item
              name="email"
              label="Email"
              rules={[{ required: true, message: 'Please enter your email' }]}
            >
              <Input type="email" autoComplete="email" disabled={busy} />
            </Form.Item>
            <Form.Item
              name="password"
              label="Password"
              rules={[{ required: true, message: 'Please enter your password' }]}
            >
              <Input.Password autoComplete="current-password" disabled={busy} />
            </Form.Item>
            <div className="flex justify-end gap-2 pt-2">
              <Button onClick={handleLogout} disabled={busy}>
                Log out
              </Button>
              <Button type="primary" htmlType="submit" loading={busy}>
                Sign in &amp; continue
              </Button>
            </div>
          </Form>
        </div>
      )}
    </Modal>
  );
};

export default SessionExpiryModal;
