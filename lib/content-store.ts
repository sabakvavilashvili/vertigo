import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { contentSchema, defaultContent, type ContentSection, type SiteContent } from "./content-schema";
import { heroUploadName } from "./uploads";

export const dataDir = path.resolve(process.env.VERTIGO_DATA_DIR || path.join(process.cwd(), "data"));
const contentFile = path.join(dataDir, "content.json");

export function version(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export async function readContent(): Promise<SiteContent> {
  let contents: string;
  try {
    contents = await readFile(contentFile, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return contentSchema.parse(defaultContent);
    throw error;
  }
  return contentSchema.parse(JSON.parse(contents));
}

declare global {
  var vertigoWriteQueue: Promise<void> | undefined;
}

function referencesImage(value: unknown, url: string): boolean {
  if (value === url) return true;
  if (Array.isArray(value)) return value.some((item) => referencesImage(item, url));
  if (value && typeof value === "object") return Object.values(value).some((item) => referencesImage(item, url));
  return false;
}

export async function saveSection(section: ContentSection, value: unknown, expectedVersion: string): Promise<{ warning?: string } | null> {
  const previous = globalThis.vertigoWriteQueue ?? Promise.resolve();
  const operation = previous.then(async () => {
    const current = await readContent();
    if (version(current[section]) !== expectedVersion) return null;
    const next = contentSchema.parse({ ...current, [section]: value });
    await mkdir(dataDir, { recursive: true });
    const temporary = path.join(dataDir, `.content-${randomUUID()}.tmp`);
    await writeFile(temporary, JSON.stringify(next, null, 2), { mode: 0o600, flag: "wx" });
    await rename(temporary, contentFile);
    let cleanupFailed = false;
    if (section === "copy") {
      const previousImages = new Set(current.copy.hero.slides.map((slide) => slide.src));
      for (const url of previousImages) {
        const name = heroUploadName(url);
        if (!name || referencesImage(next, url)) continue;
        try {
          await unlink(path.join(dataDir, "uploads", "hero", name));
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            console.error("Could not delete removed hero image:", error);
            cleanupFailed = true;
          }
        }
      }
    }
    return cleanupFailed ? { warning: "Changes were saved, but some removed hero image files could not be deleted. Check server logs." } : {};
  });
  globalThis.vertigoWriteQueue = operation.then(() => undefined, () => undefined);
  return operation;
}
