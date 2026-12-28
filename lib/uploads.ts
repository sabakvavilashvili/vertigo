import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

const imageName = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

export function heroUploadName(url: string): string | null {
  const prefix = "/uploads/hero/";
  if (!url.startsWith(prefix)) return null;
  const name = url.slice(prefix.length);
  return imageName.test(name) ? name : null;
}

export async function serveImage(directory: string, name: string): Promise<Response> {
  const match = imageName.exec(name);
  if (!match) return new Response("Not found", { status: 404 });
  let image: Buffer;
  try {
    image = await readFile(path.join(directory, name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response("Not found", { status: 404 });
    throw error;
  }
  const type = match[1] === "jpg" ? "image/jpeg" : `image/${match[1]}`;
  return new Response(Uint8Array.from(image), { headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" } });
}
