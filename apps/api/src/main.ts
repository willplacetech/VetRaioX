import { app } from "./app";
import { env } from "./config/env";
import { pool } from "./db/client";
import { ensureBucket } from "./services/storage";

app.listen(env.API_PORT, () => {
  console.log(`API VetX-Ray ouvindo em http://localhost:${env.API_PORT}/api/v1`);
  console.log(`Health check: http://localhost:${env.API_PORT}/health`);
  void ensureBucket().catch((err) => console.warn("[S3] bucket não inicializado:", err));
});

process.on("SIGINT", async () => {
  await pool.end().catch(() => undefined);
  process.exit(0);
});
