import React, { useCallback, useEffect, useState } from 'react';
import type {
  CollaboratorReviewsResponse,
  CreatePaymentIntentResponse,
  EvidenceStage,
  InvoiceRecord,
  PaymentRecord,
  PortfolioItem,
  RequestMessage,
  ServiceEvidence,
  ServiceRequest,
  ServiceRequestDetailResponse,
  ServiceStatus,
  UserSession,
} from '../types';
import {
  acceptOffer,
  addFavoriteCollaborator,
  cancelServiceRequest,
  createPaymentIntent,
  createReview,
  fetchCollaboratorPortfolio,
  fetchCollaboratorReviews,
  fetchEvidenceBlobUrl,
  fetchMyFavorites,
  fetchMyInvoices,
  fetchMyRequests,
  fetchRequestDetail,
  fetchRequestMessages,
  fetchRequestPayments,
  getPortfolioFileUrl,
  removeFavoriteCollaborator,
  requestInvoice,
  sendRequestMessage,
  uploadRequestEvidence,
} from '../services/api';

interface ServiceRequestsViewProps {
  session: UserSession;
  initialRequestId?: string;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

const STATUS_META: Record<ServiceStatus, { label: string; classes: string }> = {
  pending: { label: 'Pendiente', classes: 'bg-amber-100 text-amber-800 border-amber-200' },
  offered: { label: 'Con ofertas', classes: 'bg-sky-100 text-sky-800 border-sky-200' },
  assigned: { label: 'Asignada', classes: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  en_route: { label: 'En camino', classes: 'bg-purple-100 text-purple-800 border-purple-200' },
  in_progress: { label: 'En proceso', classes: 'bg-orange-100 text-orange-800 border-orange-200' },
  completed: { label: 'Finalizada', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  cancelled: { label: 'Cancelada', classes: 'bg-rose-100 text-rose-800 border-rose-200' },
};

const STAGE_LABEL: Record<EvidenceStage, string> = {
  before: 'Antes',
  during: 'Durante',
  after: 'Después',
};

const money = (value: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);

const EvidenceThumb: React.FC<{
  token: string;
  requestId: string;
  evidence: ServiceEvidence;
}> = ({ token, requestId, evidence }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    fetchEvidenceBlobUrl(token, requestId, evidence.id)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res);
          return;
        }
        objectUrl = res;
        setUrl(res);
      })
      .catch(() => {
        if (active) setUrl(null);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [evidence.id, requestId, token]);

  return (
    <div className="rounded-2xl overflow-hidden border border-[#d4b996] bg-[#fdfaf5]">
      <div className="aspect-video bg-gray-100 flex items-center justify-center">
        {url ? (
          <img
            src={url}
            alt={evidence.caption || STAGE_LABEL[evidence.stage]}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-[11px] text-gray-400">Cargando foto...</span>
        )}
      </div>
      <div className="px-2.5 py-1.5 text-[11px]">
        <span className="font-bold text-[#2a1b12]">{STAGE_LABEL[evidence.stage]}</span>
        {evidence.caption && <span className="text-gray-600 block truncate">{evidence.caption}</span>}
      </div>
    </div>
  );
};

