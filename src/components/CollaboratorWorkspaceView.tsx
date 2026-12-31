import React, { useCallback, useEffect, useState } from 'react';
import type {
  CollaboratorReviewsResponse,
  CollaboratorStatusResponse,
  EvidenceStage,
  OpenServiceRequestSummary,
  PortfolioItem,
  RequestMessage,
  ServiceRequest,
  ServiceStatus,
  UserSession,
} from '../types';
import {
  createClientReview,
  fetchCollaboratorPortfolio,
  fetchCollaboratorRequests,
  fetchCollaboratorReviews,
  fetchCollaboratorStatus,
  fetchOpenRequests,
  fetchRequestMessages,
  getPortfolioFileUrl,
  sendRequestMessage,
  submitOffer,
  updateServiceStatus,
  uploadPortfolioItem,
  uploadRequestEvidence,
} from '../services/api';

interface CollaboratorWorkspaceViewProps {
  session: UserSession;
  onBack: () => void;
  onNavigate: (path: string) => void;
}

type TabKey = 'open' | 'assigned' | 'portfolio' | 'reviews';

const CATEGORY_OPTIONS = [
  { key: 'all', label: 'Todas' },
  { key: 'locksmith', label: 'Cerrajería' },
  { key: 'plumbing', label: 'Plomería' },
  { key: 'electricity', label: 'Electricidad' },
  { key: 'cleaning', label: 'Limpieza' },
  { key: 'carpentry', label: 'Carpintería' },
  { key: 'masonry', label: 'Albañilería' },
  { key: 'blacksmithing', label: 'Herrería' },
  { key: 'freight', label: 'Fletes' },
  { key: 'installations', label: 'Instalaciones' },
  { key: 'automotive', label: 'Autos' },
  { key: 'gardening', label: 'Jardinería' },
];

