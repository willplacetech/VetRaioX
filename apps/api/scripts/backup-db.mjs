import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL não configurada");

const backupDir = resolve(process.env.BACKUP_DIR || "./backups");
mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const fileName = `vetxray-${stamp}.dump`;
const filePath = join(backupDir, fileName);

execFileSync("pg_dump", ["-Fc", "--dbname", databaseUrl, "-f", filePath], { stdio: "inherit" });

const buffer = readFileSync(filePath);
const sha256 = createHash("sha256").update(buffer).digest("hex");
writeFileSync(`${filePath}.sha256`, `${sha256}  ${fileName}\n`);

let uploaded = false;
if (process.env.S3_BACKUP_ENABLED === "true") {
  const client = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || "us-east-1",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY || "",
      secretAccessKey: process.env.S3_SECRET_KEY || "",
    },
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  });
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET || "vetxray",
      Key: `backups/database/${fileName}`,
      Body: buffer,
      ContentType: "application/octet-stream",
      Metadata: { sha256, kind: "database_dump", createdAt: new Date().toISOString() },
    })
  );
  uploaded = true;
}

const manifest = {
  fileName,
  filePath,
  sizeBytes: buffer.length,
  sha256,
  uploaded,
  createdAt: new Date().toISOString(),
};
console.log(JSON.stringify(manifest, null, 2));
