import React, { useState, useRef, useEffect } from 'react';

interface ChatInputProps {
  value: string;
  onChange: (val: string) => void;
  onSubmit: (e?: React.FormEvent) => void;
  placeholder?: string;
  type?: 'text' | 'email' | 'password';
  disabled?: boolean;
  autoFocus?: boolean;
  stepHint?: string;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  value,
  onChange,
  onSubmit,
  placeholder = 'Escribe tu respuesta...',
  type = 'text',
  disabled = false,
  autoFocus = true,
  stepHint,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus && !disabled && inputRef.current) {
      inputRef.current.focus();
    }
  }, [placeholder, type, disabled, autoFocus]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim() || disabled) return;
    onSubmit(e);
  };

  const actualType = type === 'password' ? (showPassword ? 'text' : 'password') : type;

  return (
    <div className="w-full flex flex-col items-center">
      {/* Optional Step Hint / Pill */}
      {stepHint && (
        <div className="mb-2 text-xs font-medium text-gray-500 uppercase tracking-wider bg-oku-cream/90 border border-oku-peach/60 px-3 py-1 rounded-full backdrop-blur-xs">
          {stepHint}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="w-full relative flex items-center bg-white rounded-full shadow-sm border border-gray-200 p-1.5 transition-all duration-200 focus-within:border-oku-terracotta focus-within:ring-4 focus-within:ring-oku-terracotta/12"
      >
        <input
          ref={inputRef}
          type={actualType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={type === 'password' ? 'current-password' : type === 'email' ? 'email' : 'name'}
          className="w-full px-5 py-3 text-[16px] text-gray-800 placeholder-gray-400 bg-transparent rounded-full focus:outline-none disabled:opacity-60"
        />

        {/* Password toggle visibility if password input */}
        {type === 'password' && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="p-2 text-gray-400 hover:text-gray-700 transition-colors mr-1 focus:outline-none"
            tabIndex={-1}
            title={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
          >
            {showPassword ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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

        {/* Submit button */}
        <button
          type="submit"
          disabled={!value.trim() || disabled}
          className={`flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center transition-all duration-200 ${
            value.trim() && !disabled
              ? 'bg-oku-terracotta hover:bg-oku-terracotta-dark text-white shadow-sm hover:scale-105 active:scale-95 cursor-pointer'
              : 'bg-gray-100 text-gray-400 cursor-not-allowed'
          }`}
          title="Enviar"
        >
          <svg
            className="w-5 h-5 transform rotate-90 ml-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M12 19V5m0 0l-7 7m7-7l7 7"
            />
          </svg>
        </button>
      </form>
    </div>
  );
};
