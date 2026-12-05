import { useId } from 'react';
import {
  Dna,
  HeartPulse,
  Plus,
  ShieldPlus,
  Siren,
  Stethoscope,
  Syringe,
} from 'lucide-react';
import { TEAM_CREST_OPTIONS, type TeamCrestId } from '../shared/gameData.ts';

interface TeamCrestProps {
  crestIcon?: string | null;
  accentColor?: string | null;
  tag?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showTag?: boolean;
}

const CREST_MAP = new Map(TEAM_CREST_OPTIONS.map((c) => [c.id, c]));

function CrestEmblem({ crestId, className }: { crestId: TeamCrestId; className: string }) {
  switch (crestId) {
    case 'florence_lamp':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {/* Glowing Golden Flame */}
          <path
            d="M12 2.4c1.2 1.7 2 2.9 2 4.1a2 2 0 1 1-4 0c0-1.2.8-2.4 2-4.1Z"
            fill="#FDE047"
          />
          {/* Classical Nursing Lamp Body */}
          <path
            d="M5 12.2h12.2c1.6 0 2.6-.7 3.3-1.8-.3 3.2-2.6 5.6-6.2 5.6H8.8c-2.2 0-3.8-1.4-4.2-3.4l.4-.4Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.5 12.2c-1.5 0-2.5-.8-2.5-2s1-2 2.4-2c.8 0 1.4.4 1.8 1"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M9 19.2h6.2M12.1 16v3.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'stethoscope':
      return <Stethoscope className={className} strokeWidth={2.3} aria-hidden="true" />;
    case 'heart_pulse':
      return <HeartPulse className={className} strokeWidth={2.3} aria-hidden="true" />;
    case 'medical_cross':
      return <Plus className={className} strokeWidth={3.6} aria-hidden="true" />;
    case 'ambulance_siren':
      return <Siren className={className} strokeWidth={2.2} aria-hidden="true" />;
    case 'syringe':
      return <Syringe className={className} strokeWidth={2.2} aria-hidden="true" />;
    case 'dna_science':
      return <Dna className={className} strokeWidth={2.2} aria-hidden="true" />;
    case 'shield_care':
    default:
      return <ShieldPlus className={className} strokeWidth={2.2} aria-hidden="true" />;
  }
}

export function TeamCrest({
  crestIcon,
  tag,
  size = 'md',
  showTag = true,
}: TeamCrestProps) {
  const uid = useId().replace(/:/g, '');
  const crestMeta =
    (crestIcon && CREST_MAP.get(crestIcon as TeamCrestId)) || TEAM_CREST_OPTIONS[0];

  const dims =
    size === 'xs'
      ? { box: 'w-9 h-10', icon: 'w-4 h-4', tagText: 'text-[7px]', padTop: 'pt-2' }
      : size === 'sm'
        ? { box: 'w-10 h-11', icon: 'w-4 h-4', tagText: 'text-[8px]', padTop: 'pt-1.5' }
        : size === 'lg'
          ? { box: 'w-16 h-[74px]', icon: 'w-7 h-7', tagText: 'text-[10px]', padTop: 'pt-2.5' }
          : { box: 'w-12 h-14', icon: 'w-5 h-5', tagText: 'text-[9px]', padTop: 'pt-2' };

  const shouldRenderTag = Boolean(showTag && tag && size !== 'xs');

  return (
    <div
      className={`relative ${dims.box} inline-flex flex-col items-center justify-start ${dims.padTop} shrink-0 select-none`}
      aria-label={tag ? `Escudo ${crestMeta.label} da equipe ${tag}` : `Escudo ${crestMeta.label}`}
    >
      {/* Vibrant Multi-Color Clinical Shield SVG */}
      <svg
        viewBox="0 0 64 72"
        className="absolute inset-0 w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={crestMeta.primaryHex} />
            <stop offset="100%" stopColor={crestMeta.secondaryHex} />
          </linearGradient>
          <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={crestMeta.rimHex} />
            <stop offset="100%" stopColor={crestMeta.primaryHex} />
          </linearGradient>
          <linearGradient id={`shine-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Outer metallic rim + rich gradient shield body */}
        <path
          d="M32 3L58 12.5V34.5C58 51.2 46.7 63.3 32 69C17.3 63.3 6 51.2 6 34.5V12.5L32 3Z"
          fill={`url(#bg-${uid})`}
          stroke={`url(#rim-${uid})`}
          strokeWidth="3.5"
        />

        {/* Subtle dark inner bevel for crisp contrast */}
        <path
          d="M32 7.5L53.5 15.5V34.2C53.5 48.2 44.1 58.6 32 63.8C19.9 58.6 10.5 48.2 10.5 34.2V15.5L32 7.5Z"
          fill="#020b10"
          fillOpacity="0.18"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="1"
        />

        {/* Top glossy clinical sheen */}
        <path
          d="M32 7.5L53.5 15.5V27C46 30.5 39 32 32 32C25 32 18 30.5 10.5 27V15.5L32 7.5Z"
          fill={`url(#shine-${uid})`}
        />
      </svg>

      {/* Vibrant Crisp Healthcare Emblem + Tag */}
      <div
        className="relative z-10 flex flex-col items-center justify-center gap-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
        style={{ color: crestMeta.emblemHex }}
      >
        <CrestEmblem crestId={crestMeta.id} className={dims.icon} />
        {shouldRenderTag && (
          <span
            className={`font-mono-num font-extrabold tracking-wider uppercase leading-none text-white bg-black/35 px-1.5 py-0.5 rounded-sm ${dims.tagText}`}
          >
            {tag?.slice(0, 5)}
          </span>
        )}
      </div>
    </div>
  );
}