const STATUS_META: Record<ServiceStatus, { label: string; classes: string }> = {
  pending: { label: 'Pendiente', classes: 'bg-amber-100 text-amber-800 border-amber-200' },
  offered: { label: 'Con ofertas', classes: 'bg-sky-100 text-sky-800 border-sky-200' },
  assigned: { label: 'Asignada', classes: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  en_route: { label: 'En camino', classes: 'bg-purple-100 text-purple-800 border-purple-200' },
  in_progress: { label: 'En proceso', classes: 'bg-orange-100 text-orange-800 border-orange-200' },
  completed: { label: 'Finalizada', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  cancelled: { label: 'Cancelada', classes: 'bg-rose-100 text-rose-800 border-rose-200' },
};

const NEXT_ACTIONS: Partial<Record<ServiceStatus, { status: ServiceStatus; label: string }[]>> = {
  assigned: [
    { status: 'en_route', label: 'Marcar en camino' },
    { status: 'in_progress', label: 'Iniciar trabajo' },
  ],
  en_route: [{ status: 'in_progress', label: 'Iniciar trabajo' }],
  in_progress: [{ status: 'completed', label: 'Finalizar servicio' }],
};

const money = (value: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);

export const CollaboratorWorkspaceView: React.FC<CollaboratorWorkspaceViewProps> = ({
  session,
  onBack,
  onNavigate,
}) => {
  const [tab, setTab] = useState<TabKey>('open');
  const [statusInfo, setStatusInfo] = useState<CollaboratorStatusResponse | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [openRequests, setOpenRequests] = useState<OpenServiceRequestSummary[]>([]);
  const [assignedRequests, setAssignedRequests] = useState<ServiceRequest[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviewsData, setReviewsData] = useState<CollaboratorReviewsResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Offer form state
  const [offeringReq, setOfferingReq] = useState<OpenServiceRequestSummary | null>(null);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerEta, setOfferEta] = useState('45');
  const [offerMessage, setOfferMessage] = useState('');

  // Active assigned job panel (chat + evidence)
  const [activeJobId, setActiveJobId] = useState('');
  const [messages, setMessages] = useState<RequestMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [evidenceStage, setEvidenceStage] = useState<EvidenceStage>('before');
  const [evidenceCaption, setEvidenceCaption] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);

  // Portfolio upload state
  const [portTitle, setPortTitle] = useState('');
  const [portCategory, setPortCategory] = useState('locksmith');
  const [portDesc, setPortDesc] = useState('');
  const [portFile, setPortFile] = useState<File | null>(null);

  // Client review form state (para trabajos completados)
  const [reviewingClientJobId, setReviewingClientJobId] = useState('');
  const [clientRating, setClientRating] = useState(5);
  const [clientComment, setClientComment] = useState('');
  const [reviewedClientJobIds, setReviewedClientJobIds] = useState<Record<string, boolean>>({});

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const colabStatus = await fetchCollaboratorStatus(session.token);
      setStatusInfo(colabStatus);

      const [openList, assignedList] = await Promise.all([
        fetchOpenRequests(session.token, categoryFilter).catch(() => []),
        colabStatus ? fetchCollaboratorRequests(session.token).catch(() => []) : Promise.resolve([]),
      ]);
      setOpenRequests(openList);
      setAssignedRequests(assignedList);

      if (colabStatus) {
        const [portList, revData] = await Promise.all([
          fetchCollaboratorPortfolio(colabStatus.collaborator.id).catch(() => []),
          fetchCollaboratorReviews(colabStatus.collaborator.id).catch(() => null),
        ]);
        setPortfolio(portList);
        setReviewsData(revData);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el panel de colaborador.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, session.token]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const loadJobMessages = useCallback(
    async (reqId: string) => {
      if (!reqId) {
        setMessages([]);
        return;
      }
      try {
        const list = await fetchRequestMessages(session.token, reqId);
        setMessages(list);
      } catch {
        setMessages([]);
      }
    },
    [session.token]
  );

  useEffect(() => {
    if (activeJobId) {
      loadJobMessages(activeJobId);
    }
  }, [activeJobId, loadJobMessages]);

  const handleOpenOffer = (req: OpenServiceRequestSummary) => {
    setOfferingReq(req);
    setOfferPrice(String(req.quoted_price));
    setOfferEta('45');
    setOfferMessage('');
    setNotice(null);
    setError(null);
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offeringReq) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await submitOffer(session.token, offeringReq.id, {
        proposed_price: Number(offerPrice),
        eta_minutes: offerEta ? Number(offerEta) : null,
        message: offerMessage.trim() || null,
      });
      setNotice(`Oferta enviada para "${offeringReq.task_label}".`);
      setOfferingReq(null);
      await loadWorkspace();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar la oferta.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceStatus = async (reqId: string, nextStatus: ServiceStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await updateServiceStatus(session.token, reqId, nextStatus);
      setNotice(`Estado actualizado a "${STATUS_META[nextStatus].label}".`);
      await loadWorkspace();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJobId || !chatInput.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const sent = await sendRequestMessage(session.token, activeJobId, chatInput.trim());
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
    if (!activeJobId || !evidenceFile) return;
    setBusy(true);
    setError(null);
    try {
      await uploadRequestEvidence(
        session.token,
        activeJobId,
        evidenceStage,
        evidenceFile,
        evidenceCaption
      );
      setEvidenceFile(null);
      setEvidenceCaption('');
      setNotice('Evidencia subida correctamente.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la evidencia.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portFile) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await uploadPortfolioItem(session.token, portTitle, portCategory, portFile, portDesc);
      setPortTitle('');
      setPortDesc('');
      setPortFile(null);
      setNotice('Trabajo agregado a tu portafolio.');
      await loadWorkspace();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo subir al portafolio.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitClientReview = async (e: React.FormEvent, requestId: string) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createClientReview(session.token, requestId, {
        rating: clientRating,
        comment: clientComment.trim() || null,
      });
      setReviewedClientJobIds((prev) => ({ ...prev, [requestId]: true }));
      setReviewingClientJobId('');
      setClientRating(5);
      setClientComment('');
      setNotice('Calificación enviada al cliente. ¡Gracias!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo calificar al cliente.';
      if (msg.toLowerCase().includes('ya') && msg.toLowerCase().includes('calific')) {
        setReviewedClientJobIds((prev) => ({ ...prev, [requestId]: true }));
        setReviewingClientJobId('');
      }
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const isVerified = statusInfo?.collaborator.state === 'Verified' || session.rol === 'Admin';
  const activeJob = assignedRequests.find((r) => r.id === activeJobId) || null;

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-5 pb-14 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-[#2a1b12]">Panel de Colaborador</h2>
          <p className="text-xs text-[#5a3e2b]">
            Solicitudes abiertas, ofertas, trabajos asignados, portafolio y reseñas.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] bg-white border border-[#d4b996] hover:bg-[#fdfaf5] cursor-pointer shrink-0"
        >
          ← Inicio
        </button>
      </div>

      {!loading && !isVerified && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            Tu cuenta de colaborador aún no está verificada. Completa tu onboarding para enviar ofertas.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('/collaborator/onboarding')}
            className="px-3 py-1.5 rounded-xl bg-amber-600 text-white font-bold cursor-pointer"
          >
            Ir a onboarding
          </button>
        </div>
      )}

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

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { key: 'open' as const, label: `Abiertas (${openRequests.length})` },
          { key: 'assigned' as const, label: `Mis trabajos (${assignedRequests.length})` },
          { key: 'portfolio' as const, label: `Portafolio (${portfolio.length})` },
          {
            key: 'reviews' as const,
            label: `Reseñas${reviewsData ? ` (${reviewsData.total_reviews})` : ''}`,
          },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-3.5 py-2 rounded-full text-xs font-bold shrink-0 cursor-pointer transition-colors ${
              tab === item.key
                ? 'bg-[#2a1b12] text-[#fdfaf5]'
                : 'bg-white text-[#4a2f1e] border border-[#d4b996] hover:bg-[#fdfaf5]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
          Cargando panel...
        </div>
      ) : tab === 'open' ? (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategoryFilter(cat.key)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer border ${
                  categoryFilter === cat.key
                    ? 'bg-oku-terracotta text-white border-oku-terracotta'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {offeringReq && (
            <form
              onSubmit={handleSubmitOffer}
              className="bg-[#fdfaf5] rounded-3xl p-5 shadow-md border-2 border-orange-300 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-orange-700">Enviar oferta</div>
                  <h3 className="text-base font-extrabold text-[#2a1b12]">{offeringReq.task_label}</h3>
                  <p className="text-[11px] text-[#5a3e2b]">
                    Cotización base: {money(offeringReq.quoted_price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOfferingReq(null)}
                  className="text-xs font-bold text-gray-500 cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-[#2a1b12]">
                  Precio propuesto (MXN)
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs"
                  />
                </label>
                <label className="text-xs font-semibold text-[#2a1b12]">
                  ETA llegada (minutos)
                  <input
                    type="number"
                    min={5}
                    max={10080}
                    value={offerEta}
                    onChange={(e) => setOfferEta(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs"
                  />
                </label>
              </div>
              <textarea
                rows={2}
                value={offerMessage}
                onChange={(e) => setOfferMessage(e.target.value)}
                placeholder="Mensaje para el cliente (disponibilidad, garantía, etc.)"
                className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-50"
              >
                Confirmar oferta
              </button>
            </form>
          )}

          {openRequests.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs text-gray-500 border border-gray-100">
              No hay solicitudes abiertas en esta categoría por el momento.
            </div>
          ) : (
            openRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-2xl p-4 shadow-xs border border-[#d4b996]/60 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-[#2a1b12] flex items-center gap-2">
                      <span>{req.task_label}</span>
                      {req.force_urgent && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                          URGENTE
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#5a3e2b] mt-0.5">{req.description}</div>
                    <div className="text-[11px] text-gray-500 mt-1">📍 {req.zone_summary}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-oku-terracotta-dark">
                      {money(req.quoted_price)}
                    </div>
                    <button
                      type="button"
                      disabled={!isVerified}
                      onClick={() => handleOpenOffer(req)}
                      className="mt-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-40"
                    >
                      Ofertar
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'assigned' ? (
        <div className="space-y-3">
          {assignedRequests.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs text-gray-500 border border-gray-100">
              Aún no tienes trabajos asignados. Envía ofertas desde la pestaña Abiertas.
            </div>
          ) : (
            assignedRequests.map((req) => {
              const meta = STATUS_META[req.status];
              const nextActions = NEXT_ACTIONS[req.status] || [];
              const expanded = activeJobId === req.id;
              return (
                <div
                  key={req.id}
                  className="bg-white rounded-3xl p-4 shadow-sm border border-[#d4b996]/70 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-[#2a1b12]">{req.task_label}</div>
                      <div className="text-xs text-[#5a3e2b]">{req.description}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {req.address} · <strong>{money(req.quoted_price)}</strong>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${meta.classes}`}>
                      {meta.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {nextActions.map((act) => (
                      <button
                        key={act.status}
                        type="button"
                        disabled={busy}
                        onClick={() => handleAdvanceStatus(req.id, act.status)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark cursor-pointer disabled:opacity-50"
                      >
                        {act.label}
                      </button>
                    ))}
                    {req.status === 'completed' && !reviewedClientJobIds[req.id] && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewingClientJobId(reviewingClientJobId === req.id ? '' : req.id);
                          setClientRating(5);
                          setClientComment('');
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 hover:bg-amber-200 cursor-pointer"
                      >
                        {reviewingClientJobId === req.id ? 'Cancelar calificación' : '★ Calificar cliente'}
                      </button>
                    )}
                    {req.status === 'completed' && reviewedClientJobIds[req.id] && (
                      <span className="px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200">
                        ✓ Cliente calificado
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveJobId(expanded ? '' : req.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#2a1b12] bg-[#fdfaf5] border border-[#d4b996] cursor-pointer"
                    >
                      {expanded ? 'Ocultar chat y evidencia' : 'Chat y evidencia'}
                    </button>
                  </div>

                  {req.status === 'completed' && reviewingClientJobId === req.id && (
                    <form
                      onSubmit={(e) => handleSubmitClientReview(e, req.id)}
                      className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-950">¿Cómo fue el trato con el cliente?</span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setClientRating(star)}
                              aria-label={`${star} estrellas`}
                              className={`text-lg leading-none cursor-pointer transition-transform hover:scale-110 ${
                                star <= clientRating ? 'text-amber-500' : 'text-gray-300'
                              }`}
                            >
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={clientComment}
                        onChange={(e) => setClientComment(e.target.value)}
                        placeholder="Comentario breve (opcional): puntualidad, acceso al lugar, claridad..."
                        className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                      >
                        Enviar calificación ({clientRating} ★)
                      </button>
                    </form>
                  )}

                  {expanded && activeJob && (
                    <div className="space-y-3 pt-2 border-t border-gray-100">
                      <div className="max-h-48 overflow-y-auto space-y-1.5 bg-[#fdfaf5] p-3 rounded-2xl border border-[#e7d8c0]">
                        {messages.length === 0 ? (
                          <p className="text-xs text-gray-500 text-center py-2">Sin mensajes todavía.</p>
                        ) : (
                          messages.map((m) => {
                            const mine = m.sender_id === session.userId;
                            return (
                              <div
                                key={m.id}
                                className={`p-2 rounded-xl text-xs max-w-[85%] ${
                                  mine
                                    ? 'ml-auto bg-[#2a1b12] text-white'
                                    : 'mr-auto bg-white border border-gray-200 text-gray-800'
                                }`}
                              >
                                <div className="text-[10px] opacity-75 font-bold">
                                  {mine ? 'Tú' : m.sender_name || 'Cliente'}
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
                          placeholder="Mensaje al cliente..."
                          className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={busy || !chatInput.trim()}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#2a1b12] cursor-pointer disabled:opacity-50"
                        >
                          Enviar
                        </button>
                      </form>

                      <form onSubmit={handleUploadEvidence} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-100">
                        <select
                          value={evidenceStage}
                          onChange={(e) => setEvidenceStage(e.target.value as EvidenceStage)}
                          className="px-2 py-2 rounded-xl border border-gray-200 text-xs bg-white"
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
                          className="px-2 py-2 rounded-xl border border-gray-200 text-xs"
                        />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                          className="text-[11px] file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:bg-orange-100 file:text-orange-900 file:font-bold"
                        />
                        <button
                          type="submit"
                          disabled={busy || !evidenceFile}
                          className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 cursor-pointer disabled:opacity-50"
                        >
                          Subir foto
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : tab === 'portfolio' ? (
        <div className="space-y-4">
          {statusInfo && (
            <form
              onSubmit={handleUploadPortfolio}
              className="bg-white rounded-3xl p-5 shadow-sm border border-[#d4b996]/70 space-y-2.5"
            >
              <h3 className="text-sm font-extrabold text-[#2a1b12]">Agregar trabajo al portafolio</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  value={portTitle}
                  onChange={(e) => setPortTitle(e.target.value)}
                  placeholder="Título del trabajo"
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                />
                <select
                  value={portCategory}
                  onChange={(e) => setPortCategory(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                >
                  {CATEGORY_OPTIONS.filter((c) => c.key !== 'all').map((cat) => (
                    <option key={cat.key} value={cat.key}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={portDesc}
                onChange={(e) => setPortDesc(e.target.value)}
                placeholder="Descripción breve (opcional)"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  required
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setPortFile(e.target.files?.[0] || null)}
                  className="flex-1 text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-orange-100 file:text-orange-900 file:font-bold"
                />
                <button
                  type="submit"
                  disabled={busy || !portFile}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 cursor-pointer disabled:opacity-50"
                >
                  Publicar foto
                </button>
              </div>
            </form>
          )}

          {portfolio.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs text-gray-500 border border-gray-100">
              Aún no tienes fotos en tu portafolio.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {portfolio.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl overflow-hidden border border-[#d4b996]/70 shadow-xs"
                >
                  <img
                    src={getPortfolioFileUrl(item.id)}
                    alt={item.title}
                    className="w-full aspect-square object-cover bg-gray-100"
                  />
                  <div className="p-2.5 text-xs">
                    <div className="font-bold text-[#2a1b12] truncate">{item.title}</div>
                    {item.description && (
                      <div className="text-[11px] text-gray-500 line-clamp-2">{item.description}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {reviewsData && (
            <div className="bg-white rounded-3xl p-5 border border-[#d4b996]/70 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase text-[#7a5d47]">Calificación promedio</div>
                <div className="text-3xl font-extrabold text-[#2a1b12]">
                  {reviewsData.average_rating.toFixed(1)} <span className="text-amber-500">★</span>
                </div>
              </div>
              <div className="text-xs text-[#5a3e2b] font-semibold">
                {reviewsData.total_reviews}{' '}
                {reviewsData.total_reviews === 1 ? 'reseña' : 'reseñas'}
              </div>
            </div>
          )}

          {!reviewsData || reviewsData.reviews.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs text-gray-500 border border-gray-100">
              Aún no tienes calificaciones de clientes.
            </div>
          ) : (
            reviewsData.reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white rounded-2xl p-4 border border-[#d4b996]/60 space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <strong className="text-[#2a1b12]">{rev.client_name || 'Cliente'}</strong>
                  <span className="text-amber-500 font-bold">{'★'.repeat(rev.rating)}</span>
                </div>
                {rev.comment && <p className="text-xs text-gray-600">{rev.comment}</p>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
