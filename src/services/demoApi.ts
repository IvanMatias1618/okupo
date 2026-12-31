import type {
  Bussines,
  CatalogResponse,
  CollaboratorStatusResponse,
  CreateBusinessRequest,
  DocumentInfo,
  DocumentUploadResponse,
  FavoriteCollaboratorSummary,
  ImageType,
  NotificationItem,
  PublicBusinessProfile,
  PublicBusinessSummary,
  SavedAddress,
  SupportTicket,
  UpdateFacilitiesRequest,
  UpdateProfilePayload,
  UpsertAddressPayload,
  UserProfile,
} from '../types';

export type DemoScenario =
  | 'client_new'
  | 'onboarding_incomplete'
  | 'pending_review'
  | 'verified'
  | 'rejected'
  | 'admin';

const DEMO_MODE_KEY = 'okupo_demo_mode';
const DEMO_STORE_KEY = 'okupo_demo_store_v1';
const ALL_DOCS: ImageType[] = ['Ine', 'CartaPolicia', 'ComprobanteDomicilio', 'Selfie'];

interface DemoStore {
  scenario: DemoScenario;
  profile: UserProfile;
  collaboratorStatus: CollaboratorStatusResponse | null;
  addresses: SavedAddress[];
  favorites: FavoriteCollaboratorSummary[];
  tickets: SupportTicket[];
  notifications: NotificationItem[];
}

export function isDemoToken(token?: string | null): boolean {
  return Boolean(token && token.startsWith('demo-jwt-token-okupo-'));
}

