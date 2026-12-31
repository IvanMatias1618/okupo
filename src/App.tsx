import { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { ChatBubble } from './components/ChatBubble';
import { TypingIndicator } from './components/TypingIndicator';
import { ChatInput } from './components/ChatInput';
import { AuthDashboard } from './components/AuthDashboard';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { ForgotPasswordView } from './components/ForgotPasswordView';
import { ResetPasswordView } from './components/ResetPasswordView';
import { VerifyEmailView } from './components/VerifyEmailView';
import { LegalAcceptanceCard } from './components/LegalAcceptanceCard';
import { CollaboratorOnboardingView } from './components/CollaboratorOnboardingView';
import { CollaboratorWorkspaceView } from './components/CollaboratorWorkspaceView';
import { AdminVerificationView } from './components/AdminVerificationView';
import { CatalogQuoteView } from './components/CatalogQuoteView';
import { ServiceRequestsView } from './components/ServiceRequestsView';
import { SupportView } from './components/SupportView';
import { ClientProfileView } from './components/ClientProfileView';
import { BusinessProfileView } from './components/BusinessProfileView';
import { Toast, type ToastMessage } from './components/Toast';
import type {
  ChatMessage,
  AuthMode,
  CollaboratorStatusResponse,
  LoginStep,
  RegisterStep,
  UserProfile,
  UserSession,
} from './types';
import {
  loginUser,
  registerUser,
  checkBackendHealth,
  fetchCollaboratorStatus,
  fetchCurrentUser,
  setUnauthorizedHandler,
} from './services/api';
import {
  getDemoScenario,
  getPersistedDemoMode,
  isDemoToken,
  resetDemoStore,
  setDemoScenario,
  setPersistedDemoMode,
  type DemoScenario,
} from './services/demoApi';
import {
  canAccessRoute,
  getDefaultRouteForRole,
  isProtectedRoute,
  isTokenExpired,
  sanitizeRedirectPath,
} from './utils/auth';

const SESSION_STORAGE_KEY = 'okupo_auth_session';

function getCurrentLocation(): { pathname: string; search: string } {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

export function App() {
  const [location, setLocation] = useState<{ pathname: string; search: string }>(getCurrentLocation);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => getPersistedDemoMode());
  const [demoScenario, setDemoScenarioState] = useState<DemoScenario>(() => getDemoScenario());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Form State
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [pendingPassword, setPendingPassword] = useState('');

  // Flow Steps
  const [loginStep, setLoginStep] = useState<LoginStep>('ask_email');
  const [registerStep, setRegisterStep] = useState<RegisterStep>('ask_name');

  // Authenticated Session + estado único de colaborador
  const [session, setSession] = useState<UserSession | null>(null);
  const [collaboratorStatus, setCollaboratorStatus] = useState<CollaboratorStatusResponse | null>(
    null
  );
  const [checkingSession, setCheckingSession] = useState(true);

  const showToast = useCallback((kind: ToastMessage['kind'], text: string) => {
    setToast({ id: Date.now() + Math.random(), kind, text });
  }, []);

  const handleToggleDemoMode = useCallback(
    (enabled: boolean) => {
      setDemoMode(enabled);
      setPersistedDemoMode(enabled);
      showToast(
        'info',
        enabled
          ? 'Modo demo local activado: puedes probar todos los flujos sin servidor.'
          : 'Modo demo desactivado: conectando al servidor real.'
      );
    },
    [showToast]
  );

  const handleApplyDemoScenario = useCallback(
    (scenario: DemoScenario) => {
      const store = setDemoScenario(scenario);
      setDemoScenarioState(scenario);
      setDemoMode(true);
      setPersistedDemoMode(true);
      const demoSession: UserSession = {
        token: 'demo-jwt-token-okupo-' + scenario,
        userId: store.profile.id,
        rol: store.profile.rol,
        user: store.profile,
        loginTime: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(demoSession));
      setSession(demoSession);
      setCollaboratorStatus(store.collaboratorStatus);
      setIsSettingsOpen(false);
      showToast('success', 'Escenario demo aplicado.');
      if (scenario === 'admin') {
        window.history.pushState({}, '', '/admin');
        setLocation(getCurrentLocation());
      } else {
        window.history.pushState({}, '', '/dashboard');
        setLocation(getCurrentLocation());
      }
    },
    [showToast]
  );

  const handleResetDemo = useCallback(() => {
    resetDemoStore();
    handleApplyDemoScenario('client_new');
  }, [handleApplyDemoScenario]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const timerIdsRef = useRef<number[]>([]);

  const authMode: AuthMode = location.pathname === '/register' ? 'register' : 'login';

  const clearPendingTimers = useCallback(() => {
    for (const id of timerIdsRef.current) {
      window.clearTimeout(id);
    }
    timerIdsRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, delay: number): number => {
    const id = window.setTimeout(() => {
      timerIdsRef.current = timerIdsRef.current.filter((t) => t !== id);
      fn();
    }, delay);
    timerIdsRef.current.push(id);
    return id;
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', to);
    } else {
      window.history.pushState({}, '', to);
    }
    setLocation(getCurrentLocation());
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    setCollaboratorStatus(null);
  }, []);

  const refreshAccountState = useCallback(
    async (activeSession?: UserSession | null) => {
      const target = activeSession ?? session;
      if (!target) return;

      const demo = isDemoToken(target.token) || getPersistedDemoMode();
      try {
        const freshUser = await fetchCurrentUser(target.token, demo);
        const roleJustUpgraded =
          target.rol === 'Client' && freshUser.rol === 'Collaborator';
        const refreshed: UserSession = {
          ...target,
          userId: freshUser.id,
          rol: freshUser.rol,
          user: freshUser,
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(refreshed));
        setSession(refreshed);
        if (roleJustUpgraded) {
          showToast('success', '¡Ya estás verificado como colaborador! Tu negocio está activo.');
        }

        if (freshUser.rol !== 'Admin') {
          const st = await fetchCollaboratorStatus(target.token).catch(() => null);
          setCollaboratorStatus(st);
        } else {
          setCollaboratorStatus(null);
        }
      } catch {
        // Silencioso en refrescos secundarios; el 401 global maneja expiración real
      }
    },
    [session, showToast]
  );

  const handleUserUpdated = useCallback((user: UserProfile) => {
    setSession((prev) => {
      if (!prev) return prev;
      const updated: UserSession = {
        ...prev,
        userId: user.id,
        rol: user.rol,
        user,
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Listen to browser back/forward buttons
  useEffect(() => {
    const handlePopState = () => setLocation(getCurrentLocation());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Register global 401 handler
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      const current = window.location.pathname + window.location.search;
      const safe = sanitizeRedirectPath(current);
      navigate(safe ? `/login?proximo=${encodeURIComponent(safe)}` : '/login', true);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, navigate]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, registerStep]);

  // Validate saved session and check backend health on mount
  useEffect(() => {
    let active = true;

    const bootstrap = async () => {
      checkBackendHealth().then((res) => {
        if (active) setBackendOnline(res.ok);
      });

      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!saved) {
        if (active) setCheckingSession(false);
        return;
      }

      try {
        const parsed = JSON.parse(saved) as Partial<UserSession>;
        if (!parsed.token || !parsed.user || isTokenExpired(parsed.token)) {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          if (active) setCheckingSession(false);
          return;
        }

        const loadedSession: UserSession = {
          token: parsed.token,
          userId: parsed.userId || parsed.user.id,
          rol: parsed.rol || parsed.user.rol,
          user: parsed.user,
          loginTime: parsed.loginTime || new Date().toISOString(),
        };

        if (isDemoToken(parsed.token)) {
          setDemoMode(true);
          setPersistedDemoMode(true);
          if (active) {
            setSession(loadedSession);
            const demoUser = await fetchCurrentUser(parsed.token, true).catch(() => loadedSession.user);
            const updated: UserSession = {
              ...loadedSession,
              userId: demoUser.id,
              rol: demoUser.rol,
              user: demoUser,
            };
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
            setSession(updated);
            if (demoUser.rol !== 'Admin') {
              const st = await fetchCollaboratorStatus(parsed.token).catch(() => null);
              if (active) setCollaboratorStatus(st);
            }
            setCheckingSession(false);
          }
          return;
        }

        try {
          const freshUser = await fetchCurrentUser(parsed.token, false);
          const refreshed: UserSession = {
            ...loadedSession,
            userId: freshUser.id,
            rol: freshUser.rol,
            user: freshUser,
          };
          localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(refreshed));
          if (active) {
            setSession(refreshed);
            if (freshUser.rol !== 'Admin') {
              const st = await fetchCollaboratorStatus(parsed.token).catch(() => null);
              if (active) setCollaboratorStatus(st);
            }
          }
        } catch {
          // Si falla la validación remota (ej. token revocado/401), se limpia sesión
          localStorage.removeItem(SESSION_STORAGE_KEY);
          if (active) setSession(null);
        }
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      } finally {
        if (active) setCheckingSession(false);
      }
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  // Refrescar estado de cuenta al volver al foco de la ventana (ej. tras aprobación admin)
  useEffect(() => {
    if (!session) return;
    const onFocus = () => {
      refreshAccountState();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [session, refreshAccountState]);

  // Refrescar estado de colaborador al entrar a vistas clave
  useEffect(() => {
    if (!session || checkingSession) return;
    if (
      location.pathname === '/dashboard' ||
      location.pathname === '/collaborator/onboarding' ||
      location.pathname === '/profile'
    ) {
      refreshAccountState();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Route guards and role-based redirects
  useEffect(() => {
    if (checkingSession) return;

    const { pathname, search } = location;

    if (session) {
      if (pathname === '/' || pathname === '/login' || pathname === '/register') {
        const params = new URLSearchParams(search);
        const safeNext = sanitizeRedirectPath(params.get('proximo'));
        if (safeNext && canAccessRoute(safeNext.split('?')[0], session.rol)) {
          navigate(safeNext, true);
        } else {
          navigate(getDefaultRouteForRole(session.rol), true);
        }
        return;
      }

      if (isProtectedRoute(pathname) && !canAccessRoute(pathname, session.rol)) {
        navigate(getDefaultRouteForRole(session.rol), true);
      }
    } else if (isProtectedRoute(pathname)) {
      const target = pathname + search;
      navigate(`/login?proximo=${encodeURIComponent(target)}`, true);
    }
  }, [checkingSession, location, navigate, session]);

  const addBotMessage = useCallback(
    (
      text: string,
      actions?: { label: string; action: () => void; primary?: boolean }[],
      delay = 500
    ): Promise<void> => {
      setIsTyping(true);
      return new Promise((resolve) => {
        scheduleTimeout(() => {
          setIsTyping(false);
          setMessages((prev) => [
            ...prev,
            {
              id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
              sender: 'bot',
              text,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              actions,
            },
          ]);
          resolve();
        }, delay);
      });
    },
    [scheduleTimeout]
  );

  const initLoginFlow = useCallback(() => {
    clearPendingTimers();
    setMessages([]);
    setEmail('');
    setPendingPassword('');
    setLoginStep('ask_email');
    setInputValue('');
    setIsTyping(true);
    scheduleTimeout(() => {
      setIsTyping(false);
      setMessages([
        {
          id: 'welcome-login',
          sender: 'bot',
          text: 'Hey, ¡bienvenido a Okupo!\n¿Cuál es tu correo electrónico?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 300);
  }, [clearPendingTimers, scheduleTimeout]);

  const initRegisterFlow = useCallback(() => {
    clearPendingTimers();
    setMessages([]);
    setName('');
    setEmail('');
    setPendingPassword('');
    setRegisterStep('ask_name');
    setInputValue('');
    setIsTyping(true);
    scheduleTimeout(() => {
      setIsTyping(false);
      setMessages([
        {
          id: 'welcome-register',
          sender: 'bot',
          text: '¡Hola! Es un gusto tenerte por aquí 👋\nToda cuenta nueva inicia como Cliente. ¿Cuál es tu nombre completo?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 300);
  }, [clearPendingTimers, scheduleTimeout]);

  // Single source of truth for initializing chat flow (fixes duplicate timer bug)
  const isChatRoute =
    !session &&
    (location.pathname === '/' ||
      location.pathname === '/login' ||
      location.pathname === '/register');

  useEffect(() => {
    if (checkingSession || !isChatRoute) return;
    if (authMode === 'login') {
      initLoginFlow();
    } else {
      initRegisterFlow();
    }
    return () => clearPendingTimers();
  }, [authMode, checkingSession, clearPendingTimers, initLoginFlow, initRegisterFlow, isChatRoute]);

  const handleSelectMode = (mode: AuthMode) => {
    const params = new URLSearchParams(location.search);
    const proximo = params.get('proximo');
    const qs = proximo ? `?proximo=${encodeURIComponent(proximo)}` : '';
    navigate(mode === 'login' ? `/login${qs}` : `/register${qs}`);
  };

  const completeAuthSuccess = async (newSession: UserSession, welcomeText: string) => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
    await addBotMessage(welcomeText, undefined, 350);
    scheduleTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const safeNext = sanitizeRedirectPath(params.get('proximo'));
      setSession(newSession);
      if (safeNext && canAccessRoute(safeNext.split('?')[0], newSession.rol)) {
        navigate(safeNext, true);
      } else {
        navigate(getDefaultRouteForRole(newSession.rol), true);
      }
    }, 900);
  };

  const handleSubmitInput = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isTyping) return;

    if (authMode === 'login') {
      await handleLoginStep(trimmed);
    } else {
      await handleRegisterStep(trimmed);
    }
  };

  const handleLoginStep = async (input: string) => {
    if (loginStep === 'ask_email') {
      if (!input.includes('@') || !input.includes('.')) {
        setMessages((prev) => [
          ...prev,
          {
            id: 'user-' + Date.now(),
            sender: 'user',
            text: input,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setInputValue('');
        await addBotMessage('Por favor ingresa un correo electrónico válido (ej: usuario@okupo.mx).');
        return;
      }

      const normalized = input.trim().toLowerCase();
      setEmail(normalized);
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-email-' + Date.now(),
          sender: 'user',
          text: normalized,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      setLoginStep('ask_password');
      await addBotMessage('Perfecto, ¿y tu contraseña?', undefined, 400);
    } else if (loginStep === 'ask_password') {
      const currentPassword = input;
      setInputValue('');

      setMessages((prev) => [
        ...prev,
        {
          id: 'user-pwd-' + Date.now(),
          sender: 'user',
          text: currentPassword,
          isPassword: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      setLoginStep('submitting');
      setIsTyping(true);

      try {
        const authData = await loginUser({ email, password: currentPassword }, demoMode);
        setIsTyping(false);

        const newSession: UserSession = {
          token: authData.token,
          userId: authData.user_id,
          rol: authData.rol,
          user: authData.user,
          loginTime: new Date().toISOString(),
        };

        await completeAuthSuccess(
          newSession,
          `Excelente, iniciando sesión... ✨\n¡Bienvenido de vuelta, ${authData.user.name}!`
        );
      } catch (err: unknown) {
        setIsTyping(false);
        setLoginStep('error');
        const errorText = err instanceof Error ? err.message : 'Correo electrónico o contraseña incorrectos.';

        await addBotMessage(
          `Ups... ${errorText}\n\n¿Qué te gustaría hacer?`,
          [
            {
              label: 'Reintentar contraseña',
              primary: true,
              action: () => {
                setLoginStep('ask_password');
                addBotMessage('Por favor, ingresa tu contraseña de nuevo:', undefined, 250);
              },
            },
            {
              label: 'Olvidé mi contraseña',
              action: () => navigate('/forgot-password'),
            },
            {
              label: 'Crear una nueva cuenta',
              action: () => handleSelectMode('register'),
            },
            {
              label: 'Reiniciar todo',
              action: () => initLoginFlow(),
            },
          ],
          400
        );
      }
    }
  };

  const handleRegisterStep = async (input: string) => {
    if (registerStep === 'ask_name') {
      if (input.length < 2) {
        setMessages((prev) => [
          ...prev,
          {
            id: 'user-' + Date.now(),
            sender: 'user',
            text: input,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setInputValue('');
        await addBotMessage('Por favor escribe tu nombre completo (mínimo 2 caracteres).');
        return;
      }

      setName(input);
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-name-' + Date.now(),
          sender: 'user',
          text: input,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      setRegisterStep('ask_email');
      await addBotMessage(`Mucho gusto, ${input} 😊\n¿Cuál es tu correo electrónico?`, undefined, 400);
    } else if (registerStep === 'ask_email') {
      if (!input.includes('@') || !input.includes('.')) {
        setMessages((prev) => [
          ...prev,
          {
            id: 'user-' + Date.now(),
            sender: 'user',
            text: input,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setInputValue('');
        await addBotMessage('Por favor ingresa un correo electrónico válido (ej: usuario@okupo.mx).');
        return;
      }

      const normalized = input.trim().toLowerCase();
      setEmail(normalized);
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-email-' + Date.now(),
          sender: 'user',
          text: normalized,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      setRegisterStep('ask_password');
      await addBotMessage(
        'Crea una contraseña segura (mínimo 8 caracteres):',
        undefined,
        400
      );
    } else if (registerStep === 'ask_password') {
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-pwd-' + Date.now(),
          sender: 'user',
          text: input,
          isPassword: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      if (input.length < 8) {
        await addBotMessage('Tu contraseña debe tener al menos 8 caracteres. Intenta de nuevo.');
        return;
      }

      setPendingPassword(input);
      setRegisterStep('ask_confirm_password');
      await addBotMessage('Por favor, confirma tu contraseña escribiéndola otra vez:', undefined, 350);
    } else if (registerStep === 'ask_confirm_password') {
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-pwd-confirm-' + Date.now(),
          sender: 'user',
          text: input,
          isPassword: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      if (input !== pendingPassword) {
        setPendingPassword('');
        setRegisterStep('ask_password');
        await addBotMessage('Las contraseñas no coinciden. Escribe una contraseña nuevamente:');
        return;
      }

      setRegisterStep('ask_terms');
      await addBotMessage(
        '¡Último paso! Revisa y acepta los documentos legales para crear tu cuenta.',
        undefined,
        350
      );
    }
  };

  const handleAcceptTermsAndRegister = async () => {
    setRegisterStep('submitting');
    setIsTyping(true);

    try {
      const authData = await registerUser(
        {
          name,
          email,
          password: pendingPassword,
          terms_accepted: true,
        },
        demoMode
      );
      setIsTyping(false);
      setPendingPassword('');

      const newSession: UserSession = {
        token: authData.token,
        userId: authData.user_id,
        rol: authData.rol,
        user: authData.user,
        loginTime: new Date().toISOString(),
      };

      await completeAuthSuccess(
        newSession,
        `¡Tu cuenta ha sido creada con éxito! 🎉\n¡Bienvenido a Okupo, ${authData.user.name}!`
      );
    } catch (err: unknown) {
      setIsTyping(false);
      setRegisterStep('error');
      const errorText = err instanceof Error ? err.message : 'Error al registrar la cuenta';

      await addBotMessage(
        `No se pudo completar el registro: ${errorText}`,
        [
          {
            label: 'Intentar con otro correo',
            primary: true,
            action: () => {
              setRegisterStep('ask_email');
              addBotMessage('Por favor ingresa otro correo electrónico:', undefined, 250);
            },
          },
          {
            label: 'Ya tengo cuenta (Iniciar sesión)',
            action: () => handleSelectMode('login'),
          },
        ],
        400
      );
    }
  };

  const handleLogout = () => {
    clearSession();
    navigate('/login', true);
  };

  const getCurrentInputConfig = () => {
    if (authMode === 'login') {
      if (loginStep === 'ask_email') {
        return {
          placeholder: 'Escribe tu correo electrónico...',
          type: 'email' as const,
          hint: 'Paso 1 de 2: Correo electrónico',
        };
      }
      if (loginStep === 'ask_password') {
        return {
          placeholder: 'Escribe tu contraseña...',
          type: 'password' as const,
          hint: 'Paso 2 de 2: Contraseña',
        };
      }
      return { placeholder: 'Procesando...', type: 'text' as const, hint: undefined };
    } else {
      if (registerStep === 'ask_name') {
        return {
          placeholder: 'Escribe tu nombre completo...',
          type: 'text' as const,
          hint: 'Paso 1 de 5: Nombre completo',
        };
      }
      if (registerStep === 'ask_email') {
        return {
          placeholder: 'Escribe tu correo electrónico...',
          type: 'email' as const,
          hint: 'Paso 2 de 5: Correo electrónico',
        };
      }
      if (registerStep === 'ask_password') {
        return {
          placeholder: 'Mínimo 8 caracteres...',
          type: 'password' as const,
          hint: 'Paso 3 de 5: Contraseña',
        };
      }
      if (registerStep === 'ask_confirm_password') {
        return {
          placeholder: 'Repite tu contraseña...',
          type: 'password' as const,
          hint: 'Paso 4 de 5: Confirmar contraseña',
        };
      }
      return { placeholder: 'Acepta los términos arriba...', type: 'text' as const, hint: undefined };
    }
  };

  const inputConfig = getCurrentInputConfig();
  const isInputDisabled =
    isTyping ||
    (authMode === 'login' && loginStep === 'submitting') ||
    (authMode === 'register' &&
      (registerStep === 'submitting' || registerStep === 'ask_terms'));

  const resetToken = new URLSearchParams(location.search).get('token') || '';
  const catalogParams = new URLSearchParams(location.search);
  const initialCategory = catalogParams.get('category') || 'all';
  const initialForceUrgent = catalogParams.get('urgent') === '1';
  const initialTaskId = catalogParams.get('task') || '';
  const initialRequestId = catalogParams.get('id') || '';

  const isClientHomeView =
    !checkingSession &&
    Boolean(session) &&
    location.pathname !== '/forgot-password' &&
    location.pathname !== '/reset-password' &&
    location.pathname !== '/verify-email' &&
    location.pathname !== '/catalog' &&
    location.pathname !== '/requests' &&
    location.pathname !== '/support' &&
    location.pathname !== '/profile' &&
    location.pathname !== '/addresses' &&
    location.pathname !== '/favorites' &&
    location.pathname !== '/my-business' &&
    !location.pathname.startsWith('/business/') &&
    !(location.pathname === '/dashboard' && session?.rol === 'Collaborator') &&
    location.pathname !== '/collaborator/onboarding' &&
    !(
      location.pathname === '/collaborator' &&
      (session?.rol === 'Collaborator' || session?.rol === 'Admin')
    ) &&
    !(location.pathname === '/admin' && session?.rol === 'Admin');

  useEffect(() => {
    if (checkingSession) return;
    if (location.pathname === '/forgot-password') {
      document.title = 'Okupo — Recuperar contraseña';
    } else if (location.pathname === '/reset-password') {
      document.title = 'Okupo — Restablecer contraseña';
    } else if (location.pathname === '/verify-email') {
      document.title = 'Okupo — Verificar correo';
    } else if (location.pathname === '/catalog') {
      document.title = 'Okupo — Catálogo y Cotizador';
    } else if (session && location.pathname === '/requests') {
      document.title = 'Okupo — Mis solicitudes';
    } else if (session && location.pathname === '/support') {
      document.title = 'Okupo — Soporte';
    } else if (
      session &&
      (location.pathname === '/profile' ||
        location.pathname === '/addresses' ||
        location.pathname === '/favorites')
    ) {
      document.title = 'Okupo — Mi Cuenta';
    } else if (
      session &&
      location.pathname === '/collaborator' &&
      (session.rol === 'Collaborator' || session.rol === 'Admin')
    ) {
      document.title = 'Okupo — Panel de Colaborador';
    } else if (session && location.pathname === '/collaborator/onboarding') {
      document.title = 'Okupo — Alta de Colaborador';
    } else if (session && location.pathname === '/admin' && session.rol === 'Admin') {
      document.title = 'Okupo — Verificación Admin';
    } else if (session) {
      document.title = 'Okupo — Inicio';
    } else if (authMode === 'register') {
      document.title = 'Okupo — Crear Cuenta';
    } else {
      document.title = 'Okupo — Iniciar Sesión';
    }
  }, [authMode, checkingSession, location.pathname, session]);

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-between relative text-[#4a2b1d] font-sans selection:bg-[#ffd9c2] selection:text-[#4a2b1d] ${
        isClientHomeView
          ? 'okupo-wall-bg'
          : 'bg-radial from-[#fffdf9] via-[#fff6e8] to-[#f4e4d0]'
      }`}
    >
      {!isClientHomeView && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-80 bg-gradient-to-b from-[#ffd9c2]/30 via-[#fff6e8]/20 to-transparent pointer-events-none rounded-b-full blur-3xl -z-10" />
      )}

      <div className="w-full max-w-2xl flex-1 flex flex-col justify-between py-2 px-3 sm:px-6">
        {!isClientHomeView && (
          <Header
            authMode={authMode}
            onSelectMode={handleSelectMode}
            onResetChat={() => {
              if (authMode === 'login') initLoginFlow();
              else initRegisterFlow();
            }}
            onLogoClick={() => navigate(session ? '/dashboard' : '/login')}
            backendOnline={backendOnline}
            demoMode={demoMode}
            onOpenSettings={() => setIsSettingsOpen(true)}
            showModeSwitcher={isChatRoute}
          />
        )}

        {checkingSession ? (
          <div className="flex-1 flex items-center justify-center py-12 text-sm text-gray-500 font-medium">
            Verificando sesión...
          </div>
        ) : location.pathname === '/forgot-password' ? (
          <div className="flex-1 flex items-center justify-center">
            <ForgotPasswordView
              demoMode={demoMode}
              onBackToLogin={() => navigate('/login')}
            />
          </div>
        ) : location.pathname === '/reset-password' ? (
          <div className="flex-1 flex items-center justify-center">
            <ResetPasswordView
              token={resetToken}
              demoMode={demoMode}
              onBackToLogin={() => navigate('/login')}
            />
          </div>
        ) : location.pathname === '/verify-email' ? (
          <div className="flex-1 flex items-center justify-center">
            <VerifyEmailView
              token={resetToken}
              demoMode={demoMode}
              onBackToLogin={() => navigate('/login')}
            />
          </div>
        ) : location.pathname === '/catalog' ? (
          <CatalogQuoteView
            initialCategory={initialCategory}
            initialForceUrgent={initialForceUrgent}
            initialTaskId={initialTaskId}
            session={session}
            onRequestCreated={(reqId) => navigate(`/requests?id=${encodeURIComponent(reqId)}`)}
            onRequireLogin={() =>
              navigate(`/login?proximo=${encodeURIComponent(location.pathname + location.search)}`)
            }
            onBack={() =>
              navigate(session ? getDefaultRouteForRole(session.rol) : '/login')
            }
            backLabel={session ? 'Inicio' : 'Iniciar sesión'}
          />
        ) : session && location.pathname === '/requests' ? (
          <ServiceRequestsView
            session={session}
            initialRequestId={initialRequestId}
            onBack={() => navigate('/dashboard')}
            onNavigate={(path) => navigate(path)}
          />
        ) : session && location.pathname === '/support' ? (
          <SupportView
            session={session}
            onBack={() => navigate('/dashboard')}
          />
        ) : session &&
          (location.pathname === '/profile' ||
            location.pathname === '/addresses' ||
            location.pathname === '/favorites') ? (
          <ClientProfileView
            session={session}
            initialTab={
              location.pathname === '/addresses'
                ? 'addresses'
                : location.pathname === '/favorites'
                ? 'favorites'
                : 'profile'
            }
            onUserUpdated={handleUserUpdated}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onNavigate={(path) => navigate(path)}
            onBack={() => navigate('/dashboard')}
          />
        ) : session &&
          location.pathname === '/collaborator' &&
          (session.rol === 'Collaborator' || session.rol === 'Admin') ? (
          <CollaboratorWorkspaceView
            session={session}
            onBack={() => navigate('/dashboard')}
            onNavigate={(path) => navigate(path)}
          />
        ) : session &&
          (location.pathname === '/my-business' ||
            (location.pathname === '/dashboard' && session.rol === 'Collaborator')) ? (
          <BusinessProfileView
            session={session}
            isDashboardMode={location.pathname === '/dashboard'}
            onLogout={handleLogout}
            onNavigate={(path) => navigate(path)}
            onBack={() => navigate('/dashboard')}
          />
        ) : location.pathname.startsWith('/business/') ? (
          <BusinessProfileView
            session={session}
            businessId={decodeURIComponent(location.pathname.slice('/business/'.length))}
            onNavigate={(path) => navigate(path)}
            onBack={() => navigate(session ? '/dashboard' : '/catalog')}
          />
        ) : session && location.pathname === '/collaborator/onboarding' ? (
          <CollaboratorOnboardingView
            session={session}
            onNavigate={(path) => navigate(path)}
            onBack={() => navigate(getDefaultRouteForRole(session.rol))}
            onStatusChanged={(st) => setCollaboratorStatus(st)}
            onRefreshAccount={() => refreshAccountState()}
            onToast={showToast}
          />
        ) : session && location.pathname === '/admin' && session.rol === 'Admin' ? (
          <AdminVerificationView
            session={session}
            onBack={() => navigate('/dashboard')}
          />
        ) : session ? (
          <AuthDashboard
            session={session}
            collaboratorStatus={collaboratorStatus}
            currentPath={location.pathname}
            onNavigate={(path) => navigate(path)}
            onLogout={handleLogout}
            backendOnline={backendOnline}
            demoMode={demoMode || isDemoToken(session.token)}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        ) : (
          <div className="w-full flex-1 flex flex-col justify-end max-w-xl mx-auto my-2">
            <div className="w-full overflow-y-auto max-h-[58vh] sm:max-h-[62vh] px-2 py-4 chat-scroll-container space-y-1">
              {messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}

              {isTyping && <TypingIndicator />}

              {authMode === 'register' &&
                (registerStep === 'ask_terms' || registerStep === 'submitting') && (
                  <div className="pt-2">
                    <LegalAcceptanceCard
                      disabled={registerStep === 'submitting'}
                      onAcceptAndRegister={handleAcceptTermsAndRegister}
                      onCancel={() => initRegisterFlow()}
                    />
                  </div>
                )}

              <div ref={chatEndRef} />
            </div>

            {!(authMode === 'register' && (registerStep === 'ask_terms' || registerStep === 'submitting')) && (
              <div className="w-full pt-4 pb-2">
                <ChatInput
                  value={inputValue}
                  onChange={setInputValue}
                  onSubmit={handleSubmitInput}
                  placeholder={inputConfig.placeholder}
                  type={inputConfig.type}
                  stepHint={inputConfig.hint}
                  disabled={isInputDisabled}
                />
              </div>
            )}

            <div className="w-full text-center py-2 space-y-1.5 select-none">
              {authMode === 'login' ? (
                <>
                  <p className="text-xs text-gray-500 font-medium">
                    <button
                      type="button"
                      onClick={() => navigate('/forgot-password')}
                      className="text-orange-600 hover:text-orange-800 font-bold hover:underline cursor-pointer"
                    >
                      ¿Olvidaste tu contraseña?
                    </button>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => navigate('/catalog')}
                      className="text-gray-700 hover:text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      Ver catálogo y cotizador
                    </button>
                  </p>
                  <p className="text-xs text-gray-500 font-medium">
                    ¿No tienes una cuenta aún?{' '}
                    <button
                      type="button"
                      onClick={() => handleSelectMode('register')}
                      className="text-emerald-600 hover:text-emerald-800 font-bold hover:underline cursor-pointer"
                    >
                      Crear una nueva cuenta
                    </button>
                  </p>
                </>
              ) : (
                <p className="text-xs text-gray-500 font-medium">
                  ¿Ya tienes una cuenta registrada?{' '}
                  <button
                    type="button"
                    onClick={() => handleSelectMode('login')}
                    className="text-emerald-600 hover:text-emerald-800 font-bold hover:underline cursor-pointer"
                  >
                    Iniciar sesión
                  </button>
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <ApiSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        demoMode={demoMode}
        demoScenario={demoScenario}
        onToggleDemoMode={handleToggleDemoMode}
        onApplyDemoScenario={handleApplyDemoScenario}
        onResetDemo={handleResetDemo}
        onBackendStatusChange={(online) => setBackendOnline(online)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
