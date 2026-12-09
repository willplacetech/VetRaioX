import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  jsonb,
  date,
  real,
  integer,
  bigint,
  varchar,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
};

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  cnpj: text("cnpj"),
  phone: text("phone"),
  email: text("email"),
  address: jsonb("address"),
  settings: jsonb("settings").notNull().default(sql`'{}'::jsonb`),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  phone: text("phone"),
  active: boolean("active").notNull().default(true),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

export const refreshTokens = pgTable("refresh_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  userAgent: text("user_agent"),
  ip: text("ip"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const passwordResets = pgTable("password_resets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clinics = pgTable("clinics", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  name: text("name").notNull(),
  legalName: text("legal_name"),
  cnpj: text("cnpj"),
  phone: text("phone"),
  email: text("email"),
  address: jsonb("address"),
  responsible: text("responsible"),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

export const veterinarians = pgTable("veterinarians", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  userId: uuid("user_id").references(() => users.id),
  name: text("name").notNull(),
  crmv: text("crmv"),
  specialty: text("specialty"),
  phone: text("phone"),
  email: text("email"),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

export const clinicVeterinarians = pgTable(
  "clinic_veterinarians",
  {
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinics.id),
    veterinarianId: uuid("veterinarian_id")
      .notNull()
      .references(() => veterinarians.id),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.clinicId, t.veterinarianId] })]
);

export const tutors = pgTable("tutors", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  name: text("name").notNull(),
  cpfCnpj: text("cpf_cnpj"),
  phone: text("phone"),
  email: text("email"),
  address: jsonb("address"),
  consentTermVersion: text("consent_term_version"),
  consentGivenAt: timestamp("consent_given_at", { withTimezone: true }),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

export const pets = pgTable("pets", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  tutorId: uuid("tutor_id")
    .notNull()
    .references(() => tutors.id),
  name: text("name").notNull(),
  species: text("species"),
  breed: text("breed"),
  sex: text("sex"),
  birthDate: date("birth_date"),
  estimatedAgeYears: real("estimated_age_years"),
  weightKg: real("weight_kg"),
  microchip: text("microchip"),
  coat: text("coat"),
  neutered: boolean("neutered"),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  ...timestamps,
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id"),
  userId: uuid("user_id"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: uuid("entity_id"),
  changes: jsonb("changes"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id"),
  key: text("key").notNull(),
  value: jsonb("value").notNull(),
  description: text("description"),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const protocolCounters = pgTable(
  "protocol_counters",
  {
    companyId: uuid("company_id").notNull(),
    year: integer("year").notNull(),
    lastValue: integer("last_value").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.year] })]
);

export const exams = pgTable("exams", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  protocol: text("protocol").notNull().unique(),
  clinicId: uuid("clinic_id")
    .notNull()
    .references(() => clinics.id),
  veterinarianId: uuid("veterinarian_id")
    .notNull()
    .references(() => veterinarians.id),
  petId: uuid("pet_id")
    .notNull()
    .references(() => pets.id),
  technicianId: uuid("technician_id")
    .notNull()
    .references(() => users.id),
  examAt: timestamp("exam_at", { withTimezone: true }).notNull(),
  indication: text("indication"),
  bodyRegion: text("body_region"),
  technicalNotes: text("technical_notes"),
  reportFindings: text("report_findings"),
  reportImpression: text("report_impression"),
  reportGuidance: text("report_guidance"),
  status: text("status").notNull().default("realizado"),
  reportVersion: integer("report_version").notNull().default(0),
  reportHash: varchar("report_hash", { length: 64 }),
  reportSignature: jsonb("report_signature"),
  reportHistory: jsonb("report_history").notNull().default(sql`'[]'::jsonb`),
  reportedBy: uuid("reported_by").references(() => users.id),
  reportedAt: timestamp("reported_at", { withTimezone: true }),
  retentionDueOn: date("retention_due_on"),
  legalHold: boolean("legal_hold").notNull().default(false),
  holdReason: text("hold_reason"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reportTemplates = pgTable("report_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  clinicId: uuid("clinic_id").references(() => clinics.id),
  name: text("name").notNull(),
  findingsTemplate: text("findings_template").notNull().default(""),
  impressionTemplate: text("impression_template").notNull().default(""),
  guidanceTemplate: text("guidance_template").notNull().default(""),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    userId: uuid("user_id").notNull(),
    key: text("key").notNull(),
    method: text("method").notNull(),
    path: text("path").notNull(),
    statusCode: integer("status_code").notNull().default(201),
    response: jsonb("response").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })]
);

