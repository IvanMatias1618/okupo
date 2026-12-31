import React, { useEffect, useState, useCallback } from 'react';
import type {
  CatalogResponse,
  CatalogTaskItem,
  OkupoClickQuote,
  SavedAddress,
  UrgencyTier,
  UserSession,
} from '../types';
import {
  createServiceRequest,
  fetchCatalog,
  fetchMyAddresses,
  requestQuote,
} from '../services/api';
import { LocationPickerMap } from './LocationPickerMap';

interface CatalogQuoteViewProps {
  initialCategory?: string;
  initialForceUrgent?: boolean;
  initialTaskId?: string;
  session?: UserSession | null;
  onRequestCreated?: (requestId: string) => void;
  onRequireLogin?: () => void;
  onBack: () => void;
  backLabel: string;
}

const TIER_LABEL: Record<UrgencyTier, { text: string; classes: string }> = {
  normal: { text: 'Tarifa Normal (diurna)', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  medium: { text: 'Tarifa Media (tarde/fin/festivo)', classes: 'bg-amber-100 text-amber-800 border-amber-200' },
  urgent: { text: 'Tarifa Urgente (nocturna/emergencia)', classes: 'bg-rose-100 text-rose-800 border-rose-200' },
};

const money = (value: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(value);

export const CatalogQuoteView: React.FC<CatalogQuoteViewProps> = ({
  initialCategory = 'all',
  initialForceUrgent = false,
  initialTaskId = '',
  session = null,
  onRequestCreated,
  onRequireLogin,
  onBack,
  backLabel,
}) => {
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'all');
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTask, setSelectedTask] = useState<CatalogTaskItem | null>(null);
  const [forceUrgent, setForceUrgent] = useState(initialForceUrgent);
  const [quote, setQuote] = useState<OkupoClickQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [autoQuotedTaskId, setAutoQuotedTaskId] = useState('');

  // Create request form inside active quote
  const [reqDescription, setReqDescription] = useState('');
  const [reqAddress, setReqAddress] = useState('');
  const [reqNeighborhood, setReqNeighborhood] = useState<string | null>(null);
  const [reqPostalCode, setReqPostalCode] = useState<string | null>(null);
  const [reqLat, setReqLat] = useState<number | null>(null);
  const [reqLng, setReqLng] = useState<number | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [creatingRequest, setCreatingRequest] = useState(false);

  useEffect(() => {
    if (!session) {
      setSavedAddresses([]);
      return;
    }
    let active = true;
    fetchMyAddresses(session.token)
      .then((list) => {
        if (!active) return;
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) || list[0];
          setReqAddress((prev) => (prev.trim() ? prev : def.address_line));
        }
      })
      .catch(() => {
        // Silencioso si no hay direcciones o falla temporalmente
      });
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'all');
  }, [initialCategory]);

  const loadCatalog = useCallback(async (category: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCatalog(category);
      setCatalog(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog(selectedCategory);
  }, [loadCatalog, selectedCategory]);

  const handleQuote = useCallback(async (item: CatalogTaskItem, urgent: boolean) => {
    setSelectedTask(item);
    setForceUrgent(urgent);
    setQuoting(true);
    setError(null);
    try {
      const q = await requestQuote({ task: item.task, force_urgent: urgent });
      setQuote(q);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo obtener la cotización.');
    } finally {
      setQuoting(false);
    }
  }, []);

  useEffect(() => {
    if (!initialTaskId || !catalog || autoQuotedTaskId === initialTaskId) return;
    const target = catalog.tasks.find((item) => item.id === initialTaskId);
    if (target) {
      setAutoQuotedTaskId(initialTaskId);
      handleQuote(target, initialForceUrgent);
    }
  }, [autoQuotedTaskId, catalog, handleQuote, initialForceUrgent, initialTaskId]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    if (!session) {
      onRequireLogin?.();
      return;
    }
    setCreatingRequest(true);
    setError(null);
    try {
      const created = await createServiceRequest(session.token, {
        task: selectedTask.task,
        description: reqDescription,
        address: reqAddress,
        coordinates:
          reqLat !== null && reqLng !== null ? `${reqLat.toFixed(6)}, ${reqLng.toFixed(6)}` : null,
        neighborhood: reqNeighborhood,
        postal_code: reqPostalCode,
        lat: reqLat,
        lng: reqLng,
        force_urgent: forceUrgent,
      });
      setReqDescription('');
      setReqAddress('');
      setReqNeighborhood(null);
      setReqPostalCode(null);
      setReqLat(null);
      setReqLng(null);
      onRequestCreated?.(created.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la solicitud.');
    } finally {
      setCreatingRequest(false);
    }
  };

  const currentTierInfo = catalog ? TIER_LABEL[catalog.current_tier] : null;

  return (
    <div className="w-full max-w-2xl mx-auto px-3 py-6 space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
            Catálogo y Cotizador Okupo
          </h2>
          <p className="text-xs text-gray-500">
            Precios oficiales en tiempo real con desglose transparente.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 cursor-pointer shrink-0"
        >
          ← {backLabel}
        </button>
      </div>

      {currentTierInfo && (
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${currentTierInfo.classes}`}>
          <span>Horario actual CDMX:</span>
          <span>{currentTierInfo.text}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          ✕ {error}
        </div>
      )}

      {/* Category Filter Pills */}
      {catalog && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-oku-terracotta text-white'
                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            Todas
          </button>
          {catalog.categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                selectedCategory === cat.key
                  ? 'bg-oku-terracotta text-white'
                  : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {cat.label} ({cat.task_count})
            </button>
          ))}
        </div>
      )}

      {/* Active Quote Card */}
      {selectedTask && (
        <div className="bg-white rounded-3xl p-5 shadow-md border border-oku-peach space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-oku-terracotta-dark">
                Cotización Okupo
              </div>
              <h3 className="text-lg font-extrabold text-gray-900">{selectedTask.label}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedTask(null);
                setQuote(null);
              }}
              className="text-xs font-bold text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              Cerrar
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={forceUrgent}
              onChange={(e) => handleQuote(selectedTask, e.target.checked)}
              className="h-4 w-4 accent-rose-600 rounded"
            />
            <span>Botón de emergencia (aplicar tarifa urgente)</span>
          </label>

          {quoting ? (
            <div className="text-xs text-gray-500 py-2">Calculando cotización...</div>
          ) : (
            quote && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-oku-peach-soft border border-oku-peach">
                  <div>
                    <div className="text-xs text-oku-terracotta-dark font-medium">
                      {TIER_LABEL[quote.tier].text}
                    </div>
                    <div className="text-2xl font-extrabold text-oku-brown">
                      {money(quote.unit_price)} MXN
                    </div>
                  </div>
                </div>

                {quote.note && (
                  <p className="text-xs text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-200">
                    {quote.note}
                  </p>
                )}

                <div className="text-xs bg-gray-50 rounded-2xl p-3.5 border border-gray-200 space-y-1.5">
                  <div className="font-bold text-gray-800 uppercase tracking-wider text-[10px]">
                    Desglose transparente (OkupoSplit)
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Colaborador bruto (75%):</span>
                    <span className="font-semibold">{money(quote.split.collaborator_gross)}</span>
                  </div>
                  <div className="flex justify-between text-gray-500 pl-2">
                    <span>• ISR (1%) / IVA (8%) / IMSS (1.5%):</span>
                    <span>-{money(quote.split.total_tax_withholding)}</span>
                  </div>
                  <div className="flex justify-between border-t border-gray-200 pt-1">
                    <span className="text-emerald-800 font-bold">Colaborador neto:</span>
                    <span className="text-emerald-800 font-bold">{money(quote.split.collaborator_net)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Plataforma Okupo (15%):</span>
                    <span>{money(quote.split.platform_fee)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Dueño (5%) + Socio (5%):</span>
                    <span>{money(quote.split.owner_share + quote.split.partner_share)}</span>
                  </div>
                </div>

                {/* Create real service request from this quote */}
                <form
                  onSubmit={handleSubmitRequest}
                  className="bg-[#fdfaf5] rounded-2xl p-3.5 border border-[#d4b996] space-y-2.5"
                >
                  <div className="text-xs font-extrabold text-[#2a1b12]">
                    ¿Quieres solicitar este servicio ahora?
                  </div>
                  {session ? (
                    <>
                      {savedAddresses.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7a5d47]">
                            Tus direcciones guardadas
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {savedAddresses.map((addr) => {
                              const selected = reqAddress.trim() === addr.address_line.trim();
                              return (
                                <button
                                  key={addr.id}
                                  type="button"
                                  onClick={() => {
                                    setReqAddress(addr.address_line);
                                    setReqPostalCode(addr.postal_code || null);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-oku-terracotta text-white border-oku-terracotta'
                                      : 'bg-white text-[#2a1b12] border-[#d4b996] hover:bg-[#efe6d2]'
                                  }`}
                                >
                                  {addr.is_default ? '★ ' : ''}
                                  {addr.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      <LocationPickerMap
                        address={reqAddress}
                        lat={reqLat}
                        lng={reqLng}
                        placeholder="Busca la dirección donde se realizará el servicio..."
                        height={200}
                        onChange={(loc) => {
                          setReqAddress(loc.address);
                          setReqNeighborhood(loc.neighborhood || null);
                          setReqPostalCode(loc.postalCode || null);
                          setReqLat(loc.lat);
                          setReqLng(loc.lng);
                        }}
                      />
                      <textarea
                        required
                        minLength={8}
                        rows={2}
                        value={reqDescription}
                        onChange={(e) => setReqDescription(e.target.value)}
                        placeholder="Describe brevemente el problema o trabajo..."
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs"
                      />
                      <button
                        type="submit"
                        disabled={creatingRequest}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 cursor-pointer disabled:opacity-50"
                      >
                        {creatingRequest ? 'Creando solicitud...' : 'Confirmar y crear solicitud'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRequireLogin?.()}
                      className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#2a1b12] cursor-pointer"
                    >
                      Inicia sesión para solicitar este servicio
                    </button>
                  )}
                </form>
              </div>
            )
          )}
        </div>
      )}

      {/* Task List */}
      {loading ? (
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
          Cargando servicios...
        </div>
      ) : !catalog || catalog.tasks.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center text-sm text-gray-500 border border-gray-100">
          No hay tareas disponibles para esta categoría.
        </div>
      ) : (
        <div className="space-y-2.5">
          {catalog.tasks.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="text-sm font-bold text-gray-900">{item.label}</div>
                <div className="flex flex-wrap gap-2 text-[11px] text-gray-600">
                  <span>Normal: <strong>{money(item.prices.normal)}</strong></span>
                  <span>Media: <strong>{money(item.prices.medium)}</strong></span>
                  <span>Urgente: <strong>{money(item.prices.urgent)}</strong></span>
                </div>
                {item.prices.note && (
                  <p className="text-[11px] text-gray-400 leading-snug">{item.prices.note}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleQuote(item, initialForceUrgent)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 shadow-xs cursor-pointer shrink-0"
              >
                Cotizar
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
