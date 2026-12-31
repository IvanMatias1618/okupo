import React, { useState } from 'react';
import { RobotAvatar } from './RobotAvatar';
import type { ChatMessage } from '../types';

interface ChatBubbleProps {
  message: ChatMessage;
  showAvatar?: boolean;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({
  message,
  showAvatar = true,
}) => {
  const isBot = message.sender === 'bot';
  const [showPasswordText, setShowPasswordText] = useState(false);

  // Format password text
  const displayText =
    message.isPassword && !showPasswordText
      ? '••••••••••••'
      : message.text;

  return (
    <div
      className={`flex items-end gap-3 w-full my-2.5 transition-all duration-300 ${
        isBot ? 'justify-start' : 'justify-end'
      }`}
    >
      {/* Bot Avatar on the left */}
      {isBot && (
        <div className="flex-shrink-0 self-end mb-1">
          {showAvatar ? (
            <RobotAvatar size="md" mood={message.actions?.length ? 'celebrate' : 'happy'} />
          ) : (
            <div className="w-13 h-13 min-w-[52px]" />
          )}
        </div>
      )}

      {/* Bubble Container */}
      <div className="flex flex-col max-w-[82%] sm:max-w-[72%]">
        <div className="relative group">
          {isBot ? (
            /* Oku Soft Cream-Peach Bubble */
            <div
              className="relative px-6 py-4 rounded-[26px] rounded-bl-sm text-[#4a2b1d] font-medium text-[16px] sm:text-[17px] leading-relaxed select-text"
              style={{
                background: 'linear-gradient(135deg, #fff6eb 0%, #ffebd8 100%)',
                boxShadow: '0 3px 12px rgba(74, 43, 29, 0.06)',
                border: '1px solid #f5cdb0',
              }}
            >
              {/* Bot Speech Tail (Bottom Left) */}
              <div
                className="absolute -bottom-[1px] -left-2 w-4 h-4 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 0 100%, transparent 11px, #ffebd8 12px)',
                }}
              />
              <p className="whitespace-pre-line break-words font-semibold tracking-wide">
                {displayText}
              </p>
            </div>
          ) : (
            /* User Soft White-Cream Bubble */
            <div
              className="relative px-6 py-3.5 rounded-[26px] rounded-br-sm text-[#4a2b1d] font-medium text-[16px] sm:text-[17px] leading-relaxed select-text"
              style={{
                background: 'linear-gradient(180deg, #ffffff 0%, #faf2e8 100%)',
                boxShadow:
                  '0 2px 10px rgba(74, 43, 29, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
                border: '1px solid #ebd9c7',
              }}
            >
              {/* User Speech Tail (Bottom Right) */}
              <div
                className="absolute -bottom-[1px] -right-2 w-4 h-4 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 100% 100%, transparent 11px, #faf2e8 12px)',
                }}
              />
              <div className="flex items-center gap-2">
                <span
                  className={`break-words ${
                    message.isPassword && !showPasswordText
                      ? 'tracking-widest font-mono text-lg select-none'
                      : ''
                  }`}
                >
                  {displayText}
                </span>

                {message.isPassword && (
                  <button
                    type="button"
                    onClick={() => setShowPasswordText(!showPasswordText)}
                    className="text-xs text-gray-500 hover:text-gray-800 transition-colors p-1 rounded-full hover:bg-gray-200/60 focus:outline-none"
                    title={showPasswordText ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showPasswordText ? (
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Optional Action buttons attached to message */}
        {message.actions && message.actions.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2.5 ml-2">
            {message.actions.map((act, idx) => (
              <button
                key={idx}
                type="button"
                onClick={act.action}
                className={`px-4 py-2 text-sm font-semibold rounded-full transition-all duration-200 shadow-sm active:scale-95 cursor-pointer ${
                  act.primary
                    ? 'bg-oku-terracotta hover:bg-oku-terracotta-dark text-white shadow-orange-500/15'
                    : 'bg-white hover:bg-oku-cream text-oku-brown border border-gray-200'
                }`}
              >
                {act.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
