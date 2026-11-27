import QRCode from 'qrcode';

export interface QrMatrixData {
  size: number;
  moduleCount: number;
  pathData: string;
}

/**
 * Generates an SVG path string representing all dark modules of a QR code
 * synchronously via QRCode.create, avoiding innerHTML / dangerouslySetInnerHTML.
 */
export function buildQrPathData(value: string, margin = 2): QrMatrixData {
  const safeValue = value.trim().length > 0 ? value : 'NORDIC-ATELIER';
  const qr = QRCode.create(safeValue, { errorCorrectionLevel: 'M' });
  const moduleCount = qr.modules.size;
  const totalSize = moduleCount + margin * 2;

  const segments: string[] = [];
  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      const bit = qr.modules.data[row * moduleCount + col];
      if (bit) {
        const x = col + margin;
        const y = row + margin;
        segments.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }

  return {
    size: totalSize,
    moduleCount,
    pathData: segments.join(''),
  };
}

export function buildQrSvgDocument(
  value: string,
  options?: { fgColor?: string; bgColor?: string; margin?: number; pixelSize?: number }
): string {
  const fgColor = options?.fgColor ?? '#1c1917';
  const bgColor = options?.bgColor ?? '#ffffff';
  const margin = options?.margin ?? 3;
  const pixelSize = options?.pixelSize ?? 320;
  const { size, pathData } = buildQrPathData(value, margin);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">`,
    `<rect width="${size}" height="${size}" fill="${bgColor}"/>`,
    `<path d="${pathData}" fill="${fgColor}"/>`,
    '</svg>',
  ].join('\n');
}