export function getPersistedDemoMode(): boolean {
  try {
    return localStorage.getItem(DEMO_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setPersistedDemoMode(enabled: boolean): void {
  try {
    localStorage.setItem(DEMO_MODE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

const DEMO_BUSINESSES: PublicBusinessSummary[] = [
  {
    id: 'demo-biz-plumbing',
    name: 'Plomería Hernández (Ejemplo)',
    category: 'Plumbing',
    coverage: 'Lomas de Oblatos · Guadalajara',
    schedule: 'Lun–Sáb 08:00–20:00',
    transport: 'Motocicleta',
  },
  {
    id: 'demo-biz-locksmith',
    name: 'Cerrajería Express Tapatía (Ejemplo)',
    category: 'Locksmith',
    coverage: 'Centro y Providencia · GDL',
    schedule: 'Urgencias 24/7',
    transport: 'Motocicleta',
  },
  {
    id: 'demo-biz-electricity',
    name: 'Voltaje Seguro (Ejemplo)',
    category: 'Electricity',
    coverage: 'Zapopan Norte',
    schedule: 'Lun–Vie 09:00–18:00',
    transport: 'Automóvil',
  },
];

const DEMO_CATALOG: CatalogResponse = {
  current_tier: 'normal',
  categories: [
    { key: 'locksmith', label: 'Cerrajería', description: 'Chapas, aperturas y duplicados', task_count: 2 },
    { key: 'plumbing', label: 'Plomería', description: 'Fugas, destapes y calentadores', task_count: 2 },
    { key: 'electricity', label: 'Electricidad', description: 'Cortos, apagadores y tableros', task_count: 2 },
    { key: 'cleaning', label: 'Limpieza', description: 'Hogar, oficinas y tapicería', task_count: 1 },
    { key: 'carpentry', label: 'Carpintería', description: 'Armado y ajuste de muebles', task_count: 1 },
    { key: 'masonry', label: 'Albañilería', description: 'Resanes, pintura y muros', task_count: 1 },
  ],
  tasks: [
    {
      id: 'lock_open',
      label: 'Apertura de puerta estándar (ejemplo)',
      category_key: 'locksmith',
      task: { category: 'locksmith', task: 'OpenDoor' },
      prices: { normal: 480, medium: 620, urgent: 850, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'lock_change',
      label: 'Cambio de chapa (ejemplo)',
      category_key: 'locksmith',
      task: { category: 'locksmith', task: 'ChangeLock' },
      prices: { normal: 550, medium: 700, urgent: 950, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'plumb_leak',
      label: 'Reparación de fuga de agua (ejemplo)',
      category_key: 'plumbing',
      task: { category: 'plumbing', task: 'FixLeak' },
      prices: { normal: 520, medium: 680, urgent: 920, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'plumb_drain',
      label: 'Destape de drenaje (ejemplo)',
      category_key: 'plumbing',
      task: { category: 'plumbing', task: 'UnclogDrain' },
      prices: { normal: 490, medium: 640, urgent: 890, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'elec_short',
      label: 'Revisión de corto circuito (ejemplo)',
      category_key: 'electricity',
      task: { category: 'electricity', task: 'ShortCircuit' },
      prices: { normal: 580, medium: 760, urgent: 1020, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'elec_outlet',
      label: 'Instalación de contacto o apagador (ejemplo)',
      category_key: 'electricity',
      task: { category: 'electricity', task: 'InstallOutlet' },
      prices: { normal: 420, medium: 550, urgent: 750, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'clean_home',
      label: 'Limpieza general de hogar (ejemplo)',
      category_key: 'cleaning',
      task: { category: 'cleaning', task: 'HomeGeneral' },
      prices: { normal: 650, medium: 820, urgent: 1050, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'carp_assemble',
      label: 'Armado de mueble estándar (ejemplo)',
      category_key: 'carpentry',
      task: { category: 'carpentry', task: 'AssembleFurniture' },
      prices: { normal: 500, medium: 650, urgent: 860, note: 'Tarifa de ejemplo demo' },
    },
    {
      id: 'mason_patch',
      label: 'Resane de muro interior (ejemplo)',
      category_key: 'masonry',
      task: { category: 'masonry', task: 'PatchWall' },
      prices: { normal: 540, medium: 700, urgent: 940, note: 'Tarifa de ejemplo demo' },
    },
  ],
};

function makeBaseProfile(rol: UserProfile['rol'] = 'Client'): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'demo-user-001',
    name: rol === 'Admin' ? 'Admin Demo' : 'Usuario Demo',
    email: rol === 'Admin' ? 'admin@demo.okupo' : 'demo@okupo.local',
    rol,
    created_at: now,
    terms_accepted_at: now,
    terms_version: '2026-12-v2',
    phone: '3310000000',
    avatar_url: null,
    preferences: { prefers_invoice: false, has_pets: false, preferred_time: 'any' },
    client_rating_avg: 4.9,
    client_rating_count: 3,
    email_verified_at: now,
  };
}

function makeSampleBusiness(): Bussines {
  return {
    id: 'demo-my-biz-001',
    colaborator_id: 'demo-colab-001',
    name: 'Servicios Demo GDL',
    address: 'Av. Juárez 500, Centro, Guadalajara',
    category: 'Plumbing',
    status: 'Available',
    services: [],
    inventory: 'Llave stillson, pinzas, multímetro y selladores',
    bio: 'Técnico demo con atención rápida y garantía de mano de obra en Guadalajara.',
    accepts_invoicing: true,
    schedule: 'Lun–Sáb 09:00–19:00',
    schedule_config: {
      days: [
        { day: 'mon', enabled: true, open: '09:00', close: '19:00' },
        { day: 'tue', enabled: true, open: '09:00', close: '19:00' },
        { day: 'wed', enabled: true, open: '09:00', close: '19:00' },
        { day: 'thu', enabled: true, open: '09:00', close: '19:00' },
        { day: 'fri', enabled: true, open: '09:00', close: '19:00' },
        { day: 'sat', enabled: true, open: '09:00', close: '15:00' },
        { day: 'sun', enabled: false, open: '09:00', close: '18:00' },
      ],
      accepts_urgent_24_7: true,
      urgent_notes: 'Fugas graves y cortos eléctricos.',
    },
    transport: 'Motocicleta',
    transport_type: 'Motorcycle',
    coverage: 'Guadalajara y Zapopan',
    coordinates: '20.6767,-103.3475',
    exclude_unsafe_zones: false,
    base_lat: 20.6767,
    base_lng: -103.3475,
    coverage_radius_km: 10,
  };
}

function makeDoc(image_type: ImageType): DocumentInfo {
  return {
    image_type,
    file_name: `${image_type.toLowerCase()}_demo.jpg`,
    file_path: `demo/${image_type.toLowerCase()}.jpg`,
    url: '#',
  };
}

export function buildDemoStore(scenario: DemoScenario): DemoStore {
  const now = new Date().toISOString();
  const baseAddresses: SavedAddress[] = [
    {
      id: 'demo-addr-1',
      user_id: 'demo-user-001',
      label: 'Casa (Ejemplo)',
      address_line: 'Av. Vallarta 1200, Col. Americana, Guadalajara',
      reference: 'Portón café',
      postal_code: '44160',
      coordinates: '20.6744,-103.3688',
      is_default: true,
      created_at: now,
      updated_at: now,
    },
  ];
  const notifications: NotificationItem[] = [
    {
      id: 'demo-notif-1',
      kind: 'system',
      title: 'Modo demo interactivo activo',
      body: 'Los cambios se guardan solo en tu navegador y no afectan datos reales.',
      route: '/dashboard',
      created_at: now,
    },
  ];

  if (scenario === 'admin') {
    return {
      scenario,
      profile: makeBaseProfile('Admin'),
      collaboratorStatus: null,
      addresses: baseAddresses,
      favorites: [],
      tickets: [],
      notifications,
    };
  }

  if (scenario === 'client_new') {
    return {
      scenario,
      profile: makeBaseProfile('Client'),
      collaboratorStatus: null,
      addresses: baseAddresses,
      favorites: [],
      tickets: [],
      notifications,
    };
  }

  if (scenario === 'onboarding_incomplete') {
    return {
      scenario,
      profile: makeBaseProfile('Client'),
      collaboratorStatus: {
        collaborator: {
          id: 'demo-colab-001',
          user_id: 'demo-user-001',
          registrated_at: now,
          state: 'InformationLayout',
          rejection_reason: null,
          reviewed_at: null,
          reviewed_by: null,
        },
        business: makeSampleBusiness(),
        uploaded_documents: [makeDoc('Ine'), makeDoc('Selfie')],
        missing_documents: ['CartaPolicia', 'ComprobanteDomicilio'],
      },
      addresses: baseAddresses,
      favorites: [],
      tickets: [],
      notifications,
    };
  }

  if (scenario === 'pending_review') {
    return {
      scenario,
      profile: makeBaseProfile('Client'),
      collaboratorStatus: {
        collaborator: {
          id: 'demo-colab-001',
          user_id: 'demo-user-001',
          registrated_at: now,
          state: 'WaitingRevision',
          rejection_reason: null,
          reviewed_at: null,
          reviewed_by: null,
        },
        business: makeSampleBusiness(),
        uploaded_documents: ALL_DOCS.map(makeDoc),
        missing_documents: [],
      },
      addresses: baseAddresses,
      favorites: [],
      tickets: [],
      notifications: [
        {
          id: 'demo-notif-review',
          kind: 'collaborator',
          title: 'Solicitud en revisión',
          body: 'Nuestro equipo está validando tus 4 documentos.',
          route: '/collaborator/onboarding',
          created_at: now,
        },
      ],
    };
  }

  if (scenario === 'rejected') {
    return {
      scenario,
      profile: makeBaseProfile('Client'),
      collaboratorStatus: {
        collaborator: {
          id: 'demo-colab-001',
          user_id: 'demo-user-001',
          registrated_at: now,
          state: 'Rejected',
          rejection_reason: 'La foto del comprobante de domicilio salió borrosa (ejemplo demo).',
          reviewed_at: now,
          reviewed_by: 'admin-demo',
        },
        business: makeSampleBusiness(),
        uploaded_documents: ALL_DOCS.map(makeDoc),
        missing_documents: [],
      },
      addresses: baseAddresses,
      favorites: [],
      tickets: [],
      notifications,
    };
  }

  // verified
  return {
    scenario: 'verified',
    profile: makeBaseProfile('Collaborator'),
    collaboratorStatus: {
      collaborator: {
        id: 'demo-colab-001',
        user_id: 'demo-user-001',
        registrated_at: now,
        state: 'Verified',
        rejection_reason: null,
        reviewed_at: now,
        reviewed_by: 'admin-demo',
      },
      business: makeSampleBusiness(),
      uploaded_documents: ALL_DOCS.map(makeDoc),
      missing_documents: [],
    },
    addresses: baseAddresses,
    favorites: [],
    tickets: [],
    notifications: [
      {
        id: 'demo-notif-ok',
        kind: 'collaborator',
        title: '¡Ya estás verificado como colaborador!',
        body: 'Tu negocio ya aparece en el catálogo de ejemplo.',
        route: '/my-business',
        created_at: now,
      },
    ],
  };
}

function loadStore(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_STORE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoStore;
    }
  } catch {
    // ignore corrupt store
  }
  const initial = buildDemoStore('client_new');
  saveStore(initial);
  return initial;
}

function saveStore(store: DemoStore): void {
  try {
    localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export function getDemoScenario(): DemoScenario {
  return loadStore().scenario;
}

export function setDemoScenario(scenario: DemoScenario): DemoStore {
  const store = buildDemoStore(scenario);
  saveStore(store);
  return store;
}

export function resetDemoStore(): DemoStore {
  const store = buildDemoStore('client_new');
  saveStore(store);
  return store;
}

export function demoGetCatalog(): CatalogResponse {
  return DEMO_CATALOG;
}

export function demoGetPublicBusinesses(category?: string): PublicBusinessSummary[] {
  if (!category || category === 'all') return DEMO_BUSINESSES;
  return DEMO_BUSINESSES.filter((b) => String(b.category).toLowerCase() === category.toLowerCase());
}

export function demoGetCurrentUser(): UserProfile {
  return loadStore().profile;
}

export function demoUpdateProfile(payload: UpdateProfilePayload): UserProfile {
  const store = loadStore();
  store.profile = {
    ...store.profile,
    name: payload.name ? payload.name.trim() : store.profile.name,
    phone: payload.phone ? payload.phone.trim() : store.profile.phone,
    preferences: payload.preferences ?? store.profile.preferences,
  };
  saveStore(store);
  return store.profile;
}

export function demoGetCollaboratorStatus(): CollaboratorStatusResponse | null {
  return loadStore().collaboratorStatus;
}

export function demoOnboardCollaborator(): CollaboratorStatusResponse {
  const store = loadStore();
  if (!store.collaboratorStatus) {
    store.collaboratorStatus = {
      collaborator: {
        id: 'demo-colab-001',
        user_id: store.profile.id,
        registrated_at: new Date().toISOString(),
        state: 'BussinesLayout',
        rejection_reason: null,
        reviewed_at: null,
        reviewed_by: null,
      },
      business: null,
      uploaded_documents: [],
      missing_documents: [...ALL_DOCS],
    };
    store.scenario = 'onboarding_incomplete';
    saveStore(store);
  }
  return store.collaboratorStatus;
}

export function demoRegisterBusiness(payload: CreateBusinessRequest): Bussines {
  const store = loadStore();
  if (!store.collaboratorStatus) {
    demoOnboardCollaborator();
  }
  const st = loadStore();
  const prev = st.collaboratorStatus?.business;
  const biz: Bussines = {
    id: prev?.id || 'demo-my-biz-001',
    colaborator_id: st.collaboratorStatus!.collaborator.id,
    name: payload.name,
    address: payload.address,
    category: payload.category,
    status: prev?.status || 'Available',
    services: payload.services ?? [],
    inventory: payload.inventory ?? null,
    bio: payload.bio ?? null,
    accepts_invoicing: Boolean(payload.accepts_invoicing),
    schedule: prev?.schedule ?? null,
    schedule_config: prev?.schedule_config ?? null,
    transport: prev?.transport ?? null,
    transport_type: prev?.transport_type ?? null,
    coverage: prev?.coverage ?? null,
    coordinates: prev?.coordinates ?? null,
    exclude_unsafe_zones: prev?.exclude_unsafe_zones ?? false,
    base_lat: prev?.base_lat ?? 20.6767,
    base_lng: prev?.base_lng ?? -103.3475,
    coverage_radius_km: prev?.coverage_radius_km ?? 8,
  };
  st.collaboratorStatus!.business = biz;
  if (st.collaboratorStatus!.collaborator.state === 'BussinesLayout') {
    st.collaboratorStatus!.collaborator.state = 'ScheduleLayout';
  }
  saveStore(st);
  return biz;
}

export function demoUpdateFacilities(payload: UpdateFacilitiesRequest): Bussines {
  const store = loadStore();
  if (!store.collaboratorStatus?.business) {
    throw new Error('Primero guarda los datos de tu negocio.');
  }
  const prev = store.collaboratorStatus.business;
  const biz: Bussines = {
    ...prev,
    schedule: payload.schedule ?? prev.schedule ?? 'Horario configurado',
    schedule_config: payload.schedule_config ?? prev.schedule_config,
    transport: payload.transport ?? payload.transport_type ?? prev.transport,
    transport_type: payload.transport_type ?? prev.transport_type,
    coverage: payload.coverage ?? prev.coverage,
    exclude_unsafe_zones: Boolean(payload.exclude_unsafe_zones),
    base_lat: payload.base_lat ?? prev.base_lat,
    base_lng: payload.base_lng ?? prev.base_lng,
    coverage_radius_km: payload.coverage_radius_km ?? prev.coverage_radius_km,
  };
  store.collaboratorStatus.business = biz;
  if (store.collaboratorStatus.collaborator.state === 'ScheduleLayout') {
    store.collaboratorStatus.collaborator.state = 'InformationLayout';
  }
  saveStore(store);
  return biz;
}

export function demoUploadDocument(docType: ImageType, file: File): DocumentUploadResponse {
  const store = loadStore();
  if (!store.collaboratorStatus) {
    throw new Error('Primero inicia tu alta de colaborador.');
  }
  const docs = store.collaboratorStatus.uploaded_documents.filter((d) => d.image_type !== docType);
  docs.push({
    image_type: docType,
    file_name: file.name,
    file_path: `demo/${file.name}`,
    url: '#',
  });
  const uploadedTypes = docs.map((d) => d.image_type);
  const missing = ALL_DOCS.filter((t) => !uploadedTypes.includes(t));
  store.collaboratorStatus.uploaded_documents = docs;
  store.collaboratorStatus.missing_documents = missing;

  if (missing.length === 0 && store.collaboratorStatus.collaborator.state !== 'Verified') {
    store.collaboratorStatus.collaborator.state = 'WaitingRevision';
    store.collaboratorStatus.collaborator.rejection_reason = null;
    store.scenario = 'pending_review';
  } else if (store.collaboratorStatus.collaborator.state !== 'Verified') {
    store.collaboratorStatus.collaborator.state = 'InformationLayout';
  }
  saveStore(store);

  return {
    image_type: docType,
    file_path: `demo/${file.name}`,
    current_state: store.collaboratorStatus.collaborator.state,
    uploaded_documents: uploadedTypes,
    missing_documents: missing,
  };
}

export function demoGetAddresses(): SavedAddress[] {
  return loadStore().addresses;
}

export function demoCreateAddress(payload: UpsertAddressPayload): SavedAddress {
  const store = loadStore();
  const now = new Date().toISOString();
  const addr: SavedAddress = {
    id: `demo-addr-${Date.now()}`,
    user_id: store.profile.id,
    label: payload.label,
    address_line: payload.address_line,
    reference: payload.reference ?? null,
    postal_code: payload.postal_code ?? null,
    coordinates: payload.coordinates ?? null,
    is_default: Boolean(payload.is_default),
    created_at: now,
    updated_at: now,
  };
  if (addr.is_default) {
    store.addresses = store.addresses.map((a) => ({ ...a, is_default: false }));
  }
  store.addresses.unshift(addr);
  saveStore(store);
  return addr;
}

export function demoDeleteAddress(id: string): void {
  const store = loadStore();
  store.addresses = store.addresses.filter((a) => a.id !== id);
  saveStore(store);
}

export function demoGetFavorites(): FavoriteCollaboratorSummary[] {
  return loadStore().favorites;
}

export function demoGetNotifications(): NotificationItem[] {
  return loadStore().notifications;
}

export function demoGetPublicBusinessProfile(businessId: string): PublicBusinessProfile {
  const store = loadStore();
  const biz = store.collaboratorStatus?.business ?? makeSampleBusiness();
  return {
    id: businessId || biz.id,
    collaborator_id: biz.colaborator_id,
    owner_user_id: store.profile.id,
    owner_name: store.profile.name,
    owner_avatar_url: null,
    member_since: store.profile.created_at,
    name: biz.name,
    category: biz.category,
    services: biz.services,
    inventory: biz.inventory,
    bio: biz.bio,
    accepts_invoicing: biz.accepts_invoicing,
    schedule: biz.schedule,
    schedule_config: biz.schedule_config,
    transport: biz.transport,
    transport_type: biz.transport_type,
    coverage: biz.coverage,
    exclude_unsafe_zones: biz.exclude_unsafe_zones,
    base_lat: biz.base_lat,
    base_lng: biz.base_lng,
    coverage_radius_km: biz.coverage_radius_km,
    is_verified: store.collaboratorStatus?.collaborator.state === 'Verified',
    average_rating: 4.9,
    total_reviews: 4,
    completed_jobs_count: 12,
    avg_response_minutes: 18,
  };
}
