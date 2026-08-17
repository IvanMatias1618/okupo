import { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { ChatBubble } from './components/ChatBubble';
import { TypingIndicator } from './components/TypingIndicator';
import { ChatInput } from './components/ChatInput';
import { AuthDashboard } from './components/AuthDashboard';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import type {
  ChatMessage,
  AuthMode,
  LoginStep,
  RegisterStep,
  UserSession,
} from './types';
import { loginUser, registerUser, checkBackendHealth } from './services/api';

const SESSION_STORAGE_KEY = 'okupo_auth_session';

export function App() {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Form State
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');

  // Flow Steps
  const [loginStep, setLoginStep] = useState<LoginStep>('ask_email');
  const [registerStep, setRegisterStep] = useState<RegisterStep>('ask_name');

  // Authenticated Session
  const [session, setSession] = useState<UserSession | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom whenever messages change
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Check saved session and backend health on mount
  useEffect(() => {
    const saved = localStorage.getItem(SESSION_STORAGE_KEY);
    if (saved) {
      try {
        setSession(JSON.parse(saved));
      } catch {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }

    checkBackendHealth().then((res) => {
      setBackendOnline(res.ok);
    });
  }, []);

  // Helper to add bot message with natural typing delay
  const addBotMessage = (
    text: string,
    actions?: { label: string; action: () => void; primary?: boolean }[],
    delay = 600
  ): Promise<void> => {
    setIsTyping(true);
    return new Promise((resolve) => {
      setTimeout(() => {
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
  };

  // Initialize Login Chat Flow
  const initLoginFlow = () => {
    setMessages([]);
    setEmail('');
    setLoginStep('ask_email');
    setInputValue('');

    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      setMessages([
        {
          id: 'welcome-login',
          sender: 'bot',
          text: 'Hey, ¡bienvenido a Okupo!\n¿Cuál es tu correo electrónico?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 400);
  };

  // Initialize Register Chat Flow
  const initRegisterFlow = () => {
    setMessages([]);
    setName('');
    setEmail('');
    setRegisterStep('ask_name');
    setInputValue('');

    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      setMessages([
        {
          id: 'welcome-register',
          sender: 'bot',
          text: '¡Hola! Es un gusto tenerte por aquí 👋\n¿Cuál es tu nombre completo?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 400);
  };

  // Switch between Login and Register modes
  const handleSelectMode = (mode: AuthMode) => {
    setAuthMode(mode);
    if (mode === 'login') {
      initLoginFlow();
    } else {
      initRegisterFlow();
    }
  };

  // Initial flow on mount
  useEffect(() => {
    if (!session) {
      if (authMode === 'login') {
        initLoginFlow();
      } else {
        initRegisterFlow();
      }
    }
  }, [authMode, session]);

  // Handle User Input Submission
  const handleSubmitInput = async () => {
    const trimmed = inputValue.trim();
    if (!trimmed || isTyping) return;

    if (authMode === 'login') {
      await handleLoginStep(trimmed);
    } else {
      await handleRegisterStep(trimmed);
    }
  };

  // Login Step Machine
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

      setEmail(input);
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-email-' + Date.now(),
          sender: 'user',
          text: input,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      setLoginStep('ask_password');
      await addBotMessage('Perfecto, ¿y tu contraseña?', undefined, 500);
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
          email,
          name: email.split('@')[0],
          rol: authData.rol,
          loginTime: new Date().toISOString(),
        };

        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));

        await addBotMessage(
          `Excelente, iniciando sesión... ✨\n¡Bienvenido de vuelta, ${email.split('@')[0]}!`,
          undefined,
          400
        );

        setTimeout(() => {
          setSession(newSession);
        }, 1200);
      } catch (err: unknown) {
        setIsTyping(false);
        setLoginStep('error');
        const errorText = err instanceof Error ? err.message : 'Error al verificar las credenciales';

        await addBotMessage(
          `Ups... ${errorText}\n\n¿Qué te gustaría hacer?`,
          [
            {
              label: 'Reintentar contraseña',
              primary: true,
              action: () => {
                setLoginStep('ask_password');
                addBotMessage('Por favor, ingresa tu contraseña de nuevo:', undefined, 300);
              },
            },
            {
              label: 'Crear una nueva cuenta',
              action: () => {
                handleSelectMode('register');
              },
            },
            {
              label: 'Reiniciar todo',
              action: () => {
                initLoginFlow();
              },
            },
          ],
          500
        );
      }
    }
  };

  // Register Step Machine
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
        await addBotMessage('Por favor escribe tu nombre completo para identificarte en Okupo.');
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
      await addBotMessage(`Mucho gusto, ${input} 😊\n¿Cuál es tu correo electrónico?`, undefined, 500);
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

      setEmail(input);
      setInputValue('');
      setMessages((prev) => [
        ...prev,
        {
          id: 'user-email-' + Date.now(),
          sender: 'user',
          text: input,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      setRegisterStep('ask_password');
      await addBotMessage('Por último, crea una contraseña segura para tu cuenta:', undefined, 500);
    } else if (registerStep === 'ask_password') {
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

      setRegisterStep('submitting');
      setIsTyping(true);

      try {
        const authData = await registerUser({ name, email, password: currentPassword }, demoMode);
        setIsTyping(false);

        const newSession: UserSession = {
          token: authData.token,
          userId: authData.user_id,
          email,
          name,
          rol: authData.rol,
          loginTime: new Date().toISOString(),
        };

        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));

        await addBotMessage(
          `¡Tu cuenta ha sido creada con éxito! 🎉\n¡Bienvenido a Okupo, ${name}!`,
          undefined,
          400
        );

        setTimeout(() => {
          setSession(newSession);
        }, 1200);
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
                addBotMessage('Por favor ingresa otro correo electrónico:', undefined, 300);
              },
            },
            {
              label: 'Ya tengo cuenta (Iniciar sesión)',
              action: () => {
                handleSelectMode('login');
              },
            },
          ],
          500
        );
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSession(null);
    initLoginFlow();
  };

  // Determine current input placeholder and type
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
      return {
        placeholder: 'Procesando...',
        type: 'text' as const,
        hint: undefined,
      };
    } else {
      if (registerStep === 'ask_name') {
        return {
          placeholder: 'Escribe tu nombre completo...',
          type: 'text' as const,
          hint: 'Paso 1 de 3: Nombre completo',
        };
      }
      if (registerStep === 'ask_email') {
        return {
          placeholder: 'Escribe tu correo electrónico...',
          type: 'email' as const,
          hint: 'Paso 2 de 3: Correo electrónico',
        };
      }
      if (registerStep === 'ask_password') {
        return {
          placeholder: 'Crea una contraseña segura...',
          type: 'password' as const,
          hint: 'Paso 3 de 3: Contraseña',
        };
      }
      return {
        placeholder: 'Procesando...',
        type: 'text' as const,
        hint: undefined,
      };
    }
  };

  const inputConfig = getCurrentInputConfig();
  const isInputDisabled =
    isTyping ||
    (authMode === 'login' && loginStep === 'submitting') ||
    (authMode === 'register' && registerStep === 'submitting');

  return (
    <div className="min-h-screen flex flex-col items-center justify-between relative bg-radial from-white via-[#f8f6f1] to-[#ebe4d6] text-gray-900 font-sans selection:bg-emerald-200 selection:text-emerald-900">
      {/* Top Background Warm Accent Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-80 bg-gradient-to-b from-orange-100/40 via-emerald-50/20 to-transparent pointer-events-none rounded-b-full blur-3xl -z-10" />

      {/* Main Container */}
      <div className="w-full max-w-2xl flex-1 flex flex-col justify-between py-2 px-3 sm:px-6">
        {/* Top Header */}
        <Header
          authMode={authMode}
          onSelectMode={handleSelectMode}
          onResetChat={() => {
            if (authMode === 'login') initLoginFlow();
            else initRegisterFlow();
          }}
          backendOnline={backendOnline}
          demoMode={demoMode}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        {/* Dynamic Content: Active Session Dashboard OR Conversational Login Chat */}
        {session ? (
          <AuthDashboard session={session} onLogout={handleLogout} />
        ) : (
          <div className="w-full flex-1 flex flex-col justify-end max-w-xl mx-auto my-2">
            {/* Messages Scroll Area */}
            <div className="w-full overflow-y-auto max-h-[58vh] sm:max-h-[62vh] px-2 py-4 chat-scroll-container space-y-1">
              {messages.map((msg) => (
                <ChatBubble key={msg.id} message={msg} />
              ))}

              {/* Thinking / Typing Animation */}
              {isTyping && <TypingIndicator />}

              <div ref={chatEndRef} />
            </div>

            {/* Conversational Input Area */}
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

            {/* Bottom Helper Switcher */}
            <div className="w-full text-center py-2 select-none">
              {authMode === 'login' ? (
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

      {/* Backend API Settings Modal */}
      <ApiSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        demoMode={demoMode}
        onToggleDemoMode={(val) => setDemoMode(val)}
        onBackendStatusChange={(online) => setBackendOnline(online)}
      />
    </div>
  );
}

export default App;
