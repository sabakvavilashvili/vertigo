import { z } from "zod";
import { checkOrigin, isAuthenticated } from "@/lib/admin-auth";
import { contentSchema } from "@/lib/content-schema";
import { readContent, saveSection, version } from "@/lib/content-store";
import { BodyTooLargeError, readBody } from "@/lib/request-body";

export async function GET() {
  if (!isAuthenticated()) return Response.json({ error: "Please log in." }, { status: 401 });
  const content = await readContent();
  return Response.json({
    content,
    versions: { projects: version(content.projects), services: version(content.services), copy: version(content.copy) }
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  if (!checkOrigin(request)) return Response.json({ error: "Invalid origin." }, { status: 403 });
  if (!isAuthenticated()) return Response.json({ error: "Please log in." }, { status: 401 });
  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder().decode(await readBody(request, 2 * 1024 * 1024)));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof BodyTooLargeError) {
      return Response.json({ error: "Invalid or oversized request." }, { status: 400 });
    }
    throw error;
  }
  const parsed = z.object({
    section: z.enum(["projects", "services", "copy"]),
    value: z.unknown(),
    version: z.string().regex(/^[a-f0-9]{64}$/)
  }).safeParse(input);
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const { section, value, version: expectedVersion } = parsed.data;
  const validated = contentSchema.shape[section].safeParse(value);
  if (!validated.success) {
    const issue = validated.error.issues[0];
    return Response.json({ error: `${issue.path.join(".")}: ${issue.message}` }, { status: 400 });
  }
  const saved = await saveSection(section, validated.data, expectedVersion);
  if (!saved) {
    return Response.json({ error: "This section changed elsewhere. Reload before saving; your unsaved changes will be lost." }, { status: 409 });
  }
  return Response.json({ version: version(validated.data), ...saved });
}
