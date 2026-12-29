import React, { useState } from 'react';
import { resetPassword } from '../services/api';

interface ResetPasswordViewProps {
  token: string;
  demoMode: boolean;
  onBackToLogin: () => void;
}

export const ResetPasswordView: React.FC<ResetPasswordViewProps> = ({
  token,
  demoMode,
  onBackToLogin,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!token) {
      setError('El enlace no contiene un token válido.');
      return;
    }
    if (newPassword.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPassword({ token, new_password: newPassword }, demoMode);
      setSuccessMsg(res.message);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar la contraseña.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto px-4 py-8 flex flex-col items-center animate-fade-in">
      <div className="w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-gray-100">
        <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight mb-2 text-center">
          Nueva contraseña
        </h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Define una nueva contraseña segura (mínimo 8 caracteres) para tu cuenta Okupo.
        </p>

        {!token && (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            ⚠ No se encontró token en el enlace. Solicita un nuevo correo de recuperación.
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium leading-relaxed">
            ✓ {successMsg}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
            ✕ {error}
          </div>
        )}

        {!successMsg && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5"
              >
                Nueva contraseña
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-gray-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5"
              >
                Confirmar contraseña
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la nueva contraseña"
                className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-sm text-gray-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !token}
              className="w-full py-3 px-6 rounded-2xl font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-md transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Actualizando...' : 'Guardar nueva contraseña'}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={onBackToLogin}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
          >
            ← Ir a iniciar sesión
          </button>
        </div>
      </div>
    </div>
  );
};
