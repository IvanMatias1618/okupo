import type {
  AuthResponse,
  Bussines,
  CatalogResponse,
  ClientReview,
  Colaborator,
  CollaboratorDetailResponse,
  CollaboratorReviewsResponse,
  CollaboratorStatusResponse,
  CreateBusinessRequest,
  CreateInvoiceRequestPayload,
  CreateOfferPayload,
  CreatePaymentIntentResponse,
  CreateReviewPayload,
  CreateServiceRequestPayload,
  CreateSupportTicketPayload,
  DocumentUploadResponse,
  ErrorResponse,
  EvidenceStage,
  FavoriteCollaboratorSummary,
  ForgotPasswordRequest,
  HealthResponse,
  ImageType,
  InvoiceRecord,
  LoginRequest,
  MessageResponse,
  NotificationItem,
  OkupoClickQuote,
  OpenServiceRequestSummary,
  PaymentRecord,
  PendingCollaboratorSummary,
  PortfolioItem,
  PublicBusinessProfile,
  PublicBusinessSummary,
  QuoteRequest,
  RegisterRequest,
  RejectCollaboratorRequest,
  ReplySupportTicketPayload,
  RequestMessage,
  ResendVerificationRequest,
  ResetPasswordRequest,
  ReviewHelpfulResponse,
  SavedAddress,
  ServiceEvidence,
  ServiceOffer,
  ServiceRequest,
  ServiceRequestDetailResponse,
  ServiceReview,
  ServiceStatus,
  SupportTicket,
  UpdateFacilitiesRequest,
  UpdateProfilePayload,
  UpsertAddressPayload,
  UserProfile,
  VerifyEmailRequest,
} from '../types';
import {
  demoCreateAddress,
  demoDeleteAddress,
  demoGetAddresses,
  demoGetCatalog,
  demoGetCollaboratorStatus,
  demoGetCurrentUser,
  demoGetFavorites,
  demoGetNotifications,
  demoGetPublicBusinessProfile,
  demoGetPublicBusinesses,
  demoOnboardCollaborator,
  demoRegisterBusiness,
  demoUpdateFacilities,
  demoUpdateProfile,
  demoUploadDocument,
  getPersistedDemoMode,
  isDemoToken,
} from './demoApi';

const STORAGE_API_KEY = 'okupo_finite_api_url';
const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(STORAGE_API_KEY);
    if (saved) return saved;
  }
  return DEFAULT_API_URL;
}

export function setApiBaseUrl(url: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_API_KEY, url.trim().replace(/\/+$/, ''));
  }
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const errorData = (await response.json()) as Partial<ErrorResponse>;
    if (errorData?.error) {
      return errorData.error;
    }
  } catch {
    try {
      const text = await response.text();
      if (text) return text;
    } catch {
      // ignore
    }
  }
  return fallback;
}

function handleNetworkError(error: unknown, baseUrl: string): never {
  if (error instanceof TypeError && error.message.toLowerCase().includes('fetch')) {
    throw new Error(
      `No se pudo conectar con el servidor de Okupo (${baseUrl}). Intenta de nuevo en un momento.`
    );
  }
  throw error;
}

