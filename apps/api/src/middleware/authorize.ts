import type { Request, Response, NextFunction } from "express";
import type { UserRole } from "@vet/shared";
import { AppError } from "../utils/errors";

export function authorize(...allowed: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, "UNAUTHORIZED", "Autentique-se para continuar"));
    }
    if (!allowed.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "Você não tem permissão para esta ação"));
    }
    next();
  };
}
