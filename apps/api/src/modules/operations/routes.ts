import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import * as service from "./service";

const router = Router();
router.use(authenticate);

router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    res.json(await service.dashboard(req.user!.companyId));
  })
);

router.get(
  "/audit",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(
      await service.listAuditLogs(req.user!.companyId, {
        action: req.query.action as string | undefined,
        entity: req.query.entity as string | undefined,
        userId: req.query.userId as string | undefined,
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      })
    );
  })
);

router.get(
  "/audit/export.csv",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const rows = await service.listAuditLogs(req.user!.companyId, { limit: 500 });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="auditoria.csv"');
    res.send("﻿" + service.toCsv(rows));
  })
);

router.get(
  "/settings",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.getSettings(req.user!.companyId));
  })
);

const settingSchema = z.object({ key: z.string().min(2).max(80), value: z.unknown() });
router.put(
  "/settings",
  authorize("admin"),
  validate(settingSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.putSetting(req.user!.companyId, req.body.key, req.body.value, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.get(
  "/backups",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listBackups(req.user!.companyId));
  })
);

const backupSchema = z.object({
  fileName: z.string().min(1),
  sizeBytes: z.coerce.number().int().nonnegative(),
  sha256: z.string().optional(),
  status: z.enum(["succeeded", "failed"]),
  note: z.string().optional(),
});
router.post(
  "/backups",
  authorize("admin"),
  validate(backupSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.recordBackup(req.user!.companyId, req.body));
  })
);

router.post(
  "/hash-checks/run",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.runHashCheckSample(req.user!.companyId, Number(req.query.limit ?? 20)));
  })
);

router.get(
  "/hash-checks",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listHashChecks(req.user!.companyId, Number(req.query.limit ?? 50)));
  })
);

export default router;
