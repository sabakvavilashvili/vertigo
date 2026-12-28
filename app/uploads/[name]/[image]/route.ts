import path from "node:path";
import { dataDir } from "@/lib/content-store";
import { serveImage } from "@/lib/uploads";

export async function GET(_request: Request, { params }: { params: { name: string; image: string } }) {
  if (params.name !== "hero" && params.name !== "projects") return new Response("Not found", { status: 404 });
  return serveImage(path.join(dataDir, "uploads", params.name), params.image);
}
