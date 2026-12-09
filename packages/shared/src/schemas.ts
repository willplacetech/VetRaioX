import { z } from "zod";
import { USER_ROLES, PET_SEXES, EXAM_STATUSES, BODY_SIDES } from "./enums";

const passwordField = z
  .string({ required_error: "Informe a senha" })
  .min(8, "A senha deve ter no mínimo 8 caracteres")
  .max(128, "Senha muito longa");

export const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Informe a senha"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().email("E-mail inválido"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Token inválido"),
  password: passwordField,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Informe a senha atual"),
  newPassword: passwordField,
});

export const userCreateSchema = z.object({
  name: z.string().min(2, "Informe o nome completo").max(150),
  email: z.string().email("E-mail inválido"),
  password: passwordField,
  role: z.enum(USER_ROLES),
  phone: z.string().max(20).optional().nullable(),
});
export type UserCreateInput = z.infer<typeof userCreateSchema>;

export const userUpdateSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  phone: z.string().max(20).optional().nullable(),
  role: z.enum(USER_ROLES).optional(),
  active: z.boolean().optional(),
});

export const clinicSchema = z.object({
  name: z.string().min(2, "Informe o nome da clínica").max(150),
  legalName: z.string().max(150).optional().nullable(),
  cnpj: z.string().max(20).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email("E-mail inválido").optional().nullable().or(z.literal("")),
  responsible: z.string().max(150).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  active: z.boolean().optional(),
});
export type ClinicInput = z.infer<typeof clinicSchema>;

export const vetSchema = z.object({
  name: z.string().min(2, "Informe o nome do veterinário").max(150),
  crmv: z.string().max(20).optional().nullable(),
  specialty: z.string().max(100).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email("E-mail inválido").optional().nullable().or(z.literal("")),
  active: z.boolean().optional(),
});
export type VetInput = z.infer<typeof vetSchema>;

export const tutorSchema = z.object({
  name: z.string().min(2, "Informe o nome do tutor").max(150),
  cpfCnpj: z.string().max(20).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email("E-mail inválido").optional().nullable().or(z.literal("")),
  notes: z.string().max(2000).optional().nullable(),
  active: z.boolean().optional(),
});
export type TutorInput = z.infer<typeof tutorSchema>;

export const petSchema = z.object({
  tutorId: z.string().uuid("Selecione o tutor"),
  name: z.string().min(1, "Informe o nome do pet").max(100),
  species: z.string().max(50).optional().nullable(),
  breed: z.string().max(80).optional().nullable(),
  sex: z.enum(PET_SEXES).optional().nullable(),
  birthDate: z.string().optional().nullable(),
  weightKg: z.coerce.number().positive("Peso inválido").optional().nullable(),
  microchip: z.string().max(60).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  active: z.boolean().optional(),
});
export type PetInput = z.infer<typeof petSchema>;

export const examCreateSchema = z.object({
  clinicId: z.string().uuid("Selecione a clínica"),
  veterinarianId: z.string().uuid("Selecione o veterinário"),
  petId: z.string().uuid("Selecione o pet"),
  examAt: z.string().min(1, "Informe a data e hora do exame"),
  indication: z.string().max(2000).optional().nullable(),
  bodyRegion: z.string().max(100).optional().nullable(),
  technicalNotes: z.string().max(2000).optional().nullable(),
});
export type ExamCreateInput = z.infer<typeof examCreateSchema>;

export const examUpdateSchema = examCreateSchema.partial().extend({
  status: z.enum(EXAM_STATUSES).optional(),
});
export type ExamUpdateInput = z.infer<typeof examUpdateSchema>;

export const imageMetaSchema = z.object({
  bodySide: z.enum(BODY_SIDES).optional().nullable(),
  viewName: z.string().max(60).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});
export type ImageMetaInput = z.infer<typeof imageMetaSchema>;

export const reportSchema = z.object({
  findings: z.string().max(8000).optional().nullable(),
  impression: z.string().max(8000).optional().nullable(),
  guidance: z.string().max(8000).optional().nullable(),
});
export type ReportInput = z.infer<typeof reportSchema>;

export const reportTemplateSchema = z.object({
  name: z.string().min(2, "Informe o nome do modelo").max(120),
  clinicId: z.string().uuid().optional().nullable(),
  findingsTemplate: z.string().max(8000).optional().nullable(),
  impressionTemplate: z.string().max(8000).optional().nullable(),
  guidanceTemplate: z.string().max(8000).optional().nullable(),
  active: z.boolean().optional(),
});
export type ReportTemplateInput = z.infer<typeof reportTemplateSchema>;
