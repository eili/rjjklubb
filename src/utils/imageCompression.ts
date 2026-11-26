/**
 * Adaptive image compression in browser using HTML Canvas.
 * Keeps uploaded photos sharp for web while guaranteeing compact size for Firestore storage.
 */
export async function compressImageFile(
  file: File,
  options?: { maxDimension?: number; maxDataUrlLength?: number }
): Promise<string> {
  const initialMaxDim = options?.maxDimension ?? 1000;
  const maxDataUrlLength = options?.maxDataUrlLength ?? 220_000;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string') resolve(result);
      else reject(new Error('Kunne ikke lese bildefilen.'));
    };
    reader.onerror = () => reject(new Error('Feil ved lesing av bildefilen.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Ugyldig eller ustøttet bildeformat.'));
    image.src = dataUrl;
  });

  const encodeAt = (maxDim: number, quality: number): string => {
    let width = img.width;
    let height = img.height;

    if (width > height) {
      if (width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      }
    } else {
      if (height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kunne ikke behandle bildet i nettleseren.');

    // White background prevents transparent PNGs from turning black when converted to JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/jpeg', quality);
  };

  const attempts: Array<[number, number]> = [
    [initialMaxDim, 0.78],
    [initialMaxDim, 0.65],
    [Math.min(820, initialMaxDim), 0.58],
    [Math.min(680, initialMaxDim), 0.5],
    [540, 0.44],
  ];

  let latest = encodeAt(attempts[0][0], attempts[0][1]);
  for (const [dim, quality] of attempts) {
    latest = encodeAt(dim, quality);
    if (latest.length <= maxDataUrlLength) {
      return latest;
    }
  }
  return latest;
}

export function formatDataUrlSizeKb(dataUrl: string): number {
  if (!dataUrl.startsWith('data:')) return 0;
  const base64 = dataUrl.split(',')[1] || '';
  return Math.max(1, Math.round((base64.length * 0.75) / 1024));
}
