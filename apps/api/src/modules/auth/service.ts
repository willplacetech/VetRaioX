import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../../db/client";
import { passwordResets, refreshTokens, users } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { hashPassword, verifyPassword } from "../../utils/password";
import {
  generateRefreshToken,
  hashToken,
  signAccessToken,
} from "../../utils/tokens";
import { logAudit } from "../../services/audit";
import type { UserRole } from "@vet/shared";

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

type UserRow = typeof users.$inferSelect;

export function publicUser(u: UserRow) {
  return {
    id: u.id,
    companyId: u.companyId,
    name: u.name,
    email: u.email,
    role: u.role as UserRole,
    phone: u.phone,
    active: u.active,
    mustChangePassword: u.mustChangePassword,
    lastLoginAt: u.lastLoginAt,
  };
}

async function issueSession(user: UserRow, meta: RequestMeta) {
  const accessToken = signAccessToken({
    sub: user.id,
    companyId: user.companyId,
    role: user.role as UserRole,
    name: user.name,
    email: user.email,
  });
  const refresh = generateRefreshToken();
  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: refresh.hash,
    ip: meta.ip ?? null,
    userAgent: meta.userAgent ?? null,
    expiresAt: refresh.expiresAt,
  });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  return { accessToken, refreshToken: refresh.token };
}

export async function login(email: string, password: string, meta: RequestMeta) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .limit(1);

  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    await logAudit({
      action: "login_failed",
      entity: "users",
      changes: { email },
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    throw new AppError(401, "INVALID_CREDENTIALS", "E-mail ou senha inválidos");
  }

  const tokens = await issueSession(user, meta);
  await logAudit({
    userId: user.id,
    companyId: user.companyId,
    action: "login",
    entity: "users",
    entityId: user.id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return { tokens, user: publicUser(user) };
}

export async function refreshSession(refreshToken: string, meta: RequestMeta) {
  const hash = hashToken(refreshToken);
  const [row] = await db
    .select()
    .from(refreshTokens)
    .where(
      and(
        eq(refreshTokens.tokenHash, hash),
        isNull(refreshTokens.revokedAt),
        gt(refreshTokens.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!row) {
    throw new AppError(401, "INVALID_REFRESH", "Sessão expirada; faça login novamente");
  }

  const [user] = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
  if (!user || !user.active) {
    throw new AppError(401, "UNAUTHORIZED", "Usuário inválido ou inativo");
  }

  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(refreshTokens.id, row.id));

  const tokens = await issueSession(user, meta);
  return { tokens, user: publicUser(user) };
}

export async function logout(userId: string, refreshToken?: string | null) {
  if (refreshToken) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenHash, hashToken(refreshToken)));
  }
  await logAudit({ userId, action: "logout", entity: "users", entityId: userId });
}

export async function requestPasswordReset(email: string, meta: RequestMeta) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.trim().toLowerCase()))
    .limit(1);

  if (user) {
    const token = cryptoRandomToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await db.insert(passwordResets).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt,
    });
    // Fase 1: envio via log; F5 substitui pelo provedor de e-mail (Resend/Brevo).
    console.log(`[PASSWORD_RESET] token para ${user.email}: ${token}`);
    await logAudit({
      userId: user.id,
      companyId: user.companyId,
      action: "password_reset_request",
      entity: "users",
      entityId: user.id,
      ip: meta.ip,
    });
  }
  // Resposta generica para nao revelar cadastro de e-mails.
  return { message: "Se o e-mail existir, enviaremos as instruções." };
}

export async function resetPassword(token: string, newPassword: string) {
  const hash = hashToken(token);
  const [row] = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, hash),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!row) {
    throw new AppError(400, "INVALID_TOKEN", "Token de redefinição inválido ou expirado");
  }

  const newHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash: newHash, mustChangePassword: false }).where(eq(users.id, row.userId));
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, row.id));
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(refreshTokens.userId, row.userId));

  await logAudit({ userId: row.userId, action: "password_reset", entity: "users", entityId: row.userId });
  return { message: "Senha redefinida com sucesso" };
}

export async function getMe(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new AppError(404, "USER_NOT_FOUND", "Usuário não encontrado");
  return publicUser(user);
}

export async function updateMe(
  userId: string,
  data: { name?: string; phone?: string | null }
) {
  await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, userId));
  return getMe(userId);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) throw new AppError(404, "USER_NOT_FOUND", "Usuário não encontrado");

  const ok = await verifyPassword(currentPassword, user.passwordHash);
  if (!ok) throw new AppError(400, "WRONG_PASSWORD", "Senha atual incorreta");

  await db.update(users).set({ passwordHash: await hashPassword(newPassword) }).where(eq(users.id, userId));
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, userId));
  await logAudit({ userId, action: "password_change", entity: "users", entityId: userId });
  return { message: "Senha alterada com sucesso" };
}

function cryptoRandomToken(): string {
  return require("crypto").randomBytes(48).toString("hex");
}
