import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { checkOrigin, isAuthenticated } from "@/lib/admin-auth";
import { dataDir } from "@/lib/content-store";
import { BodyTooLargeError, readBody } from "@/lib/request-body";

const limit = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if (!checkOrigin(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  if (!isAuthenticated()) return Response.json({ error: "Please log in." }, { status: 401 });
  let body: Uint8Array;
  try {
    body = await readBody(request, limit + 64 * 1024);
  } catch (error) {
    if (error instanceof BodyTooLargeError) return Response.json({ error: "Image must be 10 MB or smaller." }, { status: 413 });
    throw error;
  }
  let form: FormData;
  try {
    form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type") ?? "" }, body: Buffer.from(body) }).formData();
  } catch (error) {
    if (error instanceof TypeError) return Response.json({ error: "Invalid upload." }, { status: 400 });
    throw error;
  }
  const file = form.get("file");
  const category = form.get("category") ?? "projects";
  if (category !== "hero" && category !== "projects") {
    return Response.json({ error: "Invalid image category." }, { status: 400 });
  }
  if (!(file instanceof Blob) || file.size === 0 || file.size > limit) {
    return Response.json({ error: "Choose an image up to 10 MB." }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? "jpg"
    : bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? "png"
    : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP" ? "webp"
    : null;
  if (!extension) return Response.json({ error: "Only JPEG, PNG, and WebP images are supported." }, { status: 400 });
  const name = `${randomUUID()}.${extension}`;
  const directory = path.join(dataDir, "uploads", category);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, name), bytes, { flag: "wx" });
  return Response.json({ url: `/uploads/${category}/${name}` });
}
