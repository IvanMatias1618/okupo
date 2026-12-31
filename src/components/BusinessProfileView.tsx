import React, { useCallback, useEffect, useState } from 'react';
import type {
  Bussines,
  CollaboratorReviewsResponse,
  PortfolioItem,
  PublicBusinessProfile,
  UserSession,
} from '../types';
import {
  addFavoriteCollaborator,
  fetchCollaboratorPortfolio,
  fetchCollaboratorReviews,
  fetchMyBusinesses,
  fetchMyFavorites,
  fetchPublicBusinessProfile,
  getPortfolioFileUrl,
  removeFavoriteCollaborator,
  resolveApiMediaUrl,
  toggleReviewHelpful,
} from '../services/api';
import { LocationPickerMap } from './LocationPickerMap';

interface BusinessProfileViewProps {
  session: UserSession | null;
  /** Si se pasa, carga el perfil público de ese negocio; si no, carga "Tu negocio" */
  businessId?: string;
  /** Activo cuando se muestra como /dashboard del colaborador */
  isDashboardMode?: boolean;
  onLogout?: () => void;
  onNavigate: (path: string) => void;
  onBack: () => void;
}

const DAY_LABELS: Record<string, string> = {
  mon: 'Lunes',
  tue: 'Martes',
  wed: 'Miércoles',
  thu: 'Jueves',
  fri: 'Viernes',
  sat: 'Sábado',
  sun: 'Domingo',
};

const TRANSPORT_LABELS: Record<string, string> = {
  Walking: 'A pie',
  Bicycle: 'Bicicleta',
  Motorcycle: 'Motocicleta',
  Car: 'Automóvil',
  Van: 'Camioneta / Van',
  Truck: 'Camión / Flete',
  PublicTransit: 'Transporte público',
  None: 'Sin vehículo / remoto',
};

