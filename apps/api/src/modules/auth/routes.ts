import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate";
import { validate } from "../../middleware/errorHandler";
import { asyncHandler } from "../../utils/errors";
import * as service from "./service";

const router = Router();

const meSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  phone: z.string().max(20).nullable().optional(),
});

function meta(req: import("express").Request) {
  return { ip: req.ip, userAgent: req.get("user-agent") };
}

router.post(
  "/login",
  validate(z.object({ email: z.string().email(), password: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const result = await service.login(req.body.email, req.body.password, meta(req));
    res.json(result);
  })
);

router.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const result = await service.refreshSession(req.body.refreshToken, meta(req));
    res.json(result);
  })
);

router.post(
  "/logout",
  authenticate,
  asyncHandler(async (req, res) => {
    await service.logout(req.user!.id, req.body?.refreshToken);
    res.status(204).end();
  })
);

router.post(
  "/password/forgot",
  validate(z.object({ email: z.string().email() })),
  asyncHandler(async (req, res) => {
    const result = await service.requestPasswordReset(req.body.email, meta(req));
    res.json(result);
  })
);

router.post(
  "/password/reset",
  validate(z.object({ token: z.string().min(10), password: z.string().min(8) })),
  asyncHandler(async (req, res) => {
    const result = await service.resetPassword(req.body.token, req.body.password);
    res.json(result);
  })
);

router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    res.json(await service.getMe(req.user!.id));
  })
);

router.patch(
  "/me",
  authenticate,
  validate(meSchema),
  asyncHandler(async (req, res) => {
    res.json(await service.updateMe(req.user!.id, req.body));
  })
);

router.post(
  "/me/password",
  authenticate,
  validate(z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) })),
  asyncHandler(async (req, res) => {
    const result = await service.changePassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword
    );
    res.json(result);
  })
);

export default router;
