import { z } from "zod";
import { checkOrigin, checkPassword, clearSession, createSession } from "@/lib/admin-auth";
import { BodyTooLargeError, readBody } from "@/lib/request-body";

declare global {
  var vertigoLoginAttempts: number[] | undefined;
}

export async function POST(request: Request) {
  if (!checkOrigin(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  const now = Date.now();
  const attempts = (globalThis.vertigoLoginAttempts ?? []).filter((time) => now - time < 15 * 60 * 1000);
  if (attempts.length >= 5) return Response.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
  attempts.push(now);
  globalThis.vertigoLoginAttempts = attempts;
  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder().decode(await readBody(request, 4096)));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof BodyTooLargeError) {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }
    throw error;
  }
  const parsed = z.object({ password: z.string().max(1024) }).safeParse(input);
  if (!parsed.success || !checkPassword(parsed.data.password)) {
    return Response.json({ error: "Incorrect password." }, { status: 401 });
  }
  globalThis.vertigoLoginAttempts = [];
  createSession();
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!checkOrigin(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  clearSession();
  return Response.json({ ok: true });
}
