import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  FavoriteCollaboratorSummary,
  SavedAddress,
  UserProfile,
  UserSession,
} from '../types';
import {
  createAddress,
  deleteAddress,
  deleteMyAvatar,
  fetchMyAddresses,
  fetchMyFavorites,
  removeFavoriteCollaborator,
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
  onNavigate: (path: string) => void;
  onBack: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const ClientProfileView: React.FC<ClientProfileViewProps> = ({
  session,
  initialTab = 'profile',
  onUserUpdated,
  onNavigate,
  onBack,
}) => {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Profile tab state
  const [name, setName] = useState(session.user.name);
  const [phone, setPhone] = useState(session.user.phone || '');
  const [avatarBroken, setAvatarBroken] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Addresses tab state
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrRef, setAddrRef] = useState('');
  const [addrPostal, setAddrPostal] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);

  // Favorites tab state
  const [favorites, setFavorites] = useState<FavoriteCollaboratorSummary[]>([]);
  const [loadingFavorites, setLoadingFavorites] = useState(false);

  useEffect(() => {
    setTab(initialTab);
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
    if (tab === 'addresses') {
      loadAddresses();
    } else if (tab === 'favorites') {
      loadFavorites();
    }
  }, [loadAddresses, loadFavorites, tab]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateMyProfile(session.token, {
        name: name.trim(),
        phone: phone.trim(),
      });
      onUserUpdated(updated);
      setNotice('Perfil actualizado correctamente.');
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

  const avatarSrc = resolveApiMediaUrl(session.user.avatar_url);

  const switchTab = (next: ProfileTab) => {
    setTab(next);
    setError(null);
    setNotice(null);
    const route = next === 'profile' ? '/profile' : next === 'addresses' ? '/addresses' : '/favorites';
    if (window.location.pathname !== route) {
      window.history.replaceState({}, '', route);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-5 pb-14 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-[#2a1b12]">Mi cuenta</h2>
          <p className="text-xs text-[#5a3e2b]">
            Edita tu perfil, administra tus direcciones y consulta tus expertos favoritos.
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

      {/* Tabs */}
      <div className="flex gap-1.5 bg-white/80 p-1.5 rounded-2xl border border-[#d4b996]/70">
        {(
          [
            { key: 'profile', label: 'Perfil' },
            { key: 'addresses', label: 'Direcciones' },
            { key: 'favorites', label: 'Favoritos' },
          ] as { key: ProfileTab; label: string }[]
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => switchTab(item.key)}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              tab === item.key
                ? 'bg-[#2a1b12] text-white shadow-xs'
                : 'text-[#5a3e2b] hover:bg-[#f4ebda]'
            }`}
          >
            {item.label}
          </button>
        ))}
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

      {/* TAB: PERFIL */}
      {tab === 'profile' && (
        <div className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-5">
          <div className="flex flex-wrap items-center gap-4">
            {avatarSrc && !avatarBroken ? (
              <img
                src={avatarSrc}
                alt={session.user.name}
                onError={() => setAvatarBroken(true)}
                className="w-20 h-20 rounded-full object-cover border-2 border-[#e8b760] shadow-xs"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-orange-500 to-amber-600 text-white text-2xl font-black flex items-center justify-center shadow-inner">
                {getInitials(session.user.name)}
              </div>
            )}
            <div className="space-y-2 flex-1 min-w-[180px]">
              <div className="text-sm font-extrabold text-[#2a1b12]">{session.user.name}</div>
              <div className="text-xs text-[#5a3e2b]">{session.user.email}</div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-50"
                >
                  Cambiar foto
                </button>
                {avatarSrc && !avatarBroken && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteAvatar}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                  >
                    Quitar foto
                  </button>
                )}
              </div>
              <p className="text-[10px] text-gray-400">JPG, PNG o WEBP (máximo 5 MB).</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3 pt-3 border-t border-gray-100">
            <div>
              <label className="block text-[11px] font-bold text-[#5a3e2b] uppercase tracking-wider mb-1">
                Nombre completo
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#fdfaf5] text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#5a3e2b] uppercase tracking-wider mb-1">
                Teléfono de contacto
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+52 55 1234 5678"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-[#fdfaf5] text-sm focus:border-emerald-500 focus:outline-none"
              />
              <span className="text-[10px] text-gray-400">
                Opcional. De 7 a 15 dígitos (puede incluir +, espacios o guiones).
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#5a3e2b] uppercase tracking-wider mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                value={session.user.email}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-100 text-sm text-gray-500"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </form>
        </div>
      )}

      {/* TAB: DIRECCIONES */}
      {tab === 'addresses' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSubmitAddress}
            className="bg-white rounded-3xl p-5 shadow-md border border-[#d4b996]/70 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#2a1b12]">
                {editingId ? 'Editar dirección' : 'Agregar dirección'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetAddressForm}
                  className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                minLength={2}
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Etiqueta (ej. Casa, Oficina)"
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-gray-200 bg-[#fdfaf5] text-xs"
              />
              <input
                type="text"
                value={addrPostal}
                onChange={(e) => setAddrPostal(e.target.value)}
                placeholder="C.P. (opcional)"
                className="px-3 py-2 rounded-xl border border-gray-200 bg-[#fdfaf5] text-xs"
              />
            </div>

            <input
              type="text"
              required
              minLength={6}
              value={addrLine}
              onChange={(e) => setAddrLine(e.target.value)}
              placeholder="Calle, número, colonia, alcaldía/ciudad"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#fdfaf5] text-xs"
            />

            <input
              type="text"
              value={addrRef}
              onChange={(e) => setAddrRef(e.target.value)}
              placeholder="Referencias opcionales (ej. portón negro, piso 3)"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-[#fdfaf5] text-xs"
            />

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#5a3e2b] cursor-pointer">
              <input
                type="checkbox"
                checked={addrDefault}
                onChange={(e) => setAddrDefault(e.target.checked)}
                className="h-4 w-4 accent-emerald-600 rounded"
              />
              <span>Usar como dirección predeterminada al cotizar</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Guardando...' : editingId ? 'Actualizar dirección' : 'Guardar dirección'}
            </button>
          </form>

          <div className="space-y-2.5">
            {loadingAddresses ? (
              <div className="bg-white rounded-3xl p-6 text-center text-xs text-gray-500 border border-gray-100">
                Cargando direcciones...
              </div>
            ) : addresses.length === 0 ? (
              <div className="bg-white rounded-3xl p-6 text-center text-xs text-[#5a3e2b] border border-[#d4b996]/70">
                Aún no tienes direcciones guardadas. Agrega una para elegirla con un clic en /catalog.
              </div>
            ) : (
              addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="bg-white rounded-2xl p-4 shadow-xs border border-[#d4b996]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="text-xs space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-[#2a1b12]">{addr.label}</span>
                      {addr.is_default && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Predeterminada
                        </span>
                      )}
                      {addr.postal_code && (
                        <span className="text-[10px] text-gray-500">CP {addr.postal_code}</span>
                      )}
                    </div>
                    <div className="text-gray-700">{addr.address_line}</div>
                    {addr.reference && (
                      <div className="text-[11px] text-gray-500">Ref: {addr.reference}</div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {!addr.is_default && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSetDefaultAddress(addr)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                      >
                        Usar principal
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEditAddress(addr)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#2a1b12] bg-[#fdfaf5] border border-[#d4b996] hover:bg-[#f4ebda] cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer"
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
            <div className="bg-white rounded-3xl p-6 text-center text-xs text-gray-500 border border-gray-100">
              Cargando expertos favoritos...
            </div>
          ) : favorites.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center space-y-3 border border-[#d4b996]/70">
              <p className="text-sm font-bold text-[#2a1b12]">Aún no tienes expertos favoritos.</p>
              <p className="text-xs text-[#5a3e2b]">
                Cuando recibas ofertas en <strong>Mis solicitudes</strong>, pulsa la estrella para guardar tus técnicos de confianza.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/requests')}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer"
              >
                Ir a Mis solicitudes
              </button>
            </div>
          ) : (
            favorites.map((fav) => (
              <div
                key={fav.collaborator_id}
                className="bg-white rounded-2xl p-4 shadow-xs border border-[#d4b996]/70 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-500 text-sm">★</span>
                    <span className="font-extrabold text-[#2a1b12]">
                      {fav.business_name || fav.display_name}
                    </span>
                    {fav.category && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f4ebda] text-[#5a3e2b]">
                        {fav.category}
                      </span>
                    )}
                  </div>
                  <div className="text-gray-600">
                    Técnico: {fav.display_name}
                    {' · '}
                    <span className="text-amber-700 font-bold">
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
                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                  >
                    Solicitar servicio
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemoveFavorite(fav.collaborator_id)}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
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
  );
};
