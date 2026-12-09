import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { authorize } from "../../middleware/authorize";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import * as service from "./service";

const router = Router();

const inviteSchema = z.object({
  tutorId: z.string().uuid(),
  expiresDays: z.coerce.number().int().min(1).max(30).optional(),
});

router.post(
  "/invitations",
  authenticate,
  authorize("admin"),
  validate(inviteSchema),
  asyncHandler(async (req, res) => {
    const invitation = await service.createInvitation(req.body.tutorId, { id: req.user!.id, companyId: req.user!.companyId }, req.body.expiresDays);
    res.status(201).json(invitation);
  })
);

router.get(
  "/invitations",
  authenticate,
  authorize("admin"),
  asyncHandler(async (req, res) => {
    res.json(await service.listInvitations(req.user!.companyId));
  })
);

router.get(
  "/public/invitations/:token",
  asyncHandler(async (req, res) => {
    res.json(await service.publicInvitation(req.params.token));
  })
);

router.post(
  "/public/invitations/:token/accept",
  validate(z.object({ consentGiven: z.boolean() })),
  asyncHandler(async (req, res) => {
    res.json(await service.acceptInvitation(req.params.token, req.body.consentGiven));
  })
);

export default router;
