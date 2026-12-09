export const USER_ROLES = ["admin", "tecnico", "veterinario"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  tecnico: "Técnico",
  veterinario: "Veterinário",
};

export const EXAM_STATUSES = [
  "agendado",
  "realizado",
  "laudado",
  "arquivado",
  "vencido",
] as const;
export type ExamStatus = (typeof EXAM_STATUSES)[number];

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  agendado: "Agendado",
  realizado: "Realizado",
  laudado: "Laudado",
  arquivado: "Arquivado",
  vencido: "Vencido",
};

export const PET_SEXES = ["macho", "femea", "desconhecido"] as const;
export type PetSex = (typeof PET_SEXES)[number];

export const IMAGE_FORMATS = ["jpeg", "png", "dicom"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];

export const BODY_SIDES = ["esquerdo", "direito", "ambos", "na"] as const;
export type BodySide = (typeof BODY_SIDES)[number];