async function authFetchJson<T>(
  path: string,
  token: string,
  options: RequestInit = {},
  fallbackError = 'Error en la petición.'
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      unauthorizedHandler?.();
      throw new Error('Tu sesión ha expirado. Inicia sesión nuevamente.');
    }

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, fallbackError));
    }

    return (await response.json()) as T;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function checkBackendHealth(
  customUrl?: string
): Promise<{ ok: boolean; message: string }> {
  const baseUrl = (customUrl || getApiBaseUrl()).trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${baseUrl}/api/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `El servidor respondió HTTP ${response.status} en ${baseUrl}/api/health`,
      };
    }

    const data = (await response.json()) as HealthResponse;
    if (data.status === 'ok' && data.database === 'ok') {
      return { ok: true, message: `Conectado a ${baseUrl} (BD OK)` };
    }
    return { ok: false, message: `Servicio degradado en ${baseUrl} (BD: ${data.database})` };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error desconocido';
    return { ok: false, message: `No se pudo conectar a ${baseUrl} (${errorMsg})` };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function loginUser(payload: LoginRequest, demoMode = false): Promise<AuthResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (payload.password.length < 4) {
      throw new Error('Correo electrónico o contraseña incorrectos. (Modo Demo)');
    }
    const email = payload.email.trim().toLowerCase();
    const userId = 'demo-uuid-' + Math.random().toString(36).substring(2, 9);
    return {
      token: 'demo-jwt-token-okupo-' + Math.random().toString(36).substring(2),
      user_id: userId,
      rol: 'Client',
      user: {
        id: userId,
        name: email.split('@')[0],
        email,
        rol: 'Client',
        created_at: new Date().toISOString(),
        terms_accepted_at: new Date().toISOString(),
        terms_version: '2026-12-v2',
        phone: null,
        avatar_url: null,
        preferences: { prefers_invoice: false, has_pets: false, preferred_time: 'any' },
        client_rating_avg: null,
        client_rating_count: 0,
        email_verified_at: new Date().toISOString(),
      },
    };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Correo electrónico o contraseña incorrectos.'));
    }

    return (await response.json()) as AuthResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function registerUser(
  payload: RegisterRequest,
  demoMode = false
): Promise<AuthResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    if (!payload.terms_accepted) {
      throw new Error('Debes aceptar los documentos legales para registrarte. (Modo Demo)');
    }
    const email = payload.email.trim().toLowerCase();
    const userId = 'demo-uuid-' + Math.random().toString(36).substring(2, 9);
    const now = new Date().toISOString();
    return {
      token: 'demo-jwt-token-okupo-' + Math.random().toString(36).substring(2),
      user_id: userId,
      rol: 'Client',
      user: {
        id: userId,
        name: payload.name.trim(),
        email,
        rol: 'Client',
        created_at: now,
        terms_accepted_at: now,
        terms_version: '2026-12-v2',
        phone: null,
        avatar_url: null,
        preferences: { prefers_invoice: false, has_pets: false, preferred_time: 'any' },
        client_rating_avg: null,
        client_rating_count: 0,
        email_verified_at: now,
      },
    };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Error al registrar usuario'));
    }

    return (await response.json()) as AuthResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function fetchCurrentUser(token: string, demoMode = false): Promise<UserProfile> {
  if (demoMode || isDemoToken(token)) {
    return demoGetCurrentUser();
  }

  return authFetchJson<UserProfile>(
    '/api/auth/me',
    token,
    { method: 'GET' },
    'No se pudo validar tu sesión.'
  );
}

export async function forgotPassword(
  payload: ForgotPasswordRequest,
  demoMode = false
): Promise<MessageResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return {
      message:
        'Si el correo está registrado, enviaremos instrucciones para restablecer tu contraseña. (Modo Demo)',
    };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(
        await parseErrorMessage(response, 'No se pudo procesar la solicitud de recuperación.')
      );
    }

    return (await response.json()) as MessageResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function resetPassword(
  payload: ResetPasswordRequest,
  demoMode = false
): Promise<MessageResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return {
      message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión. (Modo Demo)',
    };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(
        await parseErrorMessage(response, 'El enlace de recuperación es inválido o ha expirado.')
      );
    }

    return (await response.json()) as MessageResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

// ============================================================================
// Slice 2: Onboarding de Colaborador y Verificación Admin
// ============================================================================

export function docTypeToApiKey(docType: ImageType): string {
  switch (docType) {
    case 'Ine':
      return 'ine';
    case 'CartaPolicia':
      return 'carta_policia';
    case 'ComprobanteDomicilio':
      return 'comprobante_domicilio';
    case 'Selfie':
      return 'selfie';
  }
}

export async function onboardCollaborator(token: string): Promise<Colaborator> {
  if (isDemoToken(token)) {
    return demoOnboardCollaborator().collaborator;
  }
  return authFetchJson<Colaborator>(
    '/api/collaborator/onboard',
    token,
    { method: 'POST' },
    'No se pudo iniciar el proceso de colaborador.'
  );
}

