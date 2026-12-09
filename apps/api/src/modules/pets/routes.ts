import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import { petSchema } from "@vet/shared";
import * as service from "./service";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tutorId = typeof req.query.tutorId === "string" ? req.query.tutorId : undefined;
    res.json(await service.list(req.user!.companyId, tutorId));
  })
);

router.get("/:id", asyncHandler(async (req, res) => res.json(await service.get(req.params.id))));

router.patch(
  "/:id",
  authorize("admin", "tecnico"),
  validate(petSchema.partial()),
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
