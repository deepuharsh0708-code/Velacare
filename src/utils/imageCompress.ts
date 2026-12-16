const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.82;

export interface CompressedImagePayload {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

export async function compressImageFile(file: File): Promise<CompressedImagePayload> {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return {
      dataUrl: originalDataUrl,
      base64: originalDataUrl.split(',')[1] || '',
      mimeType: file.type || 'image/jpeg',
    };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Invalid image file.'));
      element.src = originalDataUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return {
        dataUrl: originalDataUrl,
        base64: originalDataUrl.split(',')[1] || '',
        mimeType: file.type || 'image/jpeg',
      };
    }

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    // Only keep raw original if it is already compact and small
    if (scale === 1 && file.size <= 350_000) {
      return {
        dataUrl: originalDataUrl,
        base64: originalDataUrl.split(',')[1] || '',
        mimeType: file.type || 'image/jpeg',
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        dataUrl: originalDataUrl,
        base64: originalDataUrl.split(',')[1] || '',
        mimeType: file.type || 'image/jpeg',
      };
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const compressedDataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    return {
      dataUrl: compressedDataUrl,
      base64: compressedDataUrl.split(',')[1] || '',
      mimeType: 'image/jpeg',
    };
  } catch {
    return {
      dataUrl: originalDataUrl,
      base64: originalDataUrl.split(',')[1] || '',
      mimeType: file.type || 'image/jpeg',
    };
  }
}
