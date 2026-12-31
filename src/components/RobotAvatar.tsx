import React from 'react';

export type OkuMood = 'happy' | 'thinking' | 'celebrate' | 'surprised';

interface RobotAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  isThinking?: boolean;
  mood?: OkuMood;
}

const OKU_AVATAR_SRC: Record<OkuMood, string> = {
  happy: '/static/oku/oku_happy.webp',
  thinking: '/static/oku/oku_thinking.webp',
  celebrate: '/static/oku/oku_celebrate.webp',
  surprised: '/static/oku/oku_surprised.webp',
};

const OKU_AVATAR_ALT: Record<OkuMood, string> = {
  happy: 'Oku feliz',
  thinking: 'Oku pensando',
  celebrate: 'Oku celebrando',
  surprised: 'Oku sorprendido',
};

export const RobotAvatar: React.FC<RobotAvatarProps> = ({
  size = 'md',
  className = '',
  isThinking = false,
  mood,
}) => {
  const sizeClasses = {
    sm: 'w-10 h-10 min-w-[40px]',
    md: 'w-13 h-13 min-w-[52px]',
    lg: 'w-16 h-16 min-w-[64px]',
  };

  const resolvedMood: OkuMood = mood ?? (isThinking ? 'thinking' : 'happy');

  return (
    <div
      className={`relative rounded-full flex items-center justify-center bg-[#fff6e8] border border-[#f2d0b6] overflow-hidden select-none transition-transform duration-300 ${
        isThinking ? 'animate-pulse scale-105' : ''
      } ${sizeClasses[size]} ${className}`}
      style={{
        boxShadow: '0 2px 8px rgba(74, 43, 29, 0.1)',
      }}
    >
      <img
        src={OKU_AVATAR_SRC[resolvedMood]}
        alt={OKU_AVATAR_ALT[resolvedMood]}
        draggable={false}
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
};
