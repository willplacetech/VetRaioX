import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_PORT: z.coerce.number().default(3001),
  DATABASE_URL: z
    .string()
    .default("postgres://vet:vetdev@localhost:5432/vetxray"),
  MONGODB_URI: z.string().default("mongodb://localhost:27017/vetxray"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16, "JWT_ACCESS_SECRET muito curto")
    .default("dev-only-access-secret-change-in-production-0123456789"),
  JWT_ACCESS_TTL_MIN: z.coerce.number().default(15),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().default(30),
  BCRYPT_ROUNDS: z.coerce.number().default(10),
  CORS_ORIGIN: z.union([z.string(), z.array(z.string())]).default(['http://localhost:5173']),
  S3_ENDPOINT: z.string().default("http://localhost:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_ACCESS_KEY: z.string().default("minioadmin"),
  S3_SECRET_KEY: z.string().default("minioadmin"),
  S3_BUCKET: z.string().default("vetxray"),
  S3_FORCE_PATH_STYLE: z.string().default("true"),
  UPLOAD_DICOM_MAX_MB: z.coerce.number().default(25),
  UPLOAD_IMAGE_MAX_MB: z.coerce.number().default(10),
  RETENTION_YEARS: z.coerce.number().default(5),
  STORAGE_QUOTA_BYTES: z.coerce.number().default(53_687_091_200),
  S3_BACKUP_ENABLED: z.string().default("false"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Variáveis de ambiente inválidas:");
  console.error(parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
