import { isAuthenticated } from "@/lib/admin-auth";
import { readContent, version } from "@/lib/content-store";
import { AdminPanel, Login } from "./panel";
import "./admin.css";

export const metadata = { title: "Vertigo Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!isAuthenticated()) return <Login />;
  const content = await readContent();
  return <AdminPanel initial={content} initialVersions={{
    projects: version(content.projects), services: version(content.services), copy: version(content.copy)
  }} />;
}
