import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CatalogResponse,
  CollaboratorStatusResponse,
  PublicBusinessSummary,
  UrgencyTier,
  UserSession,
} from '../types';
import { fetchCatalog, fetchPublicBusinesses, resolveApiMediaUrl } from '../services/api';
import { deriveAccountInfo } from '../utils/accountState';

interface AuthDashboardProps {
  session: UserSession;
  collaboratorStatus: CollaboratorStatusResponse | null;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  backendOnline: boolean | null;
  demoMode: boolean;
  onOpenSettings: () => void;
}

const FEATURED_SERVICES = [
  {
    key: 'locksmith',
    name: 'Cerrajería',
    img: '/static/piedra_cerrajeria.png',
    desc: 'Aperturas y cambio de chapas',
  },
  {
    key: 'electricity',
    name: 'Electricidad',
    img: '/static/piedra_electricidad.png',
    desc: 'Instalaciones y cortos',
  },
  {
    key: 'plumbing',
    name: 'Plomería',
    img: '/static/piedra_plomeria.png',
    desc: 'Fugas y tuberías',
  },
  {
    key: 'cleaning',
    name: 'Limpieza',
    img: '/static/piedra_limpieza.png',
    desc: 'Hogar y oficinas',
  },
];

const FALLBACK_CATEGORIES = [
  { key: 'locksmith', label: 'Cerrajería', description: 'Chapas, duplicados', task_count: 8 },
  { key: 'plumbing', label: 'Plomería', description: 'Fugas, destapes', task_count: 9 },
  { key: 'electricity', label: 'Electricidad', description: 'Cortos, instalaciones', task_count: 7 },
  { key: 'cleaning', label: 'Limpieza', description: 'Hogar, tapicería', task_count: 9 },
  { key: 'carpentry', label: 'Carpintería', description: 'Armado y ajuste', task_count: 10 },
  { key: 'masonry', label: 'Albañilería', description: 'Resanes, pintura', task_count: 6 },
  { key: 'blacksmithing', label: 'Herrería', description: 'Soldadura, portones', task_count: 5 },
  { key: 'freight', label: 'Fletes', description: 'Carga y mudanzas', task_count: 4 },
  { key: 'installations', label: 'Instalaciones', description: 'TV, minisplit', task_count: 5 },
  { key: 'automotive', label: 'Autos', description: 'Auxilio y estética', task_count: 5 },
  { key: 'gardening', label: 'Jardinería', description: 'Pasto, poda y riego', task_count: 5 },
];

const CATEGORY_TO_API: Record<string, string> = {
  locksmith: 'Locksmith',
  plumbing: 'Plumbing',
  electricity: 'Electricity',
  cleaning: 'Cleaning',
  carpentry: 'Carpentry',
  masonry: 'Masonry',
  blacksmithing: 'Blacksmithing',
  freight: 'Freight',
  installations: 'Installations',
  automotive: 'Automotive',
  gardening: 'Gardening',
};

