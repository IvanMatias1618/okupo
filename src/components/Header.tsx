import React from 'react';
import type { AuthMode } from '../types';

interface HeaderProps {
  authMode: AuthMode;
  onSelectMode: (mode: AuthMode) => void;
  onResetChat: () => void;
  onLogoClick?: () => void;
  backendOnline: boolean | null;
  demoMode: boolean;
  onOpenSettings: () => void;
  showModeSwitcher?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  authMode,
  onSelectMode,
  onResetChat,
  onLogoClick,
  backendOnline,
  demoMode,
  onOpenSettings,
  showModeSwitcher = true,
}) => {
  return (
    <header className="w-full pt-6 pb-4 px-4 flex flex-col items-center select-none">
      {/* Top Brand Logo */}
      <button
        type="button"
        onClick={() => onLogoClick?.()}
        className="flex flex-col items-center justify-center mb-4 transition-transform hover:scale-102 cursor-pointer focus:outline-none"
        aria-label="Ir al inicio de Okupo"
      >
        <img
          src="/static/logo_okupo_naranja.svg"
          alt="Okupo Logo"
          className="h-16 sm:h-20 w-auto object-contain drop-shadow-xs"
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      </button>

      {/* Mode Switcher Pill Tabs */}
      <div className="flex items-center justify-between w-full max-w-md px-2 gap-2">
        {showModeSwitcher ? (
          <div className="flex bg-[#f3e7d8] p-1 rounded-full shadow-inner border border-[#e7d6c3] text-sm font-semibold flex-1 max-w-xs mx-auto">
            <button
              type="button"
              onClick={() => {
                if (authMode !== 'login') onSelectMode('login');
              }}
              className={`flex-1 py-1.5 px-4 rounded-full transition-all duration-200 text-center cursor-pointer ${
                authMode === 'login'
                  ? 'bg-white text-oku-brown shadow-sm'
                  : 'text-gray-600 hover:text-oku-brown'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                if (authMode !== 'register') onSelectMode('register');
              }}
              className={`flex-1 py-1.5 px-4 rounded-full transition-all duration-200 text-center cursor-pointer ${
                authMode === 'register'
                  ? 'bg-white text-oku-brown shadow-sm'
                  : 'text-gray-600 hover:text-oku-brown'
              }`}
            >
              Crear Cuenta
            </button>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        {/* Action Controls: Restart & Settings */}
        <div className="flex items-center gap-1.5">
          {/* Reset button */}
          {showModeSwitcher && (
            <button
              type="button"
              onClick={onResetChat}
              className="p-2 text-gray-500 hover:text-gray-800 bg-white/80 hover:bg-white rounded-full shadow-xs border border-gray-200/70 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title="Reiniciar chat"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          )}

          {/* Backend Status / Settings trigger */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/80 hover:bg-white rounded-full shadow-xs border border-gray-200/70 transition-all hover:scale-102 cursor-pointer"
            title="Estado de conexión y modo demo"
            aria-label="Estado de conexión y ajustes"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                demoMode
                  ? 'bg-amber-400 animate-pulse'
                  : backendOnline
                  ? 'bg-emerald-500'
                  : backendOnline === false
                  ? 'bg-rose-500'
                  : 'bg-gray-400'
              }`}
            />
            <span className="hidden sm:inline text-gray-600">
              {demoMode ? 'Demo' : backendOnline ? 'En línea' : 'Sin conexión'}
            </span>
            <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
};
