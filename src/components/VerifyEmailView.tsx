import React, { useEffect, useState } from 'react';
import { resendVerificationEmail, verifyEmailToken } from '../services/api';

interface VerifyEmailViewProps {
  token: string;
  demoMode: boolean;
  onBackToLogin: () => void;
}

export const VerifyEmailView: React.FC<VerifyEmailViewProps> = ({
  token,
  demoMode,
  onBackToLogin,
}) => {
  const [status, setStatus] = useState<'idle' | 'verifying' | 'ok' | 'error'>(
    token ? 'verifying' : 'idle'
  );
  const [message, setMessage] = useState<string>('');
  const [resendEmail, setResendEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setStatus('verifying');
    verifyEmailToken({ token }, demoMode)
      .then((res) => {
        if (cancelled) return;
        setStatus('ok');
        setMessage(res.message);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo verificar el enlace. Puede haber expirado.'
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token, demoMode]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;
    setResending(true);
    setResendMsg(null);
    try {
      const res = await resendVerificationEmail({ email: resendEmail.trim() }, demoMode);
      setResendMsg(res.message);
      setResendEmail('');
    } catch (err: unknown) {
      setResendMsg(err instanceof Error ? err.message : 'No se pudo reenviar el correo.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto px-4 py-8 flex flex-col items-center animate-fade-in">
      <div className="w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-gray-100 space-y-4">
        <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight text-center">
          Verificación de correo
        </h2>

        {status === 'verifying' && (
          <p className="text-sm text-gray-600 text-center py-4">
            Confirmando tu correo electrónico...
          </p>
        )}

        {status === 'ok' && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
            ✓ {message}
          </div>
        )}

        {status === 'error' && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ✕ {message}
          </div>
        )}

        {status === 'idle' && (
          <p className="text-xs text-gray-600 text-center">
            Ingresa tu correo para recibir un nuevo enlace de verificación.
          </p>
        )}

        {status !== 'ok' && status !== 'verifying' && (
          <form onSubmit={handleResend} className="space-y-3 pt-2">
            <input
              type="email"
              required
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="tu-correo@ejemplo.com"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:border-oku-terracotta focus:ring-2 focus:ring-oku-terracotta/15 text-sm text-gray-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={resending}
              className="w-full py-2.5 px-6 rounded-2xl text-sm font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark transition-all disabled:opacity-50 cursor-pointer"
            >
              {resending ? 'Enviando...' : 'Reenviar enlace de verificación'}
            </button>
          </form>
        )}

        {resendMsg && (
          <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-medium">
            {resendMsg}
          </div>
        )}

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-xs font-bold text-oku-terracotta-dark hover:text-oku-brown hover:underline cursor-pointer"
          >
            ← Ir a iniciar sesión
          </button>
        </div>
      </div>
    </div>
  );
};
