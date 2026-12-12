export interface ValidatedUpload {
  ok: true;
  ext: 'png' | 'jpg' | 'webp';
  buffer: Buffer;
}

export interface InvalidUpload {
  ok: false;
  error: string;
}

export function detectImageExtensionFromBytes(buffer: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buffer.length < 12) return null;

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG signature: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // WebP signature: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

export function validateUploadedImageDataUrl(
  dataUrl: string,
  maxBytes = 4 * 1024 * 1024,
): ValidatedUpload | InvalidUpload {
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim(),
  );
  if (!match) {
    return {
      ok: false,
      error: 'Upload a valid PNG, JPEG, or WebP image.',
    };
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0) {
    return {
      ok: false,
      error: 'Uploaded image file is empty.',
    };
  }
  if (buffer.length > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return {
      ok: false,
      error: `Image must be smaller than ${maxMb} MB.`,
    };
  }

  const detectedExt = detectImageExtensionFromBytes(buffer);
  if (!detectedExt) {
    return {
      ok: false,
      error: 'File contents do not match a valid PNG, JPEG, or WebP image.',
    };
  }

  return {
    ok: true,
    ext: detectedExt,
    buffer,
  };
}
