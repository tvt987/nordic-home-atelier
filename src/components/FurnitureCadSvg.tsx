import { getFurnitureById, type FurnitureId } from '../engines/catalog';
import { getFabricFinish, getWoodFinish, type FabricFinishId, type WoodFinishId } from '../engines/materials';
import type { RotationDeg } from '../engines/roomPlanner';

interface CadShapeProps {
  catalogId: FurnitureId;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  scale?: number;
}

/**
 * Draws the top-down architectural CAD schematic of a furniture piece
 * in its native unrotated coordinate frame: [0..w*scale] x [0..d*scale].
 */
export function FurnitureCadShape({
  catalogId,
  woodId,
  fabricId,
  scale = 100,
}: CadShapeProps) {
  const def = getFurnitureById(catalogId);
  const wood = getWoodFinish(woodId);
  const fabric = getFabricFinish(fabricId);
  const w = def.widthM * scale;
  const d = def.depthM * scale;

  switch (catalogId) {
    case 'l-shaped-linen-sofa': {
      const seatDepth = d * 0.54;
      const chaiseW = w * 0.36;
      const backThick = d * 0.14;
      const armThick = w * 0.06;
      return (
        <g>
          {/* Base plinth & L silhouette */}
          <path
            d={`M 0 0 H ${w} V ${d} H ${w - chaiseW} V ${seatDepth} H 0 Z`}
            fill={fabric.cadFillHex}
            stroke={wood.cadStrokeHex}
            strokeWidth={1.8}
          />
          {/* Backrest cushion bar */}
          <rect
            x={armThick}
            y={2}
            width={w - armThick * 2}
            height={backThick}
            rx={3}
            fill={fabric.swatchHex}
            stroke={fabric.cadStrokeHex}
            strokeWidth={1.1}
          />
          {/* Left & Right sculptural wood/fabric arms */}
          <rect x={0} y={0} width={armThick} height={seatDepth} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.1} />
          <rect x={w - armThick} y={0} width={armThick} height={d} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.1} />
          {/* Seat cushion seam divisions */}
          <line x1={w * 0.34} y1={backThick + 2} x2={w * 0.34} y2={seatDepth} stroke={fabric.cadStrokeHex} strokeWidth={1} strokeDasharray="3 2" />
          <line x1={w - chaiseW} y1={backThick + 2} x2={w - chaiseW} y2={seatDepth} stroke={fabric.cadStrokeHex} strokeWidth={1} />
          <line x1={w - chaiseW} y1={seatDepth + 14} x2={w - armThick} y2={seatDepth + 14} stroke={fabric.cadStrokeHex} strokeWidth={0.9} strokeDasharray="3 2" />
          {/* Accent throw pillows */}
          <rect x={armThick + 8} y={backThick + 6} width={28} height={14} rx={4} fill={wood.cadFillHex} fillOpacity={0.5} stroke={wood.cadStrokeHex} strokeWidth={0.9} />
          <rect x={w - armThick - 36} y={backThick + 6} width={28} height={14} rx={4} fill={wood.cadFillHex} fillOpacity={0.5} stroke={wood.cadStrokeHex} strokeWidth={0.9} />
        </g>
      );
    }

    case 'solid-oak-dining-table': {
      const chairW = 34;
      const chairD = 14;
      const topOffsets = [w * 0.14, w * 0.42, w * 0.7];
      return (
        <g>
          {/* Tucked dining chairs along top & bottom edges */}
          {topOffsets.map((cx, i) => (
            <g key={i}>
              <rect x={cx} y={2} width={chairW} height={chairD} rx={4} fill={fabric.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1} />
              <rect x={cx} y={d - chairD - 2} width={chairW} height={chairD} rx={4} fill={fabric.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1} />
            </g>
          ))}
          {/* Main solid timber table slab */}
          <rect
            x={4}
            y={12}
            width={w - 8}
            height={d - 24}
            rx={6}
            fill={wood.cadFillHex}
            stroke={wood.cadStrokeHex}
            strokeWidth={1.8}
          />
          {/* Grain lines */}
          <line x1={16} y1={d * 0.38} x2={w - 16} y2={d * 0.38} stroke={wood.grainHex} strokeOpacity={0.45} strokeWidth={0.9} />
          <line x1={16} y1={d * 0.62} x2={w - 16} y2={d * 0.62} stroke={wood.grainHex} strokeOpacity={0.45} strokeWidth={0.9} />
          {/* Center architectural bowl accent */}
          <circle cx={w / 2} cy={d / 2} r={11} fill="none" stroke={wood.cadStrokeHex} strokeWidth={1} strokeOpacity={0.6} />
        </g>
      );
    }

    case 'lounge-armchair': {
      return (
        <g>
          <rect x={4} y={4} width={w - 8} height={d - 8} rx={12} fill={fabric.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.7} />
          {/* Danish curved backrest */}
          <path
            d={`M 10 ${d * 0.28} Q ${w / 2} 6 ${w - 10} ${d * 0.28}`}
            fill="none"
            stroke={wood.cadStrokeHex}
            strokeWidth={3}
            strokeLinecap="round"
          />
          {/* Solid wood armrests */}
          <rect x={2} y={d * 0.24} width={9} height={d * 0.62} rx={3} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.1} />
          <rect x={w - 11} y={d * 0.24} width={9} height={d * 0.62} rx={3} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.1} />
          {/* Seat cushion stitch */}
          <rect x={15} y={d * 0.32} width={w - 30} height={d * 0.54} rx={6} fill={fabric.swatchHex} stroke={fabric.cadStrokeHex} strokeWidth={1} />
        </g>
      );
    }

    case 'fluted-credenza': {
      const fluteCount = Math.max(10, Math.floor(w / 10));
      const flutes = Array.from({ length: fluteCount }, (_, idx) => ((idx + 0.5) * w) / fluteCount);
      return (
        <g>
          <rect x={0} y={0} width={w} height={d} rx={3} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.8} />
          {/* Fluted tambour slats indicator along front face */}
          {flutes.map((fx, i) => (
            <line key={i} x1={fx} y1={d - 9} x2={fx} y2={d - 1} stroke={wood.cadStrokeHex} strokeWidth={1} strokeOpacity={0.7} />
          ))}
          <line x1={6} y1={d - 11} x2={w - 6} y2={d - 11} stroke={wood.cadStrokeHex} strokeWidth={0.9} strokeOpacity={0.5} />
          {/* Sculptural ceramic vase silhouette on top */}
          <circle cx={w * 0.22} cy={d * 0.42} r={7} fill="none" stroke={wood.cadStrokeHex} strokeWidth={1} />
          <rect x={w * 0.65} y={d * 0.26} width={26} height={15} fill="none" stroke={wood.cadStrokeHex} strokeWidth={0.9} />
        </g>
      );
    }

    case 'king-platform-bed': {
      const headH = 22;
      const matInset = 12;
      return (
        <g>
          {/* Floating timber plinth */}
          <rect x={0} y={0} width={w} height={d} rx={4} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.8} />
          {/* Acoustic upholstered headboard */}
          <rect x={4} y={3} width={w - 8} height={headH} rx={3} fill={fabric.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.3} />
          {/* Mattress & linen duvet */}
          <rect x={matInset} y={headH + 4} width={w - matInset * 2} height={d - headH - 14} rx={4} fill={fabric.swatchHex} stroke={fabric.cadStrokeHex} strokeWidth={1.2} />
          {/* Two pillows */}
          <rect x={matInset + 12} y={headH + 12} width={(w - matInset * 2 - 36) / 2} height={34} rx={5} fill="#fffdf9" fillOpacity={0.8} stroke={fabric.cadStrokeHex} strokeWidth={1} />
          <rect x={w / 2 + 6} y={headH + 12} width={(w - matInset * 2 - 36) / 2} height={34} rx={5} fill="#fffdf9" fillOpacity={0.8} stroke={fabric.cadStrokeHex} strokeWidth={1} />
          {/* Folded duvet line */}
          <line x1={matInset} y1={headH + 66} x2={w - matInset} y2={headH + 66} stroke={fabric.cadStrokeHex} strokeWidth={1.4} />
          <line x1={matInset} y1={headH + 78} x2={w - matInset} y2={headH + 78} stroke={fabric.cadStrokeHex} strokeWidth={0.8} strokeDasharray="4 3" />
        </g>
      );
    }

    case 'marble-coffee-table': {
      return (
        <g>
          <rect x={0} y={0} width={w} height={d} rx={5} fill="#ece6db" stroke={wood.cadStrokeHex} strokeWidth={1.6} />
          {/* Subtle travertine mineral veining */}
          <path
            d={`M 10 ${d * 0.35} Q ${w * 0.4} ${d * 0.22}, ${w * 0.72} ${d * 0.42} T ${w - 10} ${d * 0.3}`}
            fill="none"
            stroke="#b8ac99"
            strokeWidth={1.1}
          />
          <path
            d={`M 14 ${d * 0.72} Q ${w * 0.5} ${d * 0.58}, ${w - 14} ${d * 0.78}`}
            fill="none"
            stroke="#c5baa8"
            strokeWidth={0.9}
          />
          {/* Recessed cross plinth indicator */}
          <rect x={w * 0.25} y={d * 0.28} width={w * 0.5} height={d * 0.44} fill="none" stroke={wood.cadStrokeHex} strokeWidth={0.8} strokeDasharray="3 3" strokeOpacity={0.55} />
        </g>
      );
    }

    case 'architectural-floor-lamp': {
      const r = Math.min(w, d) / 2 - 3;
      return (
        <g>
          <circle cx={w / 2} cy={d / 2} r={r} fill={wood.cadFillHex} fillOpacity={0.35} stroke={wood.cadStrokeHex} strokeWidth={1.5} strokeDasharray="4 2" />
          <circle cx={w / 2} cy={d / 2} r={r * 0.58} fill="#f7eed8" stroke="#9e7a3b" strokeWidth={1.4} />
          <line x1={w / 2 - r * 0.5} y1={d / 2} x2={w / 2 + r * 0.5} y2={d / 2} stroke="#9e7a3b" strokeWidth={1.1} />
          <line x1={w / 2} y1={d / 2 - r * 0.5} x2={w / 2} y2={d / 2 + r * 0.5} stroke="#9e7a3b" strokeWidth={1.1} />
          <circle cx={w / 2} cy={d / 2} r={3.5} fill="#7c5335" />
        </g>
      );
    }

    case 'bookshelf-wall': {
      const bays = 6;
      const dividers = Array.from({ length: bays - 1 }, (_, i) => ((i + 1) * w) / bays);
      return (
        <g>
          <rect x={0} y={0} width={w} height={d} rx={2} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.8} />
          <line x1={0} y1={6} x2={w} y2={6} stroke={wood.cadStrokeHex} strokeWidth={1.4} />
          {dividers.map((dx, i) => (
            <line key={i} x1={dx} y1={6} x2={dx} y2={d} stroke={wood.cadStrokeHex} strokeWidth={1.3} />
          ))}
          <line x1={8} y1={d * 0.58} x2={w - 8} y2={d * 0.58} stroke={wood.grainHex} strokeWidth={0.8} strokeDasharray="8 4" />
        </g>
      );
    }

    case 'boucle-rug': {
      return (
        <g>
          <rect
            x={0}
            y={0}
            width={w}
            height={d}
            rx={4}
            fill={fabric.cadFillHex}
            fillOpacity={0.44}
            stroke={fabric.cadStrokeHex}
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
          <rect
            x={10}
            y={10}
            width={w - 20}
            height={d - 20}
            rx={2}
            fill="none"
            stroke={fabric.cadStrokeHex}
            strokeOpacity={0.45}
            strokeWidth={0.9}
          />
        </g>
      );
    }

    case 'workspace-desk': {
      return (
        <g>
          {/* Main architectural slab */}
          <rect x={0} y={0} width={w} height={d} rx={4} fill={wood.cadFillHex} stroke={wood.cadStrokeHex} strokeWidth={1.8} />
          {/* Flush leather desk mat */}
          <rect x={w * 0.22} y={d * 0.28} width={w * 0.56} height={d * 0.54} rx={2} fill={fabric.cadFillHex} stroke={fabric.cadStrokeHex} strokeWidth={1} />
          {/* Concealed cable trough */}
          <rect x={w * 0.16} y={6} width={w * 0.68} height={8} rx={2} fill={wood.grainHex} fillOpacity={0.35} stroke={wood.cadStrokeHex} strokeWidth={0.8} />
          {/* Monitor / lamp footprint circle */}
          <circle cx={w * 0.86} cy={d * 0.34} r={7} fill="none" stroke={wood.cadStrokeHex} strokeWidth={1} />
        </g>
      );
    }
  }
}

