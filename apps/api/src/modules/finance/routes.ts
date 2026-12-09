import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import * as service from "./service";

const router = Router();
router.use(authenticate);

const contractSchema = z.object({
  clinicId: z.string().uuid(),
  planName: z.string().min(2).max(120),
  monthlyFeeCents: z.coerce.number().int().min(0).optional(),
  perExamFeeCents: z.coerce.number().int().min(0).optional(),
  active: z.boolean().optional(),
  startsAt: z.string().optional().nullable(),
  endsAt: z.string().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

router.get(
  "/contracts",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listContracts(req.user!.companyId));
  })
);

router.post(
  "/contracts",
  authorize("admin"),
  validate(contractSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.createContract(req.body, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.patch(
  "/contracts/:id",
  authorize("admin"),
  validate(contractSchema.partial()),
  asyncHandler(async (req, res) => {
    res.json(await service.updateContract(req.params.id, req.body, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.get(
  "/records",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listBilling(req.user!.companyId, req.query.month as string | undefined));
  })
);

router.post(
  "/records/generate",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    const month = (req.body?.month as string) || new Date().toISOString().slice(0, 7);
    res.json(await service.generateMonth(req.user!.companyId, month, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

export default router;
