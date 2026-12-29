import React, { useState } from 'react';
import { forgotPassword } from '../services/api';

interface ForgotPasswordViewProps {
  demoMode: boolean;
  onBackToLogin: () => void;
}

export const ForgotPasswordView: React.FC<ForgotPasswordViewProps> = ({
  demoMode,
  onBackToLogin,
}) => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const trimmed = email.trim();
    if (!trimmed.includes('@') || !trimmed.includes('.')) {
      setError('Ingresa un correo electrónico válido.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPassword({ email: trimmed }, demoMode);
      setMessage(res.message);
      setEmail('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto px-4 py-8 flex flex-col items-center animate-fade-in">
      <div className="w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-gray-100">
        <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight mb-2 text-center">
          Recuperar contraseña
        </h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Ingresa tu correo electrónico y te enviaremos un enlace para crear una nueva contraseña.
        </p>

        {message && (
          <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
            ✓ {message}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ✕ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5"
            >
              Correo electrónico
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@okupo.mx"
              className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-gray-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-6 rounded-2xl font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-md transition-all disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Enviando...' : 'Enviar instrucciones'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
          >
            ← Volver al inicio de sesión
          </button>
        </div>
      </div>
    </div>
  );
};
