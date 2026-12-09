import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import * as service from "./service";

const router = Router();
router.use(authenticate);

const webhookSchema = z.object({
  provider: z.string().min(2).max(80),
  targetUrl: z.string().url(),
  event: z.string().min(2).max(120),
  payload: z.record(z.unknown()).default({}),
});

const pacsSchema = z.object({
  source: z.string().max(80).optional(),
  studyUid: z.string().max(200).optional().nullable(),
  seriesUid: z.string().max(200).optional().nullable(),
  patientId: z.string().max(120).optional().nullable(),
  patientName: z.string().max(120).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
  modality: z.string().max(20).optional().nullable(),
  imageCount: z.coerce.number().int().min(0).optional(),
  sizeBytes: z.coerce.number().int().min(0).optional(),
  examId: z.string().uuid().optional().nullable(),
});

router.get(
  "/webhooks",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listWebhooks(req.user!.companyId));
  })
);

router.post(
  "/webhooks",
  authorize("admin"),
  validate(webhookSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.createWebhook(req.body, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.get(
  "/pacs/imports",
  asyncHandler(async (req, res) => {
    res.json(await service.listPacsImports(req.user!.companyId));
  })
);

router.post(
  "/pacs/imports",
  authorize("admin", "tecnico"),
  validate(pacsSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.createPacsImport(req.body, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

export default router;
