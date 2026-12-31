import React, { useState, useEffect } from 'react';
import { getApiBaseUrl, setApiBaseUrl, checkBackendHealth } from '../services/api';
import type { DemoScenario } from '../services/demoApi';

interface ApiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  demoMode: boolean;
  demoScenario?: DemoScenario;
  onToggleDemoMode: (enabled: boolean) => void;
  onApplyDemoScenario?: (scenario: DemoScenario) => void;
  onResetDemo?: () => void;
  onBackendStatusChange?: (online: boolean) => void;
}

const DEMO_SCENARIOS: { value: DemoScenario; label: string; desc: string }[] = [
  { value: 'client_new', label: 'Cliente nuevo', desc: 'Sin trámite de colaborador aún' },
  { value: 'onboarding_incomplete', label: 'Alta incompleta', desc: 'Negocio listo, faltan 2 documentos' },
  { value: 'pending_review', label: 'En revisión', desc: '4/4 documentos enviados, esperando Admin' },
  { value: 'rejected', label: 'Con correcciones', desc: 'Rechazo simulado con motivo' },
  { value: 'verified', label: 'Colaborador verificado', desc: 'Aprobado, con Mi negocio y panel' },
  { value: 'admin', label: 'Administrador', desc: 'Vista de verificación administrativa' },
];

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  onClose,
  demoMode,
  demoScenario = 'client_new',
  onToggleDemoMode,
  onApplyDemoScenario,
  onResetDemo,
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

  const isDev = !import.meta.env.PROD;

  const handleTestConnection = async () => {
    if (url && !/^https?:\/\//i.test(url.trim())) {
      setStatusMsg({ ok: false, text: 'La URL debe iniciar con http:// o https://' });
      return;
    }
    setTesting(true);
    setStatusMsg(null);
    const result = await checkBackendHealth(url);
    setTesting(false);
    setStatusMsg({ ok: result.ok, text: result.message });
    onBackendStatusChange?.(result.ok);
  };

  const handleSave = () => {
    if (isDev && url && /^https?:\/\//i.test(url.trim())) {
      setApiBaseUrl(url);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-gray-100 relative max-h-[90vh] overflow-y-auto space-y-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ajustes"
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 p-1.5 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div>
          <h3 id="settings-modal-title" className="text-xl font-bold text-gray-900">
            Conexión y Modo Demo
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Cambia entre el servidor real y el modo de demostración local.
          </p>
        </div>

        {/* Demo Mode Toggle */}
        <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200/80 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-gray-900">Modo Demostración local</div>
            <div className="text-xs text-gray-600">
              Recorre flujos completos en tu navegador sin necesitar servidor encendido.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            aria-label="Activar modo demostración"
            onClick={() => onToggleDemoMode(!demoMode)}
            className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-300 shrink-0 cursor-pointer ${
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

        {/* Selectable demo scenario */}
        {demoMode && onApplyDemoScenario && (
          <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Escenario de prueba
              </span>
              {onResetDemo && (
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="text-[11px] font-bold text-oku-terracotta-dark hover:underline cursor-pointer"
                >
                  Reiniciar demo
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {DEMO_SCENARIOS.map((sc) => {
                const active = demoScenario === sc.value;
                return (
                  <button
                    key={sc.value}
                    type="button"
                    onClick={() => onApplyDemoScenario(sc.value)}
                    className={`text-left px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                      active
                        ? 'bg-oku-peach-soft border-oku-terracotta text-[#2a1b12] font-bold'
                        : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <div className="font-bold leading-tight">{sc.label}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5 leading-tight">{sc.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* API URL Input — visible only in development */}
        {isDev && (
          <div className="space-y-1.5">
            <label
              htmlFor="api-base-url-input"
              className="block text-xs font-semibold text-gray-700 uppercase tracking-wider"
            >
              URL del servidor (solo desarrollo)
            </label>
            <input
              id="api-base-url-input"
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="http://localhost:3000"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-oku-terracotta focus:ring-2 focus:ring-oku-terracotta/15 text-sm font-mono text-gray-800 focus:outline-none"
            />
          </div>
        )}

        {/* Status Message */}
        {statusMsg && (
          <div
            role={statusMsg.ok ? 'status' : 'alert'}
            className={`p-3 rounded-xl text-xs font-medium ${
              statusMsg.ok
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {statusMsg.ok ? '✓ ' : '✕ '} {statusMsg.text}
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-2.5 pt-1">
          {isDev && (
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {testing ? 'Comprobando...' : 'Probar conexión'}
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark shadow-sm transition-colors cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
