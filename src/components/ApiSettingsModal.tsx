import React, { useState, useEffect } from 'react';
import { getApiBaseUrl, setApiBaseUrl, checkBackendHealth } from '../services/api';

interface ApiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  demoMode: boolean;
  onToggleDemoMode: (enabled: boolean) => void;
  onBackendStatusChange?: (online: boolean) => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  onClose,
  demoMode,
  onToggleDemoMode,
  onBackendStatusChange,
}) => {
  const [url, setUrl] = useState('');
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUrl(getApiBaseUrl());
      setStatusMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    setTesting(true);
    setStatusMsg(null);
    const result = await checkBackendHealth(url);
    setTesting(false);
    setStatusMsg({ ok: result.ok, text: result.message });
    if (onBackendStatusChange) {
      onBackendStatusChange(result.ok);
    }
  };

  const handleSave = () => {
    setApiBaseUrl(url);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-gray-100 relative">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-gray-100 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h3 className="text-xl font-bold text-gray-900 mb-1">
          Configuración del Motor Finite
        </h3>
        <p className="text-xs text-gray-500 mb-5">
          Conexión del frontend Okupo con la API de autenticación en Axum/Rust.
        </p>

        {/* URL Input */}
        <div className="mb-4">
          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
            URL del Servidor Finite Backend
          </label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://localhost:3000"
            className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-oku-terracotta focus:ring-2 focus:ring-oku-terracotta/15 text-sm font-mono text-gray-800 focus:outline-none"
          />
          <span className="text-[11px] text-gray-400 mt-1 block">
            Endpoints: <code className="text-gray-600 font-bold">/api/health</code>,{' '}
            <code className="text-gray-600 font-bold">/api/auth/login</code>,{' '}
            <code className="text-gray-600 font-bold">/api/auth/register</code>,{' '}
            <code className="text-gray-600 font-bold">/api/auth/me</code>
          </span>
        </div>

        {/* Demo Mode Toggle */}
        <div className="mb-5 p-3.5 bg-gray-50 rounded-2xl border border-gray-200/70 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-gray-800">Modo Demostración</div>
            <div className="text-xs text-gray-500">Simula respuestas de auth si el backend está apagado</div>
          </div>
          <button
            type="button"
            onClick={() => onToggleDemoMode(!demoMode)}
            className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-300 ${
              demoMode ? 'bg-oku-terracotta' : 'bg-gray-300'
            }`}
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${
                demoMode ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Status Message */}
        {statusMsg && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs font-medium ${
              statusMsg.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {statusMsg.ok ? '✓ ' : '✕ '} {statusMsg.text}
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            {testing ? 'Comprobando...' : 'Probar Conexión'}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark shadow-sm transition-colors"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
};
