import type { Product } from '../lib/catalog';

interface AtelierPlateProps {
  motif: Product['motif'];
  colorName: string;
  colorHex: string;
  subcategory: string;
  title: string;
  className?: string;
}

function MotifGlyph({ motif }: { motif: Product['motif'] }) {
  const stroke = '#8B5A2B';
  switch (motif) {
    case 'salwar':
      return (
        <svg viewBox="0 0 80 80" className="w-16 h-16" fill="none" aria-hidden="true">
          <path d="M29 14h22l6 10-8 7v35H31V31l-8-7 6-10Z" stroke={stroke} strokeWidth="1.25" />
          <path d="M35 14l5 11 5-11M31 44h18M31 58h18" stroke={stroke} strokeWidth="1" opacity="0.7" />
          <circle cx="40" cy="36" r="2" fill={stroke} opacity="0.85" />
        </svg>
      );
    case 'anarkali':
      return (
        <svg viewBox="0 0 80 80" className="w-16 h-16" fill="none" aria-hidden="true">
          <path d="M31 12h18l3 14-6 6 17 34H17l17-34-6-6 3-14Z" stroke={stroke} strokeWidth="1.25" />
          <path d="M34 32h12M40 32v34M27 50l13-18 13 18" stroke={stroke} strokeWidth="0.9" opacity="0.65" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 80" className="w-16 h-16" fill="none" aria-hidden="true">
          <path d="M30 14h20l4 14 20 38H14l20-38-4-14Z" stroke={stroke} strokeWidth="1.25" />
          <path d="M22 52h36" stroke={stroke} strokeWidth="0.9" opacity="0.65" />
        </svg>
      );
  }
}

export function AtelierPlate({
  motif,
  colorName,
  colorHex,
  subcategory,
  title,
  className = '',
}: AtelierPlateProps) {
  return (
    <div
      className={`atelier-linen relative w-full h-full flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      role="img"
      aria-label={`${title} — ${subcategory} atelier swatch in ${colorName}`}
    >
      <div className="absolute inset-3.5 border border-[#8B5A2B]/22 pointer-events-none" />
      <div className="relative z-10 flex flex-col items-center gap-3">
        <span className="text-[11px] tracking-[0.22em] text-[#8B5A2B]">
          Atelier Edition
        </span>
        <div className="p-3 rounded-full border border-[#8B5A2B]/30 bg-[#FAF7F2]/80">
          <MotifGlyph motif={motif} />
        </div>
        <div className="flex items-center gap-2 text-xs text-[#6A5A4E]">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full border border-[#2E221B]/25"
            style={{ backgroundColor: colorHex }}
            aria-hidden="true"
          />
          <span>{colorName}</span>
        </div>
      </div>
    </div>
  );
}
