import React, { useEffect, useState, useCallback } from 'react';
import type {
  CollaboratorDetailResponse,
  ImageType,
  PendingCollaboratorSummary,
  SupportTicket,
  SupportTicketStatus,
  UserSession,
} from '../types';
import {
  approveCollaborator,
  fetchAdminSupportTickets,
  fetchCollaboratorDetail,
  fetchCollaboratorDocumentBlobUrl,
  fetchPendingCollaborators,
  rejectCollaborator,
  replyAdminSupportTicket,
} from '../services/api';

interface AdminVerificationViewProps {
  session: UserSession;
  onBack: () => void;
}

export const AdminVerificationView: React.FC<AdminVerificationViewProps> = ({
  session,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'collaborators' | 'support'>('collaborators');
  const [pending, setPending] = useState<PendingCollaboratorSummary[]>([]);
  const [selected, setSelected] = useState<CollaboratorDetailResponse | null>(null);
  const [docPreview, setDocPreview] = useState<{
    docType: ImageType;
    url: string;
    contentType: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Admin support tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [replyTargetId, setReplyTargetId] = useState('');
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<SupportTicketStatus>('resolved');

  const loadPending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, ticketList] = await Promise.all([
        fetchPendingCollaborators(session.token),
        fetchAdminSupportTickets(session.token).catch(() => []),
      ]);
      setPending(list);
      setTickets(ticketList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la cola de revisión.');
    } finally {
      setLoading(false);
    }
  }, [session.token]);

  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTargetId || !replyText.trim()) return;
    setActing(true);
    setError(null);
    try {
      await replyAdminSupportTicket(session.token, replyTargetId, {
        reply: replyText.trim(),
        status: replyStatus,
      });
      setReplyTargetId('');
      setReplyText('');
      setNotice('Ticket respondido correctamente.');
      await loadPending();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo responder el ticket.');
    } finally {
      setActing(false);
    }
  };

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  useEffect(() => {
    return () => {
      if (docPreview?.url) {
        URL.revokeObjectURL(docPreview.url);
      }
    };
  }, [docPreview]);

  const handleOpenDetail = async (id: string) => {
    setError(null);
    setNotice(null);
    setRejectReason('');
    setDocPreview(null);
    try {
      const detail = await fetchCollaboratorDetail(session.token, id);
      setSelected(detail);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el detalle.');
    }
  };

  const handlePreviewDoc = async (docType: ImageType) => {
    if (!selected) return;
    setError(null);
    try {
      if (docPreview?.url) {
        URL.revokeObjectURL(docPreview.url);
      }
      const { url, contentType } = await fetchCollaboratorDocumentBlobUrl(
        session.token,
        selected.collaborator.id,
        docType
      );
      setDocPreview({ docType, url, contentType });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo previsualizar el documento.');
    }
  };

  const handleApprove = async () => {
    if (!selected) return;
    setActing(true);
    setError(null);
    try {
      await approveCollaborator(session.token, selected.collaborator.id);
      setNotice(`Colaborador ${selected.user.name} aprobado correctamente.`);
      setSelected(null);
      setDocPreview(null);
      await loadPending();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo aprobar.');
    } finally {
      setActing(false);
    }
  };

  const handleReject = async () => {
    if (!selected) return;
    if (!rejectReason.trim()) {
      setError('Indica el motivo del rechazo para orientar al colaborador.');
      return;
    }
    setActing(true);
    setError(null);
    try {
      await rejectCollaborator(session.token, selected.collaborator.id, rejectReason);
      setNotice(`Colaborador ${selected.user.name} rechazado.`);
      setSelected(null);
      setDocPreview(null);
      setRejectReason('');
      await loadPending();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo rechazar.');
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-6 space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            Panel de Administración
          </h2>
          <p className="text-xs text-gray-500">Verificación de colaboradores y soporte.</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 cursor-pointer"
        >
          ← Volver
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('collaborators')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
            activeTab === 'collaborators'
              ? 'bg-oku-terracotta text-white'
              : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          Colaboradores ({pending.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('support')}
          className={`px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
            activeTab === 'support'
              ? 'bg-oku-terracotta text-white'
              : 'bg-white text-gray-700 border border-gray-200'
          }`}
        >
          Tickets de soporte ({tickets.length})
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          ✕ {error}
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          ✓ {notice}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
          Cargando información...
        </div>
      ) : activeTab === 'support' ? (
        <div className="space-y-3">
          {tickets.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
              No hay tickets de soporte registrados.
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className={`bg-white rounded-2xl p-4 shadow-sm border space-y-2 ${
                  t.is_system ? 'border-amber-300 bg-amber-50/40' : 'border-gray-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-gray-900 flex flex-wrap items-center gap-1.5">
                      {t.is_system && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-200 text-amber-950">
                          AUTO
                        </span>
                      )}
                      <span>{t.subject}</span>
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {t.is_system ? 'Sistema Okupo' : t.user_name || 'Usuario'} · Estado:{' '}
                      <strong>{t.status}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTargetId(replyTargetId === t.id ? '' : t.id);
                      setReplyText(t.admin_reply || '');
                      setReplyStatus('resolved');
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-oku-peach-soft text-gray-800 cursor-pointer"
                  >
                    {replyTargetId === t.id ? 'Cerrar' : 'Responder'}
                  </button>
                </div>
                <p className="text-xs text-gray-600">{t.message}</p>
                {t.admin_reply && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <strong>Respuesta:</strong> {t.admin_reply}
                  </div>
                )}
                {replyTargetId === t.id && (
                  <form onSubmit={handleReplyTicket} className="space-y-2 pt-2 border-t border-gray-100">
                    <textarea
                      required
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Escribe tu respuesta al usuario..."
                      className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
                    />
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <select
                        value={replyStatus}
                        onChange={(e) => setReplyStatus(e.target.value as SupportTicketStatus)}
                        className="px-3 py-1.5 rounded-xl border border-gray-300 text-xs bg-white"
                      >
                        <option value="in_progress">En revisión</option>
                        <option value="resolved">Resuelto</option>
                      </select>
                      <button
                        type="submit"
                        disabled={acting}
                        className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark cursor-pointer disabled:opacity-50"
                      >
                        Guardar respuesta
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      ) : selected ? (
        <div className="bg-white rounded-3xl p-5 shadow-md border border-gray-100 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-gray-900">{selected.user.name}</h3>
              <p className="text-xs text-gray-500">{selected.user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setDocPreview(null);
              }}
              className="text-xs font-bold text-gray-600 hover:text-gray-900 cursor-pointer"
            >
              Cerrar detalle
            </button>
          </div>

          {selected.business && (
            <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200 text-xs space-y-1">
              <div className="font-bold text-gray-800">
                {selected.business.name} ({String(selected.business.category)})
              </div>
              <div className="text-gray-600">Dirección: {selected.business.address}</div>
              {selected.business.schedule && (
                <div className="text-gray-600">Horario: {selected.business.schedule}</div>
              )}
              {selected.business.coverage && (
                <div className="text-gray-600">Cobertura: {selected.business.coverage}</div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Documentos ({selected.documents.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {selected.documents.map((doc) => (
                <button
                  key={doc.image_type}
                  type="button"
                  onClick={() => handlePreviewDoc(doc.image_type)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 hover:bg-oku-peach-soft text-gray-800 cursor-pointer"
                >
                  Ver {doc.image_type}
                </button>
              ))}
            </div>
          </div>

          {docPreview && (
            <div className="rounded-2xl border border-gray-200 overflow-hidden bg-gray-50 p-2">
              {docPreview.contentType === 'application/pdf' ? (
                <iframe
                  src={docPreview.url}
                  title={docPreview.docType}
                  className="w-full h-72 rounded-xl"
                />
              ) : (
                <img
                  src={docPreview.url}
                  alt={docPreview.docType}
                  className="max-h-72 mx-auto rounded-xl object-contain"
                />
              )}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-gray-100">
            <label className="block text-xs font-bold text-gray-700">
              Motivo (obligatorio al rechazar)
            </label>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={2}
              placeholder="Ej: La foto de INE está borrosa o vencida."
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:border-rose-400 focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleApprove}
                disabled={acting}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark disabled:opacity-50 cursor-pointer"
              >
                Aprobar colaborador
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={acting}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                Rechazar solicitud
              </button>
            </div>
          </div>
        </div>
      ) : pending.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
          No hay colaboradores pendientes de revisión.
        </div>
      ) : (
        <div className="space-y-2.5">
          {pending.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-bold text-gray-900">{item.user_name}</div>
                <div className="text-xs text-gray-500">
                  {item.user_email} · {item.business_name || 'Sin negocio'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleOpenDetail(item.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark cursor-pointer"
              >
                Revisar
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
