import React, { useEffect, useState, useCallback } from 'react';
import type {
  BusinessSchedule,
  BussinesCategory,
  CollaboratorStatusResponse,
  DaySchedule,
  ImageType,
  TransportType,
  UserSession,
} from '../types';
import {
  fetchCollaboratorStatus,
  onboardCollaborator,
  registerBusiness,
  updateBusinessFacilities,
  uploadCollaboratorDocument,
} from '../services/api';
import { LocationPickerMap } from './LocationPickerMap';
import { RobotAvatar } from './RobotAvatar';

const BotGuide: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <div className="flex items-start gap-2.5 p-3 sm:p-3.5 rounded-2xl bg-[#fff6eb] border border-[#f5cdb0] text-[#4a2b1d] shadow-xs">
    <RobotAvatar size="sm" className="shrink-0 mt-0.5" />
    <div className="text-xs leading-relaxed space-y-1 min-w-0">
      <div className="font-extrabold text-[#4a2b1d]">{title}</div>
      <div className="text-[#6c5243] space-y-1">{children}</div>
    </div>
  </div>
);

interface CollaboratorOnboardingViewProps {
  session: UserSession;
  onNavigate?: (path: string) => void;
  onBack: () => void;
}

const CATEGORIES: { value: BussinesCategory; label: string }[] = [
  { value: 'Locksmith', label: 'Cerrajería' },
  { value: 'Plumbing', label: 'Plomería' },
  { value: 'Electricity', label: 'Electricidad' },
  { value: 'Cleaning', label: 'Limpieza General' },
  { value: 'FurnitureCleaning', label: 'Limpieza de Muebles' },
  { value: 'Assembly', label: 'Armado' },
  { value: 'Carpentry', label: 'Carpintería' },
  { value: 'Masonry', label: 'Albañilería' },
  { value: 'Painting', label: 'Pintura' },
  { value: 'Blacksmithing', label: 'Herrería' },
  { value: 'Freight', label: 'Fletes' },
  { value: 'Installations', label: 'Instalaciones' },
  { value: 'Automotive', label: 'Autos' },
  { value: 'Gardening', label: 'Jardinería' },
  { value: 'General', label: 'General' },
];

const TRANSPORT_OPTIONS: { value: TransportType; label: string }[] = [
  { value: 'Walking', label: 'A pie' },
  { value: 'Bicycle', label: 'Bicicleta' },
  { value: 'Motorcycle', label: 'Motocicleta' },
  { value: 'Car', label: 'Automóvil' },
  { value: 'Van', label: 'Camioneta / Van' },
  { value: 'Truck', label: 'Camión / Flete' },
  { value: 'PublicTransit', label: 'Transporte público' },
  { value: 'None', label: 'Sin vehículo / remoto' },
];

const WEEK_DAYS: { key: string; label: string; short: string }[] = [
  { key: 'mon', label: 'Lunes', short: 'L' },
  { key: 'tue', label: 'Martes', short: 'M' },
  { key: 'wed', label: 'Miércoles', short: 'X' },
  { key: 'thu', label: 'Jueves', short: 'J' },
  { key: 'fri', label: 'Viernes', short: 'V' },
  { key: 'sat', label: 'Sábado', short: 'S' },
  { key: 'sun', label: 'Domingo', short: 'D' },
];

const DEFAULT_DAYS: DaySchedule[] = WEEK_DAYS.map((d) => ({
  day: d.key,
  enabled: d.key !== 'sun',
  open: '09:00',
  close: d.key === 'sat' ? '15:00' : '18:00',
}));

const DOC_LABELS: { type: ImageType; title: string; hint: string }[] = [
  { type: 'Ine', title: 'INE / Identificación oficial', hint: 'JPG, PNG, WEBP o PDF (máx. 10 MB)' },
  { type: 'CartaPolicia', title: 'Carta de no antecedentes', hint: 'JPG, PNG, WEBP o PDF (máx. 10 MB)' },
  { type: 'ComprobanteDomicilio', title: 'Comprobante de domicilio', hint: 'JPG, PNG, WEBP o PDF (máx. 10 MB)' },
  { type: 'Selfie', title: 'Selfie de verificación', hint: 'JPG, PNG o WEBP (máx. 10 MB)' },
];

const MAX_FILE_BYTES = 10 * 1024 * 1024;

type SaveState = 'idle' | 'saving' | 'saved';

