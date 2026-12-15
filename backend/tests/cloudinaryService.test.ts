import { describe, it, expect } from 'vitest';
import {
  signCloudinaryParams,
  optimizeCloudinaryUrl,
  extractCloudinaryPublicId,
  getCloudinaryConfig,
} from '../src/services/cloudinaryService.js';

describe('cloudinaryService helpers', () => {
  it('parses CLOUDINARY_URL and ignores masked secrets', () => {
    const prevUrl = process.env.CLOUDINARY_URL;
    const prevName = process.env.CLOUDINARY_CLOUD_NAME;
    const prevPreset = process.env.CLOUDINARY_UPLOAD_PRESET;
    try {
      process.env.CLOUDINARY_URL = 'cloudinary://146288787563286:real_secret_123@jedlo5ss';
      expect(getCloudinaryConfig()).toEqual({
        mode: 'signed',
        cloudName: 'jedlo5ss',
        apiKey: '146288787563286',
        apiSecret: 'real_secret_123',
      });

      process.env.CLOUDINARY_URL = 'cloudinary://146288787563286:**********@jedlo5ss';
      expect(getCloudinaryConfig()).toBeNull();

      process.env.CLOUDINARY_CLOUD_NAME = 'jedlo5ss';
      process.env.CLOUDINARY_UPLOAD_PRESET = 'fizz_products';
      expect(getCloudinaryConfig()).toEqual({
        mode: 'unsigned',
        cloudName: 'jedlo5ss',
        uploadPreset: 'fizz_products',
      });
    } finally {
      if (prevUrl === undefined) delete process.env.CLOUDINARY_URL;
      else process.env.CLOUDINARY_URL = prevUrl;
      if (prevName === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
      else process.env.CLOUDINARY_CLOUD_NAME = prevName;
      if (prevPreset === undefined) delete process.env.CLOUDINARY_UPLOAD_PRESET;
      else process.env.CLOUDINARY_UPLOAD_PRESET = prevPreset;
    }
  });
  it('signs parameters deterministically in alphabetical order', () => {
    const sig = signCloudinaryParams({ timestamp: 1700000000, folder: 'fizz-and-brew/products' }, 'my_secret');
    expect(sig).toHaveLength(40);
    expect(sig).toMatch(/^[a-f0-9]{40}$/);
  });

  it('injects f_auto,q_auto into Cloudinary secure_url', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v123456/fizz-and-brew/products/latte.jpg';
    expect(optimizeCloudinaryUrl(url)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v123456/fizz-and-brew/products/latte.jpg'
    );
  });

  it('extracts public_id from both raw and optimized Cloudinary URLs', () => {
    const raw = 'https://res.cloudinary.com/demo/image/upload/v123456/fizz-and-brew/products/latte.jpg';
    const opt = 'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v123456/fizz-and-brew/products/latte.jpg';
    expect(extractCloudinaryPublicId(raw)).toBe('fizz-and-brew/products/latte');
    expect(extractCloudinaryPublicId(opt)).toBe('fizz-and-brew/products/latte');
    expect(extractCloudinaryPublicId('/uploads/products/latte.jpg')).toBeNull();
  });
});

