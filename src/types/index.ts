// Re-export official ts-rs generated types from the Finite backend
export type { AuthResponse } from '../../bindings/AuthResponse';
export type { ErrorResponse } from '../../bindings/ErrorResponse';
export type { ForgotPasswordRequest } from '../../bindings/ForgotPasswordRequest';
export type { HealthResponse } from '../../bindings/HealthResponse';
export type { LoginRequest } from '../../bindings/LoginRequest';
export type { MessageResponse } from '../../bindings/MessageResponse';
export type { RegisterRequest } from '../../bindings/RegisterRequest';
export type { ResetPasswordRequest } from '../../bindings/ResetPasswordRequest';
export type { VerifyEmailRequest } from '../../bindings/VerifyEmailRequest';
export type { ResendVerificationRequest } from '../../bindings/ResendVerificationRequest';
export type { Rol } from '../../bindings/Rol';
export type { ClientPreferences } from '../../bindings/ClientPreferences';
export type { UserProfile } from '../../bindings/UserProfile';
export type { Bussines } from '../../bindings/Bussines';
export type { BusinessSchedule } from '../../bindings/BusinessSchedule';
export type { DaySchedule } from '../../bindings/DaySchedule';
export type { PublicBusinessProfile } from '../../bindings/PublicBusinessProfile';
export type { TransportType } from '../../bindings/TransportType';
export type { BussinesCategory } from '../../bindings/BussinesCategory';
export type { BussinesStatus } from '../../bindings/BussinesStatus';
export type { BusinessTask } from '../../bindings/BusinessTask';
export type { Colaborator } from '../../bindings/Colaborator';
export type { CollaboratorDetailResponse } from '../../bindings/CollaboratorDetailResponse';
export type { CollaboratorStatusResponse } from '../../bindings/CollaboratorStatusResponse';
export type { CreateBusinessRequest } from '../../bindings/CreateBusinessRequest';
export type { DocumentInfo } from '../../bindings/DocumentInfo';
export type { DocumentUploadResponse } from '../../bindings/DocumentUploadResponse';
export type { ImageType } from '../../bindings/ImageType';
export type { PendingCollaboratorSummary } from '../../bindings/PendingCollaboratorSummary';
export type { RejectCollaboratorRequest } from '../../bindings/RejectCollaboratorRequest';
export type { UpdateFacilitiesRequest } from '../../bindings/UpdateFacilitiesRequest';
export type { VerifyCollaboratorRequest } from '../../bindings/VerifyCollaboratorRequest';
export type { VerifyStatus } from '../../bindings/VerifyStatus';
export type { CatalogCategorySummary } from '../../bindings/CatalogCategorySummary';
export type { CatalogResponse } from '../../bindings/CatalogResponse';
export type { CatalogTaskItem } from '../../bindings/CatalogTaskItem';
export type { OkupoClickQuote } from '../../bindings/OkupoClickQuote';
export type { OkupoSplit } from '../../bindings/OkupoSplit';
export type { PublicBusinessSummary } from '../../bindings/PublicBusinessSummary';
export type { QuoteRequest } from '../../bindings/QuoteRequest';
export type { TaskBasePrice } from '../../bindings/TaskBasePrice';
export type { UrgencyTier } from '../../bindings/UrgencyTier';
export type { CancelServiceRequestPayload } from '../../bindings/CancelServiceRequestPayload';
export type { CreateOfferPayload } from '../../bindings/CreateOfferPayload';
export type { CreateServiceRequestPayload } from '../../bindings/CreateServiceRequestPayload';
export type { EvidenceStage } from '../../bindings/EvidenceStage';
export type { OfferStatus } from '../../bindings/OfferStatus';
export type { ServiceEvidence } from '../../bindings/ServiceEvidence';
export type { ServiceOffer } from '../../bindings/ServiceOffer';
export type { OpenServiceRequestSummary } from '../../bindings/OpenServiceRequestSummary';
export type { ChangePasswordRequest } from '../../bindings/ChangePasswordRequest';
export type { AuditLogEntry } from '../../bindings/AuditLogEntry';
export type { ServiceRequest } from '../../bindings/ServiceRequest';
export type { ServiceRequestDetailResponse } from '../../bindings/ServiceRequestDetailResponse';
export type { ServiceStatus } from '../../bindings/ServiceStatus';
export type { UpdateServiceStatusPayload } from '../../bindings/UpdateServiceStatusPayload';
export type { CollaboratorReviewsResponse } from '../../bindings/CollaboratorReviewsResponse';
export type { CreateReviewPayload } from '../../bindings/CreateReviewPayload';
export type { CreateSupportTicketPayload } from '../../bindings/CreateSupportTicketPayload';
export type { PortfolioItem } from '../../bindings/PortfolioItem';
export type { ReplySupportTicketPayload } from '../../bindings/ReplySupportTicketPayload';
export type { RequestMessage } from '../../bindings/RequestMessage';
export type { SendMessagePayload } from '../../bindings/SendMessagePayload';
export type { ServiceReview } from '../../bindings/ServiceReview';
export type { ClientReview } from '../../bindings/ClientReview';
export type { NotificationItem } from '../../bindings/NotificationItem';
export type { ReviewHelpfulResponse } from '../../bindings/ReviewHelpfulResponse';
export type { SupportTicket } from '../../bindings/SupportTicket';
export type { SupportTicketStatus } from '../../bindings/SupportTicketStatus';
export type { CreateInvoiceRequestPayload } from '../../bindings/CreateInvoiceRequestPayload';
export type { CreatePaymentIntentResponse } from '../../bindings/CreatePaymentIntentResponse';
export type { InvoiceRecord } from '../../bindings/InvoiceRecord';
export type { InvoiceStatus } from '../../bindings/InvoiceStatus';
export type { PaymentRecord } from '../../bindings/PaymentRecord';
export type { PaymentStatus } from '../../bindings/PaymentStatus';
export type { FavoriteCollaboratorSummary } from '../../bindings/FavoriteCollaboratorSummary';
export type { SavedAddress } from '../../bindings/SavedAddress';
export type { UpdateProfilePayload } from '../../bindings/UpdateProfilePayload';
export type { UpsertAddressPayload } from '../../bindings/UpsertAddressPayload';

import type { Rol } from '../../bindings/Rol';
import type { UserProfile } from '../../bindings/UserProfile';

export interface UserSession {
  token: string;
  userId: string;
  rol: Rol;
  user: UserProfile;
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

export type RegisterStep =
  | 'ask_name'
  | 'ask_email'
  | 'ask_password'
  | 'ask_confirm_password'
  | 'ask_terms'
  | 'submitting'
  | 'authenticated'
  | 'error';
