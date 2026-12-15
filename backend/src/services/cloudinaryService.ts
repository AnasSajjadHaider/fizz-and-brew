import crypto from 'crypto';

export function getCloudinaryConfig() {
  const cloudinaryUrl = process.env.CLOUDINARY_URL?.trim();
  if (cloudinaryUrl) {
    try {
      const parsed = new URL(cloudinaryUrl);
      const cloudName = parsed.hostname?.trim();
      const apiKey = decodeURIComponent(parsed.username || '').trim();
      const apiSecret = decodeURIComponent(parsed.password || '').trim();
      if (cloudName && apiKey && apiSecret && !/^\*+$/.test(apiSecret)) {
        return { mode: 'signed' as const, cloudName, apiKey, apiSecret };
      }
    } catch {
      // Fall through to individual env vars
    }
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (cloudName && apiKey && apiSecret && !/^\*+$/.test(apiSecret)) {
    return { mode: 'signed' as const, cloudName, apiKey, apiSecret };
  }

  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim();
  if (cloudName && uploadPreset) {
    return { mode: 'unsigned' as const, cloudName, uploadPreset };
  }

  return null;
}

export function isCloudinaryConfigured(): boolean {
  return getCloudinaryConfig() !== null;
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

export function optimizeCloudinaryUrl(secureUrl: string): string {
  return secureUrl.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
}

export async function uploadImageToCloudinary(
  buffer: Buffer,
  mimetype: string,
  folder = 'fizz-and-brew/products'
): Promise<string> {
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    throw new Error('Cloudinary is not configured');
  }

  const form = new FormData();
  form.append('file', `data:${mimetype};base64,${buffer.toString('base64')}`);

  if (cfg.mode === 'unsigned') {
    form.append('upload_preset', cfg.uploadPreset);
    form.append('folder', folder);
  } else {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams({ folder, timestamp }, cfg.apiSecret);
    form.append('api_key', cfg.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);
  }

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });

  const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || `Cloudinary upload failed (${res.status})`);
  }

  return optimizeCloudinaryUrl(data.secure_url);
}

export function extractCloudinaryPublicId(imageUrl: string): string | null {
  if (!imageUrl.includes('res.cloudinary.com/') || !imageUrl.includes('/image/upload/')) {
    return null;
  }
  const afterUpload = imageUrl.split('/image/upload/')[1];
  if (!afterUpload) return null;
  // Strip optional transformation segment (e.g. f_auto,q_auto/) and version (v123456/)
  const segments = afterUpload.split('/').filter(Boolean);
  const versionIdx = segments.findIndex((s) => /^v\d+$/.test(s));
  const publicIdParts = versionIdx >= 0 ? segments.slice(versionIdx + 1) : segments;
  if (publicIdParts.length === 0) return null;
  const joined = publicIdParts.join('/');
  return joined.replace(/\.[^/.]+$/, '');
}

export async function deleteImageFromCloudinary(imageUrl?: string | null): Promise<void> {
  if (!imageUrl) return;
  const cfg = getCloudinaryConfig();
  if (!cfg || cfg.mode !== 'signed') return;
  const publicId = extractCloudinaryPublicId(imageUrl);
  if (!publicId) return;

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams({ public_id: publicId, timestamp }, cfg.apiSecret);

    const form = new FormData();
    form.append('public_id', publicId);
    form.append('api_key', cfg.apiKey);
    form.append('timestamp', String(timestamp));
    form.append('signature', signature);

    await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/destroy`, {
      method: 'POST',
      body: form,
    });
  } catch {
    // Best-effort cleanup; never block product update/delete
  }
}