export const images = pgTable("images", {
  id: uuid("id").primaryKey().defaultRandom(),
  examId: uuid("exam_id")
    .notNull()
    .references(() => exams.id),
  originalKey: text("original_key").notNull(),
  webKey: text("web_key"),
  thumbKey: text("thumb_key"),
  format: text("format").notNull(),
  mimeType: text("mime_type").notNull(),
  originalFilename: text("original_filename").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  width: integer("width"),
  height: integer("height"),
  sha256: varchar("sha256", { length: 64 }),
  dicomTags: jsonb("dicom_tags"),
  bodySide: text("body_side"),
  viewName: text("view_name"),
  sortOrder: integer("sort_order").notNull().default(0),
  status: text("status").notNull().default("pronta"),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  uploadedBy: uuid("uploaded_by")
    .notNull()
    .references(() => users.id),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

export const destructionRecords = pgTable("destruction_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  examId: uuid("exam_id")
    .notNull()
    .references(() => exams.id),
  status: text("status").notNull().default("pending_approval"),
  reason: text("reason"),
  requestedBy: uuid("requested_by").references(() => users.id),
  approvedBy: uuid("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  executedBy: uuid("executed_by").references(() => users.id),
  executedAt: timestamp("executed_at", { withTimezone: true }),
  fileCount: integer("file_count").notNull().default(0),
  totalBytes: bigint("total_bytes", { mode: "number" }).notNull().default(0),
  recordHash: varchar("record_hash", { length: 64 }),
  certificateHash: varchar("certificate_hash", { length: 64 }),
  metadata: jsonb("metadata").notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const backupJobs = pgTable("backup_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").references(() => companies.id),
  kind: text("kind").notNull().default("database_dump"),
  fileName: text("file_name"),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull().default(0),
  sha256: varchar("sha256", { length: 64 }),
  status: text("status").notNull().default("succeeded"),
  note: text("note"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const storageHashChecks = pgTable("storage_hash_checks", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id").references(() => companies.id),
  imageId: uuid("image_id")
    .notNull()
    .references(() => images.id),
  expectedSha256: varchar("expected_sha256", { length: 64 }),
  actualSha256: varchar("actual_sha256", { length: 64 }),
  status: text("status").notNull(),
  note: text("note"),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  userId: uuid("user_id").references(() => users.id),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const invitations = pgTable("portal_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  tutorId: uuid("tutor_id")
    .notNull()
    .references(() => tutors.id),
  createdBy: uuid("created_by").references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  email: text("email"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  consentTermVersion: text("consent_term_version"),
  consentGivenAt: timestamp("consent_given_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointments = pgTable("appointments", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  clinicId: uuid("clinic_id")
    .notNull()
    .references(() => clinics.id),
  veterinarianId: uuid("veterinarian_id").references(() => veterinarians.id),
  tutorId: uuid("tutor_id")
    .notNull()
    .references(() => tutors.id),
  petId: uuid("pet_id")
    .notNull()
    .references(() => pets.id),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("agendado"),
  reason: text("reason"),
  notes: text("notes"),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceContracts = pgTable("service_contracts", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  clinicId: uuid("clinic_id")
    .notNull()
    .references(() => clinics.id),
  planName: text("plan_name").notNull(),
  monthlyFeeCents: integer("monthly_fee_cents").notNull().default(0),
  perExamFeeCents: integer("per_exam_fee_cents").notNull().default(0),
  active: boolean("active").notNull().default(true),
  startsAt: date("starts_at"),
  endsAt: date("ends_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const billingRecords = pgTable("billing_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  contractId: uuid("contract_id").references(() => serviceContracts.id),
  clinicId: uuid("clinic_id").references(() => clinics.id),
  examId: uuid("exam_id").references(() => exams.id),
  periodMonth: text("period_month").notNull(),
  kind: text("kind").notNull(),
  description: text("description"),
  amountCents: integer("amount_cents").notNull().default(0),
  status: text("status").notNull().default("emitido"),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  provider: text("provider").notNull(),
  targetUrl: text("target_url").notNull(),
  event: text("event").notNull(),
  payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
  status: text("status").notNull().default("pending"),
  responseCode: integer("response_code"),
  error: text("error"),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pacsImports = pgTable("pacs_imports", {
  id: uuid("id").primaryKey().defaultRandom(),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id),
  source: text("source").notNull().default("manual"),
  studyUid: text("study_uid"),
  seriesUid: text("series_uid"),
  patientId: text("patient_id"),
  patientName: text("patient_name"),
  description: text("description"),
  modality: text("modality"),
  imageCount: integer("image_count").notNull().default(0),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull().default(0),
  status: text("status").notNull().default("pending"),
  examId: uuid("exam_id").references(() => exams.id),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
