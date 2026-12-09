import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import { tutorSchema, petSchema } from "@vet/shared";
import * as service from "./service";
import * as petsService from "../pets/service";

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
  authorize("admin", "tecnico"),
  validate(tutorSchema),
  asyncHandler(async (req, res) => {
    const row = await service.create(req.body, { id: req.user!.id, companyId: req.user!.companyId });
    res.status(201).json(row);
  })
);

router.get("/:id", asyncHandler(async (req, res) => res.json(await service.get(req.params.id))));

router.get(
  "/:id/pets",
  asyncHandler(async (req, res) => res.json(await service.listPets(req.params.id)))
);

router.post(
  "/:id/pets",
  authorize("admin", "tecnico"),
  validate(petSchema),
  asyncHandler(async (req, res) => {
    const row = await petsService.create(req.params.id, req.body, { id: req.user!.id });
    res.status(201).json(row);
  })
);

router.patch(
  "/:id",
  authorize("admin", "tecnico"),
  validate(tutorSchema.partial()),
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

export default router;
