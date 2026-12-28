import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const cookieName = "vertigo_admin";
const lifetime = 60 * 60 * 8;

function config() {
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.ADMIN_SESSION_SECRET;
  const origin = process.env.ADMIN_ORIGIN;
  if (!password || password.length < 16 || !secret || secret.length < 32 || !origin) {
    throw new Error("Admin requires ADMIN_PASSWORD (16+ characters), ADMIN_SESSION_SECRET (32+ characters), and ADMIN_ORIGIN.");
  }
  const url = new URL(origin);
  if (url.origin !== origin || (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("ADMIN_ORIGIN must be an HTTPS origin (HTTP is allowed only for localhost).");
  }
  return { password, secret, origin, secure: url.protocol === "https:" };
}

function equal(a: string, b: string): boolean {
  return timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
}

export function checkOrigin(request: Request): boolean {
  return request.headers.get("origin") === config().origin;
}

export function checkPassword(password: string): boolean {
  return equal(password, config().password);
}

function sign(value: string): string {
  return createHmac("sha256", config().secret).update(value).digest("base64url");
}

export function isAuthenticated(): boolean {
  const token = cookies().get(cookieName)?.value;
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || !/^\d+$/.test(parts[0])) return false;
  const value = `${parts[0]}.${parts[1]}`;
  return Number(parts[0]) > Date.now() && equal(parts[2], sign(value));
}

export function createSession(): void {
  const settings = config();
  const value = `${Date.now() + lifetime * 1000}.${randomBytes(24).toString("base64url")}`;
  cookies().set(cookieName, `${value}.${sign(value)}`, {
    httpOnly: true, secure: settings.secure, sameSite: "strict", path: "/", maxAge: lifetime
  });
}

export function clearSession(): void {
  cookies().set(cookieName, "", { httpOnly: true, secure: config().secure, sameSite: "strict", path: "/", maxAge: 0 });
}
