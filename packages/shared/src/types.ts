import type { BodySide, ExamStatus, UserRole } from "./enums";

export interface SessionUser {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  active: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  tokens: AuthTokens;
  user: SessionUser;
}

export interface Clinic {
  id: string;
  name: string;
  legalName?: string | null;
  cnpj?: string | null;
  phone?: string | null;
  email?: string | null;
  active: boolean;
  createdAt: string;
}

export interface Veterinarian {
  id: string;
  name: string;
  crmv?: string | null;
  specialty?: string | null;
  phone?: string | null;
  email?: string | null;
  active: boolean;
}

export interface Tutor {
  id: string;
  name: string;
  cpfCnpj?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  active: boolean;
  createdAt: string;
}

export interface Pet {
  id: string;
  tutorId: string;
  name: string;
  species?: string | null;
  breed?: string | null;
  sex?: string | null;
  weightKg?: number | null;
  active: boolean;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface Exam {
  id: string;
  protocol: string;
  clinicId: string;
  veterinarianId: string;
  petId: string;
  technicianId: string;
  examAt: string;
  indication?: string | null;
  bodyRegion?: string | null;
  technicalNotes?: string | null;
  status: ExamStatus;
  retentionDueOn?: string | null;
  legalHold: boolean;
  reportFindings?: string | null;
  reportImpression?: string | null;
  reportGuidance?: string | null;
  reportVersion: number;
  reportHash?: string | null;
  reportHistory?: unknown[];
  reportSignature?: ReportSignature | null;
  reportedAt?: string | null;
  createdAt: string;
}

export interface ReportSignature {
  alg: "sha256";
  userId: string;
  signedAt: string;
  hash: string;
}

export interface ReportTemplate {
  id: string;
  name: string;
  clinicId?: string | null;
  findingsTemplate: string;
  impressionTemplate: string;
  guidanceTemplate: string;
  active: boolean;
}

export interface ExamDetail extends Exam {
  clinicName?: string | null;
  veterinarianName?: string | null;
  petName?: string | null;
  tutorName?: string | null;
  technicianName?: string | null;
  imageCount?: number;
}

export interface ImageAsset {
  id: string;
  examId: string;
  format: "jpeg" | "png" | "dicom";
  mimeType: string;
  originalFilename: string;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  sha256?: string | null;
  bodySide?: BodySide | null;
  viewName?: string | null;
  sortOrder: number;
  status: string;
  uploadedAt: string;
  dicomTags?: Record<string, string | number> | null;
  urls?: {
    thumb?: string;
    web?: string;
    original?: string;
  };
}
