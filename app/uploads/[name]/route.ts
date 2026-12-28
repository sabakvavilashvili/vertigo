import path from "node:path";
import { dataDir } from "@/lib/content-store";
import { serveImage } from "@/lib/uploads";

export async function GET(_request: Request, { params }: { params: { name: string } }) {
  return serveImage(path.join(dataDir, "uploads"), params.name);
}
