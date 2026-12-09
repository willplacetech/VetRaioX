import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { users } from "../db/schema";
import { verifyAccessToken } from "../utils/tokens";
import { AppError } from "../utils/errors";
import type { UserRole } from "@vet/shared";

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new AppError(401, "UNAUTHORIZED", "Sessão não autenticada");
    }
    const token = header.slice("Bearer ".length).trim();
    const payload = verifyAccessToken(token);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.sub))
      .limit(1);

    if (!user || !user.active) {
      throw new AppError(401, "UNAUTHORIZED", "Usuário inválido ou inativo");
    }

    req.user = {
      id: user.id,
      companyId: user.companyId,
      name: user.name,
      email: user.email,
      role: user.role as UserRole,
    };
    next();
  } catch (err) {
    next(err instanceof AppError ? err : new AppError(401, "UNAUTHORIZED", "Token inválido"));
  }
}
