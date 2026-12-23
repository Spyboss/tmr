import g18 from '../assets/bikes/g18-1.webp';
import zl from '../assets/bikes/zl.webp';
import mnk3 from '../assets/bikes/mnk3.webp';
import myc from '../assets/bikes/p-20261012-aee112.webp';
import xgw from '../assets/bikes/xgw-1.webp';
import cola5 from '../assets/bikes/cola5-side.webp';
import s18 from '../assets/bikes/s18.webp';

const modelImages = [
  { pattern: /\bg18\b/i, image: g18 },
  { pattern: /\bzl\b/i, image: zl },
  { pattern: /\bmnk3\b/i, image: mnk3 },
  { pattern: /\bmyc\b/i, image: myc },
  { pattern: /\bxgw\b/i, image: xgw },
  { pattern: /\bcola\s*5\b/i, image: cola5 },
  { pattern: /\bs18\b/i, image: s18 },
];

export function getBikeModelImage(modelName) {
  const value = String(modelName || '');
  return modelImages.find(({ pattern }) => pattern.test(value))?.image || null;
}