export async function fetchCollaboratorStatus(
  token: string
): Promise<CollaboratorStatusResponse | null> {
  if (isDemoToken(token)) {
    return demoGetCollaboratorStatus();
  }
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/collaborator/status`, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });

    if (response.status === 401) {
      unauthorizedHandler?.();
      throw new Error('Tu sesión ha expirado. Inicia sesión nuevamente.');
    }

    if (response.status === 400 || response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudo consultar el estado.'));
    }

    return (await response.json()) as CollaboratorStatusResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function registerBusiness(
  token: string,
  payload: CreateBusinessRequest
): Promise<Bussines> {
  if (isDemoToken(token)) {
    return demoRegisterBusiness(payload);
  }
  return authFetchJson<Bussines>(
    '/api/collaborator/business',
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudieron guardar los datos del negocio.'
  );
}

export async function updateBusinessFacilities(
  token: string,
  payload: UpdateFacilitiesRequest
): Promise<Bussines> {
  if (isDemoToken(token)) {
    return demoUpdateFacilities(payload);
  }
  return authFetchJson<Bussines>(
    '/api/collaborator/business/facilities',
    token,
    { method: 'PUT', body: JSON.stringify(payload) },
    'No se pudieron actualizar los horarios y cobertura.'
  );
}

export async function uploadCollaboratorDocument(
  token: string,
  docType: ImageType,
  file: File
): Promise<DocumentUploadResponse> {
  if (isDemoToken(token)) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return demoUploadDocument(docType, file);
  }
  const formData = new FormData();
  formData.append('doc_type', docTypeToApiKey(docType));
  formData.append('file', file);

  return authFetchJson<DocumentUploadResponse>(
    '/api/collaborator/documents',
    token,
    { method: 'POST', body: formData },
    'No se pudo subir el documento.'
  );
}

export async function fetchPendingCollaborators(
  token: string
): Promise<PendingCollaboratorSummary[]> {
  return authFetchJson<PendingCollaboratorSummary[]>(
    '/api/admin/collaborators/pending',
    token,
    { method: 'GET' },
    'No se pudo cargar la lista de colaboradores pendientes.'
  );
}

export async function fetchCollaboratorDetail(
  token: string,
  collaboratorId: string
): Promise<CollaboratorDetailResponse> {
  return authFetchJson<CollaboratorDetailResponse>(
    `/api/admin/collaborators/${collaboratorId}`,
    token,
    { method: 'GET' },
    'No se pudo cargar el detalle del colaborador.'
  );
}

export async function fetchCollaboratorDocumentBlobUrl(
  token: string,
  collaboratorId: string,
  docType: ImageType
): Promise<{ url: string; contentType: string }> {
  const baseUrl = getApiBaseUrl();
  const key = docTypeToApiKey(docType);
  const response = await fetch(
    `${baseUrl}/api/admin/collaborators/${collaboratorId}/documents/${key}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (response.status === 401) {
    unauthorizedHandler?.();
    throw new Error('Tu sesión ha expirado.');
  }

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo cargar el documento.'));
  }

  const blob = await response.blob();
  return {
    url: URL.createObjectURL(blob),
    contentType: blob.type || 'application/octet-stream',
  };
}

export async function approveCollaborator(
  token: string,
  collaboratorId: string
): Promise<Colaborator> {
  return authFetchJson<Colaborator>(
    `/api/admin/collaborators/${collaboratorId}/approve`,
    token,
    { method: 'POST' },
    'No se pudo aprobar al colaborador.'
  );
}

export async function rejectCollaborator(
  token: string,
  collaboratorId: string,
  reason: string
): Promise<Colaborator> {
  const payload: RejectCollaboratorRequest = { reason: reason.trim() || null };
  return authFetchJson<Colaborator>(
    `/api/admin/collaborators/${collaboratorId}/reject`,
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo rechazar al colaborador.'
  );
}

