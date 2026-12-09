import type {
  AuthResponse,
  Clinic,
  Exam,
  ExamDetail,
  ImageAsset,
  Paginated,
  Pet,
  ReportTemplate,
  SessionUser,
  Tutor,
  Veterinarian,
} from "@vet/shared";

const BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3001/api/v1";

const ACCESS_KEY = "vx_access_token";
const REFRESH_KEY = "vx_refresh_token";

const DEMO_MODE: boolean =
  import.meta.env.VITE_DEMO_MODE === "true" ||
  !navigator.onLine ||
  (typeof sessionStorage !== "undefined" &&
    sessionStorage.getItem("vetxray_demo_mode") === "true");

let accessToken = localStorage.getItem(ACCESS_KEY);
let refreshToken = localStorage.getItem(REFRESH_KEY);

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function setTokens(access?: string | null, refresh?: string | null) {
  accessToken = access ?? null;
  refreshToken = refresh ?? null;
  if (access) localStorage.setItem(ACCESS_KEY, access);
  else localStorage.removeItem(ACCESS_KEY);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  else localStorage.removeItem(REFRESH_KEY);
}

export function clearTokens() {
  setTokens(null, null);
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
  retry?: boolean;
  headers?: Record<string, string>;
}

async function tryRefresh(): Promise<boolean> {
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { tokens: { accessToken: string; refreshToken: string } };
    setTokens(data.tokens.accessToken, data.tokens.refreshToken);
    return true;
  } catch {
    return false;
  }
}

function storageKey(path: string): string {
  return `vetxray_${path.replace(/[^a-zA-Z0-9]/g, "_")}`;
}

function getFromStorage<T>(path: string, defaultValue: T): T {
  try {
    const data = sessionStorage.getItem(storageKey(path));
    if (data === null) return defaultValue;
    return JSON.parse(data) as T;
  } catch {
    return defaultValue;
  }
}

