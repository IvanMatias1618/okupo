import React, { useEffect, useState, useCallback } from 'react';
import type {
  BussinesCategory,
  CollaboratorStatusResponse,
  ImageType,
  UserSession,
} from '../types';
import {
  fetchCollaboratorStatus,
  onboardCollaborator,
  registerBusiness,
  updateBusinessFacilities,
  uploadCollaboratorDocument,
} from '../services/api';

interface CollaboratorOnboardingViewProps {
  session: UserSession;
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

const DOC_LABELS: { type: ImageType; title: string; hint: string }[] = [
  { type: 'Ine', title: 'INE / Identificación oficial', hint: 'JPG, PNG, WEBP o PDF (máx. 10 MB)' },
  { type: 'CartaPolicia', title: 'Carta de no antecedentes', hint: 'JPG, PNG, WEBP o PDF (máx. 10 MB)' },
  { type: 'ComprobanteDomicilio', title: 'Comprobante de domicilio', hint: 'JPG, PNG, WEBP o PDF (máx. 10 MB)' },
  { type: 'Selfie', title: 'Selfie de verificación', hint: 'JPG, PNG o WEBP (máx. 10 MB)' },
];

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const CollaboratorOnboardingView: React.FC<CollaboratorOnboardingViewProps> = ({
  session,
  onBack,
}) => {
  const [status, setStatus] = useState<CollaboratorStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState<ImageType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Business form
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<BussinesCategory>('Plumbing');
  const [inventory, setInventory] = useState('');

  // Facilities form
  const [schedule, setSchedule] = useState('');
  const [transport, setTransport] = useState('');
  const [coverage, setCoverage] = useState('');
  const [coordinates, setCoordinates] = useState('');

  const loadStatus = useCallback(async () => {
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
        setSchedule(data.business.schedule || '');
        setTransport(data.business.transport || '');
        setCoverage(data.business.coverage || '');
        setCoordinates(data.business.coordinates || '');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu estado.');
    } finally {
      setLoading(false);
    }
  }, [session.token]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleStartOnboarding = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onboardCollaborator(session.token);
      await loadStatus();
      setNotice('Proceso iniciado. Ahora registra los datos de tu negocio.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar el onboarding.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await registerBusiness(session.token, {
        name: businessName.trim(),
        address: address.trim(),
        category,
        services: status?.business?.services ?? [],
        inventory: inventory.trim() || null,
      });
      await loadStatus();
      setNotice('Datos del negocio guardados.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los datos.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFacilities = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateBusinessFacilities(session.token, {
        schedule: schedule.trim() || null,
        transport: transport.trim() || null,
        coverage: coverage.trim() || null,
        coordinates: coordinates.trim() || null,
      });
      await loadStatus();
      setNotice('Horarios y cobertura guardados.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar las facilidades.');
    } finally {
      setSaving(false);
    }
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

  const uploadedTypes = new Set(status?.uploaded_documents.map((d) => d.image_type) ?? []);
  const state = status?.collaborator.state;

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-6 space-y-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            Alta de Colaborador
          </h2>
          <p className="text-xs text-gray-500">
            Puedes subir tus documentos uno por uno en distintas sesiones.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 cursor-pointer"
        >
          ← Volver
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
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 shadow-sm border border-gray-100">
          Cargando estado de verificación...
        </div>
      ) : !status ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-gray-100 text-center space-y-4">
          <p className="text-sm text-gray-600">
            Tu cuenta inicia como <strong>Cliente</strong>. Al completar tu perfil y ser verificado
            por un administrador, pasarás a <strong>Colaborador</strong>.
          </p>
          <p className="text-xs text-gray-500">
            Al iniciar, te recomendamos revisar el{' '}
            <a
              href="/static/docs/contrato_tecnicos.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-700 font-semibold hover:underline"
            >
              Contrato de Técnicos
            </a>
            .
          </p>
          <button
            type="button"
            onClick={handleStartOnboarding}
            disabled={saving}
            className="px-6 py-3 rounded-2xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Iniciando...' : 'Comenzar registro de colaborador'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status Banner */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-bold text-gray-400">
                Estado actual
              </div>
              <div className="text-sm font-extrabold text-gray-900">{state}</div>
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

          {state === 'Verified' && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
              ✓ Tu perfil ha sido verificado. Cierra sesión y vuelve a entrar si tu rol aún se
              muestra como Cliente.
            </div>
          )}

          {/* Step 2: Business Info */}
          <form
            onSubmit={handleSaveBusiness}
            className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-gray-900">1. Datos de tu negocio</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Nombre del negocio o taller"
                className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
              />
              <select
                value={String(category)}
                onChange={(e) => setCategory(e.target.value as BussinesCategory)}
                className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:border-emerald-500 focus:outline-none"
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
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Dirección base"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={inventory}
              onChange={(e) => setInventory(e.target.value)}
              placeholder="Maletín / herramientas principales (opcional)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              Guardar negocio
            </button>
          </form>

          {/* Step 3: Facilities */}
          {status.business && (
            <form
              onSubmit={handleSaveFacilities}
              className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3"
            >
              <h3 className="text-sm font-extrabold text-gray-900">2. Horarios y cobertura</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="Horario (ej: Lun-Vie 9:00-18:00)"
                  className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={transport}
                  onChange={(e) => setTransport(e.target.value)}
                  placeholder="Transporte (ej: Moto, camioneta)"
                  className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={coverage}
                  onChange={(e) => setCoverage(e.target.value)}
                  placeholder="Zona de cobertura"
                  className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={coordinates}
                  onChange={(e) => setCoordinates(e.target.value)}
                  placeholder="Coordenadas (opcional)"
                  className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                Guardar horarios y cobertura
              </button>
            </form>
          )}

          {/* Step 4: Documents one-by-one */}
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100 space-y-3">
            <h3 className="text-sm font-extrabold text-gray-900">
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
