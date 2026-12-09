import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./modules/auth/routes";
import usersRoutes from "./modules/users/routes";
import clinicsRoutes from "./modules/clinics/routes";
import vetsRoutes from "./modules/vets/routes";
import tutorsRoutes from "./modules/tutors/routes";
import petsRoutes from "./modules/pets/routes";
import examsRoutes from "./modules/exams/routes";
import retentionRoutes from "./modules/retention/routes";
import operationsRoutes from "./modules/operations/routes";
import portalRoutes from "./modules/portal/routes";
import schedulingRoutes from "./modules/scheduling/routes";
import financeRoutes from "./modules/finance/routes";
import integrationsRoutes from "./modules/integrations/routes";

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    env: env.NODE_ENV,
    port: env.API_PORT,
    time: new Date().toISOString(),
  });
});

const v1 = express.Router();
v1.use("/auth", authRoutes);
v1.use("/users", usersRoutes);
v1.use("/clinics", clinicsRoutes);
v1.use("/vets", vetsRoutes);
v1.use("/tutors", tutorsRoutes);
v1.use("/pets", petsRoutes);
v1.use("/exams", examsRoutes);
v1.use("/retention", retentionRoutes);
v1.use("/operations", operationsRoutes);
v1.use("/portal", portalRoutes);
v1.use("/agenda", schedulingRoutes);
v1.use("/finance", financeRoutes);
v1.use("/integrations", integrationsRoutes);

app.use("/api/v1", v1);

app.use((_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Rota não encontrada" } });
});

app.use(errorHandler);