const TIER_BADGE: Record<UrgencyTier, { text: string; classes: string; dot: string }> = {
  normal: {
    text: 'Tarifa Normal activa',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  medium: {
    text: 'Tarifa Media activa',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  urgent: {
    text: 'Tarifa Urgente activa',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
  },
};

const LEGAL_LINKS = [
  { label: 'Términos Generales', href: '/static/docs/terminos_generales.html' },
  { label: 'Términos por Categorías', href: '/static/docs/terminos_categorias.html' },
  { label: 'Aviso de Privacidad', href: '/static/docs/aviso_privacidad.html' },
  { label: 'Política de Materiales', href: '/static/docs/politica_materiales.html' },
];

const money = (value: number) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(value);

const CategoryIcon: React.FC<{ categoryKey: string; className?: string }> = ({
  categoryKey,
  className = 'w-6 h-6',
}) => {
  switch (categoryKey) {
    case 'locksmith':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8" cy="15" r="4" />
          <path d="M10.85 12.15 19 4" />
          <path d="m18 5 2 2" />
          <path d="m15 8 2 2" />
        </svg>
      );
    case 'plumbing':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.69 5.66 9.03a7 7 0 1 0 9.9 0Z" />
          <path d="M10 15a2.5 2.5 0 0 0 4 0" />
        </svg>
      );
    case 'electricity':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      );
    case 'cleaning':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
        </svg>
      );
    case 'carpentry':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m15 12-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9" />
          <path d="M17.64 15 22 10.64" />
          <path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91" />
        </svg>
      );
    case 'masonry':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M12 9v6" />
          <path d="M16 15v6" />
          <path d="M16 3v6" />
          <path d="M3 15h18" />
          <path d="M3 9h18" />
          <path d="M8 15v6" />
          <path d="M8 3v6" />
        </svg>
      );
    case 'blacksmithing':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    case 'freight':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
          <path d="M15 18H9" />
          <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
          <circle cx="17" cy="18" r="2" />
          <circle cx="7" cy="18" r="2" />
        </svg>
      );
    case 'installations':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="20" height="14" x="2" y="3" rx="2" />
          <path d="M8 21h8" />
          <path d="M12 17v4" />
        </svg>
      );
    case 'automotive':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
          <circle cx="7" cy="17" r="2" />
          <path d="M9 17h6" />
          <circle cx="17" cy="17" r="2" />
        </svg>
      );
    case 'gardening':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
          <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
        </svg>
      );
    default:
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
  }
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const AuthDashboard: React.FC<AuthDashboardProps> = ({
  session,
  collaboratorStatus,
  onNavigate,
  onLogout,
  backendOnline,
  demoMode,
  onOpenSettings,
}) => {
  const accountInfo = useMemo(
    () => deriveAccountInfo(session, collaboratorStatus),
    [session, collaboratorStatus]
  );
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [query, setQuery] = useState('');
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showUrgencyModal, setShowUrgencyModal] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
  }, [session.user.avatar_url]);

  const avatarSrc = resolveApiMediaUrl(session.user.avatar_url);

  // Wood-framed coverage panel state
  const [coverageCategory, setCoverageCategory] = useState('locksmith');
  const [businesses, setBusinesses] = useState<PublicBusinessSummary[]>([]);
  const [loadingBusinesses, setLoadingBusinesses] = useState(false);
  const [businessesError, setBusinessesError] = useState(false);

  const carouselRef = useRef<HTMLDivElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Load catalog (live or demo mock via api.ts)
  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        // Mantiene categorías estáticas de respaldo si el servidor no responde
      });
    return () => {
      active = false;
    };
  }, [demoMode]);

  // Load verified businesses (live or demo mock via api.ts)
  useEffect(() => {
    let active = true;
    setLoadingBusinesses(true);
    setBusinessesError(false);

    const apiCategory = CATEGORY_TO_API[coverageCategory] || coverageCategory;
    fetchPublicBusinesses(apiCategory)
      .then((list) => {
        if (active) {
          setBusinesses(list);
          setLoadingBusinesses(false);
        }
      })
      .catch(() => {
        if (active) {
          setBusinesses([]);
          setBusinessesError(true);
          setLoadingBusinesses(false);
        }
      });

    return () => {
      active = false;
    };
  }, [coverageCategory, demoMode]);

  // Close account menu on outside click or Escape
  useEffect(() => {
    if (!showAccountMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setShowAccountMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAccountMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAccountMenu]);

  const categories = catalog?.categories ?? FALLBACK_CATEGORIES;
  const tierInfo = catalog ? TIER_BADGE[catalog.current_tier] : null;
  const activeCategoryMeta =
    categories.find((c) => c.key === coverageCategory) || categories[0];

  const minPriceByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    if (!catalog) return map;
    for (const task of catalog.tasks) {
      const current = map[task.category_key];
      if (current === undefined || task.prices.normal < current) {
        map[task.category_key] = task.prices.normal;
      }
    }
    return map;
  }, [catalog]);

  const searchResults = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed || !catalog) return [];
    return catalog.tasks
      .filter(
        (task) =>
          task.label.toLowerCase().includes(trimmed) ||
          task.category_key.toLowerCase().includes(trimmed) ||
          (task.prices.note || '').toLowerCase().includes(trimmed)
      )
      .slice(0, 6);
  }, [catalog, query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      const first = searchResults[0];
      onNavigate(`/catalog?category=${first.category_key}&task=${encodeURIComponent(first.id)}`);
    } else {
      onNavigate('/catalog');
    }
  };

  const scrollCarousel = (delta: number) => {
    carouselRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const handleCopyToken = () => {
    navigator.clipboard.writeText(session.token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const firstName = session.user.name.trim().split(/\s+/)[0] || session.user.name;

  return (
    <div className="w-full max-w-2xl mx-auto px-2 sm:px-4 pt-3 pb-24 space-y-5 animate-fade-in">
      {/* Unified Client Top Bar */}
      <header className="relative z-30 flex items-center justify-between gap-2 bg-white/90 backdrop-blur-md rounded-3xl px-3.5 py-2.5 shadow-md border border-[#d4b996]/70">
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="flex items-center gap-2 shrink-0 cursor-pointer focus:outline-none"
          aria-label="Inicio Okupo"
        >
          <img
            src="/static/logo_okupo_naranja.svg"
            alt="Okupo"
            className="h-10 sm:h-11 w-auto object-contain"
          />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Backend Status / Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold bg-[#fdfaf5] hover:bg-[#f4ebda] rounded-full border border-[#d4b996]/80 text-[#4a2f1e] transition-colors cursor-pointer"
            title="Estado de conexión y modo demo"
            aria-label="Estado de conexión y ajustes"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                demoMode
                  ? 'bg-amber-400 animate-pulse'
                  : backendOnline
                  ? 'bg-emerald-500'
                  : backendOnline === false
                  ? 'bg-rose-500'
                  : 'bg-gray-400'
              }`}
            />
            <span className="hidden sm:inline">
              {demoMode ? 'Demo' : backendOnline ? 'En línea' : 'Offline'}
            </span>
          </button>

          {/* User Avatar & Menu Trigger */}
          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setShowAccountMenu((prev) => !prev)}
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-[#fdfaf5] hover:bg-[#f4ebda] border border-[#d4b996] shadow-xs transition-all cursor-pointer"
              aria-expanded={showAccountMenu}
              aria-label="Abrir menú de cuenta"
            >
              {avatarSrc && !avatarBroken ? (
                <img
                  src={avatarSrc}
                  alt={session.user.name}
                  onError={() => setAvatarBroken(true)}
                  className="w-8 h-8 rounded-full object-cover border border-[#d4b996] shadow-inner"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-amber-600 text-white text-xs font-black flex items-center justify-center shadow-inner">
                  {getInitials(session.user.name)}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-bold text-[#2a1b12] max-w-[100px] truncate">
                {firstName}
              </span>
              <svg
                className={`w-3.5 h-3.5 text-[#5a3e2b] transition-transform ${
                  showAccountMenu ? 'rotate-180' : ''
                }`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {showAccountMenu && (
              <div className="absolute right-0 mt-2.5 w-72 sm:w-80 bg-[#fdfaf5] rounded-3xl p-4 shadow-2xl border-2 border-[#e8b760] space-y-3.5 text-left animate-fade-in">
                <div className="pb-3 border-b border-[#e5d5bc]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#2a1b12] truncate">
                      Hola, {session.user.name}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                      {accountInfo.roleLabel}
                    </span>
                  </div>
                  <div className="text-xs text-[#5a3e2b]/80 truncate mt-0.5">
                    {session.user.email}
                  </div>
                  {session.user.terms_accepted_at && (
                    <div className="text-[10px] text-[#7a5d47] mt-1">
                      Términos aceptados:{' '}
                      {new Date(session.user.terms_accepted_at).toLocaleDateString()} (
                      {session.user.terms_version || 'v1'})
                    </div>
                  )}
                </div>

                {/* Active Navigation */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onNavigate('/profile');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] hover:bg-[#efe6d2] transition-colors cursor-pointer"
                  >
                    <span>Mi perfil</span>
                    <span className="text-oku-terracotta">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onNavigate('/addresses');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] hover:bg-[#efe6d2] transition-colors cursor-pointer"
                  >
                    <span>Direcciones guardadas</span>
                    <span className="text-oku-terracotta">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onNavigate('/favorites');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] hover:bg-[#efe6d2] transition-colors cursor-pointer"
                  >
                    <span>Expertos favoritos</span>
                    <span className="text-oku-terracotta">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onNavigate('/requests');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] hover:bg-[#efe6d2] transition-colors cursor-pointer"
                  >
                    <span>Mis solicitudes</span>
                    <span className="text-oku-terracotta">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onNavigate('/catalog');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] hover:bg-[#efe6d2] transition-colors cursor-pointer"
                  >
                    <span>Catálogo y cotizador</span>
                    <span className="text-oku-terracotta">→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      onNavigate('/support');
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] hover:bg-[#efe6d2] transition-colors cursor-pointer"
                  >
                    <span>Ayuda y soporte</span>
                    <span className="text-oku-terracotta">→</span>
                  </button>
                  <a
                    href="/static/empresas.html"
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] bg-amber-50 hover:bg-amber-100 border border-[#e8b760]/70 transition-colors"
                  >
                    <span>Okupo Soluciones (Software y TI)</span>
                    <span className="text-[#8b5e34]">↗</span>
                  </a>
                  {accountInfo.state === 'client' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        onNavigate('/collaborator/onboarding');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-orange-900 bg-orange-50 hover:bg-orange-100 border border-orange-200/70 transition-colors cursor-pointer"
                    >
                      <span>¿Quieres ser colaborador?</span>
                      <span>→</span>
                    </button>
                  )}
                  {accountInfo.state === 'onboarding_incomplete' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        onNavigate('/collaborator/onboarding');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 transition-colors cursor-pointer"
                    >
                      <span>Continuar alta ({accountInfo.missingStepsCount} pendiente(s))</span>
                      <span>→</span>
                    </button>
                  )}
                  {accountInfo.state === 'pending_review' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        onNavigate('/collaborator/onboarding');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200/80 transition-colors cursor-pointer"
                    >
                      <span>Solicitud en revisión</span>
                      <span>→</span>
                    </button>
                  )}
                  {accountInfo.state === 'rejected' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        onNavigate('/collaborator/onboarding');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200/80 transition-colors cursor-pointer"
                    >
                      <span>Corregir solicitud de alta</span>
                      <span>→</span>
                    </button>
                  )}
                  {accountInfo.state === 'verified' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          onNavigate('/my-business');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-oku-brown bg-oku-peach-soft hover:bg-oku-peach/70 border border-oku-peach transition-colors cursor-pointer"
                      >
                        <span>Tu negocio</span>
                        <span>→</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          onNavigate('/collaborator');
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/70 transition-colors cursor-pointer"
                      >
                        <span>Panel de colaborador</span>
                        <span>→</span>
                      </button>
                    </>
                  )}
                  {session.rol === 'Admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        onNavigate('/admin');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 transition-colors cursor-pointer"
                    >
                      <span>Panel de verificación Admin</span>
                      <span>→</span>
                    </button>
                  )}
                </div>

                {/* Dev + Legal */}
                <div className="pt-2 border-t border-[#e5d5bc] space-y-2">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 px-1">
                    {LEGAL_LINKS.map((doc) => (
                      <a
                        key={doc.href}
                        href={doc.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-oku-terracotta-dark font-semibold hover:underline"
                      >
                        {doc.label}
                      </a>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {!import.meta.env.PROD && (
                      <button
                        type="button"
                        onClick={handleCopyToken}
                        className="flex-1 py-2 px-3 rounded-xl text-[11px] font-bold bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer"
                      >
                        {copiedToken ? '✓ JWT copiado' : 'Copiar JWT'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        onLogout();
                      }}
                      className="flex-1 py-2 px-3 rounded-xl text-[11px] font-bold text-white bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-xs cursor-pointer"
                    >
                      Cerrar sesión
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Greeting & Live Rate Banner */}
      <section className="px-1 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#8b5e34]">
            Vista de cliente
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2a1b12] leading-tight">
            Hola, {firstName}
          </h1>
          <p className="text-xs text-[#5a3e2b]/90 mt-0.5">
            ¿Qué servicio necesitas resolver hoy?
          </p>
        </div>
        {tierInfo ? (
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border shadow-xs ${tierInfo.classes}`}
          >
            <span className={`w-2 h-2 rounded-full ${tierInfo.dot}`} />
            <span>{tierInfo.text}</span>
          </div>
        ) : demoMode ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-800 border-amber-200">
            Modo Demo activo
          </span>
        ) : null}
      </section>

      {/* Neumorphic Search Bar */}
      <div className="space-y-2 relative z-20">
        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center bg-[#fdfaf5] rounded-full shadow-[0_8px_20px_rgba(90,62,43,0.12)] border border-[#d4b996] overflow-hidden focus-within:ring-2 focus-within:ring-orange-400/50 transition-all"
        >
          <button
            type="submit"
            style={{ backgroundImage: "url('/static/madera_clara.jpg')" }}
            className="px-4 py-3.5 bg-cover bg-center text-[#2a1b12] border-r border-[#d4b996] flex items-center justify-center hover:brightness-105 cursor-pointer"
            aria-label="Buscar servicio"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Buscar servicio en el catálogo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="¿Qué necesitas hoy? Ej: Cambiar chapa, fuga, contacto..."
            className="flex-1 px-4 py-3.5 bg-transparent text-sm font-medium text-[#2a1b12] placeholder:text-[#8c7058] focus:outline-none min-w-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-3.5 text-xs font-bold text-[#7a5d47] hover:text-[#2a1b12] cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </form>

        {query.trim() && (
          <div className="bg-white/98 rounded-2xl p-2.5 shadow-xl border border-[#d4b996] space-y-1">
            {searchResults.length > 0 ? (
              searchResults.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/catalog?category=${task.category_key}&task=${encodeURIComponent(task.id)}`
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-oku-peach-soft flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#f4ebda] text-[#5a3e2b] flex items-center justify-center shrink-0">
                      <CategoryIcon categoryKey={task.category_key} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#2a1b12] truncate">
                        {task.label}
                      </div>
                      <div className="text-[10px] text-[#7a5d47] capitalize">
                        {categories.find((c) => c.key === task.category_key)?.label ||
                          task.category_key}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-oku-terracotta-dark shrink-0">
                    Desde {money(task.prices.normal)}
                  </span>
                </button>
              ))
            ) : (
              <div className="text-xs text-[#5a3e2b] px-3 py-2.5 flex items-center justify-between gap-2">
                <span>
                  {catalog
                    ? 'No encontramos tareas con esa búsqueda.'
                    : 'Catálogo temporalmente sin conexión.'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/catalog')}
                  className="text-oku-terracotta-dark font-bold hover:underline shrink-0 cursor-pointer"
                >
                  Ver catálogo
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Wood-Framed Coverage & Available Businesses Panel */}
      <section
        style={{ backgroundImage: "url('/static/madera_media.jpg')" }}
        className="bg-cover bg-center p-2 sm:p-2.5 rounded-[34px] shadow-[0_12px_28px_rgba(42,27,18,0.22)] border border-[#8b5e34]/70"
      >
        <div className="okupo-map-grid rounded-[26px] border-2 border-[#a67c52] overflow-hidden p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#5a3e2b]">
                <svg className="w-3.5 h-3.5 text-orange-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>Cobertura y técnicos disponibles</span>
              </div>
              <p className="text-[11px] text-[#5a3e2b]/85 mt-0.5">
                {activeCategoryMeta?.label}:{' '}
                {loadingBusinesses
                  ? 'consultando disponibilidad...'
                  : businessesError
                  ? 'no se pudo consultar la disponibilidad'
                  : businesses.length === 1
                  ? '1 negocio verificado disponible'
                  : `${businesses.length} negocios verificados disponibles`}
                {demoMode ? ' (demo)' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/catalog?category=${coverageCategory}`)}
              className="px-3 py-1.5 rounded-full bg-white/95 hover:bg-white text-[11px] font-bold text-[#2a1b12] border border-[#d4b996] shadow-xs cursor-pointer"
            >
              Cotizar {activeCategoryMeta?.label} →
            </button>
          </div>

          {/* Interactive category selector inside the framed panel */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => {
              const selected = cat.key === coverageCategory;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCoverageCategory(cat.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-all shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-[#2a1b12] text-[#fdfaf5] border-[#e8b760] shadow-sm'
                      : 'bg-white/90 text-[#4a2f1e] border-[#d4b996] hover:bg-white'
                  }`}
                >
                  <CategoryIcon categoryKey={cat.key} className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* Real verified businesses or honest empty state */}
          {businesses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {businesses.slice(0, 4).map((biz) => (
                <div
                  key={biz.id}
                  className="bg-white/95 rounded-2xl p-3 border border-[#d4b996] shadow-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#2a1b12] truncate">
                      {biz.name}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-200 shrink-0">
                      Verificado
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5a3e2b] truncate">
                    {biz.coverage || 'Zona por confirmar'}
                  </div>
                  {biz.schedule && (
                    <div className="text-[10px] text-[#7a5d47] truncate">
                      Horario: {biz.schedule}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white/85 backdrop-blur-xs rounded-2xl p-3.5 border border-[#d4b996]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#fdfaf5] border-2 border-[#e8b760] text-[#5a3e2b] flex items-center justify-center shrink-0 shadow-xs">
                  <CategoryIcon categoryKey={coverageCategory} className="w-5 h-5" />
                </div>
                <div className="text-xs text-[#4a2f1e]">
                  <strong className="block text-[#2a1b12]">
                    {loadingBusinesses
                      ? 'Buscando especialistas...'
                      : `Aún no hay negocios verificados en ${activeCategoryMeta?.label}`}
                  </strong>
                  <span className="text-[11px] text-[#6b4f3a]">
                    Puedes cotizar tarifas oficiales Okupo o explorar otras categorías.
                  </span>
                </div>
              </div>
              {accountInfo.state === 'client' && (
                <button
                  type="button"
                  onClick={() => onNavigate('/collaborator/onboarding')}
                  className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  Registrar negocio
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Emergency 24/7 Banner */}
      <button
        type="button"
        onClick={() => setShowUrgencyModal(true)}
        style={{ backgroundImage: "url('/static/madera_oscura.jpg')" }}
        className="w-full bg-cover bg-center py-4 px-5 rounded-2xl border-2 border-[#5d3a1a] shadow-[0_8px_20px_rgba(42,27,18,0.28)] text-white flex items-center justify-between gap-3 hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
      >
        <div className="flex items-center gap-3 text-left">
          <span className="w-10 h-10 rounded-xl bg-orange-500/90 border border-amber-300/60 flex items-center justify-center shadow-inner shrink-0">
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z" />
            </svg>
          </span>
          <div>
            <span className="block font-black tracking-wide uppercase text-sm sm:text-base">
              Solicitar Urgencia 24/7
            </span>
            <span className="block text-[11px] font-medium text-amber-100/90">
              Asignación prioritaria con tarifa urgente transparente
            </span>
          </div>
        </div>
        <span className="text-xs font-black uppercase bg-white/15 border border-white/25 px-3 py-1.5 rounded-xl shrink-0">
          Activar
        </span>
      </button>

      {/* Categories Horizontal Carousel */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold text-[#2a1b12] uppercase tracking-wider">
            Categorías
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/catalog')}
            className="text-xs font-bold text-oku-terracotta-dark hover:underline cursor-pointer"
          >
            Ver catálogo y cotizador →
          </button>
        </div>

        <div className="relative flex items-center">
          <button
            type="button"
            onClick={() => scrollCarousel(-220)}
            aria-label="Desplazar categorías a la izquierda"
            className="hidden sm:flex absolute left-0 z-10 w-8 h-8 items-center justify-center rounded-full bg-[#d2b48c] border-2 border-[#8b4513] text-[#4a2f1e] font-bold shadow-md hover:bg-orange-400 hover:text-white transition-colors cursor-pointer"
          >
            ‹
          </button>

          <div
            ref={carouselRef}
            className="flex gap-3 overflow-x-auto no-scrollbar py-2 px-1 sm:px-10 w-full scroll-smooth"
          >
            {categories.map((cat, idx) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => onNavigate(`/catalog?category=${cat.key}`)}
                style={{
                  backgroundImage: `url('${idx % 2 === 0 ? '/static/madera_media.jpg' : '/static/madera_clara.jpg'}')`,
                }}
                className="min-w-[116px] p-3.5 rounded-2xl border-2 border-[#e8b760] bg-cover bg-center shadow-[0_6px_14px_rgba(42,27,18,0.2)] text-center flex flex-col items-center justify-center gap-1.5 hover:scale-[1.04] active:translate-y-0.5 transition-all shrink-0 cursor-pointer"
              >
                <span className="w-10 h-10 rounded-full bg-[#fdfaf5]/85 text-[#2a1b12] flex items-center justify-center shadow-xs border border-[#d4b996]">
                  <CategoryIcon categoryKey={cat.key} className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-black uppercase tracking-tight text-[#2a1b12] drop-shadow-[0_1px_0_rgba(255,255,255,0.75)] leading-tight">
                  {cat.label}
                </span>
                <span className="text-[10px] font-bold text-[#3d2b1f]">
                  {cat.task_count} servicios
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollCarousel(220)}
            aria-label="Desplazar categorías a la derecha"
            className="hidden sm:flex absolute right-0 z-10 w-8 h-8 items-center justify-center rounded-full bg-[#d2b48c] border-2 border-[#8b4513] text-[#4a2f1e] font-bold shadow-md hover:bg-orange-400 hover:text-white transition-colors cursor-pointer"
          >
            ›
          </button>
        </div>
      </section>

      {/* Featured Stone Service Cards */}
      <section className="bg-white/95 rounded-3xl p-5 shadow-md border border-[#d4b996]/60 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#2a1b12] uppercase tracking-wider">
            Más solicitados
          </h2>
          <span className="text-[11px] text-[#7a5d47] font-semibold">Okupo</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {FEATURED_SERVICES.map((srv) => {
            const minPrice = minPriceByCategory[srv.key];
            return (
              <button
                type="button"
                key={srv.key}
                onClick={() => onNavigate(`/catalog?category=${srv.key}`)}
                className="group flex flex-col items-center p-3 rounded-2xl bg-[#fffaf2] hover:bg-oku-peach-soft border border-[#eddac6] hover:border-[#f2b892] transition-all cursor-pointer text-center shadow-xs"
              >
                <div className="w-14 h-14 mb-2 flex items-center justify-center">
                  <img
                    src={srv.img}
                    alt={srv.name}
                    className="max-h-full max-w-full object-contain group-hover:scale-110 transition-transform"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
                <span className="text-xs font-extrabold text-oku-brown group-hover:text-oku-terracotta-dark">
                  {srv.name}
                </span>
                <span className="text-[10px] text-[#6b4f3a] leading-tight mt-0.5 line-clamp-1">
                  {srv.desc}
                </span>
                {minPrice !== undefined && (
                  <span className="mt-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Desde {money(minPrice)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Okupo Soluciones (Software & IT Support) Landing Card */}
      <a
        href="/static/empresas.html"
        style={{ backgroundImage: "url('/static/madera_oscura.jpg')" }}
        className="w-full bg-cover bg-center p-4 sm:p-5 rounded-2xl border-2 border-[#e8b760] shadow-lg text-[#fdfaf5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:brightness-110 transition-all"
      >
        <div className="space-y-1 text-left">
          <span className="inline-block text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#e8b760]/20 text-[#e8b760] border border-[#e8b760]/50">
            Nuevo · Okupo Soluciones
          </span>
          <span className="block font-extrabold text-sm sm:text-base">
            Software, Soporte TI e Infraestructura para negocios
          </span>
          <span className="block text-[11px] text-amber-100/90">
            Agenda de citas · Inventario · Autofacturación · Reportes · Sistemas operativos · Redes
          </span>
        </div>
        <span className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-[#e8b760] text-[#2a1b12] text-xs font-black shrink-0">
          Conocer más →
        </span>
      </a>

      {/* State-aware Collaborator Card */}
      {accountInfo.state === 'client' && (
        <button
          type="button"
          onClick={() => onNavigate('/collaborator/onboarding')}
          style={{ backgroundImage: "url('/static/madera_clara.jpg')" }}
          className="w-full bg-cover bg-center p-4 rounded-2xl border border-[#a67c52] shadow-md text-[#2a1b12] font-extrabold text-xs sm:text-sm flex items-center justify-between gap-3 hover:brightness-105 cursor-pointer"
        >
          <div className="text-left">
            <span className="block uppercase tracking-wide">¿Eres experto del hogar?</span>
            <span className="block text-[11px] font-semibold text-[#4a2f1e] mt-0.5">
              Completa tu alta como colaborador y recibe solicitudes en tu zona
            </span>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-[#2a1b12] text-[#fdfaf5] text-[11px] font-bold shrink-0">
            Comenzar
          </span>
        </button>
      )}
      {accountInfo.state === 'onboarding_incomplete' && (
        <button
          type="button"
          onClick={() => onNavigate('/collaborator/onboarding')}
          className="w-full p-4 rounded-2xl border-2 border-amber-300 bg-amber-50 text-amber-950 font-extrabold text-xs sm:text-sm flex items-center justify-between gap-3 hover:bg-amber-100 cursor-pointer"
        >
          <div className="text-left">
            <span className="block">Tu alta de colaborador está en progreso</span>
            <span className="block text-[11px] font-medium text-amber-900 mt-0.5">
              Siguiente paso: {accountInfo.nextStepLabel} · Documentos {accountInfo.uploadedDocsCount}/4
            </span>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-amber-700 text-white text-[11px] font-bold shrink-0">
            Continuar
          </span>
        </button>
      )}
      {accountInfo.state === 'pending_review' && (
        <button
          type="button"
          onClick={() => onNavigate('/collaborator/onboarding')}
          className="w-full p-4 rounded-2xl border-2 border-sky-300 bg-sky-50 text-sky-950 font-extrabold text-xs sm:text-sm flex items-center justify-between gap-3 hover:bg-sky-100 cursor-pointer"
        >
          <div className="text-left">
            <span className="block">✓ Solicitud enviada · En revisión</span>
            <span className="block text-[11px] font-medium text-sky-900 mt-0.5">
              Recibimos tus 4 documentos. Te avisaremos en cuanto un administrador la valide.
            </span>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-sky-700 text-white text-[11px] font-bold shrink-0">
            Ver estado
          </span>
        </button>
      )}
      {accountInfo.state === 'rejected' && (
        <button
          type="button"
          onClick={() => onNavigate('/collaborator/onboarding')}
          className="w-full p-4 rounded-2xl border-2 border-rose-300 bg-rose-50 text-rose-950 font-extrabold text-xs sm:text-sm flex items-center justify-between gap-3 hover:bg-rose-100 cursor-pointer"
        >
          <div className="text-left">
            <span className="block">Tu solicitud requiere correcciones</span>
            <span className="block text-[11px] font-medium text-rose-900 mt-0.5">
              {collaboratorStatus?.collaborator.rejection_reason ||
                'Revisa tus documentos para volver a enviarla.'}
            </span>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-rose-700 text-white text-[11px] font-bold shrink-0">
            Corregir
          </span>
        </button>
      )}
      {accountInfo.state === 'verified' && (
        <button
          type="button"
          onClick={() => onNavigate('/my-business')}
          className="w-full p-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50 text-emerald-950 font-extrabold text-xs sm:text-sm flex items-center justify-between gap-3 hover:bg-emerald-100 cursor-pointer"
        >
          <div className="text-left">
            <span className="block">✓ Ya eres colaborador verificado</span>
            <span className="block text-[11px] font-medium text-emerald-900 mt-0.5">
              Administra tu negocio y revisa solicitudes disponibles.
            </span>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-[11px] font-bold shrink-0">
            Mi negocio
          </span>
        </button>
      )}

      {/* Sticky Bottom Client Navigation */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md bg-[#2a1b12]/95 backdrop-blur-md text-[#fdfaf5] rounded-2xl px-2 py-1.5 shadow-2xl border border-[#e8b760]/60 flex items-center justify-around"
      >
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl bg-white/15 text-[#e8b760] text-[10px] font-bold cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span>Inicio</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/catalog')}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl hover:bg-white/10 text-[#fdfaf5]/85 text-[10px] font-semibold cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect width="7" height="7" x="3" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="3" rx="1" />
            <rect width="7" height="7" x="14" y="14" rx="1" />
            <rect width="7" height="7" x="3" y="14" rx="1" />
          </svg>
          <span>Catálogo</span>
        </button>

        <button
          type="button"
          onClick={() => setShowUrgencyModal(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-black shadow-sm cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z" />
          </svg>
          <span>Urgencia</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('/requests')}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl hover:bg-white/10 text-[#fdfaf5]/85 text-[10px] font-semibold cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
            <rect width="6" height="4" x="9" y="3" rx="1" />
          </svg>
          <span>Solicitudes</span>
        </button>

        {accountInfo.state !== 'admin' && (
          <button
            type="button"
            onClick={() =>
              onNavigate(
                accountInfo.state === 'verified' ? '/my-business' : '/collaborator/onboarding'
              )
            }
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl hover:bg-white/10 text-[#fdfaf5]/85 text-[10px] font-semibold cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
            </svg>
            <span>
              {accountInfo.state === 'verified'
                ? 'Negocio'
                : accountInfo.state === 'pending_review'
                ? 'En revisión'
                : accountInfo.state === 'onboarding_incomplete'
                ? 'Continuar'
                : accountInfo.state === 'rejected'
                ? 'Corregir'
                : 'Colaborar'}
            </span>
          </button>
        )}

        {session.rol === 'Admin' && (
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl hover:bg-white/10 text-amber-300 text-[10px] font-bold cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
            </svg>
            <span>Admin</span>
          </button>
        )}
      </nav>

      {/* Urgency Confirmation Modal */}
      {showUrgencyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="urgency-modal-title"
        >
          <div className="w-full max-w-xs bg-[#fdfaf5] rounded-3xl p-6 text-center border-2 border-[#a67c52] shadow-2xl space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z" />
              </svg>
            </div>
            <h3 id="urgency-modal-title" className="text-lg font-black text-[#2a1b12]">
              ¿Activar Modo Urgencia?
            </h3>
            <p className="text-xs font-medium text-[#5a3e2b]">
              Se aplicará la tarifa urgente por asignación inmediata 24/7 al cotizar tu servicio.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowUrgencyModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-[#5d3a1a] bg-white text-xs font-bold text-[#2a1b12] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUrgencyModal(false);
                  onNavigate('/catalog?urgent=1');
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#ff4500] hover:bg-[#e03d00] text-white text-xs font-bold cursor-pointer"
              >
                Aceptar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