// ============================================================================
// Slice 3: Catálogo de Categorías, Tareas y Cotizador Okupo-Clic
// ============================================================================

export async function fetchCatalog(category?: string): Promise<CatalogResponse> {
  if (getPersistedDemoMode()) {
    const cat = demoGetCatalog();
    if (!category || category === 'all') return cat;
    return {
      ...cat,
      tasks: cat.tasks.filter((t) => t.category_key === category),
    };
  }
  const baseUrl = getApiBaseUrl();
  const qs = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
  try {
    const response = await fetch(`${baseUrl}/api/catalog${qs}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudo cargar el catálogo.'));
    }

    return (await response.json()) as CatalogResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function requestQuote(payload: QuoteRequest): Promise<OkupoClickQuote> {
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/pricing/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudo calcular la cotización.'));
    }

    return (await response.json()) as OkupoClickQuote;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function fetchPublicBusinesses(category: string): Promise<PublicBusinessSummary[]> {
  if (getPersistedDemoMode()) {
    return demoGetPublicBusinesses(category);
  }
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(
      `${baseUrl}/api/catalog/collaborators?category=${encodeURIComponent(category)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      }
    );

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudieron cargar los negocios disponibles.'));
    }

    return (await response.json()) as PublicBusinessSummary[];
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

// ============================================================================
// Slice 4: Solicitudes de Servicio, Ofertas, Estados y Evidencia
// ============================================================================

export async function createServiceRequest(
  token: string,
  payload: CreateServiceRequestPayload
): Promise<ServiceRequest> {
  return authFetchJson<ServiceRequest>(
    '/api/requests',
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo crear la solicitud.'
  );
}

export async function fetchMyRequests(token: string): Promise<ServiceRequest[]> {
  return authFetchJson<ServiceRequest[]>(
    '/api/requests/mine',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus solicitudes.'
  );
}

export async function fetchRequestDetail(
  token: string,
  requestId: string
): Promise<ServiceRequestDetailResponse> {
  return authFetchJson<ServiceRequestDetailResponse>(
    `/api/requests/${requestId}`,
    token,
    { method: 'GET' },
    'No se pudo cargar el detalle de la solicitud.'
  );
}

export async function acceptOffer(
  token: string,
  requestId: string,
  offerId: string
): Promise<ServiceRequest> {
  return authFetchJson<ServiceRequest>(
    `/api/requests/${requestId}/offers/${offerId}/accept`,
    token,
    { method: 'POST' },
    'No se pudo aceptar la oferta.'
  );
}

export async function cancelServiceRequest(
  token: string,
  requestId: string,
  reason: string
): Promise<ServiceRequest> {
  return authFetchJson<ServiceRequest>(
    `/api/requests/${requestId}/cancel`,
    token,
    { method: 'POST', body: JSON.stringify({ reason: reason.trim() || null }) },
    'No se pudo cancelar la solicitud.'
  );
}

export async function uploadRequestEvidence(
  token: string,
  requestId: string,
  stage: EvidenceStage,
  file: File,
  caption?: string
): Promise<ServiceEvidence> {
  const formData = new FormData();
  formData.append('stage', stage);
  if (caption?.trim()) {
    formData.append('caption', caption.trim());
  }
  formData.append('file', file);

  return authFetchJson<ServiceEvidence>(
    `/api/requests/${requestId}/evidence`,
    token,
    { method: 'POST', body: formData },
    'No se pudo subir la evidencia fotográfica.'
  );
}

export async function fetchEvidenceBlobUrl(
  token: string,
  requestId: string,
  evidenceId: string
): Promise<string> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(
    `${baseUrl}/api/requests/${requestId}/evidence/${evidenceId}/file`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (response.status === 401) {
    unauthorizedHandler?.();
    throw new Error('Tu sesión ha expirado.');
  }
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'No se pudo cargar la foto.'));
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

// ============================================================================
// Slice 5: Chat, Reseñas y Soporte
// ============================================================================