const CATEGORY_LABELS: Record<string, string> = {
  Locksmith: 'Cerrajería',
  Plumbing: 'Plomería',
  Electricity: 'Electricidad',
  Cleaning: 'Limpieza General',
  FurnitureCleaning: 'Limpieza de Muebles',
  Assembly: 'Armado',
  Carpentry: 'Carpintería',
  Masonry: 'Albañilería',
  Painting: 'Pintura',
  Blacksmithing: 'Herrería',
  Freight: 'Fletes',
  Installations: 'Instalaciones',
  Automotive: 'Autos',
  Gardening: 'Jardinería',
  General: 'General',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const BusinessProfileView: React.FC<BusinessProfileViewProps> = ({
  session,
  businessId,
  isDashboardMode = false,
  onLogout,
  onNavigate,
  onBack,
}) => {
  const [myBusinesses, setMyBusinesses] = useState<Bussines[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(businessId || '');
  const [profile, setProfile] = useState<PublicBusinessProfile | null>(null);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviews, setReviews] = useState<CollaboratorReviewsResponse | null>(null);
  const [showAllPortfolio, setShowAllPortfolio] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [ownerAvatarBroken, setOwnerAvatarBroken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOwnerBusinesses = useCallback(async () => {
    if (!session || businessId) return;
    try {
      const list = await fetchMyBusinesses(session.token);
      setMyBusinesses(list);
      if (list.length > 0 && !selectedBusinessId) {
        setSelectedBusinessId(list[0].id);
      } else if (list.length === 0) {
        setLoading(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus negocios.');
      setLoading(false);
    }
  }, [businessId, selectedBusinessId, session]);

  useEffect(() => {
    if (businessId) {
      setSelectedBusinessId(businessId);
    } else {
      loadOwnerBusinesses();
    }
  }, [businessId, loadOwnerBusinesses]);

  const loadProfile = useCallback(
    async (id: string) => {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        const p = await fetchPublicBusinessProfile(id);
        setProfile(p);
        const [port, rev, favs] = await Promise.all([
          fetchCollaboratorPortfolio(p.collaborator_id).catch(() => []),
          fetchCollaboratorReviews(p.collaborator_id).catch(() => null),
          session ? fetchMyFavorites(session.token).catch(() => []) : Promise.resolve([]),
        ]);
        setPortfolio(port);
        setReviews(rev);
        setIsFavorite(favs.some((f) => f.collaborator_id === p.collaborator_id));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'No se pudo cargar el perfil del negocio.');
      } finally {
        setLoading(false);
      }
    },
    [session]
  );

  useEffect(() => {
    if (selectedBusinessId) {
      loadProfile(selectedBusinessId);
    }
  }, [loadProfile, selectedBusinessId]);

  const isOwner = Boolean(session && profile && session.userId === profile.owner_user_id);

  const handleToggleFavorite = async () => {
    if (!profile) return;
    if (!session) {
      onNavigate(`/login?proximo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    try {
      if (isFavorite) {
        await removeFavoriteCollaborator(session.token, profile.collaborator_id);
        setIsFavorite(false);
      } else {
        await addFavoriteCollaborator(session.token, profile.collaborator_id);
        setIsFavorite(true);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar favoritos.');
    }
  };

  const handleShare = async () => {
    if (!profile) return;
    const url = `${window.location.origin}/business/${profile.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Fallback silencioso
    }
  };

  const handleToggleHelpful = async (reviewId: string) => {
    if (!session) {
      onNavigate(`/login?proximo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    try {
      const res = await toggleReviewHelpful(session.token, reviewId);
      setReviews((prev) =>
        prev
          ? {
              ...prev,
              reviews: prev.reviews.map((r) =>
                r.id === reviewId ? { ...r, helpful_count: res.helpful_count } : r
              ),
            }
          : prev
      );
    } catch {
      // silencioso
    }
  };

  const categoryLabel = profile
    ? CATEGORY_LABELS[String(profile.category)] || String(profile.category)
    : '';
  const firstName = profile?.owner_name?.trim().split(/\s+/)[0] || profile?.name || 'el experto';
  const transportLabel =
    (profile?.transport_type && TRANSPORT_LABELS[profile.transport_type]) || profile?.transport;
  const ownerAvatarSrc = resolveApiMediaUrl(profile?.owner_avatar_url);
  const memberYear = profile?.member_since ? new Date(profile.member_since).getFullYear() : null;
  const yearsOnOkupo = memberYear ? Math.max(0, new Date().getFullYear() - memberYear) : null;
  const responseLabel =
    profile?.avg_response_minutes !== null && profile?.avg_response_minutes !== undefined
      ? profile.avg_response_minutes < 60
        ? `~${profile.avg_response_minutes} min`
        : `~${Math.round(profile.avg_response_minutes / 60)} h`
      : null;

  return (
    <div className="w-full max-w-md sm:max-w-lg mx-auto pb-24 animate-fade-in">
      <div className="bg-[#FDF8F2] sm:rounded-[34px] sm:shadow-xl sm:border sm:border-[#EFE3D5] overflow-hidden min-h-[calc(100vh-5rem)]">
        {/* Top Orange Header con iconos de herramienta sutiles */}
        <div className="relative h-36 bg-gradient-to-br from-[#DC4F1E] via-[#EC662C] to-[#F5853F] px-4 pt-4 overflow-hidden">
          <svg
            viewBox="0 0 400 150"
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            preserveAspectRatio="none"
          >
            <circle cx="330" cy="40" r="65" fill="#FFB07A" />
            <path d="M0,110 C120,70 250,145 400,90 L400,150 L0,150 Z" fill="#FFF3EA" opacity="0.4" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            {isDashboardMode ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                aria-label="Okupo"
                className="cursor-pointer"
              >
                <img
                  src="/static/logo_okupo_blanco.svg"
                  alt="Okupo"
                  className="h-8 w-auto object-contain"
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={onBack}
                aria-label="Volver"
                className="w-10 h-10 rounded-full bg-white/95 text-[#2B201A] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
            )}

            <div className="flex items-center gap-2">
              {profile && (
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Compartir perfil"
                  title={copiedShare ? 'Enlace copiado' : 'Compartir enlace'}
                  className="w-10 h-10 rounded-full bg-white/95 text-[#2B201A] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer text-xs font-bold"
                >
                  {copiedShare ? (
                    '✓'
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="18" cy="5" r="3" />
                      <circle cx="6" cy="12" r="3" />
                      <circle cx="18" cy="19" r="3" />
                      <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
                      <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
                    </svg>
                  )}
                </button>
              )}
              {isOwner && isDashboardMode && onLogout ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 h-10 rounded-full bg-white/95 text-rose-700 text-xs font-extrabold shadow-sm hover:bg-white cursor-pointer"
                >
                  Salir
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  aria-label="Guardar en favoritos"
                  className={`w-10 h-10 rounded-full bg-white/95 flex items-center justify-center shadow-sm hover:bg-white cursor-pointer ${
                    isFavorite ? 'text-rose-500' : 'text-[#2B201A]'
                  }`}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="relative -mt-10 bg-[#FDF8F2] rounded-t-[30px] px-4 sm:px-5 pt-5 pb-6 space-y-4">
          {/* Multi-negocio selector (futuro 1..N) */}
          {!businessId && myBusinesses.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {myBusinesses.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBusinessId(b.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                    selectedBusinessId === b.id
                      ? 'bg-[#E85D26] text-white border-[#E85D26]'
                      : 'bg-[#FFFDFB] text-[#5C4E43] border-[#EFE3D5]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              ✕ {error}
            </div>
          )}

          {loading ? (
            <div className="bg-[#FFFDFB] rounded-2xl p-8 text-center text-sm text-[#6B5B4E] border border-[#EFE3D5]">
              Cargando perfil de negocio...
            </div>
          ) : !profile ? (
            <div className="bg-[#FFFDFB] rounded-2xl p-8 text-center space-y-3 border border-[#EFE3D5]">
              <p className="text-sm font-bold text-[#1E1916]">
                Aún no encontramos un negocio registrado.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/collaborator/onboarding')}
                className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#E85D26] cursor-pointer"
              >
                Configurar negocio
              </button>
            </div>
          ) : (
            <>
              {/* Identidad: Avatar circular con pin + nombre + verificación azul */}
              <div className="flex items-start gap-3.5 -mt-12">
                <div className="relative shrink-0">
                  <div className="rounded-full p-1 bg-[#FDF8F2] shadow-md">
                    {ownerAvatarSrc && !ownerAvatarBroken ? (
                      <img
                        src={ownerAvatarSrc}
                        alt={profile.owner_name}
                        onError={() => setOwnerAvatarBroken(true)}
                        className="w-20 h-20 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#2B4C7E] to-[#1D3557] text-white text-2xl font-black flex items-center justify-center">
                        {getInitials(profile.name)}
                      </div>
                    )}
                  </div>
                  <span className="absolute bottom-1 right-0 w-7 h-7 rounded-full bg-[#E85D26] text-white flex items-center justify-center text-xs shadow-sm border-2 border-[#FDF8F2]">
                    📍
                  </span>
                </div>

                <div className="pt-9 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-[22px] font-extrabold text-[#1E1916] leading-tight truncate">
                      {profile.name}
                    </h1>
                    {profile.is_verified && (
                      <span
                        title="Negocio verificado"
                        className="w-5 h-5 rounded-full bg-[#2F80ED] text-white inline-flex items-center justify-center text-[11px] shrink-0"
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#5C4E43] mt-0.5 truncate">
                    <span className="text-[#E85D26]">📍</span> {categoryLabel}
                    {profile.coverage ? ` · ${profile.coverage}` : ''}
                  </div>
                  <div className="text-[11px] text-[#7A6B5F] truncate">
                    {memberYear ? `Miembro desde ${memberYear} · ` : ''}
                    {profile.owner_name}
                  </div>
                </div>
              </div>

              {/* Badges reales */}
              <div className="flex flex-wrap gap-2">
                {profile.is_verified && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-[#E85D26]">🛡</span> Verificado
                  </span>
                )}
                {profile.accepts_invoicing && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-[#E85D26]">🧾</span> Factura disponible
                  </span>
                )}
                {responseLabel && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-emerald-600">●</span> Responde en {responseLabel}
                  </span>
                )}
                {profile.schedule_config?.accepts_urgent_24_7 && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-[#E85D26]">⚡</span> Urgencias 24/7
                  </span>
                )}
                {profile.exclude_unsafe_zones && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-emerald-600">●</span> Zonas seguras
                  </span>
                )}
              </div>

              {/* 3 Métricas reales */}
              <div className="grid grid-cols-3 bg-[#FFFDFB] rounded-2xl border border-[#EFE3D5] shadow-xs divide-x divide-[#EFE3D5] py-3">
                <div className="flex flex-col items-center justify-center px-1">
                  <div className="text-lg font-extrabold text-[#1E1916] leading-tight">
                    <span className="text-[#E85D26] mr-0.5">★</span>
                    {profile.total_reviews > 0 ? profile.average_rating.toFixed(1) : '—'}
                  </div>
                  <span className="text-[10px] text-[#6B5B4E] text-center">
                    calificación ({profile.total_reviews})
                  </span>
                </div>
                <div className="flex flex-col items-center justify-center px-1">
                  <div className="text-lg font-extrabold text-[#1E1916] leading-tight">
                    {profile.completed_jobs_count}
                  </div>
                  <span className="text-[10px] text-[#6B5B4E] text-center">trabajos</span>
                </div>
                <div className="flex flex-col items-center justify-center px-1">
                  <div className="text-lg font-extrabold text-[#1E1916] leading-tight">
                    {yearsOnOkupo !== null && yearsOnOkupo > 0
                      ? `${yearsOnOkupo} ${yearsOnOkupo === 1 ? 'año' : 'años'}`
                      : memberYear || '—'}
                  </div>
                  <span className="text-[10px] text-[#6B5B4E] text-center">
                    {yearsOnOkupo !== null && yearsOnOkupo > 0 ? 'en Okupo' : 'desde'}
                  </span>
                </div>
              </div>

              {/* CTA principal según rol */}
              <div className="flex gap-2">
                {isOwner ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('/collaborator')}
                      className="flex-1 py-3 px-4 rounded-2xl text-sm font-extrabold text-white bg-gradient-to-r from-[#E85D26] to-[#F47B38] hover:brightness-105 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>🔧</span>
                      <span>Mis trabajos y ofertas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('/collaborator/onboarding')}
                      title="Editar negocio y horario"
                      className="w-12 rounded-2xl bg-[#FFFDFB] border border-[#EFE3D5] text-[#2B201A] flex items-center justify-center shadow-xs hover:bg-[#F6EDE3] cursor-pointer"
                    >
                      ✎
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/catalog?category=${encodeURIComponent(String(profile.category).toLowerCase())}`)
                      }
                      className="flex-1 py-3 px-4 rounded-2xl text-sm font-extrabold text-white bg-gradient-to-r from-[#E85D26] to-[#F47B38] hover:brightness-105 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>🔧</span>
                      <span>Solicitar servicio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('/requests')}
                      title="Ver mis solicitudes / mensajes"
                      className="w-12 rounded-2xl bg-[#FFFDFB] border border-[#EFE3D5] text-[#E85D26] flex items-center justify-center shadow-xs hover:bg-[#FDEEE5] cursor-pointer"
                    >
                      💬
                    </button>
                  </>
                )}
              </div>

              {/* Línea de horario resumido */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C4E43] px-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  {responseLabel
                    ? `Suele responder en ${responseLabel}`
                    : profile.is_verified
                    ? 'Activo en Okupo'
                    : 'En revisión'}
                </span>
                <span className="truncate max-w-[230px]">
                  🕒 {profile.schedule || 'Horario por definir'}
                </span>
              </div>

              {/* Especialidades / etiquetas */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#1E1916]">Especialidades</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    {categoryLabel}
                  </span>
                  {transportLabel && (
                    <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FFFDFB] text-[#3B2E25] border border-[#EFE3D5]">
                      🚚 {transportLabel}
                    </span>
                  )}
                  {profile.accepts_invoicing && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-[#E85D26]">🧾</span> Factura disponible
                  </span>
                )}
                {responseLabel && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
                    <span className="text-emerald-600">●</span> Responde en {responseLabel}
                  </span>
                )}
                {profile.schedule_config?.accepts_urgent_24_7 && (
                    <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FDEEE5] text-[#B84718] border border-[#F5D6C3]">
                      ⚡ Urgencias 24/7
                    </span>
                  )}
                </div>
              </div>

              {/* Tarjeta Sobre el negocio */}
              <div className="bg-[#FFFDFB] rounded-2xl border border-[#EFE3D5] overflow-hidden shadow-2xs">
                <div className="p-4 space-y-1.5">
                  <h3 className="text-sm font-extrabold text-[#1E1916]">Sobre {firstName}</h3>
                  <p className="text-xs text-[#5C4E43] leading-relaxed">
                    {profile.bio ||
                      profile.inventory ||
                      `Especialista en ${categoryLabel.toLowerCase()} listo para atender tus solicitudes con precio transparente en Okupo.`}
                  </p>
                </div>
                <div className="grid grid-cols-2 border-t border-[#EFE3D5] divide-x divide-[#EFE3D5] bg-[#FCF7F1] text-[11px] font-semibold text-[#3B2E25]">
                  <div className="px-3 py-2.5 flex items-center gap-1.5">
                    <span className="text-[#E85D26]">🛡</span>
                    <span>{profile.is_verified ? 'Perfil verificado' : 'En verificación'}</span>
                  </div>
                  <div className="px-3 py-2.5 flex items-center gap-1.5 truncate">
                    <span className="text-[#E85D26]">📍</span>
                    <span className="truncate">{profile.coverage || 'Zona por definir'}</span>
                  </div>
                </div>
              </div>

              {/* Portafolio (carrusel horizontal o grid expandido) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#1E1916]">Portafolio</h2>
                  <button
                    type="button"
                    onClick={() =>
                      portfolio.length > 0
                        ? setShowAllPortfolio((v) => !v)
                        : isOwner
                        ? onNavigate('/collaborator')
                        : undefined
                    }
                    className="text-xs font-bold text-[#E85D26] hover:underline cursor-pointer"
                  >
                    {portfolio.length > 0
                      ? showAllPortfolio
                        ? 'Ver menos'
                        : 'Ver todo'
                      : isOwner
                      ? '+ Subir foto'
                      : ''}
                  </button>
                </div>
                {portfolio.length === 0 ? (
                  <div className="bg-[#FFFDFB] rounded-2xl p-5 border border-[#EFE3D5] text-center text-xs text-[#6B5B4E]">
                    Aún no hay fotos de trabajos realizados.
                  </div>
                ) : (
                  <div
                    className={
                      showAllPortfolio
                        ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
                        : 'flex gap-2.5 overflow-x-auto no-scrollbar pb-1'
                    }
                  >
                    {portfolio.map((item) => (
                      <div
                        key={item.id}
                        className={`relative rounded-2xl overflow-hidden border border-[#EFE3D5] bg-[#EAE1D6] shrink-0 ${
                          showAllPortfolio ? 'w-full aspect-square' : 'w-32 h-24'
                        }`}
                      >
                        <img
                          src={getPortfolioFileUrl(item.id)}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 py-1.5">
                          <span className="text-[10px] font-bold text-white line-clamp-1">
                            {item.title}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Opiniones */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-[#1E1916]">Opiniones</h2>
                  <span className="text-xs text-[#6B5B4E] font-semibold">
                    {profile.total_reviews} reseñas ★
                  </span>
                </div>
                {!reviews || reviews.reviews.length === 0 ? (
                  <div className="bg-[#FFFDFB] rounded-2xl p-4 border border-[#EFE3D5] text-xs text-[#6B5B4E]">
                    Este negocio aún no tiene opiniones de clientes.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {reviews.reviews.slice(0, 5).map((r) => (
                      <div
                        key={r.id}
                        className="bg-[#FFFDFB] rounded-2xl p-3.5 border border-[#EFE3D5] shadow-2xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-8 h-8 rounded-full bg-[#FDEEE5] text-[#B84718] text-xs font-extrabold flex items-center justify-center shrink-0">
                              {getInitials(r.client_name || 'C')}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[#1E1916] truncate">
                                {r.client_name || 'Cliente Okupo'}
                              </div>
                              <div className="text-[10px] text-[#7A6B5F]">
                                {new Date(r.created_at).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-[#E85D26] font-bold shrink-0">
                            {'★'.repeat(r.rating)}
                          </span>
                        </div>
                        {r.comment && (
                          <p className="text-xs text-[#4A3D33] leading-relaxed">{r.comment}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {r.task_label && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F3ECE4] text-[#5C4E43]">
                              {r.task_label}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleToggleHelpful(r.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FDEEE5] text-[#6B3A21] hover:bg-[#FADFD0] cursor-pointer"
                          >
                            👍 {r.helpful_count > 0 ? r.helpful_count : 'Útil'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Horario semanal + Mapa de cobertura */}
              <div className="bg-[#FFFDFB] rounded-2xl p-4 border border-[#EFE3D5] space-y-3">
                <h2 className="text-sm font-extrabold text-[#1E1916]">Horario semanal</h2>
                {profile.schedule_config?.days?.length ? (
                  <div className="divide-y divide-[#F2E9DF] text-xs">
                    {profile.schedule_config.days.map((d) => (
                      <div key={d.day} className="flex items-center justify-between py-2">
                        <span className="font-bold text-[#1E1916]">
                          {DAY_LABELS[d.day] || d.day}
                        </span>
                        {d.enabled ? (
                          <span className="font-semibold text-emerald-700">
                            {d.open} – {d.close}
                          </span>
                        ) : (
                          <span className="text-[#9A8B7E]">No laboral</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B5B4E]">
                    {profile.schedule || 'Horario aún no especificado.'}
                  </p>
                )}

                {typeof profile.base_lat === 'number' && typeof profile.base_lng === 'number' && (
                  <div className="pt-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B5B4E] mb-1.5">
                      Área aproximada de cobertura
                      {profile.coverage_radius_km ? ` (${profile.coverage_radius_km} km)` : ''}
                    </div>
                    <LocationPickerMap
                      readOnly
                      address={profile.coverage || ''}
                      lat={profile.base_lat}
                      lng={profile.base_lng}
                      radiusKm={profile.coverage_radius_km || 5}
                      height={190}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Navigation Bar móvil con botón + central */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDFB]/95 backdrop-blur-md border-t border-[#EFE3D5] shadow-[0_-4px_18px_rgba(30,25,22,0.06)]">
        <div className="max-w-md mx-auto grid grid-cols-5 h-16 px-2 items-center">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              isDashboardMode ? 'text-[#E85D26]' : 'text-[#6B5B4E]'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span className="text-[10px] font-semibold">Inicio</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate(isOwner ? '/collaborator' : '/catalog')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B5B4E] cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <span className="text-[10px] font-semibold">{isOwner ? 'Trabajos' : 'Buscar'}</span>
          </button>
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                onNavigate(isOwner ? '/collaborator/onboarding' : '/catalog')
              }
              aria-label={isOwner ? 'Editar negocio' : 'Nueva solicitud'}
              className="-mt-6 w-13 h-13 rounded-full bg-gradient-to-br from-[#E85D26] to-[#F47B38] text-white text-2xl font-bold shadow-lg border-4 border-[#FDF8F2] flex items-center justify-center cursor-pointer hover:brightness-105"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isOwner ? '/collaborator' : '/requests')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B5B4E] cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span className="text-[10px] font-semibold">{isOwner ? 'Mensajes' : 'Solicitudes'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate(session ? '/profile' : '/login')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B5B4E] cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
            <span className="text-[10px] font-semibold">Perfil</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
