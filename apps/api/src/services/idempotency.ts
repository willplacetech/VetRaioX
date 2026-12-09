import { and, eq } from "drizzle-orm";
import { db } from "../db/client";
import { idempotencyKeys } from "../db/schema";

export interface StoredIdempotency {
  statusCode: number;
  response: unknown;
}

export async function findStoredIdempotency(
  userId: string,
  key: string
): Promise<StoredIdempotency | null> {
  const [row] = await db
    .select({ statusCode: idempotencyKeys.statusCode, response: idempotencyKeys.response })
    .from(idempotencyKeys)
    .where(and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.key, key)))
    .limit(1);
  return row ?? null;
}

export async function storeIdempotency(input: {
  userId: string;
  key: string;
  method: string;
  path: string;
  statusCode: number;
  response: unknown;
}): Promise<void> {
  await db
    .insert(idempotencyKeys)
    .values({
      userId: input.userId,
      key: input.key,
      method: input.method,
      path: input.path,
      statusCode: input.statusCode,
      response: input.response as object,
    })
    .onConflictDoNothing();
}

export function getIdempotencyKey(headerValue: string | undefined): string | null {
  const key = headerValue?.trim();
  return key && key.length <= 200 ? key : null;
}