export async function fetchRequestMessages(
  token: string,
  requestId: string
): Promise<RequestMessage[]> {
  return authFetchJson<RequestMessage[]>(
    `/api/requests/${requestId}/messages`,
    token,
    { method: 'GET' },
    'No se pudieron cargar los mensajes.'
  );
}

export async function sendRequestMessage(
  token: string,
  requestId: string,
  body: string
): Promise<RequestMessage> {
  return authFetchJson<RequestMessage>(
    `/api/requests/${requestId}/messages`,
    token,
    { method: 'POST', body: JSON.stringify({ body }) },
    'No se pudo enviar el mensaje.'
  );
}

export async function createReview(
  token: string,
  requestId: string,
  payload: CreateReviewPayload
): Promise<ServiceReview> {
  return authFetchJson<ServiceReview>(
    `/api/requests/${requestId}/review`,
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo guardar la calificación.'
  );
}

export async function createSupportTicket(
  token: string,
  payload: CreateSupportTicketPayload
): Promise<SupportTicket> {
  return authFetchJson<SupportTicket>(
    '/api/support/tickets',
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo crear el ticket de soporte.'
  );
}

export async function fetchMySupportTickets(token: string): Promise<SupportTicket[]> {
  return authFetchJson<SupportTicket[]>(
    '/api/support/tickets/mine',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus tickets.'
  );
}

// ============================================================================
// Slice 6: Pagos (Sandbox Conekta) y Solicitudes de Facturación CFDI
// ============================================================================

export async function createPaymentIntent(
  token: string,
  requestId: string
): Promise<CreatePaymentIntentResponse> {
  return authFetchJson<CreatePaymentIntentResponse>(
    `/api/requests/${requestId}/payments/intent`,
    token,
    { method: 'POST' },
    'No se pudo iniciar el pago.'
  );
}

export async function fetchRequestPayments(
  token: string,
  requestId: string
): Promise<PaymentRecord[]> {
  return authFetchJson<PaymentRecord[]>(
    `/api/requests/${requestId}/payments`,
    token,
    { method: 'GET' },
    'No se pudieron cargar los pagos.'
  );
}

export async function requestInvoice(
  token: string,
  payload: CreateInvoiceRequestPayload
): Promise<InvoiceRecord> {
  return authFetchJson<InvoiceRecord>(
    '/api/invoices/request',
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo registrar la solicitud de factura.'
  );
}

export async function fetchMyInvoices(token: string): Promise<InvoiceRecord[]> {
  return authFetchJson<InvoiceRecord[]>(
    '/api/invoices/mine',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus facturas.'
  );
}

// ============================================================================
// Workspace de Colaborador, Portafolio, Reseñas y Soporte Admin
// ============================================================================

export async function fetchOpenRequests(
  token: string,
  category?: string
): Promise<OpenServiceRequestSummary[]> {
  const qs = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
  return authFetchJson<OpenServiceRequestSummary[]>(
    `/api/requests/open${qs}`,
    token,
    { method: 'GET' },
    'No se pudieron cargar las solicitudes abiertas.'
  );
}

export async function fetchCollaboratorRequests(token: string): Promise<ServiceRequest[]> {
  return authFetchJson<ServiceRequest[]>(
    '/api/collaborator/requests',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus trabajos asignados.'
  );
}

export async function submitOffer(
  token: string,
  requestId: string,
  payload: CreateOfferPayload
): Promise<ServiceOffer> {
  return authFetchJson<ServiceOffer>(
    `/api/requests/${requestId}/offers`,
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo enviar la oferta.'
  );
}

export async function updateServiceStatus(
  token: string,
  requestId: string,
  status: ServiceStatus,
  reason?: string
): Promise<ServiceRequest> {
  return authFetchJson<ServiceRequest>(
    `/api/requests/${requestId}/status`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ status, reason: reason?.trim() || null }),
    },
    'No se pudo actualizar el estado del servicio.'
  );
}

