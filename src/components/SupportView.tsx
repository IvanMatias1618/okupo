import React, { useCallback, useEffect, useState } from 'react';
import type { SupportTicket, SupportTicketStatus, UserSession } from '../types';
import { createSupportTicket, fetchMySupportTickets } from '../services/api';

interface SupportViewProps {
  session: UserSession;
  onBack: () => void;
}

const STATUS_BADGE: Record<SupportTicketStatus, { label: string; classes: string }> = {
  open: { label: 'Abierto', classes: 'bg-amber-100 text-amber-800 border-amber-200' },
  in_progress: { label: 'En revisión', classes: 'bg-sky-100 text-sky-800 border-sky-200' },
  resolved: { label: 'Resuelto', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

export const SupportView: React.FC<SupportViewProps> = ({ session, onBack }) => {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchMySupportTickets(session.token);
      setTickets(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus tickets.');
    } finally {
      setLoading(false);
    }
  }, [session.token]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createSupportTicket(session.token, {
        request_id: null,
        subject,
        message,
      });
      setSubject('');
      setMessage('');
      setNotice('Ticket enviado. Nuestro equipo de soporte responderá pronto.');
      await loadTickets();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el ticket.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-5 pb-14 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-[#2a1b12]">Ayuda y soporte</h2>
          <p className="text-xs text-[#5a3e2b]">
            Abre un ticket si tienes dudas sobre un servicio, pago o tu cuenta.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] bg-white border border-[#d4b996] hover:bg-[#fdfaf5] cursor-pointer"
        >
          ← Inicio
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          ✕ {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
          ✓ {notice}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-3"
      >
        <h3 className="text-sm font-extrabold text-[#2a1b12]">Nuevo ticket</h3>
        <input
          type="text"
          required
          minLength={4}
          maxLength={200}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Asunto (ej: Duda con mi cotización)"
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
        />
        <textarea
          required
          minLength={10}
          maxLength={3000}
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe brevemente cómo podemos ayudarte..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
        />
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-50"
        >
          Enviar ticket
        </button>
      </form>

      <div className="space-y-2.5">
        <h3 className="text-sm font-extrabold text-[#2a1b12] px-1">Mis tickets</h3>
        {loading ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-gray-500">
            Cargando tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-gray-500 border border-gray-100">
            Aún no has enviado tickets de soporte.
          </div>
        ) : (
          tickets.map((t) => {
            const badge = STATUS_BADGE[t.status];
            return (
              <div
                key={t.id}
                className="bg-white rounded-2xl p-4 shadow-xs border border-[#d4b996]/60 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-bold text-[#2a1b12]">{t.subject}</div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${badge.classes}`}>
                    {badge.label}
                  </span>
                </div>
                <p className="text-xs text-gray-600">{t.message}</p>
                {t.admin_reply && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <strong>Respuesta de soporte:</strong> {t.admin_reply}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