interface RotatedCadProps {
  catalogId: FurnitureId;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  xPx: number;
  yPx: number;
  boxWidthPx: number;
  boxDepthPx: number;
  rotation: RotationDeg;
  scale?: number;
}

export function PlacedFurnitureCad({
  catalogId,
  woodId,
  fabricId,
  xPx,
  yPx,
  boxWidthPx,
  boxDepthPx,
  rotation,
  scale = 100,
}: RotatedCadProps) {
  const def = getFurnitureById(catalogId);
  const nativeW = def.widthM * scale;
  const nativeD = def.depthM * scale;
  const cx = xPx + boxWidthPx / 2;
  const cy = yPx + boxDepthPx / 2;

  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${rotation}) translate(${-nativeW / 2}, ${-nativeD / 2})`}>
      <FurnitureCadShape catalogId={catalogId} woodId={woodId} fabricId={fabricId} scale={scale} />
    </g>
  );
}

export function FurnitureThumbnailSvg({
  catalogId,
  woodId,
  fabricId,
  className = 'w-full h-24',
}: {
  catalogId: FurnitureId;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  className?: string;
}) {
  const def = getFurnitureById(catalogId);
  const scale = 100;
  const w = def.widthM * scale;
  const d = def.depthM * scale;
  const pad = 18;

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${w + pad * 2} ${d + pad * 2}`}
      className={className}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
    >
      <FurnitureCadShape catalogId={catalogId} woodId={woodId} fabricId={fabricId} scale={scale} />
    </svg>
  );
}