export const ServiceRequestsView: React.FC<ServiceRequestsViewProps> = ({
  session,
  initialRequestId = '',
  onBack,
  onNavigate,
}) => {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState(initialRequestId);
  const [detail, setDetail] = useState<ServiceRequestDetailResponse | null>(null);
  const [messages, setMessages] = useState<RequestMessage[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [lastIntent, setLastIntent] = useState<CreatePaymentIntentResponse | null>(null);

  // Public collaborator profile preview (reviews + portfolio) on offer click
  const [previewColabId, setPreviewColabId] = useState('');
  const [previewReviews, setPreviewReviews] = useState<CollaboratorReviewsResponse | null>(null);
  const [previewPortfolio, setPreviewPortfolio] = useState<PortfolioItem[]>([]);

  // Forms
  const [chatInput, setChatInput] = useState('');
  const [evidenceStage, setEvidenceStage] = useState<EvidenceStage>('before');
  const [evidenceCaption, setEvidenceCaption] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  // Invoice form
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invoicePaymentId, setInvoicePaymentId] = useState('');
  const [rfc, setRfc] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [regimenFiscal, setRegimenFiscal] = useState('612');
  const [usoCfdi, setUsoCfdi] = useState('G03');
  const [codigoPostal, setCodigoPostal] = useState('');
  const [invoiceEmail, setInvoiceEmail] = useState(session.user.email);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, invList, favList] = await Promise.all([
        fetchMyRequests(session.token),
        fetchMyInvoices(session.token).catch(() => []),
        fetchMyFavorites(session.token).catch(() => []),
      ]);
      setRequests(list);
      setInvoices(invList);
      setFavoriteIds(new Set(favList.map((f) => f.collaborator_id)));
      if (!selectedId && list.length > 0) {
        setSelectedId(initialRequestId || list[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus solicitudes.');
    } finally {
      setLoading(false);
    }
  }, [initialRequestId, selectedId, session.token]);

  const loadDetail = useCallback(
    async (reqId: string) => {
      if (!reqId) {
        setDetail(null);
        return;
      }
      setError(null);
      try {
        const [d, m, p] = await Promise.all([
          fetchRequestDetail(session.token, reqId),
          fetchRequestMessages(session.token, reqId).catch(() => []),
          fetchRequestPayments(session.token, reqId).catch(() => []),
        ]);
        setDetail(d);
        setMessages(m);
        setPayments(p);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar el detalle.');
      }
    },
    [session.token]
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    }
  }, [loadDetail, selectedId]);

  const handleAcceptOffer = async (offerId: string) => {
    if (!detail) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await acceptOffer(session.token, detail.request.id, offerId);
      setNotice('Oferta aceptada. Tu solicitud ha sido asignada.');
      await Promise.all([loadDetail(detail.request.id), loadList()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo aceptar la oferta.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      await cancelServiceRequest(session.token, detail.request.id, cancelReason || 'Cancelada por el cliente');
      setCancelReason('');
      setNotice('Solicitud cancelada.');
      await Promise.all([loadDetail(detail.request.id), loadList()]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cancelar.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !chatInput.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await sendRequestMessage(session.token, detail.request.id, chatInput.trim());
      setMessages((prev) => [...prev, sent]);
      setChatInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el mensaje.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !evidenceFile) return;
    setBusy(true);
    setError(null);
    try {
      await uploadRequestEvidence(
        session.token,
        detail.request.id,
        evidenceStage,
        evidenceFile,
        evidenceCaption
      );
      setEvidenceFile(null);
      setEvidenceCaption('');
      setNotice('Evidencia subida correctamente.');
      await loadDetail(detail.request.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error subiendo evidencia.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      await createReview(session.token, detail.request.id, {
        rating,
        comment: reviewComment.trim() || null,
      });
      setReviewComment('');
      setNotice('¡Gracias! Tu calificación fue registrada.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la reseña.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartPayment = async () => {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      const intent = await createPaymentIntent(session.token, detail.request.id);
      setLastIntent(intent);
      setNotice(intent.notice);
      await loadDetail(detail.request.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar el pago.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFavorite = async (collaboratorId: string) => {
    setBusy(true);
    setError(null);
    const isFav = favoriteIds.has(collaboratorId);
    try {
      if (isFav) {
        await removeFavoriteCollaborator(session.token, collaboratorId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(collaboratorId);
          return next;
        });
        setNotice('Experto eliminado de favoritos.');
      } else {
        await addFavoriteCollaborator(session.token, collaboratorId);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.add(collaboratorId);
          return next;
        });
        setNotice('Experto guardado en tus favoritos.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar favoritos.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleColabProfile = async (collaboratorId: string) => {
    if (previewColabId === collaboratorId) {
      setPreviewColabId('');
      return;
    }
    setPreviewColabId(collaboratorId);
    setPreviewReviews(null);
    setPreviewPortfolio([]);
    try {
      const [rev, port] = await Promise.all([
        fetchCollaboratorReviews(collaboratorId),
        fetchCollaboratorPortfolio(collaboratorId),
      ]);
      setPreviewReviews(rev);
      setPreviewPortfolio(port);
    } catch {
      // ignore preview error
    }
  };

  const handleSubmitInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoicePaymentId) return;
    setBusy(true);
    setError(null);
    try {
      await requestInvoice(session.token, {
        payment_id: invoicePaymentId,
        rfc,
        razon_social: razonSocial,
        regimen_fiscal: regimenFiscal,
        uso_cfdi: usoCfdi,
        codigo_postal: codigoPostal,
        email: invoiceEmail,
      });
      setShowInvoiceForm(false);
      setNotice('Solicitud de factura CFDI registrada (timbrado pendiente de PAC).');
      const updatedInvoices = await fetchMyInvoices(session.token).catch(() => invoices);
      setInvoices(updatedInvoices);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo solicitar la factura.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-5 pb-14 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-[#2a1b12]">Mis solicitudes</h2>
          <p className="text-xs text-[#5a3e2b]">
            Sigue el estado, acepta ofertas, chatea, sube evidencia y gestiona pagos.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/catalog')}
            className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer"
          >
            + Nueva
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] bg-white border border-[#d4b996] hover:bg-[#fdfaf5] cursor-pointer"
          >
            ← Inicio
          </button>
        </div>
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

      {loading ? (
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
          Cargando tus solicitudes...
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center space-y-3 border border-[#d4b996]/70 shadow-sm">
          <p className="text-sm font-bold text-[#2a1b12]">Aún no tienes solicitudes creadas.</p>
          <p className="text-xs text-[#5a3e2b]">
            Explora el catálogo, cotiza un servicio y crea tu primera solicitud Okupo.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/catalog')}
            className="px-4 py-2.5 rounded-xl bg-oku-terracotta hover:bg-oku-terracotta-dark text-white text-xs font-bold cursor-pointer"
          >
            Ir al catálogo y cotizador
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Request Selector List */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {requests.map((req) => {
              const meta = STATUS_META[req.status];
              const active = req.id === selectedId;
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setSelectedId(req.id)}
                  className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#fdfaf5] border-orange-400 shadow-md ring-1 ring-orange-300'
                      : 'bg-white border-gray-200 hover:border-[#d4b996]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#2a1b12] line-clamp-1">
                      {req.task_label}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${meta.classes}`}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500 mt-1 truncate">{req.address}</div>
                  <div className="flex items-center justify-between mt-1.5 text-[11px]">
                    <span className="font-extrabold text-oku-terracotta-dark">{money(req.quoted_price)}</span>
                    <span className="text-gray-400">
                      {new Date(req.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail Panel */}
          {detail && (
            <div className="space-y-4">
              {/* Summary */}
              <div className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#2a1b12]">
                      {detail.request.task_label}
                    </h3>
                    <p className="text-xs text-[#5a3e2b]">{detail.request.description}</p>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${STATUS_META[detail.request.status].classes}`}>
                    {STATUS_META[detail.request.status].label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#fdfaf5] p-3 rounded-2xl border border-[#e7d8c0]">
                  <div>
                    <span className="text-gray-500 block">Dirección</span>
                    <strong className="text-[#2a1b12]">{detail.request.address}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block">Monto cotizado</span>
                    <strong className="text-oku-brown">{money(detail.request.quoted_price)} MXN</strong>
                  </div>
                </div>

                {/* Offers */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <div className="text-xs font-extrabold text-[#2a1b12] uppercase tracking-wider">
                    Ofertas de colaboradores ({detail.offers.length})
                  </div>
                  {detail.offers.length === 0 ? (
                    <p className="text-xs text-gray-500">
                      Aún no hay ofertas. Cuando un colaborador verificado responda aparecerá aquí.
                    </p>
                  ) : (
                    detail.offers.map((offer) => (
                      <div
                        key={offer.id}
                        className="p-3 rounded-2xl bg-gray-50 border border-gray-200 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="text-xs">
                          <div className="font-bold text-gray-900">
                            {offer.collaborator_name || 'Colaborador verificado'} —{' '}
                            <span className="text-oku-terracotta-dark">{money(offer.proposed_price)}</span>
                          </div>
                          {offer.message && <div className="text-gray-600">{offer.message}</div>}
                          {offer.eta_minutes && (
                            <div className="text-[11px] text-gray-500">
                              Llegada estimada: {offer.eta_minutes} min
                            </div>
                          )}
                          <div className="mt-1 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleToggleColabProfile(offer.collaborator_id)}
                              className="text-[11px] font-bold text-orange-700 hover:underline cursor-pointer"
                            >
                              {previewColabId === offer.collaborator_id
                                ? 'Ocultar perfil y reseñas'
                                : 'Ver perfil, reseñas y portafolio'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleFavorite(offer.collaborator_id)}
                              className={`text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                favoriteIds.has(offer.collaborator_id)
                                  ? 'text-amber-600'
                                  : 'text-gray-500 hover:text-amber-600'
                              }`}
                            >
                              {favoriteIds.has(offer.collaborator_id)
                                ? '★ Favorito'
                                : '☆ Guardar favorito'}
                            </button>
                          </div>
                        </div>
                        {offer.status === 'pending' &&
                        (detail.request.status === 'pending' || detail.request.status === 'offered') ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAcceptOffer(offer.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark cursor-pointer disabled:opacity-50"
                          >
                            Aceptar oferta
                          </button>
                        ) : (
                          <span className="text-[11px] font-bold uppercase text-gray-500">
                            {offer.status}
                          </span>
                        )}
                        {previewColabId === offer.collaborator_id && (
                          <div className="w-full mt-2 pt-2 border-t border-gray-200 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#2a1b12]">Reputación</span>
                              <span className="text-amber-600 font-bold">
                                {previewReviews
                                  ? `${previewReviews.average_rating.toFixed(1)} ★ (${previewReviews.total_reviews})`
                                  : 'Sin reseñas aún'}
                              </span>
                            </div>
                            {previewPortfolio.length > 0 && (
                              <div className="grid grid-cols-3 gap-1.5">
                                {previewPortfolio.slice(0, 3).map((item) => (
                                  <img
                                    key={item.id}
                                    src={getPortfolioFileUrl(item.id)}
                                    alt={item.title}
                                    className="w-full aspect-square object-cover rounded-lg border border-gray-200"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Cancel control */}
                {detail.request.status !== 'completed' && detail.request.status !== 'cancelled' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-gray-100">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Motivo opcional para cancelar..."
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCancel}
                      className="px-3 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                    >
                      Cancelar solicitud
                    </button>
                  </div>
                )}
              </div>

              {/* Chat */}
              <div className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-3">
                <h4 className="text-sm font-extrabold text-[#2a1b12]">Chat de la solicitud</h4>
                <div className="max-h-56 overflow-y-auto space-y-2 bg-[#fdfaf5] p-3 rounded-2xl border border-[#e7d8c0]">
                  {messages.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-4">
                      Sin mensajes todavía. Escribe para coordinar con tu técnico.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_id === session.userId;
                      return (
                        <div
                          key={m.id}
                          className={`p-2.5 rounded-2xl text-xs max-w-[85%] ${
                            mine
                              ? 'ml-auto bg-oku-peach-soft border border-oku-peach text-oku-brown'
                              : 'mr-auto bg-white border border-gray-200 text-gray-800'
                          }`}
                        >
                          <div className="text-[10px] opacity-75 font-bold mb-0.5">
                            {mine ? 'Tú' : m.sender_name || 'Colaborador'}
                          </div>
                          <div>{m.body}</div>
                        </div>
                      );
                    })
                  )}
                </div>
                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Escribe un mensaje..."
                    className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || !chatInput.trim()}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#2a1b12] hover:bg-black cursor-pointer disabled:opacity-50"
                  >
                    Enviar
                  </button>
                </form>
              </div>

              {/* Evidence */}
              <div className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-3">
                <h4 className="text-sm font-extrabold text-[#2a1b12]">Evidencia fotográfica</h4>
                {detail.evidence.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {detail.evidence.map((ev) => (
                      <EvidenceThumb
                        key={ev.id}
                        token={session.token}
                        requestId={detail.request.id}
                        evidence={ev}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">Sin fotos de evidencia aún.</p>
                )}

                <form onSubmit={handleUploadEvidence} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-100">
                  <select
                    value={evidenceStage}
                    onChange={(e) => setEvidenceStage(e.target.value as EvidenceStage)}
                    className="px-2.5 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                  >
                    <option value="before">Antes</option>
                    <option value="during">Durante</option>
                    <option value="after">Después</option>
                  </select>
                  <input
                    type="text"
                    value={evidenceCaption}
                    onChange={(e) => setEvidenceCaption(e.target.value)}
                    placeholder="Nota breve"
                    className="px-2.5 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                    className="text-[11px] file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:bg-orange-100 file:text-orange-900 file:font-bold"
                  />
                  <button
                    type="submit"
                    disabled={busy || !evidenceFile}
                    className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-50"
                  >
                    Subir foto
                  </button>
                </form>
              </div>

              {/* Payments & Billing (Sandbox until Conekta keys in tareasHumanas) */}
              <div className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-extrabold text-[#2a1b12]">Pago y facturación</h4>
                    <p className="text-[11px] text-gray-500">
                      Split oficial calculado en servidor. Pasarela Conekta en modo sandbox hasta configurar llaves.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartPayment}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark cursor-pointer disabled:opacity-50"
                  >
                    Generar intención de pago
                  </button>
                </div>

                {lastIntent && (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    {lastIntent.notice}
                  </div>
                )}

                {payments.length > 0 && (
                  <div className="space-y-2">
                    {payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="p-3 rounded-2xl bg-[#fdfaf5] border border-[#e7d8c0] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-[#2a1b12]">
                            {money(pay.amount)} {pay.currency} ·{' '}
                            <span className="uppercase text-[10px] text-gray-600">{pay.provider}</span>
                          </div>
                          <div className="text-[11px] text-gray-500">
                            Neto colaborador: {money(pay.split.collaborator_net)} · Plataforma:{' '}
                            {money(pay.split.platform_fee)} · Ref: {pay.provider_ref || 'pendiente'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setInvoicePaymentId(pay.id);
                            setShowInvoiceForm(true);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#d4b996] text-[11px] font-bold text-[#2a1b12] cursor-pointer"
                        >
                          Solicitar factura
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {showInvoiceForm && (
                  <form onSubmit={handleSubmitInvoice} className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                    <input
                      type="text"
                      required
                      value={rfc}
                      onChange={(e) => setRfc(e.target.value)}
                      placeholder="RFC (12-13 chars)"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={razonSocial}
                      onChange={(e) => setRazonSocial(e.target.value)}
                      placeholder="Razón social"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={regimenFiscal}
                      onChange={(e) => setRegimenFiscal(e.target.value)}
                      placeholder="Régimen fiscal (ej: 612)"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={usoCfdi}
                      onChange={(e) => setUsoCfdi(e.target.value)}
                      placeholder="Uso CFDI (ej: G03)"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <input
                      type="text"
                      required
                      value={codigoPostal}
                      onChange={(e) => setCodigoPostal(e.target.value)}
                      placeholder="Código postal (5 dígitos)"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <input
                      type="email"
                      required
                      value={invoiceEmail}
                      onChange={(e) => setInvoiceEmail(e.target.value)}
                      placeholder="Correo de envío"
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    <div className="sm:col-span-2 flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setShowInvoiceForm(false)}
                        className="px-3 py-2 rounded-xl text-xs font-bold border border-gray-200 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#2a1b12] cursor-pointer disabled:opacity-50"
                      >
                        Enviar solicitud CFDI
                      </button>
                    </div>
                  </form>
                )}

                {invoices.length > 0 && (
                  <div className="pt-2 border-t border-gray-100 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Mis solicitudes de factura ({invoices.length})
                    </div>
                    {invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="truncate">
                          <strong className="text-[#2a1b12]">{inv.rfc}</strong> — {inv.razon_social}
                        </div>
                        <span className="font-bold uppercase text-amber-700 shrink-0">
                          {inv.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Review form (only when completed) */}
              {detail.request.status === 'completed' && (
                <form
                  onSubmit={handleCreateReview}
                  className="bg-white rounded-3xl p-5 shadow-md border border-oku-peach space-y-3"
                >
                  <h4 className="text-sm font-extrabold text-[#2a1b12]">Califica este servicio</h4>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className={`w-9 h-9 rounded-xl text-base font-bold border cursor-pointer ${
                          star <= rating
                            ? 'bg-amber-400 border-amber-500 text-white'
                            : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="¿Qué tal fue la atención y el trabajo?"
                    rows={2}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark cursor-pointer disabled:opacity-50"
                  >
                    Guardar calificación
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
