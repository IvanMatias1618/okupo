import React from 'react';
import { RobotAvatar } from './RobotAvatar';

export const TypingIndicator: React.FC = () => {
  return (
    <div className="flex items-end gap-3 w-full my-2.5 justify-start transition-all duration-300">
      <div className="flex-shrink-0 self-end mb-1">
        <RobotAvatar size="md" isThinking={true} />
      </div>

      <div
        className="relative px-5 py-3.5 rounded-[24px] rounded-bl-sm flex items-center gap-1.5 shadow-md"
        style={{
          background: 'linear-gradient(135deg, #44d166 0%, #27b64a 100%)',
          boxShadow: '0 4px 14px rgba(39, 182, 74, 0.3)',
        }}
      >
        {/* Tail */}
        <div
          className="absolute -bottom-[2px] -left-2 w-4 h-4 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 0 100%, transparent 12px, #27b64a 13px)',
          }}
        />

        {/* 3 Bouncing Dots */}
        <span
          className="w-2.5 h-2.5 bg-white rounded-full animate-bounce"
          style={{ animationDelay: '0ms', animationDuration: '900ms' }}
        />
        <span
          className="w-2.5 h-2.5 bg-white rounded-full animate-bounce"
          style={{ animationDelay: '200ms', animationDuration: '900ms' }}
        />
        <span
          className="w-2.5 h-2.5 bg-white rounded-full animate-bounce"
          style={{ animationDelay: '400ms', animationDuration: '900ms' }}
        />
      </div>
    </div>
  );
};
