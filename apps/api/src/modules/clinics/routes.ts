import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import { clinicSchema } from "@vet/shared";
import * as service from "./service";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await service.list({ companyId: req.user!.companyId, query: req.query as never }));
  })
);

router.post(
  "/",
  authorize("admin"),
  validate(clinicSchema),
  asyncHandler(async (req, res) => {
    const row = await service.create(req.body, { id: req.user!.id, companyId: req.user!.companyId });
    res.status(201).json(row);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => res.json(await service.get(req.params.id)))
);

router.patch(
  "/:id",
  authorize("admin"),
  validate(clinicSchema.partial()),
  asyncHandler(async (req, res) => {
    res.json(await service.update(req.params.id, req.body, { id: req.user!.id }));
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.softDelete(req.params.id, { id: req.user!.id }));
  })
);

router.get(
  "/:id/vets",
  asyncHandler(async (req, res) => res.json(await service.listVets(req.params.id)))
);

router.post(
  "/:id/vets/:vetId",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.linkVet(req.params.id, req.params.vetId, { id: req.user!.id }));
  })
);

router.delete(
  "/:id/vets/:vetId",
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.unlinkVet(req.params.id, req.params.vetId, { id: req.user!.id }));
  })
);

export default router;
