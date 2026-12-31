import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ClientPreferences,
  FavoriteCollaboratorSummary,
  NotificationItem,
  SavedAddress,
  ServiceRequest,
  UserProfile,
  UserSession,
} from '../types';
import {
  createAddress,
  deleteAddress,
  deleteMyAvatar,
  fetchMyAddresses,
  fetchMyFavorites,
  fetchMyNotifications,
  fetchMyRequests,
  removeFavoriteCollaborator,
  resendVerificationEmail,
  resolveApiMediaUrl,
  updateAddress,
  updateMyProfile,
  uploadMyAvatar,
} from '../services/api';

export type ProfileTab = 'profile' | 'addresses' | 'favorites';

interface ClientProfileViewProps {
  session: UserSession;
  initialTab?: ProfileTab;
  onUserUpdated: (user: UserProfile) => void;
  onOpenSettings?: () => void;
  onNavigate: (path: string) => void;
  onBack: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function shortDisplayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return name.trim();
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

export const ClientProfileView: React.FC<ClientProfileViewProps> = ({
  session,
  initialTab = 'profile',
  onUserUpdated,
  onOpenSettings,
  onNavigate,
  onBack,
}) => {
  const [tab, setTab] = useState<'summary' | 'addresses' | 'favorites'>(
    initialTab === 'addresses'
      ? 'addresses'
      : initialTab === 'favorites'
      ? 'favorites'
      : 'summary'
  );
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Profile edit state
  const [name, setName] = useState(session.user.name);
  const [phone, setPhone] = useState(session.user.phone || '');
  const [avatarBroken, setAvatarBroken] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Real metrics & cards
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteCollaboratorSummary[]>([]);
  const [loadingFavorites, setLoadingFavorites] = useState(false);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  // Addresses CRUD form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrRef, setAddrRef] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);

  useEffect(() => {
    setTab(
      initialTab === 'addresses'
        ? 'addresses'
        : initialTab === 'favorites'
        ? 'favorites'
        : 'summary'
    );
  }, [initialTab]);

  useEffect(() => {
    setName(session.user.name);
    setPhone(session.user.phone || '');
    setAvatarBroken(false);
  }, [session.user]);

  const loadAddresses = useCallback(async () => {
    setLoadingAddresses(true);
    try {
      const list = await fetchMyAddresses(session.token);
      setAddresses(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus direcciones.');
    } finally {
      setLoadingAddresses(false);
    }
  }, [session.token]);

  const loadFavorites = useCallback(async () => {
    setLoadingFavorites(true);
    try {
      const list = await fetchMyFavorites(session.token);
      setFavorites(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar tus favoritos.');
    } finally {
      setLoadingFavorites(false);
    }
  }, [session.token]);

  useEffect(() => {
    // Cargamos métricas reales al montar (solicitudes, direcciones, favoritos)
    loadAddresses();
    loadFavorites();
    fetchMyRequests(session.token)
      .then(setRequests)
      .catch(() => setRequests([]));
    fetchMyNotifications(session.token)
      .then(setNotifications)
      .catch(() => setNotifications([]));
  }, [loadAddresses, loadFavorites, session.token]);

  const handleTogglePreference = async (patch: Partial<ClientPreferences>) => {
    const nextPrefs: ClientPreferences = {
      prefers_invoice: session.user.preferences?.prefers_invoice ?? false,
      has_pets: session.user.preferences?.has_pets ?? false,
      preferred_time: session.user.preferences?.preferred_time ?? 'any',
      ...patch,
    };
    setBusy(true);
    setError(null);
    try {
      const updated = await updateMyProfile(session.token, {
        name: null,
        phone: null,
        preferences: nextPrefs,
      });
      onUserUpdated(updated);
      setNotice('Preferencias actualizadas.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar tus preferencias.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateMyProfile(session.token, {
        name: name.trim(),
        phone: phone.trim(),
        preferences: null,
      });
      onUserUpdated(updated);
      setNotice('Perfil actualizado correctamente.');
      setShowEditProfile(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar tu perfil.');
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await uploadMyAvatar(session.token, file);
      setAvatarBroken(false);
      onUserUpdated(updated);
      setNotice('Foto de perfil actualizada.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la foto.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAvatar = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await deleteMyAvatar(session.token);
      onUserUpdated(updated);
      setNotice('Foto de perfil eliminada.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la foto.');
    } finally {
      setBusy(false);
    }
  };

  const resetAddressForm = () => {
    setEditingId(null);
    setAddrLabel('');
    setAddrLine('');
    setAddrRef('');
    setAddrPostal('');
    setAddrDefault(false);
  };

  const startEditAddress = (addr: SavedAddress) => {
    setEditingId(addr.id);
    setAddrLabel(addr.label);
    setAddrLine(addr.address_line);
    setAddrRef(addr.reference || '');
    setAddrPostal(addr.postal_code || '');
    setAddrDefault(addr.is_default);
    setError(null);
    setNotice(null);
  };

  const handleSubmitAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const payload = {
      label: addrLabel.trim(),
      address_line: addrLine.trim(),
      reference: addrRef.trim() || null,
      postal_code: addrPostal.trim() || null,
      coordinates: null,
      is_default: addrDefault,
    };
    try {
      if (editingId) {
        await updateAddress(session.token, editingId, payload);
        setNotice('Dirección actualizada.');
      } else {
        await createAddress(session.token, payload);
        setNotice('Dirección guardada.');
      }
      resetAddressForm();
      await loadAddresses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la dirección.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetDefaultAddress = async (addr: SavedAddress) => {
    setBusy(true);
    setError(null);
    try {
      await updateAddress(session.token, addr.id, {
        label: addr.label,
        address_line: addr.address_line,
        reference: addr.reference,
        postal_code: addr.postal_code,
        coordinates: addr.coordinates,
        is_default: true,
      });
      setNotice(`"${addr.label}" marcada como dirección predeterminada.`);
      await loadAddresses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar la dirección.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    setBusy(true);
    setError(null);
    try {
      await deleteAddress(session.token, addrId);
      if (editingId === addrId) resetAddressForm();
      setNotice('Dirección eliminada.');
      await loadAddresses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar la dirección.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveFavorite = async (collaboratorId: string) => {
    setBusy(true);
    setError(null);
    try {
      await removeFavoriteCollaborator(session.token, collaboratorId);
      setFavorites((prev) => prev.filter((item) => item.collaborator_id !== collaboratorId));
      setNotice('Experto eliminado de favoritos.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar de favoritos.');
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (next: 'summary' | 'addresses' | 'favorites') => {
    setTab(next);
    setError(null);
    setNotice(null);
    const route = next === 'summary' ? '/profile' : next === 'addresses' ? '/addresses' : '/favorites';
    if (window.location.pathname !== route) {
      window.history.replaceState({}, '', route);
    }
  };

  const avatarSrc = resolveApiMediaUrl(session.user.avatar_url);
  const primaryAddress = addresses.find((a) => a.is_default) || addresses[0] || null;
  const memberYear = session.user.created_at
    ? new Date(session.user.created_at).getFullYear()
    : new Date().getFullYear();
  const completedServices = requests.filter((r) => r.status === 'completed').length;
  const servicesCount = completedServices > 0 ? completedServices : requests.length;

  return (
    <div className="w-full max-w-md sm:max-w-lg mx-auto pb-24 animate-fade-in">
      {/* Shell móvil estilo plantilla */}
      <div className="bg-[#FDF8F2] sm:rounded-[34px] sm:shadow-xl sm:border sm:border-[#EFE3D5] overflow-hidden min-h-[calc(100vh-5rem)]">
        {/* Top Orange Wave Hero */}
        <div className="relative h-40 bg-gradient-to-br from-[#DC4F1E] via-[#EC662C] to-[#F5853F] px-4 pt-4 overflow-hidden">
          {/* Ondas decorativas */}
          <svg
            viewBox="0 0 400 160"
            className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
            preserveAspectRatio="none"
          >
            <path d="M0,95 C100,45 190,145 400,70 L400,160 L0,160 Z" fill="#FFB07A" />
            <path d="M0,125 C120,85 260,155 400,105 L400,160 L0,160 Z" fill="#FFF3EA" opacity="0.5" />
          </svg>

          {/* Barra superior */}
          <div className="relative z-10 flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver al inicio"
              className="w-10 h-10 rounded-full bg-white/95 text-[#2B201A] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              aria-label="Ir a inicio Okupo"
              className="cursor-pointer focus:outline-none"
            >
              <img
                src="/static/logo_okupo_blanco.svg"
                alt="Okupo"
                className="h-9 w-auto object-contain drop-shadow-xs"
              />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                aria-label="Notificaciones"
                className="relative w-10 h-10 rounded-full bg-white/95 text-[#2B201A] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E85D26] text-white text-[9px] font-extrabold flex items-center justify-center ring-2 ring-white">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => (onOpenSettings ? onOpenSettings() : setShowEditProfile((v) => !v))}
                aria-label="Configuración"
                className="w-10 h-10 rounded-full bg-white/95 text-[#2B201A] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .66.39 1.26 1 1.51.31.13.65.19 1 .19H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Body superpuesto con borde superior redondeado */}
        <div className="relative -mt-10 bg-[#FDF8F2] rounded-t-[30px] px-4 sm:px-5 pt-12 pb-6 space-y-4">
          {/* Avatar flotante */}
          <div className="absolute -top-12 left-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Cambiar foto de perfil"
              className="relative group block rounded-full p-1 bg-[#FDF8F2] shadow-md cursor-pointer focus:outline-none"
            >
              {avatarSrc && !avatarBroken ? (
                <img
                  src={avatarSrc}
                  alt={session.user.name}
                  onError={() => setAvatarBroken(true)}
                  className="w-20 h-20 rounded-full object-cover"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#F27A3A] to-[#D94E1F] text-white text-2xl font-black flex items-center justify-center">
                  {getInitials(session.user.name)}
                </div>
              )}
              <span className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-white border border-[#E5D5C4] text-[#E85D26] flex items-center justify-center text-[11px] shadow-xs group-hover:scale-105 transition-transform">
                ✎
              </span>
            </button>
          </div>

          {/* Nombre, badge y botón Editar */}
          <div className="flex items-start justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-[24px] font-extrabold text-[#1E1916] leading-tight truncate">
                  {shortDisplayName(session.user.name)}
                </h1>
                <span
                  title="Cuenta activa"
                  className="w-5 h-5 rounded-full bg-[#E85D26] text-white inline-flex items-center justify-center text-[11px] shrink-0"
                >
                  ✓
                </span>
              </div>
              <div className="text-xs text-[#6B5B4E] mt-0.5 flex items-center gap-1">
                <span className="text-[#E85D26]">📍</span>
                <span className="truncate">
                  Cliente Okupo
                  {primaryAddress?.postal_code ? ` · CP ${primaryAddress.postal_code}` : ''}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowEditProfile((v) => !v);
                setError(null);
                setNotice(null);
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#3B2E25] bg-[#FFFDFB] border border-[#E4D6C8] hover:bg-[#F6EDE3] shadow-2xs shrink-0 cursor-pointer"
            >
              {showEditProfile ? 'Cerrar' : '✎ Editar'}
            </button>
          </div>

          {/* Badges de confianza (reales) */}
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
              <span className="text-[#E85D26]">🛡</span>
              {session.user.terms_accepted_at ? 'Cuenta verificada' : 'Cuenta activa'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#FDEEE5] text-[#6B3A21] border border-[#F5D6C3]">
              <span className="text-[#E85D26]">🔒</span>
              Pago protegido
            </span>
          </div>

          {/* Tarjeta de 3 métricas reales */}
          <div className="grid grid-cols-3 bg-[#FFFDFB] rounded-2xl border border-[#EFE3D5] shadow-xs divide-x divide-[#EFE3D5] py-3">
            <div className="flex flex-col items-center justify-center px-2">
              <div className="text-lg font-extrabold text-[#1E1916] leading-tight flex items-center gap-1">
                <span>{servicesCount}</span>
                <span className="text-[#E85D26] text-sm">⌂</span>
              </div>
              <span className="text-[11px] text-[#6B5B4E]">
                {completedServices > 0 ? 'servicios' : 'solicitudes'}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center px-2">
              <div className="text-lg font-extrabold text-[#1E1916] leading-tight flex items-center gap-1">
                <span>
                  {session.user.client_rating_count > 0 && session.user.client_rating_avg !== null
                    ? session.user.client_rating_avg.toFixed(1)
                    : '—'}
                </span>
                <span className="text-[#F59E0B] text-sm">★</span>
              </div>
              <span className="text-[11px] text-[#6B5B4E]">
                {session.user.client_rating_count > 0 ? 'trato' : 'sin rating'}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center px-2">
              <div className="text-lg font-extrabold text-[#1E1916] leading-tight flex items-center gap-1">
                <span>{memberYear}</span>
                <span className="text-[#E85D26] text-sm">▦</span>
              </div>
              <span className="text-[11px] text-[#6B5B4E]">desde</span>
            </div>
          </div>

          {/* Feedback */}
          {showNotifs && (
            <div className="bg-[#FFFDFB] rounded-2xl p-3.5 border border-[#EFE3D5] shadow-md space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1E1916]">
                  Notificaciones ({notifications.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNotifs(false)}
                  className="text-[11px] font-bold text-[#6B5B4E] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-[#6B5B4E]">No tienes notificaciones nuevas.</p>
              ) : (
                <div className="divide-y divide-[#F2E9DF] max-h-56 overflow-y-auto">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setShowNotifs(false);
                        onNavigate(n.route);
                      }}
                      className="w-full text-left py-2 hover:bg-[#FDF8F2] px-1 rounded-lg cursor-pointer"
                    >
                      <div className="text-xs font-bold text-[#1E1916]">{n.title}</div>
                      <div className="text-[11px] text-[#6B5B4E] truncate">{n.body}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!session.user.email_verified_at && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>Tu correo aún no está verificado.</span>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    const res = await resendVerificationEmail(
                      { email: session.user.email },
                      session.token.startsWith('demo-jwt-token-okupo-')
                    );
                    setNotice(res.message);
                  } catch (err: unknown) {
                    setError(
                      err instanceof Error ? err.message : 'No se pudo reenviar el enlace.'
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-1 rounded-xl bg-amber-600 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                Reenviar enlace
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

          {/* Formulario desplegable de edición de perfil */}
          {showEditProfile && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-[#FFFDFB] rounded-2xl p-4 border border-[#EFE3D5] shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#1E1916]">Editar datos de perfil</h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-bold text-[#E85D26] hover:underline cursor-pointer"
                  >
                    Cambiar foto
                  </button>
                  {avatarSrc && !avatarBroken && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDeleteAvatar}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5B4E] mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#FDF8F2] text-sm focus:border-[#E85D26] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5B4E] mb-1">
                  Teléfono de contacto
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+52 55 1234 5678"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#FDF8F2] text-sm focus:border-[#E85D26] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B5B4E] mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={session.user.email}
                  disabled
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#F3ECE4] text-sm text-[#7A6B5F]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-full text-xs font-bold text-white bg-[#E85D26] hover:bg-[#D4501D] cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </form>
          )}

          {/* Pill Tabs estilo plantilla */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            <button
              type="button"
              onClick={() => switchTab('summary')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                tab === 'summary'
                  ? 'bg-[#E85D26] text-white shadow-xs'
                  : 'text-[#3B2E25] hover:bg-[#F3E7DA]'
              }`}
            >
              Resumen
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/requests')}
              className="px-4 py-1.5 rounded-full text-xs font-semibold text-[#3B2E25] hover:bg-[#F3E7DA] shrink-0 cursor-pointer"
            >
              Solicitudes
            </button>
            <button
              type="button"
              onClick={() => switchTab('addresses')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                tab === 'addresses'
                  ? 'bg-[#E85D26] text-white shadow-xs'
                  : 'text-[#3B2E25] hover:bg-[#F3E7DA]'
              }`}
            >
              Direcciones
            </button>
            <button
              type="button"
              onClick={() => switchTab('favorites')}
              className={`px-4 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                tab === 'favorites'
                  ? 'bg-[#E85D26] text-white shadow-xs'
                  : 'text-[#3B2E25] hover:bg-[#F3E7DA]'
              }`}
            >
              Favoritos ♡
            </button>
          </div>

          {/* TAB: RESUMEN */}
          {tab === 'summary' && (
            <div className="space-y-4">
              {/* Dirección guardada */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <h3 className="text-sm font-extrabold text-[#1E1916]">Dirección guardada</h3>
                  <button
                    type="button"
                    onClick={() => switchTab('addresses')}
                    className="text-xs font-bold text-[#E85D26] hover:underline cursor-pointer"
                  >
                    {primaryAddress ? 'Editar ›' : 'Agregar ›'}
                  </button>
                </div>

                {primaryAddress ? (
                  <button
                    type="button"
                    onClick={() => switchTab('addresses')}
                    className="w-full text-left bg-[#FFFDFB] rounded-2xl p-3.5 border border-[#EFE3D5] shadow-xs flex items-center gap-3 hover:border-[#E85D26]/40 transition-colors cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#FDEEE5] text-[#E85D26] flex items-center justify-center text-lg shrink-0">
                      ⌂
                    </div>
                    <div className="flex-1 min-w-0 text-xs">
                      <div className="font-extrabold text-[#1E1916] truncate">
                        {primaryAddress.label}
                        {primaryAddress.postal_code ? ` · CP ${primaryAddress.postal_code}` : ''}
                      </div>
                      <div className="text-[#5C4E43] line-clamp-2">
                        {primaryAddress.address_line}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {primaryAddress.is_default && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDEEE5] text-[#B84718]">
                            • Principal
                          </span>
                        )}
                        {primaryAddress.reference && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#F1ECE6] text-[#5C4E43] truncate max-w-[160px]">
                            {primaryAddress.reference}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-[#F6EFE6] text-[#6B5B4E] flex items-center justify-center shrink-0">
                      ›
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchTab('addresses')}
                    className="w-full bg-[#FFFDFB] rounded-2xl p-4 border border-dashed border-[#DFC9B4] text-xs text-[#6B5B4E] hover:border-[#E85D26] cursor-pointer text-center"
                  >
                    + Agrega tu dirección principal para pedir servicios en un toque
                  </button>
                )}
              </div>

              {/* Preferencias reales (persistidas en users.preferences_json) */}
              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-[#1E1916]">Preferencias</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleTogglePreference({
                        prefers_invoice: !(session.user.preferences?.prefers_invoice ?? false),
                      })
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                      session.user.preferences?.prefers_invoice
                        ? 'bg-[#FDEEE5] text-[#B84718] border-[#E85D26]/50'
                        : 'bg-[#FFFDFB] text-[#5C4E43] border-[#EFE3D5]'
                    }`}
                  >
                    🧾 Factura {session.user.preferences?.prefers_invoice ? '✓' : ''}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleTogglePreference({
                        has_pets: !(session.user.preferences?.has_pets ?? false),
                      })
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                      session.user.preferences?.has_pets
                        ? 'bg-[#FDEEE5] text-[#B84718] border-[#E85D26]/50'
                        : 'bg-[#FFFDFB] text-[#5C4E43] border-[#EFE3D5]'
                    }`}
                  >
                    🐾 Mascotas en casa {session.user.preferences?.has_pets ? '✓' : ''}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const order = ['morning', 'afternoon', 'evening', 'any'];
                      const cur = session.user.preferences?.preferred_time || 'any';
                      const next = order[(order.indexOf(cur) + 1) % order.length];
                      handleTogglePreference({ preferred_time: next });
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#FFFDFB] text-[#5C4E43] border border-[#EFE3D5] hover:bg-[#FDEEE5] cursor-pointer disabled:opacity-60"
                  >
                    ☀{' '}
                    {session.user.preferences?.preferred_time === 'morning'
                      ? 'Horario mañana'
                      : session.user.preferences?.preferred_time === 'afternoon'
                      ? 'Horario tarde'
                      : session.user.preferences?.preferred_time === 'evening'
                      ? 'Horario noche'
                      : 'Cualquier horario'}
                  </button>
                </div>
              </div>

              {/* Aviso de privacidad real (REQ-NET-05) */}
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FDEEE5]/75 border border-[#F5D6C3] text-xs text-[#4B3427]">
                <span className="w-8 h-8 rounded-full bg-[#FFFDFB] text-[#E85D26] flex items-center justify-center shrink-0 border border-[#F5D6C3]">
                  🔒
                </span>
                <p className="leading-relaxed">
                  Tu dirección exacta <strong>solo se comparte con el técnico asignado</strong>{' '}
                  cuando tu servicio esté confirmado.
                </p>
              </div>

              {/* CTA principal */}
              <button
                type="button"
                onClick={() => onNavigate('/catalog')}
                className="w-full py-3.5 px-5 rounded-full text-sm font-extrabold text-white bg-gradient-to-r from-[#E85D26] to-[#F47B38] hover:brightness-105 shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-white/25 flex items-center justify-center text-base leading-none">
                  +
                </span>
                <span>Nueva solicitud</span>
                <span>→</span>
              </button>

              <p className="text-center text-xs text-[#6B5B4E]">
                ¿Necesitas ayuda?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/support')}
                  className="font-bold text-[#E85D26] hover:underline cursor-pointer"
                >
                  Escríbenos
                </button>
              </p>
            </div>
          )}

          {/* TAB: DIRECCIONES (CRUD real existente) */}
          {tab === 'addresses' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSubmitAddress}
                className="bg-[#FFFDFB] rounded-2xl p-4 border border-[#EFE3D5] shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-[#1E1916]">
                    {editingId ? 'Editar dirección' : 'Agregar dirección'}
                  </h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetAddressForm}
                      className="text-xs font-bold text-[#6B5B4E] hover:text-[#1E1916] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Etiqueta (ej. Casa)"
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#FDF8F2] text-xs"
                  />
                  <input
                    type="text"
                    value={addrPostal}
                    onChange={(e) => setAddrPostal(e.target.value)}
                    placeholder="C.P."
                    className="px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#FDF8F2] text-xs"
                  />
                </div>

                <input
                  type="text"
                  required
                  minLength={6}
                  value={addrLine}
                  onChange={(e) => setAddrLine(e.target.value)}
                  placeholder="Calle, número, colonia, alcaldía/ciudad"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#FDF8F2] text-xs"
                />

                <input
                  type="text"
                  value={addrRef}
                  onChange={(e) => setAddrRef(e.target.value)}
                  placeholder="Referencias opcionales (ej. Piso 3, portón negro)"
                  className="w-full px-3 py-2 rounded-xl border border-[#E4D6C8] bg-[#FDF8F2] text-xs"
                />

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C4E43] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addrDefault}
                    onChange={(e) => setAddrDefault(e.target.checked)}
                    className="h-4 w-4 accent-[#E85D26] rounded"
                  />
                  <span>Usar como dirección principal</span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-full text-xs font-bold text-white bg-[#E85D26] hover:bg-[#D4501D] cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Guardando...' : editingId ? 'Actualizar dirección' : 'Guardar dirección'}
                </button>
              </form>

              <div className="space-y-2.5">
                {loadingAddresses ? (
                  <div className="bg-[#FFFDFB] rounded-2xl p-6 text-center text-xs text-[#6B5B4E] border border-[#EFE3D5]">
                    Cargando direcciones...
                  </div>
                ) : addresses.length === 0 ? (
                  <div className="bg-[#FFFDFB] rounded-2xl p-6 text-center text-xs text-[#6B5B4E] border border-[#EFE3D5]">
                    Aún no tienes direcciones guardadas.
                  </div>
                ) : (
                  addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="bg-[#FFFDFB] rounded-2xl p-3.5 border border-[#EFE3D5] shadow-2xs space-y-2"
                    >
                      <div className="text-xs space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-[#1E1916]">{addr.label}</span>
                          {addr.is_default && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDEEE5] text-[#B84718]">
                              • Principal
                            </span>
                          )}
                          {addr.postal_code && (
                            <span className="text-[10px] text-[#7A6B5F]">CP {addr.postal_code}</span>
                          )}
                        </div>
                        <div className="text-[#5C4E43]">{addr.address_line}</div>
                        {addr.reference && (
                          <div className="text-[11px] text-[#7A6B5F]">Ref: {addr.reference}</div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {!addr.is_default && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSetDefaultAddress(addr)}
                            className="px-2.5 py-1 rounded-full text-[11px] font-bold text-[#B84718] bg-[#FDEEE5] hover:bg-[#FADFD0] cursor-pointer"
                          >
                            Usar principal
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEditAddress(addr)}
                          className="px-2.5 py-1 rounded-full text-[11px] font-bold text-[#3B2E25] bg-[#F6EFE6] hover:bg-[#EDE1D3] cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="px-2.5 py-1 rounded-full text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: FAVORITOS */}
          {tab === 'favorites' && (
            <div className="space-y-3">
              {loadingFavorites ? (
                <div className="bg-[#FFFDFB] rounded-2xl p-6 text-center text-xs text-[#6B5B4E] border border-[#EFE3D5]">
                  Cargando expertos favoritos...
                </div>
              ) : favorites.length === 0 ? (
                <div className="bg-[#FFFDFB] rounded-2xl p-7 text-center space-y-3 border border-[#EFE3D5]">
                  <p className="text-sm font-bold text-[#1E1916]">Aún no tienes expertos favoritos.</p>
                  <p className="text-xs text-[#6B5B4E]">
                    Cuando recibas ofertas en <strong>Solicitudes</strong>, pulsa la estrella para guardar tus técnicos de confianza.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/requests')}
                    className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#E85D26] cursor-pointer"
                  >
                    Ir a Solicitudes
                  </button>
                </div>
              ) : (
                favorites.map((fav) => (
                  <div
                    key={fav.collaborator_id}
                    className="bg-[#FFFDFB] rounded-2xl p-3.5 border border-[#EFE3D5] shadow-2xs space-y-2"
                  >
                    <div className="text-xs space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[#F59E0B]">★</span>
                        <span className="font-extrabold text-[#1E1916]">
                          {fav.business_name || fav.display_name}
                        </span>
                        {fav.category && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDEEE5] text-[#6B3A21]">
                            {fav.category}
                          </span>
                        )}
                      </div>
                      <div className="text-[#6B5B4E]">
                        Técnico: {fav.display_name} ·{' '}
                        <span className="text-[#B45309] font-bold">
                          {fav.total_reviews > 0
                            ? `${fav.average_rating.toFixed(1)} ★ (${fav.total_reviews})`
                            : 'Sin reseñas aún'}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            fav.category
                              ? `/catalog?category=${encodeURIComponent(fav.category.toLowerCase())}`
                              : '/catalog'
                          )
                        }
                        className="px-3 py-1.5 rounded-full text-[11px] font-bold text-white bg-[#E85D26] hover:bg-[#D4501D] cursor-pointer"
                      >
                        Solicitar servicio
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveFavorite(fav.collaborator_id)}
                        className="px-3 py-1.5 rounded-full text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Navigation Bar móvil */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#FFFDFB]/95 backdrop-blur-md border-t border-[#EFE3D5] shadow-[0_-4px_18px_rgba(30,25,22,0.06)]">
        <div className="max-w-md mx-auto grid grid-cols-4 h-16 px-2">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B5B4E] hover:text-[#1E1916] cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span className="text-[10px] font-semibold">Inicio</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/catalog')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B5B4E] hover:text-[#1E1916] cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <span className="text-[10px] font-semibold">Buscar</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/requests')}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6B5B4E] hover:text-[#1E1916] cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <path d="M12 11h4M12 16h4M8 11h.01M8 16h.01" />
            </svg>
            <span className="text-[10px] font-semibold">Solicitudes</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('summary')}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[#E85D26] cursor-pointer"
          >
            <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#E85D26]" />
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
            <span className="text-[10px] font-extrabold">Perfil</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
