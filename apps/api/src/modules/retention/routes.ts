import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler, AppError } from "../../utils/errors";
import * as service from "./service";
import { streamDestructionCertificate } from "../../services/destructionCertificate";

const router = Router();
router.use(authenticate);

const holdSchema = z.object({
  hold: z.boolean(),
  reason: z.string().max(500).optional().nullable(),
});

const destructionSchema = z.object({
  reason: z.string().max(500).optional().nullable(),
});

router.get(
  "/queue",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const daysAhead = Number(req.query.daysAhead ?? 90);
    res.json(await service.listDue(req.user!.companyId, Number.isFinite(daysAhead) ? daysAhead : 90));
  })
);

router.get(
  "/summary",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.summary(req.user!.companyId));
  })
);

router.get(
  "/holds",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listHolds(req.user!.companyId));
  })
);

router.post(
  "/scan",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.runRetentionScan(req.user!.companyId));
  })
);

router.post(
  "/exams/:examId/hold",
  authorize("admin"),
  validate(holdSchema),
  asyncHandler(async (req, res) => {
    res.json(
      await service.setLegalHold(req.params.examId, req.body.hold, req.body.reason ?? null, {
        id: req.user!.id,
        companyId: req.user!.companyId,
      })
    );
  })
);

router.get(
  "/destructions",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listDestructions(req.user!.companyId));
  })
);

router.post(
  "/exams/:examId/destructions",
  authorize("admin"),
  validate(destructionSchema),
  asyncHandler(async (req, res) => {
    const record = await service.requestDestruction(req.params.examId, req.body, {
      id: req.user!.id,
      companyId: req.user!.companyId,
    });
    res.status(201).json(record);
  })
);

router.post(
  "/destructions/:id/approve",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.approveDestruction(req.params.id, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.post(
  "/destructions/:id/execute",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.executeDestruction(req.params.id, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.get(
  "/destructions/:id/certificate",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const records = await service.listDestructions(req.user!.companyId);
    const record = records.find((item) => item.id === req.params.id);
    if (!record) throw new AppError(404, "RECORD_NOT_FOUND", "Registro não encontrado");
    streamDestructionCertificate(res, record);
  })
);

export default router;