export async function fetchCollaboratorReviews(
  collaboratorId: string
): Promise<CollaboratorReviewsResponse> {
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/collaborators/${collaboratorId}/reviews`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudieron cargar las reseñas.'));
    }
    return (await response.json()) as CollaboratorReviewsResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function fetchCollaboratorPortfolio(
  collaboratorId: string
): Promise<PortfolioItem[]> {
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/collaborators/${collaboratorId}/portfolio`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudo cargar el portafolio.'));
    }
    return (await response.json()) as PortfolioItem[];
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export function getPortfolioFileUrl(itemId: string): string {
  return `${getApiBaseUrl()}/api/portfolio/${itemId}/file`;
}

export async function uploadPortfolioItem(
  token: string,
  title: string,
  category: string,
  file: File,
  description?: string
): Promise<PortfolioItem> {
  const formData = new FormData();
  formData.append('title', title.trim());
  formData.append('category', category);
  if (description?.trim()) {
    formData.append('description', description.trim());
  }
  formData.append('file', file);

  return authFetchJson<PortfolioItem>(
    '/api/collaborator/portfolio',
    token,
    { method: 'POST', body: formData },
    'No se pudo subir la foto al portafolio.'
  );
}

export async function fetchAdminSupportTickets(token: string): Promise<SupportTicket[]> {
  return authFetchJson<SupportTicket[]>(
    '/api/admin/support/tickets',
    token,
    { method: 'GET' },
    'No se pudieron cargar los tickets de soporte.'
  );
}

export async function fetchMyBusinesses(token: string): Promise<Bussines[]> {
  if (isDemoToken(token)) {
    const st = demoGetCollaboratorStatus();
    return st?.business ? [st.business] : [];
  }
  return authFetchJson<Bussines[]>(
    '/api/collaborator/businesses',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus negocios.'
  );
}

export async function fetchPublicBusinessProfile(
  businessId: string
): Promise<PublicBusinessProfile> {
  if (getPersistedDemoMode() || businessId.startsWith('demo-')) {
    return demoGetPublicBusinessProfile(businessId);
  }
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/businesses/${businessId}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'No se pudo cargar el perfil del negocio.'));
    }
    return (await response.json()) as PublicBusinessProfile;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function replyAdminSupportTicket(
  token: string,
  ticketId: string,
  payload: ReplySupportTicketPayload
): Promise<SupportTicket> {
  return authFetchJson<SupportTicket>(
    `/api/admin/support/tickets/${ticketId}/reply`,
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo responder el ticket.'
  );
}

// ============================================================================
// Slice 7: Perfil editable, direcciones guardadas y expertos favoritos
// ============================================================================

