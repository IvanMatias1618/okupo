import type { CollaboratorStatusResponse, Rol, UserSession, VerifyStatus } from '../types';

export type AccountState =
  | 'client'
  | 'onboarding_incomplete'
  | 'pending_review'
  | 'verified'
  | 'rejected'
  | 'admin';

export interface DerivedAccountInfo {
  state: AccountState;
  roleLabel: string;
  stateLabel: string;
  businessDone: boolean;
  scheduleDone: boolean;
  docsDone: boolean;
  uploadedDocsCount: number;
  missingStepsCount: number;
  nextStepLabel: string;
}

const ROLE_LABELS: Record<Rol, string> = {
  Client: 'Cliente',
  Collaborator: 'Colaborador',
  Admin: 'Administrador',
};

const VERIFY_STATE_LABELS: Record<VerifyStatus, string> = {
  UserOnly: 'Sin iniciar',
  BussinesLayout: 'Falta registrar tu negocio',
  ScheduleLayout: 'Falta horario y cobertura',
  InformationLayout: 'Faltan documentos',
  WaitingRevision: 'En revisión',
  OnRevision: 'En revisión',
  Verified: 'Verificado',
  Rejected: 'Requiere correcciones',
};

export function getRoleLabel(rol: Rol): string {
  return ROLE_LABELS[rol] || rol;
}

export function getVerifyStateLabel(state?: VerifyStatus | null): string {
  if (!state) return 'Sin iniciar';
  return VERIFY_STATE_LABELS[state] || state;
}

export function deriveAccountInfo(
  session: UserSession | null,
  collaboratorStatus: CollaboratorStatusResponse | null
): DerivedAccountInfo {
  if (!session) {
    return {
      state: 'client',
      roleLabel: 'Invitado',
      stateLabel: 'Sin sesión',
      businessDone: false,
      scheduleDone: false,
      docsDone: false,
      uploadedDocsCount: 0,
      missingStepsCount: 3,
      nextStepLabel: 'Iniciar sesión',
    };
  }

  const roleLabel = getRoleLabel(session.rol);

  if (session.rol === 'Admin') {
    return {
      state: 'admin',
      roleLabel,
      stateLabel: 'Administrador activo',
      businessDone: false,
      scheduleDone: false,
      docsDone: false,
      uploadedDocsCount: 0,
      missingStepsCount: 0,
      nextStepLabel: 'Panel Admin',
    };
  }

  const biz = collaboratorStatus?.business ?? null;
  const businessDone = Boolean(biz);
  const scheduleDone = Boolean(
    biz && (biz.schedule_config?.days?.some((d) => d.enabled) || biz.schedule || biz.coverage)
  );
  const uploadedDocsCount = collaboratorStatus?.uploaded_documents?.length ?? 0;
  const docsDone =
    Boolean(collaboratorStatus) &&
    (collaboratorStatus?.missing_documents?.length ?? 4) === 0 &&
    uploadedDocsCount >= 4;
  const missingStepsCount =
    (businessDone ? 0 : 1) + (scheduleDone ? 0 : 1) + (docsDone ? 0 : 1);

  const verifyState = collaboratorStatus?.collaborator.state ?? null;

  if (session.rol === 'Collaborator' || verifyState === 'Verified') {
    return {
      state: 'verified',
      roleLabel: getRoleLabel('Collaborator'),
      stateLabel: 'Verificado y activo',
      businessDone,
      scheduleDone,
      docsDone,
      uploadedDocsCount,
      missingStepsCount: 0,
      nextStepLabel: 'Mi negocio',
    };
  }

  if (verifyState === 'Rejected') {
    return {
      state: 'rejected',
      roleLabel,
      stateLabel: 'Requiere correcciones',
      businessDone,
      scheduleDone,
      docsDone,
      uploadedDocsCount,
      missingStepsCount,
      nextStepLabel: 'Corregir solicitud',
    };
  }

  if (verifyState === 'WaitingRevision' || verifyState === 'OnRevision') {
    return {
      state: 'pending_review',
      roleLabel,
      stateLabel: 'En revisión',
      businessDone,
      scheduleDone,
      docsDone,
      uploadedDocsCount,
      missingStepsCount: 0,
      nextStepLabel: 'Ver estado',
    };
  }

  if (collaboratorStatus) {
    return {
      state: 'onboarding_incomplete',
      roleLabel,
      stateLabel: getVerifyStateLabel(verifyState),
      businessDone,
      scheduleDone,
      docsDone,
      uploadedDocsCount,
      missingStepsCount,
      nextStepLabel: !businessDone
        ? 'Completar negocio'
        : !scheduleDone
        ? 'Definir horario y zona'
        : `Subir ${Math.max(1, 4 - uploadedDocsCount)} documento(s)`,
    };
  }

  return {
    state: 'client',
    roleLabel,
    stateLabel: 'Cliente',
    businessDone: false,
    scheduleDone: false,
    docsDone: false,
    uploadedDocsCount: 0,
    missingStepsCount: 3,
    nextStepLabel: 'Quiero colaborar',
  };
}
