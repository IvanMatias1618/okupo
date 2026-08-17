// Re-export official ts-rs generated types from the Finite backend
export type { AuthResponse } from '../../bindings/AuthResponse';
export type { ErrorResponse } from '../../bindings/ErrorResponse';
export type { LoginRequest } from '../../bindings/LoginRequest';
export type { RegisterRequest } from '../../bindings/RegisterRequest';
export type { Rol } from '../../bindings/Rol';

import type { Rol } from '../../bindings/Rol';

export interface UserSession {
  token: string;
  userId: string;
  email: string;
  name?: string;
  rol: Rol;
  loginTime: string;
}

export type MessageSender = 'bot' | 'user';

export interface ChatMessage {
  id: string;
  sender: MessageSender;
  text: string;
  isPassword?: boolean;
  timestamp: string;
  actions?: {
    label: string;
    action: () => void;
    primary?: boolean;
  }[];
}

export type AuthMode = 'login' | 'register';

export type LoginStep = 'ask_email' | 'ask_password' | 'submitting' | 'authenticated' | 'error';

export type RegisterStep = 'ask_name' | 'ask_email' | 'ask_password' | 'submitting' | 'authenticated' | 'error';
