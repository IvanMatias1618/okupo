import React from 'react';

interface RobotAvatarProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  isThinking?: boolean;
}

export const RobotAvatar: React.FC<RobotAvatarProps> = ({
  size = 'md',
  className = '',
  isThinking = false,
}) => {
  const sizeClasses = {
    sm: 'w-10 h-10 min-w-[40px]',
    md: 'w-13 h-13 min-w-[52px]',
    lg: 'w-16 h-16 min-w-[64px]',
  };

  return (
    <div
      className={`relative rounded-full flex items-center justify-center bg-white shadow-sm border border-emerald-100/60 overflow-hidden select-none transition-transform duration-300 ${
        isThinking ? 'animate-pulse scale-105' : ''
      } ${sizeClasses[size]} ${className}`}
      style={{
        boxShadow: '0 2px 8px rgba(34, 197, 94, 0.15)',
      }}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-[88%] h-[88%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="robotBodyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#48d578" />
            <stop offset="100%" stopColor="#22ab55" />
          </linearGradient>
          <linearGradient id="robotEarsGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8cf2b1" />
            <stop offset="100%" stopColor="#25af5a" />
          </linearGradient>
          <linearGradient id="visorGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#143e2a" />
            <stop offset="100%" stopColor="#0c261a" />
          </linearGradient>
          <filter id="eyeGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.5" result="glow" />
            <feComposite in="SourceGraphic" in2="glow" operator="over" />
          </filter>
        </defs>

        {/* Antennas / Ear nodes */}
        {/* Left Ear */}
        <circle cx="15" cy="48" r="8" fill="url(#robotEarsGrad)" />
        <circle cx="15" cy="48" r="4.5" fill="#143e2a" />

        {/* Right Ear */}
        <circle cx="85" cy="48" r="8" fill="url(#robotEarsGrad)" />
        <circle cx="85" cy="48" r="4.5" fill="#143e2a" />

        {/* Top Antenna stalk */}
        <rect x="47" y="10" width="6" height="12" rx="3" fill="#8cf2b1" />
        <circle cx="50" cy="9" r="5" fill="#38d470" />

        {/* Robot Shoulders / Torso */}
        <path
          d="M26 82 C26 73 35 68 50 68 C65 68 74 73 74 82 C74 88 70 94 50 94 C30 94 26 88 26 82 Z"
          fill="url(#robotBodyGrad)"
        />
        {/* Torso detail / collar */}
        <path
          d="M38 72 C43 76 57 76 62 72"
          stroke="#1b6338"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Main Head */}
        <rect
          x="20"
          y="20"
          width="60"
          height="50"
          rx="22"
          fill="url(#robotBodyGrad)"
        />

        {/* Visor / Face Plate */}
        <rect
          x="26"
          y="28"
          width="48"
          height="34"
          rx="15"
          fill="url(#visorGrad)"
        />

        {/* Eyes (Glowing pill/oval) */}
        <ellipse
          cx="38"
          cy="42"
          rx="4.2"
          ry="5.5"
          fill="#5effa8"
          filter="url(#eyeGlow)"
        />
        <circle cx="39" cy="40.5" r="1.5" fill="#ffffff" />

        <ellipse
          cx="62"
          cy="42"
          rx="4.2"
          ry="5.5"
          fill="#5effa8"
          filter="url(#eyeGlow)"
        />
        <circle cx="63" cy="40.5" r="1.5" fill="#ffffff" />

        {/* Cheerful Smile */}
        <path
          d="M42 53 C46 58 54 58 58 53"
          stroke="#5effa8"
          strokeWidth="2.8"
          strokeLinecap="round"
          filter="url(#eyeGlow)"
        />

        {/* Head Light highlight */}
        <path
          d="M32 24 C40 22 60 22 68 24"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>
    </div>
  );
};