export function resolveApiMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${getApiBaseUrl()}${path.startsWith('/') ? '' : '/'}${path}`;
}

export async function updateMyProfile(
  token: string,
  payload: UpdateProfilePayload
): Promise<UserProfile> {
  if (isDemoToken(token)) {
    return demoUpdateProfile(payload);
  }
  return authFetchJson<UserProfile>(
    '/api/profile',
    token,
    { method: 'PUT', body: JSON.stringify(payload) },
    'No se pudo actualizar tu perfil.'
  );
}

export async function uploadMyAvatar(token: string, file: File): Promise<UserProfile> {
  const formData = new FormData();
  formData.append('file', file);
  return authFetchJson<UserProfile>(
    '/api/profile/avatar',
    token,
    { method: 'POST', body: formData },
    'No se pudo subir tu foto de perfil.'
  );
}

export async function deleteMyAvatar(token: string): Promise<UserProfile> {
  return authFetchJson<UserProfile>(
    '/api/profile/avatar',
    token,
    { method: 'DELETE' },
    'No se pudo eliminar tu foto de perfil.'
  );
}

export async function fetchMyAddresses(token: string): Promise<SavedAddress[]> {
  if (isDemoToken(token)) {
    return demoGetAddresses();
  }
  return authFetchJson<SavedAddress[]>(
    '/api/addresses',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus direcciones guardadas.'
  );
}

export async function createAddress(
  token: string,
  payload: UpsertAddressPayload
): Promise<SavedAddress> {
  if (isDemoToken(token)) {
    return demoCreateAddress(payload);
  }
  return authFetchJson<SavedAddress>(
    '/api/addresses',
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo guardar la dirección.'
  );
}

export async function updateAddress(
  token: string,
  addressId: string,
  payload: UpsertAddressPayload
): Promise<SavedAddress> {
  return authFetchJson<SavedAddress>(
    `/api/addresses/${addressId}`,
    token,
    { method: 'PUT', body: JSON.stringify(payload) },
    'No se pudo actualizar la dirección.'
  );
}

export async function deleteAddress(
  token: string,
  addressId: string
): Promise<MessageResponse> {
  if (isDemoToken(token)) {
    demoDeleteAddress(addressId);
    return { message: 'Dirección eliminada (Demo).' };
  }
  return authFetchJson<MessageResponse>(
    `/api/addresses/${addressId}`,
    token,
    { method: 'DELETE' },
    'No se pudo eliminar la dirección.'
  );
}

export async function fetchMyFavorites(
  token: string
): Promise<FavoriteCollaboratorSummary[]> {
  if (isDemoToken(token)) {
    return demoGetFavorites();
  }
  return authFetchJson<FavoriteCollaboratorSummary[]>(
    '/api/favorites',
    token,
    { method: 'GET' },
    'No se pudieron cargar tus expertos favoritos.'
  );
}

export async function addFavoriteCollaborator(
  token: string,
  collaboratorId: string
): Promise<MessageResponse> {
  return authFetchJson<MessageResponse>(
    `/api/favorites/${collaboratorId}`,
    token,
    { method: 'POST' },
    'No se pudo guardar en favoritos.'
  );
}

export async function removeFavoriteCollaborator(
  token: string,
  collaboratorId: string
): Promise<MessageResponse> {
  return authFetchJson<MessageResponse>(
    `/api/favorites/${collaboratorId}`,
    token,
    { method: 'DELETE' },
    'No se pudo quitar de favoritos.'
  );
}

// ============================================================================
// Slice 9: Voto útil en reseñas, calificación a cliente y notificaciones
// ============================================================================

export async function toggleReviewHelpful(
  token: string,
  reviewId: string
): Promise<ReviewHelpfulResponse> {
  return authFetchJson<ReviewHelpfulResponse>(
    `/api/reviews/${reviewId}/helpful`,
    token,
    { method: 'POST' },
    'No se pudo actualizar el voto útil.'
  );
}

export async function createClientReview(
  token: string,
  requestId: string,
  payload: CreateReviewPayload
): Promise<ClientReview> {
  return authFetchJson<ClientReview>(
    `/api/requests/${requestId}/client-review`,
    token,
    { method: 'POST', body: JSON.stringify(payload) },
    'No se pudo calificar al cliente.'
  );
}

export async function fetchMyNotifications(token: string): Promise<NotificationItem[]> {
  if (isDemoToken(token)) {
    return demoGetNotifications();
  }
  return authFetchJson<NotificationItem[]>(
    '/api/notifications',
    token,
    { method: 'GET' },
    'No se pudieron cargar las notificaciones.'
  );
}

// ============================================================================
// Verificación de correo electrónico (REQ-ID-01)
// ============================================================================

export async function verifyEmailToken(
  payload: VerifyEmailRequest,
  demoMode = false
): Promise<MessageResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { message: 'Correo verificado correctamente. (Modo Demo)' };
  }
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(
        await parseErrorMessage(response, 'El enlace de verificación es inválido o ha expirado.')
      );
    }
    return (await response.json()) as MessageResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}

export async function resendVerificationEmail(
  payload: ResendVerificationRequest,
  demoMode = false
): Promise<MessageResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      message:
        'Si la cuenta existe y aún no está verificada, enviaremos un nuevo enlace. (Modo Demo)',
    };
  }
  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(
        await parseErrorMessage(response, 'No se pudo reenviar el correo de verificación.')
      );
    }
    return (await response.json()) as MessageResponse;
  } catch (error: unknown) {
    handleNetworkError(error, baseUrl);
  }
}
