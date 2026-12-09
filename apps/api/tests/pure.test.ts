import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/utils/password";
import {
  generateRefreshToken,
  hashToken,
  signAccessToken,
  verifyAccessToken,
} from "../src/utils/tokens";
import { loginSchema, petSchema, userCreateSchema } from "@vet/shared";

describe("senhas", () => {
  it("hash e verifica senha correta", async () => {
    const hash = await hashPassword("Senha@1234");
    expect(await verifyPassword("Senha@1234", hash)).toBe(true);
    expect(await verifyPassword("errada123", hash)).toBe(false);
  });
});

describe("tokens de acesso", () => {
  it("assina e verifica payload", () => {
    const token = signAccessToken({
      sub: "user-1",
      companyId: "company-1",
      role: "admin",
      name: "Admin",
      email: "a@vet.app",
    });
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe("user-1");
    expect(payload.role).toBe("admin");
  });

  it("rejeita token adulterado", () => {
    const token = signAccessToken({
      sub: "user-1",
      companyId: "company-1",
      role: "admin",
      name: "Admin",
      email: "a@vet.app",
    });
    expect(() => verifyAccessToken(`${token}x`)).toThrow();
  });
});

describe("refresh token", () => {
  it("gera token com hash e expiração futura", () => {
    const { token, hash, expiresAt } = generateRefreshToken();
    expect(token).toHaveLength(96);
    expect(hash).toHaveLength(64);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(hashToken(token)).toBe(hash);
  });
});

describe("schemas compartilhados", () => {
  it("loginSchema aceita credenciais válidas e rejeita e-mail inválido", () => {
    expect(loginSchema.safeParse({ email: "a@vet.app", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "nao-e-mail", password: "x" }).success).toBe(false);
  });

  it("userCreateSchema exige senha com 8+ caracteres e papel válido", () => {
    const ok = userCreateSchema.safeParse({
      name: "Ana Souza",
      email: "ana@vet.app",
      password: "Senha@1234",
      role: "tecnico",
    });
    expect(ok.success).toBe(true);
    expect(
      userCreateSchema.safeParse({
        name: "Ana Souza",
        email: "ana@vet.app",
        password: "abc",
        role: "tecnico",
      }).success
    ).toBe(false);
  });

  it("petSchema exige tutorId em formato UUID", () => {
    expect(
      petSchema.safeParse({ tutorId: "not-a-uuid", name: "Rex" }).success
    ).toBe(false);
  });
});
