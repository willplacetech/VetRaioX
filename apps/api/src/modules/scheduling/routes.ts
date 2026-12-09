import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import * as service from "./service";

const router = Router();
router.use(authenticate);

const appointmentSchema = z.object({
  clinicId: z.string().uuid(),
  veterinarianId: z.string().uuid().optional().nullable(),
  tutorId: z.string().uuid(),
  petId: z.string().uuid(),
  scheduledAt: z.string().datetime(),
  status: z.enum(["agendado", "confirmado", "realizado", "cancelado", "no_show"]).optional(),
  reason: z.string().max(300).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(
      await service.list(req.user!.companyId, {
        clinicId: req.query.clinicId as string | undefined,
        status: req.query.status as string | undefined,
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
      })
    );
  })
);

router.post(
  "/",
  authorize("admin", "tecnico", "veterinario"),
  validate(appointmentSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.create(req.body, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

router.patch(
  "/:id",
  authorize("admin", "tecnico", "veterinario"),
  validate(appointmentSchema.partial()),
  asyncHandler(async (req, res) => {
    res.json(await service.update(req.params.id, req.body, { id: req.user!.id, companyId: req.user!.companyId }));
  })
);

export default router;
