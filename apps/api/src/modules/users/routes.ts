import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import { userCreateSchema, userUpdateSchema } from "@vet/shared";
import * as service from "./service";

const router = Router();
router.use(authenticate, authorize("admin"));

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await service.list({ companyId: req.user!.companyId, query: req.query as never }));
  })
);

router.post(
  "/",
  validate(userCreateSchema),
  asyncHandler(async (req, res) => {
    const row = await service.create(req.body, {
      id: req.user!.id,
      companyId: req.user!.companyId,
    });
    res.status(201).json(row);
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await service.get(req.params.id));
  })
);

router.patch(
  "/:id",
  validate(userUpdateSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.update(req.params.id, req.body, { id: req.user!.id }));
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json(await service.softDelete(req.params.id, { id: req.user!.id }));
  })
);

export default router;
