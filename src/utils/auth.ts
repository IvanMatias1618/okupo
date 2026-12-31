import type { Rol } from '../types';

const AUTH_ROUTES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]);

/**
 * Comprueba en cliente si un JWT ya expiró (solo como verificación rápida;
 * la validación autoritativa siempre la realiza GET /api/auth/me).
 */
export function isTokenExpired(token: string): boolean {
  if (token.startsWith('demo-jwt-token-okupo-')) {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return true;
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp !== 'number') {
      return true;
    }
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

/**
 * Solo permite redirecciones internas relativas (previene open redirects).
 */
export function sanitizeRedirectPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  const pathname = trimmed.split('?')[0].split('#')[0];
  if (AUTH_ROUTES.has(pathname) || pathname === '/') {
    return null;
  }
  return trimmed;
}

/**
 * De momento todo rol aterriza en la vista principal de cliente (/dashboard).
 * Las vistas dedicadas por rol se conectarán conforme se completen sus slices.
 */
export function getDefaultRouteForRole(_rol: Rol): string {
  return '/dashboard';
}

export function canAccessRoute(pathname: string, rol: Rol): boolean {
  if (pathname === '/admin') {
    return rol === 'Admin';
  }
  if (pathname === '/collaborator') {
    return rol === 'Collaborator' || rol === 'Admin';
  }
  if (pathname === '/my-business') {
    return rol === 'Collaborator' || rol === 'Admin';
  }
  if (pathname === '/collaborator/onboarding') {
    return rol !== 'Admin';
  }
  if (pathname === '/dashboard') {
    return true;
  }
  return true;
}

export function isProtectedRoute(pathname: string): boolean {
  return (
    pathname === '/dashboard' ||
    pathname === '/profile' ||
    pathname === '/addresses' ||
    pathname === '/favorites' ||
    pathname === '/my-business' ||
    pathname === '/requests' ||
    pathname === '/support' ||
    pathname === '/collaborator' ||
    pathname === '/collaborator/onboarding' ||
    pathname === '/admin'
  );
}