export const CollaboratorOnboardingView: React.FC<CollaboratorOnboardingViewProps> = ({
  session,
  onNavigate,
  onBack,
}) => {
  const [status, setStatus] = useState<CollaboratorStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [businessSaveState, setBusinessSaveState] = useState<SaveState>('idle');
  const [facilitiesSaveState, setFacilitiesSaveState] = useState<SaveState>('idle');
  const [uploadingDoc, setUploadingDoc] = useState<ImageType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Business form
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<BussinesCategory>('Plumbing');
  const [inventory, setInventory] = useState('');
  const [bio, setBio] = useState('');
  const [acceptsInvoicing, setAcceptsInvoicing] = useState(false);

  // Structured facilities form
  const [days, setDays] = useState<DaySchedule[]>(DEFAULT_DAYS);
  const [acceptsUrgent, setAcceptsUrgent] = useState(false);
  const [urgentNotes, setUrgentNotes] = useState('');
  const [transportType, setTransportType] = useState<TransportType>('Motorcycle');
  const [coverage, setCoverage] = useState('');
  const [excludeUnsafeZones, setExcludeUnsafeZones] = useState(false);
  const [baseLat, setBaseLat] = useState<number | null>(19.4326);
  const [baseLng, setBaseLng] = useState<number | null>(-99.1332);
  const [radiusKm, setRadiusKm] = useState<number>(8);

  const isAdmin = session.rol === 'Admin';

  const loadStatus = useCallback(async () => {
    if (isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCollaboratorStatus(session.token);
      setStatus(data);
      if (data?.business) {
        setBusinessName(data.business.name);
        setAddress(data.business.address);
        setCategory(data.business.category);
        setInventory(data.business.inventory || '');
        setBio(data.business.bio || '');
        setAcceptsInvoicing(Boolean(data.business.accepts_invoicing));
        setCoverage(data.business.coverage || '');
        setExcludeUnsafeZones(Boolean(data.business.exclude_unsafe_zones));
        if (typeof data.business.base_lat === 'number') setBaseLat(data.business.base_lat);
        if (typeof data.business.base_lng === 'number') setBaseLng(data.business.base_lng);
        if (typeof data.business.coverage_radius_km === 'number') {
          setRadiusKm(data.business.coverage_radius_km);
        }
        if (data.business.transport_type) {
          setTransportType(data.business.transport_type as TransportType);
        }
        if (data.business.schedule_config?.days?.length) {
          setDays(data.business.schedule_config.days);
          setAcceptsUrgent(Boolean(data.business.schedule_config.accepts_urgent_24_7));
          setUrgentNotes(data.business.schedule_config.urgent_notes || '');
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu estado.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, session.token]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleStartOnboarding = async () => {
    setStarting(true);
    setError(null);
    setNotice(null);
    try {
      await onboardCollaborator(session.token);
      await loadStatus();
      setNotice('Proceso iniciado. Ahora registra los datos de tu negocio.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar el onboarding.');
    } finally {
      setStarting(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusinessSaveState('saving');
    setError(null);
    setNotice(null);
    try {
      await registerBusiness(session.token, {
        name: businessName.trim(),
        address: address.trim(),
        category,
        services: status?.business?.services ?? [],
        inventory: inventory.trim() || null,
        bio: bio.trim() || null,
        accepts_invoicing: acceptsInvoicing,
      });
      await loadStatus();
      setBusinessSaveState('saved');
      setNotice('Datos del negocio guardados.');
      window.setTimeout(() => setBusinessSaveState('idle'), 2800);
    } catch (err: unknown) {
      setBusinessSaveState('idle');
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los datos.');
    }
  };

  const handleSaveFacilities = async (e: React.FormEvent) => {
    e.preventDefault();
    setFacilitiesSaveState('saving');
    setError(null);
    setNotice(null);

    const scheduleConfig: BusinessSchedule = {
      days,
      accepts_urgent_24_7: acceptsUrgent,
      urgent_notes: urgentNotes.trim() || null,
    };

    try {
      await updateBusinessFacilities(session.token, {
        schedule: null,
        schedule_config: scheduleConfig,
        transport: null,
        transport_type: transportType,
        coverage: coverage.trim() || null,
        coordinates: null,
        exclude_unsafe_zones: excludeUnsafeZones,
        base_lat: baseLat,
        base_lng: baseLng,
        coverage_radius_km: radiusKm,
      });
      await loadStatus();
      setFacilitiesSaveState('saved');
      setNotice('Horarios, transporte y cobertura guardados.');
      window.setTimeout(() => setFacilitiesSaveState('idle'), 2800);
    } catch (err: unknown) {
      setFacilitiesSaveState('idle');
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las facilidades.');
    }
  };

  const updateDay = (dayKey: string, patch: Partial<DaySchedule>) => {
    setFacilitiesSaveState('idle');
    setDays((prev) => prev.map((d) => (d.day === dayKey ? { ...d, ...patch } : d)));
  };

  const applyPreset = (preset: 'lv' | 'ls' | 'all') => {
    setFacilitiesSaveState('idle');
    setDays(
      WEEK_DAYS.map((d) => {
        if (preset === 'lv') {
          return {
            day: d.key,
            enabled: !['sat', 'sun'].includes(d.key),
            open: '09:00',
            close: '18:00',
          };
        }
        if (preset === 'ls') {
          return {
            day: d.key,
            enabled: d.key !== 'sun',
            open: '08:00',
            close: '20:00',
          };
        }
        return { day: d.key, enabled: true, open: '08:00', close: '22:00' };
      })
    );
  };

  const handleUploadDoc = async (docType: ImageType, file: File | null) => {
    if (!file) return;
    setError(null);
    setNotice(null);

    if (file.size > MAX_FILE_BYTES) {
      setError('El archivo supera el tamaño máximo permitido (10 MB).');
      return;
    }

    setUploadingDoc(docType);
    try {
      const resp = await uploadCollaboratorDocument(session.token, docType, file);
      await loadStatus();
      if (resp.missing_documents.length === 0) {
        setNotice(
          '¡Los 4 documentos están completos! Tu solicitud pasó a revisión administrativa.'
        );
      } else {
        setNotice(
          `Documento subido correctamente. Faltan ${resp.missing_documents.length} documento(s) para enviar a revisión.`
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error subiendo documento.');
    } finally {
      setUploadingDoc(null);
    }
  };

  if (isAdmin) {
    return (
      <div className="w-full max-w-2xl mx-auto px-3 py-6 space-y-4 animate-fade-in">
        <div className="bg-white rounded-3xl p-6 shadow-md border border-amber-200 text-center space-y-3">
          <h2 className="text-xl font-extrabold text-[#2a1b12]">
            Las cuentas Admin no pueden ser colaboradores
          </h2>
          <p className="text-xs text-gray-600">
            Por separación de funciones y seguridad, las cuentas con rol Administrador solo
            revisan y aprueban solicitudes desde el panel Admin.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate?.('/admin')}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 cursor-pointer"
            >
              Ir a Panel Admin
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#2a1b12] bg-[#fdfaf5] border border-[#d4b996] cursor-pointer"
            >
              ← Inicio
            </button>
          </div>
        </div>
      </div>
    );
  }

  const uploadedTypes = new Set(status?.uploaded_documents.map((d) => d.image_type) ?? []);
  const state = status?.collaborator.state;
  const hasSavedBusiness = Boolean(status?.business);
  const isVerified = state === 'Verified';
  const firstName = session.user.name.trim().split(/\s+/)[0] || session.user.name;

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-5 pb-16 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-[#2a1b12] tracking-tight">
            {isVerified ? 'Editar mi negocio' : 'Alta de Colaborador'}
          </h2>
          <p className="text-xs text-[#5a3e2b]">
            {isVerified
              ? 'Actualiza horario, transporte, cobertura y documentos de tu negocio.'
              : 'Completa tu negocio paso a paso y sube tus 4 documentos cuando los tengas.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl text-xs font-bold text-[#2a1b12] bg-white border border-[#d4b996] hover:bg-[#fdfaf5] cursor-pointer shrink-0"
        >
          ← Volver
        </button>
      </div>

      {/* Saludo inicial del Bot de Okupo */}
      <BotGuide title={`¡Hola, ${firstName}! Soy el bot de Okupo`}>
        <p>
          Te acompaño paso a paso para armar tu perfil. Cada dato que llenes ayuda a que los
          clientes confíen en ti y te lleguen solicitudes que sí encajen con tu oficio y zona.
        </p>
      </BotGuide>

      {isVerified && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>✓ Tu negocio ya está verificado y activo en Okupo.</span>
          <button
            type="button"
            onClick={() => onNavigate?.('/my-business')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 cursor-pointer"
          >
            Ver perfil de tu negocio →
          </button>
        </div>
      )}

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
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 shadow-sm border border-gray-100">
          Cargando estado de verificación...
        </div>
      ) : !status ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-[#d4b996]/70 text-center space-y-4">
          <p className="text-sm text-gray-700">
            Tu cuenta inicia como <strong>Cliente</strong>. Al completar tu perfil y ser verificado
            por un administrador, pasarás a <strong>Colaborador</strong>.
          </p>
          <p className="text-xs text-gray-500">
            Te recomendamos revisar el{' '}
            <a
              href="/static/docs/contrato_tecnicos.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-oku-terracotta-dark font-semibold hover:underline"
            >
              Contrato de Técnicos
            </a>
            .
          </p>
          <button
            type="button"
            onClick={handleStartOnboarding}
            disabled={starting}
            className="w-full sm:w-auto px-6 py-3 rounded-2xl text-sm font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {starting ? 'Iniciando...' : 'Comenzar registro de colaborador'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status Banner */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#d4b996]/60 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
                Estado actual
              </div>
              <div className="text-sm font-extrabold text-[#2a1b12]">{state}</div>
            </div>
            <div className="text-xs text-gray-600">
              Documentos: <strong>{uploadedTypes.size}/4</strong>
            </div>
          </div>

          {state === 'Rejected' && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs space-y-1">
              <div className="font-bold">Solicitud rechazada</div>
              <div>
                Motivo:{' '}
                {status.collaborator.rejection_reason ||
                  'No se especificó un motivo. Revisa y vuelve a subir tus documentos.'}
              </div>
            </div>
          )}

          {/* Guía Bot antes de Datos del negocio */}
          <BotGuide title="Cuéntale a los clientes de tu negocio.">
            <p>
              Usa un nombre fácil de recordar, elige tu categoría principal y añade tu herramienta
              básica. Tu dirección base sirve como punto de partida para ubicar tus trabajos y no se
              publica exacta a desconocidos.
            </p>
          </BotGuide>

          {/* Step 2: Business Info */}
          <form
            onSubmit={handleSaveBusiness}
            className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-[#d4b996]/60 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-[#2a1b12]">1. Datos de tu negocio</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => {
                  setBusinessSaveState('idle');
                  setBusinessName(e.target.value);
                }}
                placeholder="Nombre del negocio o taller"
                className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-oku-terracotta focus:outline-none"
              />
              <select
                value={String(category)}
                onChange={(e) => {
                  setBusinessSaveState('idle');
                  setCategory(e.target.value as BussinesCategory);
                }}
                className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:border-oku-terracotta focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={String(c.value)} value={String(c.value)}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => {
                setBusinessSaveState('idle');
                setAddress(e.target.value);
              }}
              placeholder="Dirección base del negocio"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-oku-terracotta focus:outline-none"
            />
            <input
              type="text"
              value={inventory}
              onChange={(e) => {
                setBusinessSaveState('idle');
                setInventory(e.target.value);
              }}
              placeholder="Maletín / herramientas principales (opcional)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-oku-terracotta focus:outline-none"
            />
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => {
                setBusinessSaveState('idle');
                setBio(e.target.value);
              }}
              placeholder="Cuéntale a los clientes tu experiencia y garantía (opcional)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-oku-terracotta focus:outline-none"
            />
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2a1b12] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptsInvoicing}
                onChange={(e) => {
                  setBusinessSaveState('idle');
                  setAcceptsInvoicing(e.target.checked);
                }}
                className="h-4 w-4 accent-oku-terracotta rounded"
              />
              <span>Emito factura CFDI (aparecerá insignia en tu perfil)</span>
            </label>
            <button
              type="submit"
              disabled={businessSaveState === 'saving'}
              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-60 ${
                businessSaveState === 'saved'
                  ? 'bg-emerald-700'
                  : 'bg-oku-terracotta hover:bg-oku-terracotta-dark'
              }`}
            >
              {businessSaveState === 'saving'
                ? 'Guardando...'
                : businessSaveState === 'saved'
                ? '✓ Guardado'
                : hasSavedBusiness
                ? 'Actualizar negocio'
                : 'Guardar negocio'}
            </button>
          </form>

          {/* Step 3: Structured Schedule, Transport & Coverage Map */}
          {status.business && (
            <>
              <BotGuide title="Horario, urgencias y cómo se calcula tu pago">
                <p>
                  <strong>• Tarifa Media (nivel medio):</strong> aplica entre semana de{' '}
                  <strong>18:00 a 22:59</strong>, sábados, domingos y días festivos oficiales en
                  México. Paga más que el horario habitual diurno (Lun–Vie 08:00–17:59).
                </p>
                <p>
                  <strong>• Urgencias 24/7 y sus beneficios:</strong> si activas urgencias, podrás
                  recibir solicitudes nocturnas (<strong>23:00–07:59</strong>) o emergencias
                  activadas por el cliente: tienen la <strong>tarifa más alta</strong>, prioridad en
                  la asignación y menos competencia.
                </p>
                <p>
                  <strong>• Vehículo y tu pago:</strong> recibes el <strong>75% bruto</strong> del
                  total cotizado menos retenciones fiscales (1% ISR + 8% IVA + 1.5% IMSS = 10.5%).
                  Hoy el tipo de vehículo <strong>no modifica automáticamente la tarifa</strong>,
                  pero ayuda a asignarte trabajos acordes a tu carga/herramienta y a estimar tus
                  gastos reales de traslado al ofertar.
                </p>
              </BotGuide>

              <form
                onSubmit={handleSaveFacilities}
              className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-[#d4b996]/60 space-y-4"
            >
              <h3 className="text-sm font-extrabold text-[#2a1b12]">
                2. Horario, transporte y cobertura
              </h3>

              {/* Transporte estructurado */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a3e2b]">
                  Medio de transporte
                </label>
                <select
                  value={transportType}
                  onChange={(e) => {
                    setFacilitiesSaveState('idle');
                    setTransportType(e.target.value as TransportType);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:border-oku-terracotta focus:outline-none"
                >
                  {TRANSPORT_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Agenda / reloj */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#5a3e2b]">
                    Agenda semanal y días no laborales
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyPreset('lv')}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#f4ebda] text-[#2a1b12] hover:bg-[#e8d9be] cursor-pointer"
                    >
                      Lun–Vie 9–18
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset('ls')}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#f4ebda] text-[#2a1b12] hover:bg-[#e8d9be] cursor-pointer"
                    >
                      Lun–Sáb 8–20
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset('all')}
                      className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#f4ebda] text-[#2a1b12] hover:bg-[#e8d9be] cursor-pointer"
                    >
                      Lun–Dom 8–22
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {WEEK_DAYS.map((meta) => {
                    const dayObj = days.find((d) => d.day === meta.key) || {
                      day: meta.key,
                      enabled: false,
                      open: '09:00',
                      close: '18:00',
                    };
                    return (
                      <div
                        key={meta.key}
                        className={`p-2.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${
                          dayObj.enabled
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : 'bg-gray-50 border-gray-200 opacity-75'
                        }`}
                      >
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2a1b12] min-w-[108px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dayObj.enabled}
                            onChange={(e) => updateDay(meta.key, { enabled: e.target.checked })}
                            className="h-4 w-4 accent-oku-terracotta rounded"
                          />
                          <span>{meta.label}</span>
                        </label>
                        {dayObj.enabled ? (
                          <div className="flex items-center gap-1.5 text-xs">
                            <input
                              type="time"
                              value={dayObj.open}
                              onChange={(e) => updateDay(meta.key, { open: e.target.value })}
                              className="px-2 py-1 rounded-lg border border-gray-300 bg-white text-xs"
                            />
                            <span className="text-gray-500">a</span>
                            <input
                              type="time"
                              value={dayObj.close}
                              onChange={(e) => updateDay(meta.key, { close: e.target.value })}
                              className="px-2 py-1 rounded-lg border border-gray-300 bg-white text-xs"
                            />
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-gray-400">
                            Día no laboral
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Urgencias 24/7 */}
              <div className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-2">
                <label className="flex items-start gap-2.5 text-xs font-bold text-rose-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptsUrgent}
                    onChange={(e) => {
                      setFacilitiesSaveState('idle');
                      setAcceptsUrgent(e.target.checked);
                    }}
                    className="h-4 w-4 mt-0.5 accent-rose-600 rounded"
                  />
                  <span>
                    ⚡ Disponible para urgencias 24/7
                    <span className="block text-[11px] font-normal text-rose-800/80">
                      Te mostraremos en solicitudes de emergencia fuera de horario regular.
                    </span>
                  </span>
                </label>
                {acceptsUrgent && (
                  <input
                    type="text"
                    value={urgentNotes}
                    onChange={(e) => {
                      setFacilitiesSaveState('idle');
                      setUrgentNotes(e.target.value);
                    }}
                    placeholder="Notas opcionales (ej. solo fugas graves o cerrajería)"
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs"
                  />
                )}
              </div>

              {/* Mapa de cobertura y zonas grises */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5a3e2b]">
                  Zona de cobertura en mapa ({radiusKm} km)
                </label>
                <LocationPickerMap
                  address={coverage}
                  lat={baseLat}
                  lng={baseLng}
                  radiusKm={radiusKm}
                  placeholder="Busca tu colonia base o zona principal..."
                  onChange={(loc) => {
                    setFacilitiesSaveState('idle');
                    setCoverage(loc.neighborhood || loc.address);
                    setBaseLat(loc.lat);
                    setBaseLng(loc.lng);
                  }}
                />
                <div className="flex items-center gap-3 px-1">
                  <span className="text-[11px] font-bold text-[#5a3e2b] shrink-0">Radio:</span>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    step={1}
                    value={radiusKm}
                    onChange={(e) => {
                      setFacilitiesSaveState('idle');
                      setRadiusKm(Number(e.target.value));
                    }}
                    className="flex-1 accent-oku-terracotta"
                  />
                  <span className="text-xs font-extrabold text-oku-terracotta-dark w-12 text-right">
                    {radiusKm} km
                  </span>
                </div>
                <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs font-semibold text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={excludeUnsafeZones}
                    onChange={(e) => {
                      setFacilitiesSaveState('idle');
                      setExcludeUnsafeZones(e.target.checked);
                    }}
                    className="h-4 w-4 mt-0.5 accent-amber-600 rounded"
                  />
                  <span>
                    Prefiero no atender zonas de riesgo ("zonas grises")
                    <span className="block text-[11px] font-normal text-amber-900/80">
                      Opción preventiva en evaluación para priorizar tu seguridad.
                    </span>
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={facilitiesSaveState === 'saving'}
                className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-60 ${
                  facilitiesSaveState === 'saved'
                    ? 'bg-emerald-700'
                    : 'bg-oku-terracotta hover:bg-oku-terracotta-dark'
                }`}
              >
                {facilitiesSaveState === 'saving'
                  ? 'Guardando...'
                  : facilitiesSaveState === 'saved'
                  ? '✓ Guardado'
                  : 'Actualizar horarios y cobertura'}
              </button>
              </form>
            </>
          )}

          {/* Guía Bot antes de Documentos */}
          <BotGuide title="¿Por qué pedimos estos 4 documentos?">
            <p>
              Validamos tu identidad (INE, selfie, comprobante y carta de no antecedentes) para
              proteger tanto a clientes como a técnicos dentro de Okupo. Solo los{' '}
              <strong>administradores</strong> pueden revisarlos y puedes subirlos uno por uno en
              distintas sesiones.
            </p>
          </BotGuide>

          {/* Step 4: Documents */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-[#d4b996]/60 space-y-3">
            <h3 className="text-sm font-extrabold text-[#2a1b12]">
              3. Documentos de verificación ({uploadedTypes.size}/4)
            </h3>
            <p className="text-xs text-gray-500">
              Sube cada documento conforme lo tengas disponible. Tu solicitud pasará a revisión
              automáticamente al completar los 4.
            </p>
            <div className="space-y-2.5">
              {DOC_LABELS.map((doc) => {
                const isUploaded = uploadedTypes.has(doc.type);
                const isBusy = uploadingDoc === doc.type;
                return (
                  <div
                    key={doc.type}
                    className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                      isUploaded
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-gray-50 border-gray-200'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                        <span>{isUploaded ? '✓' : '○'}</span>
                        <span>{doc.title}</span>
                      </div>
                      <div className="text-[11px] text-gray-500">{doc.hint}</div>
                    </div>
                    <label className="inline-flex items-center justify-center px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-gray-300 hover:bg-gray-50 cursor-pointer">
                      {isBusy ? 'Subiendo...' : isUploaded ? 'Reemplazar' : 'Subir archivo'}
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf"
                        className="hidden"
                        disabled={isBusy}
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          e.target.value = '';
                          handleUploadDoc(doc.type, file);
                        }}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