function setToStorage<T>(path: string, data: T): void {
  try {
    sessionStorage.setItem(storageKey(path), JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  if (DEMO_MODE) {
    const cached = getFromStorage<T>(path, undefined as T);
    if (cached !== undefined) return cached;
  }

  const method = opts.method ?? (opts.body ? "POST" : "GET");
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.body) headers["Content-Type"] = "application/json";
  if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

  if (DEMO_MODE && res.status >= 200 && res.status < 300) {
    try {
      const data = await res.json();
      setToStorage(path, data);
    } catch {
      /* ignore */
    }
  }

  if (res.status === 401 && opts.auth !== false && opts.retry !== false && refreshToken) {
    if (await tryRefresh()) return request<T>(path, { ...opts, retry: false });
  }

  if (!res.ok) {
    let message = "Não foi possível completar a requisição";
    let details: unknown;
    try {
      const data = await res.json();
      message = data?.error?.message ?? message;
      details = data?.error?.details;
    } catch {
      /* corpo vazio */
    }
    throw new ApiError(res.status, message, details);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function uploadRequest<T>(
  path: string,
  form: FormData,
  headers: Record<string, string> = {}
): Promise<T> {
  if (DEMO_MODE) {
    const cached: ImageAsset[] = getFromStorage(path, [] as any);
    if (cached.length > 0) return cached as unknown as T;
  }

  const send = () =>
    fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...headers },
      body: form,
    });

  let res = await send();
  if (DEMO_MODE && res.status >= 200 && res.status < 300) {
    try {
      const data = (await res.json()) as ImageAsset[];
      setToStorage(path, data);
    } catch {
      /* ignore */
    }
  }
  if (res.status === 401 && refreshToken && (await tryRefresh())) res = await send();

  if (!res.ok) {
    let message = "Não foi possível enviar as imagens";
    let details: unknown;
    try {
      const data = await res.json();
      message = data?.error?.message ?? message;
      details = data?.error?.details;
    } catch {
      /* corpo vazio */
    }
    throw new ApiError(res.status, message, details);
  }
  return (await res.json()) as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<AuthResponse>("/auth/login", { body: { email, password }, auth: false }),
    logout: () =>
      request<undefined>("/auth/logout", {
        method: "POST",
        body: { refreshToken },
      }),
    forgot: (email: string) =>
      request<{ message: string }>("/auth/password/forgot", { body: { email }, auth: false }),
    reset: (token: string, password: string) =>
      request<{ message: string }>("/auth/password/reset", {
        body: { token, password },
        auth: false,
      }),
    me: () => request<SessionUser>("/auth/me"),
    updateMe: (data: { name?: string; phone?: string | null }) =>
      request<SessionUser>("/auth/me", { method: "PATCH", body: data }),
    changePassword: (body: { currentPassword: string; newPassword: string }) =>
      request<{ message: string }>("/auth/me/password", { method: "POST", body }),
  },
  users: {
    list: (query = "") => request<Paginated<SessionUser>>(`/users?${query}`),
    create: (body: object) =>
      request<SessionUser>("/users", { method: "POST", body }),
    update: (id: string, body: object) =>
      request<SessionUser>(`/users/${id}`, { method: "PATCH", body }),
    remove: (id: string) => request<{ message: string }>(`/users/${id}`, { method: "DELETE" }),
  },
  clinics: {
    list: (query = "") => request<Paginated<Clinic>>(`/clinics?${query}`),
    get: (id: string) => request<Clinic>(`/clinics/${id}`),
    create: (body: object) =>
      request<Clinic>("/clinics", { method: "POST", body }),
    update: (id: string, body: object) =>
      request<Clinic>(`/clinics/${id}`, { method: "PATCH", body }),
    remove: (id: string) => request<{ message: string }>(`/clinics/${id}`, { method: "DELETE" }),
    vets: (id: string) => request<Array<Veterinarian & { active: boolean }>>(`/clinics/${id}/vets`),
    linkVet: (clinicId: string, vetId: string) =>
      request<{ message: string }>(`/clinics/${clinicId}/vets/${vetId}`, { method: "POST" }),
    unlinkVet: (clinicId: string, vetId: string) =>
      request<{ message: string }>(`/clinics/${clinicId}/vets/${vetId}`, { method: "DELETE" }),
  },
  vets: {
    list: (query = "") => request<Paginated<Veterinarian>>(`/vets?${query}`),
    create: (body: object) =>
      request<Veterinarian>("/vets", { method: "POST", body }),
    update: (id: string, body: object) =>
      request<Veterinarian>(`/vets/${id}`, { method: "PATCH", body }),
    remove: (id: string) => request<{ message: string }>(`/vets/${id}`, { method: "DELETE" }),
  },
  tutors: {
    list: (query = "") => request<Paginated<Tutor>>(`/tutors?${query}`),
    get: (id: string) => request<Tutor>(`/tutors/${id}`),
    create: (body: object) =>
      request<Tutor>("/tutors", { method: "POST", body }),
    update: (id: string, body: object) =>
      request<Tutor>(`/tutors/${id}`, { method: "PATCH", body }),
    remove: (id: string) => request<{ message: string }>(`/tutors/${id}`, { method: "DELETE" }),
    pets: (id: string) => request<Pet[]>(`/tutors/${id}/pets`),
    createPet: (tutorId: string, body: object) =>
      request<Pet>(`/tutors/${tutorId}/pets`, { method: "POST", body }),
  },
  pets: {
    list: (tutorId?: string) =>
      request<Pet[]>(`/pets${tutorId ? `?tutorId=${encodeURIComponent(tutorId)}` : ""}`),
    update: (id: string, body: object) =>
      request<Pet>(`/pets/${id}`, { method: "PATCH", body }),
    remove: (id: string) => request<{ message: string }>(`/pets/${id}`, { method: "DELETE" }),
  },
  exams: {
    list: (query = "") =>
      request<{ data: Exam[]; meta: { page: number; pageSize: number; total: number } }>(
        `/exams?${query}`
      ),
    get: (id: string) => request<ExamDetail>(`/exams/${id}`),
    create: (body: object, idempotencyKey?: string) =>
      request<ExamDetail>("/exams", {
        method: "POST",
        body,
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
      }),
    update: (id: string, body: object) =>
      request<ExamDetail>(`/exams/${id}`, { method: "PATCH", body }),
    listImages: (id: string) => request<ImageAsset[]>(`/exams/${id}/images`),
    dicomData: async (examId: string, imageId: string) => {
    if (DEMO_MODE) {
      const cached = getFromStorage<ArrayBuffer>(`exams_${examId}_images_${imageId}_dicom`, undefined as any);
      if (cached !== undefined) return cached;
    }
    const response = await fetch(`${BASE_URL}/exams/${examId}/images/${imageId}/dicom`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!response.ok) throw new ApiError(response.status, "Não foi possível carregar o DICOM");
    return response.arrayBuffer();
  },
    saveReport: (id: string, body: object) =>
      request<ExamDetail>(`/exams/${id}/report`, { method: "PATCH", body }),
    listReportTemplates: () => request<ReportTemplate[]>("/exams/report/templates"),
    createReportTemplate: (body: object) =>
      request<ReportTemplate>("/exams/report/templates", { method: "POST", body }),
    downloadPdf: async (id: string, filename: string) => {
      if (DEMO_MODE) {
        const cached = getFromStorage<Blob>(`exams_${id}_pdf`, undefined as any);
        if (cached !== undefined) {
          const url = URL.createObjectURL(cached);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = filename;
          anchor.click();
          URL.revokeObjectURL(url);
          return;
        }
      }
      const response = await fetch(`${BASE_URL}/exams/${id}/pdf`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) throw new ApiError(response.status, "Não foi possível gerar o PDF");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
    },
    uploadImages: (id: string, files: File[], idempotencyKey?: string) => {
      const form = new FormData();
      files.forEach((file) => form.append("files", file));
      return uploadRequest<ImageAsset[]>(
        `/exams/${id}/images`,
        form,
        idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}
      );
    },
    updateImage: (id: string, body: object) =>
      request<unknown>(`/exams/images/${id}`, { method: "PATCH", body }),
    removeImage: (id: string) =>
      request<{ message: string }>(`/exams/images/${id}`, { method: "DELETE" }),
    timelineByPet: (petId: string) =>
      request<Array<Exam & { imageCount: number; clinicName?: string | null; veterinarianName?: string | null }>>(
        `/exams/by-pet/${petId}/timeline`
      ),
  },
  retention: {
    queue: (daysAhead = 90) => request<unknown[]>(`/retention/queue?daysAhead=${daysAhead}`),
    holds: () => request<unknown[]>("/retention/holds"),
    summary: () => request<{ dueToday: number; legalHolds: number; activeFiles: number; activeBytes: number }>("/retention/summary"),
    scan: () => request<{ scannedAt: string; dueSoon: number }>("/retention/scan", { method: "POST" }),
    setHold: (examId: string, body: object) => request<unknown>(`/retention/exams/${examId}/hold`, { method: "POST", body }),
    destructions: () => request<unknown[]>("/retention/destructions"),
    requestDestruction: (examId: string, body: object) =>
      request<unknown>(`/retention/exams/${examId}/destructions`, { method: "POST", body }),
    approveDestruction: (id: string) => request<unknown>(`/retention/destructions/${id}/approve`, { method: "POST" }),
    executeDestruction: (id: string) => request<unknown>(`/retention/destructions/${id}/execute`, { method: "POST" }),
    certificateUrl: (id: string) => `${BASE_URL}/retention/destructions/${id}/certificate`,
    async downloadCertificate(id: string, filename: string) {
      if (DEMO_MODE) {
        const cached = getFromStorage<Blob>(`retention_${id}_certificate`, undefined as any);
        if (cached !== undefined) {
          const url = URL.createObjectURL(cached);
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = filename;
          anchor.click();
          URL.revokeObjectURL(url);
          return;
        }
      }
      const response = await fetch(`${BASE_URL}/retention/destructions/${id}/certificate`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) throw new ApiError(response.status, "Não foi possível gerar o certificado");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
    },
  },
  operations: {
    dashboard: () => request<Record<string, unknown>>("/operations/dashboard"),
    auditLogs: (query = "") => request<unknown[]>(`/operations/audit?${query}`),
    async downloadAuditCsv() {
      const response = await fetch(`${BASE_URL}/operations/audit/export.csv`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) throw new ApiError(response.status, "Não foi possível exportar a auditoria");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "auditoria.csv";
      anchor.click();
      URL.revokeObjectURL(url);
    },
    settings: () => request<Record<string, unknown>>("/operations/settings"),
    putSetting: (key: string, value: unknown) =>
      request<unknown>("/operations/settings", { method: "PUT", body: { key, value } }),
    backups: () => request<unknown[]>("/operations/backups"),
    createBackup: (body: object) => request<unknown>("/operations/backups", { method: "POST", body }),
    runHashCheck: (limit = 20) => request<unknown[]>(`/operations/hash-checks/run?limit=${limit}`, { method: "POST" }),
    hashChecks: (limit = 50) => request<unknown[]>(`/operations/hash-checks?limit=${limit}`),
  },
  agenda: {
    list: (query = "") => request<unknown[]>(`/agenda?${query}`),
    create: (body: object) => request<unknown>("/agenda", { method: "POST", body }),
    update: (id: string, body: object) => request<unknown>(`/agenda/${id}`, { method: "PATCH", body }),
  },
  finance: {
    contracts: () => request<unknown[]>("/finance/contracts"),
    createContract: (body: object) => request<unknown>("/finance/contracts", { method: "POST", body }),
    updateContract: (id: string, body: object) => request<unknown>(`/finance/contracts/${id}`, { method: "PATCH", body }),
    records: (month?: string) => request<unknown[]>(`/finance/records${month ? `?month=${month}` : ""}`),
    generate: (month: string) => request<{ month: string; generated: number }>("/finance/records/generate", { method: "POST", body: { month } }),
  },
  integrations: {
    webhooks: () => request<unknown[]>("/integrations/webhooks"),
    createWebhook: (body: object) => request<unknown>("/integrations/webhooks", { method: "POST", body }),
    pacsImports: () => request<unknown[]>("/integrations/pacs/imports"),
    createPacsImport: (body: object) => request<unknown>("/integrations/pacs/imports", { method: "POST", body }),
  },
  portal: {
    listInvitations: () => request<unknown[]>("/portal/invitations"),
    createInvitation: (body: object) => request<{ token: string; inviteUrl: string }>("/portal/invitations", { method: "POST", body }),
    publicInvitation: (token: string) => request<Record<string, unknown>>(`/portal/public/invitations/${token}`, { auth: false }),
    acceptInvitation: (token: string, consentGiven: boolean) =>
      request<unknown>(`/portal/public/invitations/${token}/accept`, { method: "POST", body: { consentGiven }, auth: false }),
  },
};
