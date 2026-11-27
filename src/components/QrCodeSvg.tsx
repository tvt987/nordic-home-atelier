import { useMemo } from 'react';
import { buildQrPathData } from '../engines/qrSvg';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  className?: string;
}

export function QrCodeSvg({
  value,
  size = 188,
  fgColor = '#1c1917',
  bgColor = '#ffffff',
  className = '',
}: QrCodeSvgProps) {
  const matrix = useMemo(() => buildQrPathData(value, 2), [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${matrix.size} ${matrix.size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Techcombank VietQR Payment Code"
      className={className}
    >
      <rect width={matrix.size} height={matrix.size} fill={bgColor} />
      <path d={matrix.pathData} fill={fgColor} />
    </svg>
  );
}
