import type { LoginRequest, RegisterRequest, AuthResponse, ErrorResponse } from '../types';

const STORAGE_API_KEY = 'okupo_finite_api_url';
const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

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

export async function checkBackendHealth(customUrl?: string): Promise<{ ok: boolean; message: string }> {
  const baseUrl = customUrl || getApiBaseUrl();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    // Finite backend health test
    await fetch(`${baseUrl}/login`, {
      method: 'OPTIONS',
      signal: controller.signal,
    }).catch(async () => {
      await fetch(`${baseUrl}`, {
        method: 'GET',
        signal: controller.signal,
      });
    });

    clearTimeout(timeoutId);
    return { ok: true, message: `Conectado a ${baseUrl}` };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error desconocido';
    return { ok: false, message: `No se pudo conectar a ${baseUrl} (${errorMsg})` };
  }
}

export async function loginUser(payload: LoginRequest, demoMode = false): Promise<AuthResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    if (payload.password.length < 4) {
      throw new Error('Credenciales inválidas (Modo Demo)');
    }
    return {
      token: 'demo-jwt-token-okupo-' + Math.random().toString(36).substring(2),
      user_id: 'demo-uuid-' + Math.random().toString(36).substring(2, 9),
      rol: 'Client',
    };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorDetail = 'Error al iniciar sesión';
      try {
        const errorData: ErrorResponse = await response.json();
        if (errorData?.error) {
          errorDetail = errorData.error;
        }
      } catch {
        const text = await response.text();
        if (text) errorDetail = text;
      }
      throw new Error(errorDetail);
    }

    const data: AuthResponse = await response.json();
    return data;
  } catch (error: unknown) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(
        `No se pudo establecer conexión con el servidor Finite en ${baseUrl}. ¿Está el backend encendido?`
      );
    }
    throw error;
  }
}

export async function registerUser(payload: RegisterRequest, demoMode = false): Promise<AuthResponse> {
  if (demoMode) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return {
      token: 'demo-jwt-token-okupo-' + Math.random().toString(36).substring(2),
      user_id: 'demo-uuid-' + Math.random().toString(36).substring(2, 9),
      rol: 'Client',
    };
  }

  const baseUrl = getApiBaseUrl();
  try {
    const response = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorDetail = 'Error al registrar usuario';
      try {
        const errorData: ErrorResponse = await response.json();
        if (errorData?.error) {
          errorDetail = errorData.error;
        }
      } catch {
        const text = await response.text();
        if (text) errorDetail = text;
      }
      throw new Error(errorDetail);
    }

    const data: AuthResponse = await response.json();
    return data;
  } catch (error: unknown) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error(
        `No se pudo establecer conexión con el servidor Finite en ${baseUrl}. ¿Está el backend encendido?`
      );
    }
    throw error;
  }
}
