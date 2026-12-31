import React, { useEffect, useRef, useState } from 'react';

export interface SelectedLocation {
  address: string;
  neighborhood?: string | null;
  postalCode?: string | null;
  lat: number;
  lng: number;
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    road?: string;
    house_number?: string;
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city?: string;
    town?: string;
    municipality?: string;
    state?: string;
    postcode?: string;
  };
}

interface LocationPickerMapProps {
  /** Valor inicial o controlado de dirección */
  address: string;
  lat?: number | null;
  lng?: number | null;
  /** Si > 0, muestra un círculo visual de radio de cobertura (modo negocio) */
  radiusKm?: number | null;
  /** Modo solo lectura (ej. perfil público de negocio) */
  readOnly?: boolean;
  /** Placeholder del buscador */
  placeholder?: string;
  /** Altura del mapa en px */
  height?: number;
  onChange?: (loc: SelectedLocation) => void;
}

// Centro por defecto: CDMX (Zócalo)
const DEFAULT_LAT = 19.4326;
const DEFAULT_LNG = -99.1332;
const TILE_SIZE = 256;

function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function metersPerPx(lat: number, zoom: number): number {
  return (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
}

function extractNeighborhood(addr?: NominatimItem['address']): string | null {
  if (!addr) return null;
  return addr.neighbourhood || addr.suburb || addr.quarter || addr.town || null;
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  address,
  lat,
  lng,
  radiusKm = null,
  readOnly = false,
  placeholder = 'Busca calle, colonia o código postal...',
  height = 220,
  onChange,
}) => {
  const hasCoords = typeof lat === 'number' && typeof lng === 'number';
  const [pinLat, setPinLat] = useState<number>(hasCoords ? lat : DEFAULT_LAT);
  const [pinLng, setPinLng] = useState<number>(hasCoords ? lng : DEFAULT_LNG);
  const [zoom, setZoom] = useState<number>(hasCoords ? (radiusKm ? 12 : 15) : 12);
  const [query, setQuery] = useState<string>(address);
  const [results, setResults] = useState<NominatimItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [locating, setLocating] = useState(false);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [tileError, setTileError] = useState(false);

  const mapRef = useRef<HTMLDivElement>(null);
  const [viewSize, setViewSize] = useState<{ w: number; h: number }>({ w: 360, h: height });
  const skipNextSearchRef = useRef(false);
  const watchIdRef = useRef<number | null>(null);
  const locateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (locateTimerRef.current !== null) {
        window.clearTimeout(locateTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setQuery(address);
  }, [address]);

  useEffect(() => {
    if (typeof lat === 'number' && typeof lng === 'number') {
      setPinLat(lat);
      setPinLng(lng);
    }
  }, [lat, lng]);

  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const update = () => {
      setViewSize({ w: el.clientWidth || 360, h: el.clientHeight || height });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [height]);

  // Autocompletado con Nominatim (OpenStreetMap)
  useEffect(() => {
    if (readOnly) return;
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 4 || !showDropdown) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=mx&limit=5&q=${encodeURIComponent(trimmed)}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error('Error consultando mapa.');
        const data = (await res.json()) as NominatimItem[];
        setResults(data);
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setSearchError('No se pudo buscar ahora. Puedes escribir la dirección o tocar el mapa.');
        }
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, readOnly, showDropdown]);

  const emitReverseGeocode = async (nextLat: number, nextLng: number, clearOldQuery = false) => {
    setPinLat(nextLat);
    setPinLng(nextLng);
    setShowDropdown(false);
    setResults([]);
    if (clearOldQuery) {
      skipNextSearchRef.current = true;
      setQuery('Buscando dirección...');
    }
    onChange?.({
      address: clearOldQuery
        ? `${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`
        : query.trim() || `${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`,
      lat: nextLat,
      lng: nextLng,
    });
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&lat=${nextLat}&lon=${nextLng}`;
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('reverse failed');
      const data = (await res.json()) as NominatimItem;
      if (data.display_name) {
        skipNextSearchRef.current = true;
        setQuery(data.display_name);
        onChange?.({
          address: data.display_name,
          neighborhood: extractNeighborhood(data.address),
          postalCode: data.address?.postcode || null,
          lat: nextLat,
          lng: nextLng,
        });
      } else if (clearOldQuery) {
        skipNextSearchRef.current = true;
        const fallback = `${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`;
        setQuery(fallback);
      }
    } catch {
      if (clearOldQuery) {
        skipNextSearchRef.current = true;
        setQuery(`${nextLat.toFixed(5)}, ${nextLng.toFixed(5)}`);
      }
    }
  };

  const handleSelectResult = (item: NominatimItem) => {
    const nextLat = parseFloat(item.lat);
    const nextLng = parseFloat(item.lon);
    skipNextSearchRef.current = true;
    setQuery(item.display_name);
    setPinLat(nextLat);
    setPinLng(nextLng);
    setZoom(radiusKm ? 12 : 16);
    setShowDropdown(false);
    setResults([]);
    onChange?.({
      address: item.display_name,
      neighborhood: extractNeighborhood(item.address),
      postalCode: item.address?.postcode || null,
      lat: nextLat,
      lng: nextLng,
    });
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly || !mapRef.current) return;
    const rect = mapRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const centerWorld = latLngToWorldPx(pinLat, pinLng, zoom);
    const worldX = centerWorld.x - viewSize.w / 2 + clickX;
    const worldY = centerWorld.y - viewSize.h / 2 + clickY;
    const coords = worldPxToLatLng(worldX, worldY, zoom);
    emitReverseGeocode(coords.lat, coords.lng);
  };

  const stopWatchingLocation = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (locateTimerRef.current !== null) {
      window.clearTimeout(locateTimerRef.current);
      locateTimerRef.current = null;
    }
  };

  const applyGeoPosition = (pos: GeolocationPosition) => {
    const acc = Math.round(pos.coords.accuracy);
    setAccuracyMeters(acc);
    setZoom(radiusKm ? (acc <= 300 ? 13 : 12) : acc <= 150 ? 17 : 15);
    if (acc > 300) {
      const approx = acc >= 1000 ? `±${(acc / 1000).toFixed(1)} km` : `±${acc} m`;
      setSearchError(
        `Tu navegador dio una ubicación aproximada por red/IP (${approx}), lo cual en PC sin GPS suele apuntar al centro de la ciudad. Escribe tu calle/C.P. o toca el mapa para ajustar el pin.`
      );
    } else {
      setSearchError(null);
    }
    emitReverseGeocode(pos.coords.latitude, pos.coords.longitude, true);
  };

  const handleUseMyLocation = () => {
    if (readOnly) return;
    if (!navigator.geolocation) {
      setSearchError('Tu navegador no soporta geolocalización. Busca tu dirección manualmente.');
      return;
    }
    stopWatchingLocation();
    setLocating(true);
    setSearchError(null);
    setShowDropdown(false);

    let bestPos: GeolocationPosition | null = null;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      stopWatchingLocation();
      setLocating(false);
      if (bestPos) {
        applyGeoPosition(bestPos);
      } else {
        setSearchError(
          'No se obtuvo señal de ubicación precisa. Busca tu calle/C.P. o toca el mapa.'
        );
      }
    };

    // Escucha lecturas de alta precisión hasta lograr <= 50 m o agotar 7 s
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (!bestPos || pos.coords.accuracy < bestPos.coords.accuracy) {
          bestPos = pos;
        }
        if (pos.coords.accuracy <= 50) {
          finish();
        }
      },
      (err) => {
        if (bestPos) {
          finish();
          return;
        }
        settled = true;
        stopWatchingLocation();
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setSearchError(
            'Permiso de ubicación denegado. Habilítalo en tu navegador o busca tu dirección arriba.'
          );
        } else if (err.code === err.TIMEOUT) {
          setSearchError(
            'Se agotó el tiempo buscando GPS. Escribe tu calle/C.P. o toca el mapa.'
          );
        } else {
          setSearchError(
            'No se pudo obtener tu ubicación. En PC sin GPS conviene buscar tu calle o colonia.'
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );

    locateTimerRef.current = window.setTimeout(finish, 7000);
  };

  // Cálculo de tiles visibles de OpenStreetMap
  const center = latLngToWorldPx(pinLat, pinLng, zoom);
  const topLeftX = center.x - viewSize.w / 2;
  const topLeftY = center.y - viewSize.h / 2;
  const startTileX = Math.floor(topLeftX / TILE_SIZE);
  const endTileX = Math.floor((topLeftX + viewSize.w) / TILE_SIZE);
  const startTileY = Math.floor(topLeftY / TILE_SIZE);
  const endTileY = Math.floor((topLeftY + viewSize.h) / TILE_SIZE);
  const maxTileIdx = Math.pow(2, zoom);

  const tiles: { key: string; url: string; left: number; top: number }[] = [];
  for (let tx = startTileX; tx <= endTileX; tx++) {
    for (let ty = startTileY; ty <= endTileY; ty++) {
      if (ty < 0 || ty >= maxTileIdx) continue;
      const wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
      tiles.push({
        key: `${zoom}-${tx}-${ty}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
      });
    }
  }

  const radiusPx =
    radiusKm && radiusKm > 0
      ? Math.max(18, Math.min(viewSize.w * 0.9, (radiusKm * 1000) / metersPerPx(pinLat, zoom)))
      : 0;

  return (
    <div className="space-y-2 w-full">
      {!readOnly && (
        <div className="relative space-y-1.5">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={query}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                setShowDropdown(true);
                onChange?.({
                  address: val,
                  lat: pinLat,
                  lng: pinLng,
                });
              }}
              placeholder={placeholder}
              className="flex-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs sm:text-sm focus:border-oku-terracotta focus:outline-none"
            />
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="px-3 py-2 rounded-xl text-[11px] font-bold bg-[#fdfaf5] border border-[#d4b996] text-[#2a1b12] hover:bg-[#f4ebda] shrink-0 cursor-pointer disabled:opacity-50"
              title="Usar mi ubicación actual"
            >
              {locating ? '...' : '📍 Mi ubicación'}
            </button>
          </div>

          {searching && (
            <div className="text-[11px] text-gray-500 px-1">Buscando direcciones...</div>
          )}
          {searchError && (
            <div className="text-[11px] text-amber-700 px-1">{searchError}</div>
          )}

          {showDropdown && results.length > 0 && (
            <div className="absolute left-0 right-0 z-30 bg-white border border-gray-200 rounded-2xl shadow-lg max-h-52 overflow-y-auto divide-y divide-gray-100">
              {results.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => handleSelectResult(item)}
                  className="w-full text-left px-3 py-2.5 text-xs hover:bg-oku-peach-soft text-gray-800 cursor-pointer"
                >
                  {item.display_name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mapa OpenStreetMap */}
      <div
        ref={mapRef}
        onClick={handleMapClick}
        style={{ height }}
        className={`relative w-full rounded-2xl overflow-hidden border border-[#d4b996] bg-[#e9e4d8] select-none ${
          readOnly ? '' : 'cursor-crosshair'
        }`}
      >
        {tiles.map((t) => (
          <img
            key={t.key}
            src={t.url}
            alt=""
            draggable={false}
            onError={() => setTileError(true)}
            style={{
              position: 'absolute',
              left: `${t.left}px`,
              top: `${t.top}px`,
              width: `${TILE_SIZE}px`,
              height: `${TILE_SIZE}px`,
              pointerEvents: 'none',
            }}
          />
        ))}

        {/* Círculo de cobertura (modo negocio) */}
        {radiusPx > 0 && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: `${radiusPx * 2}px`,
              height: `${radiusPx * 2}px`,
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
            }}
            className="rounded-full bg-emerald-500/20 border-2 border-emerald-600/80"
          />
        )}

        {/* Pin central */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -100%)',
            pointerEvents: 'none',
          }}
          className="text-2xl drop-shadow"
        >
          📍
        </div>

        {/* Controles de zoom */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2.5 right-2.5 flex flex-col gap-1 z-10"
        >
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(18, z + 1))}
            className="w-8 h-8 rounded-lg bg-white/95 border border-gray-300 text-gray-800 font-bold shadow-xs hover:bg-white cursor-pointer"
            aria-label="Acercar mapa"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(5, z - 1))}
            className="w-8 h-8 rounded-lg bg-white/95 border border-gray-300 text-gray-800 font-bold shadow-xs hover:bg-white cursor-pointer"
            aria-label="Alejar mapa"
          >
            −
          </button>
        </div>

        {/* Atribución OSM */}
        <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px] pointer-events-none">
          <span className="px-1.5 py-0.5 rounded bg-white/85 text-gray-600">
            © OpenStreetMap
          </span>
          {tileError && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100/95 text-amber-800">
              Sin vista previa de mapa (offline)
            </span>
          )}
        </div>
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-gray-500 px-1">
          <span>
            Toca el mapa para mover el pin exacto.
            {accuracyMeters !== null && (
              <span
                className={`ml-1.5 font-semibold ${
                  accuracyMeters <= 150 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                (precisión:{' '}
                {accuracyMeters >= 1000
                  ? `±${(accuracyMeters / 1000).toFixed(1)} km`
                  : `±${accuracyMeters} m`}
                )
              </span>
            )}
          </span>
          <span className="font-mono">
            {pinLat.toFixed(5)}, {pinLng.toFixed(5)}
          </span>
        </div>
      )}
    </div>
  );
};
