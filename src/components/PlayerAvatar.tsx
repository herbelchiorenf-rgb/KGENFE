import { useState } from 'react';
import { Shield } from 'lucide-react';
import { AVATAR_CUSTOMIZATION_OPTIONS, CHARACTER_ARCHETYPES, type AvatarConfig } from '../shared/gameData.ts';

interface PlayerAvatarProps {
  characterClass?: string;
  avatarConfig?: AvatarConfig | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-14 h-14 rounded-2xl',
  lg: 'w-20 h-20 rounded-2xl',
  xl: 'w-28 h-28 rounded-3xl',
};

export function PlayerAvatar({
  characterClass = 'technomancer',
  avatarConfig,
  name = 'Jogador',
  size = 'md',
  className = '',
}: PlayerAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const archetype =
    CHARACTER_ARCHETYPES.find((a) => a.id === characterClass) || CHARACTER_ARCHETYPES[0];

  const accentObj = AVATAR_CUSTOMIZATION_OPTIONS.accentColors.find(
    (c) => c.id === avatarConfig?.accentColor
  );
  const accentHex = accentObj?.hex || archetype.accentColor;

  const frameClass =
    avatarConfig?.frameStyle === 'supreme_aura'
      ? 'ring-2 ring-amber-400/80 shadow-[0_0_24px_rgba(245,158,11,0.3)]'
      : avatarConfig?.frameStyle === 'hex_elite'
        ? 'ring-2 ring-teal-400/75 shadow-[0_0_20px_rgba(20,184,166,0.28)]'
        : avatarConfig?.frameStyle === 'prismatic'
          ? 'ring-2 ring-emerald-400/75 shadow-[0_0_18px_rgba(16,185,129,0.28)]'
          : 'ring-1 ring-emerald-400/20';

  return (
    <div
      className={`relative overflow-hidden shrink-0 bg-[#071820] ${SIZE_CLASSES[size]} ${frameClass} ${className}`}
      style={{ boxShadow: `inset 0 0 0 1px ${accentHex}44` }}
    >
      {!imgError ? (
        <img
          src={archetype.portraitUrl}
          alt={`Avatar ${archetype.classTitle} de ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            background: `linear-gradient(135deg, ${accentHex}33 0%, #06131a 100%)`,
          }}
        >
          <Shield className="w-1/2 h-1/2 text-slate-200" />
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1"
        style={{ backgroundColor: accentHex }}
      />
    </div>
  );
}
