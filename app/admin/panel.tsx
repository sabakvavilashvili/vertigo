"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import type { Localized, Project, Service } from "@/content";
import type { ContentSection, SiteContent } from "@/lib/content-schema";

async function request(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(url, init);
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : "Request failed. Please try again.";
    throw new Error(message);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Unexpected server response.");
  return data as Record<string, unknown>;
}

export function Login() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await request("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Login failed.");
    } finally { setBusy(false); }
  }
  return <div className="admin-login"><form onSubmit={submit} className="admin-login__card">
    <p className="admin-kicker">VERTIGO</p><h1>Admin sign in</h1>
    <p>Manage your website content.</p>
    <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <button className="admin-primary" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
    <a href="/">Back to website</a>
  </form></div>;
}

function LocalizedFields({ label, value, onChange, onEnglishBlur }: { label: string; value: Localized; onChange: (value: Localized) => void; onEnglishBlur?: () => void }) {
  return <fieldset className="admin-localized"><legend>{label}</legend>
    {(["ka", "en"] as const).map((lang) => <label key={lang}>{lang === "ka" ? "Georgian" : "English"}
      <textarea rows={value[lang].length > 100 ? 4 : 2} value={value[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} onBlur={lang === "en" ? onEnglishBlur : undefined} />
    </label>)}
  </fieldset>;
}

function labelFor(key: string): string {
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
}

function makeSlug(name: string, projects: Project[]): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/, "") || "project";
  let slug = base;
  let suffix = 2;
  while (projects.some((project) => project.slug === slug)) slug = `${base}-${suffix++}`;
  return slug;
}

type HeroSlide = SiteContent["copy"]["hero"]["slides"][number];
type HeroUpload = (files: FileList | null, available: number, onUploaded: (slides: HeroSlide[]) => void) => void;

function isHeroSlides(value: unknown): value is HeroSlide[] {
  return Array.isArray(value) && value.every((slide) =>
    slide && typeof slide === "object" && typeof slide.src === "string" && typeof slide.alt === "string"
  );
}

function HeroSlides({ slides, onChange, onUpload }: { slides: HeroSlide[]; onChange: (slides: HeroSlide[]) => void; onUpload: HeroUpload }) {
  return <div className="admin-hero-slides">
    <p className="admin-hint">Upload JPEG, PNG or WebP images up to 10 MB. Keep at least one image and save Website copy to publish changes.</p>
    {slides.map((slide, index) => <div className="admin-hero-slide" key={`${slide.src}-${index}`}>
      <Image src={slide.src} alt="" width={240} height={140} />
      <div>
        <strong>Hero image {index + 1}</strong>
        <label>Image description <span>Describe the photo for visitors using screen readers.</span>
          <input value={slide.alt} onChange={(e) => onChange(slides.map((item, i) => i === index ? { ...item, alt: e.target.value } : item))} />
        </label>
        <button type="button" className="admin-danger" aria-label={`Remove hero image ${index + 1}`} disabled={slides.length === 1} onClick={() => onChange(slides.filter((_, i) => i !== index))}>Remove image</button>
      </div>
    </div>)}
    <label>Upload hero images<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={slides.length >= 20} onChange={(e) => {
      onUpload(e.target.files, 20 - slides.length, (uploaded) => onChange([...slides, ...uploaded]));
      e.target.value = "";
    }} /></label>
    <p className="admin-hint">A maximum of 20 hero images is supported.</p>
  </div>;
}

function CopyFields({ value, onChange, onHeroUpload, path = [] }: { value: unknown; onChange: (value: unknown) => void; onHeroUpload: HeroUpload; path?: string[] }) {
  if (!value || typeof value !== "object") return null;
  return <div className="admin-fields">{Object.entries(value).map(([key, item]) => {
    const update = (next: unknown) => {
      if (Array.isArray(value)) {
        const copy = [...value]; copy[Number(key)] = next; onChange(copy);
      } else onChange({ ...value, [key]: next });
    };
    const name = Array.isArray(value) ? `Item ${Number(key) + 1}` : labelFor(key);
    if (path.length === 1 && path[0] === "hero" && key === "slides") {
      if (!isHeroSlides(item)) throw new Error("Invalid hero slides.");
      return <details key={key} className="admin-group"><summary>Hero images</summary><HeroSlides slides={item} onChange={update} onUpload={onHeroUpload} /></details>;
    }
    if (typeof item === "string") return <label key={key}>{name}<textarea rows={item.length > 100 ? 4 : 1} value={item} onChange={(e) => update(e.target.value)} /></label>;
    if (item && typeof item === "object" && "ka" in item && "en" in item && typeof item.ka === "string" && typeof item.en === "string") {
      return <LocalizedFields key={key} label={name} value={{ ka: item.ka, en: item.en }} onChange={update} />;
    }
    return <details key={key} className="admin-group"><summary>{name}</summary><CopyFields value={item} onChange={update} onHeroUpload={onHeroUpload} path={[...path, key]} /></details>;
  })}</div>;
}

async function uploadImage(file: File, category: "hero" | "projects"): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("category", category);
  const result = await request("/api/admin/upload", { method: "POST", body: form });
  if (typeof result.url !== "string") throw new Error("Unexpected server response.");
  return result.url;
}

const emptyText = (): Localized => ({ ka: "", en: "" });
const newProject = (): Project => ({
  slug: "", name: emptyText(), location: emptyText(), category: emptyText(), year: String(new Date().getFullYear()),
  image: "", summary: emptyText(), scope: emptyText(), outcome: emptyText(), gallery: []
});
const newService = (): Service => ({ title: emptyText(), image: "/images/services/custom.svg", details: [emptyText()] });

export function AdminPanel({ initial, initialVersions }: { initial: SiteContent; initialVersions: Record<ContentSection, string> }) {
  const router = useRouter();
  const [section, setSection] = useState<ContentSection>("projects");
  const [projects, setProjects] = useState(initial.projects);
  const [services, setServices] = useState(initial.services);
  const [copy, setCopy] = useState<unknown>(initial.copy);
  const [versions, setVersions] = useState(initialVersions);
  const [saved, setSaved] = useState({
    projects: JSON.stringify(initial.projects), services: JSON.stringify(initial.services), copy: JSON.stringify(initial.copy)
  });
  const [selectedProject, setSelectedProject] = useState(0);
  const [selectedService, setSelectedService] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const project = projects.items[selectedProject];
  const service = services.items[selectedService];
  const dirty = {
    projects: JSON.stringify(projects) !== saved.projects,
    services: JSON.stringify(services) !== saved.services,
    copy: JSON.stringify(copy) !== saved.copy
  };
  const hasChanges = dirty.projects || dirty.services || dirty.copy;

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (hasChanges) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  function updateProject(next: Project) {
    setProjects((current) => ({ ...current, items: current.items.map((item, i) => i === selectedProject ? next : item) }));
  }
  function updateService(next: Service) {
    setServices((current) => ({ ...current, items: current.items.map((item, i) => i === selectedService ? next : item) }));
  }
  async function save() {
    setBusy(true); setError(""); setMessage("");
    try {
      const value = section === "projects" ? projects : section === "services" ? services : copy;
      const result = await request("/api/admin/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ section, value, version: versions[section] }) });
      if (typeof result.version !== "string") throw new Error("Unexpected server response.");
      const newVersion = result.version;
      setVersions((current) => ({ ...current, [section]: newVersion }));
      setSaved((current) => ({ ...current, [section]: JSON.stringify(value) }));
      setMessage("Saved. Your changes are live.");
      if (typeof result.warning === "string") setError(result.warning);
      router.refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not save."); }
    finally { setBusy(false); }
  }
  async function upload(files: FileList | null, cover: boolean) {
    if (!files || !project) return;
    setBusy(true); setError(""); setMessage("");
    const uploaded: string[] = [];
    try {
      for (const file of Array.from(files)) {
        uploaded.push(await uploadImage(file, "projects"));
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      if (uploaded.length) updateProject(cover ? { ...project, image: uploaded[0] } : { ...project, gallery: [...project.gallery, ...uploaded] });
      setBusy(false);
    }
  }
  const uploadHero: HeroUpload = async (files, available, onUploaded) => {
    if (!files || files.length === 0) return;
    const selected = Array.from(files);
    if (selected.length > available) {
      setError(`You can add up to ${available} more hero images.`);
      return;
    }
    setBusy(true); setError(""); setMessage("");
    const uploaded: HeroSlide[] = [];
    try {
      for (const file of selected) {
        const src = await uploadImage(file, "hero");
        const alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        uploaded.push({ src, alt });
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      if (uploaded.length) onUploaded(uploaded);
      setBusy(false);
    }
  };
  async function logout() {
    if (hasChanges && !confirm("You have unsaved changes. Sign out anyway?")) return;
    setBusy(true); setError("");
    try { await request("/api/admin/session", { method: "DELETE" }); router.refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not sign out."); setBusy(false); }
  }

  return <div className="admin">
    <aside className="admin-sidebar">
      <p className="admin-kicker">VERTIGO</p><h1>Website admin</h1>
      <nav aria-label="Admin sections">{(["projects", "services", "copy"] as const).map((tab) =>
        <button key={tab} type="button" disabled={busy} className={section === tab ? "is-active" : ""} onClick={() => { setSection(tab); setError(""); setMessage(""); }}>{tab === "copy" ? "Website copy" : labelFor(tab)}{dirty[tab] ? " •" : ""}</button>
      )}</nav>
      <div className="admin-sidebar__bottom"><a href="/" target="_blank" rel="noreferrer">View website ↗</a><button type="button" disabled={busy} onClick={logout}>Sign out</button></div>
    </aside>
    <div className="admin-main">
      <header className="admin-top"><div><p className="admin-kicker">CONTENT</p><h2>{section === "copy" ? "Website copy" : labelFor(section)}</h2></div><button type="button" className="admin-primary" onClick={save} disabled={busy}>{busy ? "Working..." : "Save changes"}</button></header>
      <p className="admin-hint">Edit both Georgian and English. Changes go live when you save this tab.</p>
      {message && <p className="admin-success" role="status">{message}</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      <fieldset disabled={busy} className="admin-editor">
        {section === "projects" && <>
          <div className="admin-list">
            {projects.items.map((item, index) => <button type="button" key={index} className={selectedProject === index ? "is-active" : ""} onClick={() => setSelectedProject(index)}>{item.name.en || item.name.ka || "New project"}</button>)}
            <button type="button" onClick={() => { setSelectedProject(projects.items.length); setProjects({ ...projects, items: [...projects.items, newProject()] }); }}>+ Add project</button>
          </div>
          {project && <div className="admin-fields">
            {(["name", "location", "category", "summary", "scope", "outcome"] as const).map((key) => <LocalizedFields key={key} label={labelFor(key)} value={project[key]} onChange={(value) => updateProject({ ...project, [key]: value })} onEnglishBlur={key === "name" ? () => { if (!project.slug && project.name.en.trim()) updateProject({ ...project, slug: makeSlug(project.name.en, projects.items) }); } : undefined} />)}
            <label>Year<input value={project.year} onChange={(e) => updateProject({ ...project, year: e.target.value })} /></label>
            <div className="admin-image"><strong>Cover image</strong>{project.image && <Image src={project.image} alt="" width={140} height={100} />}<label>Upload cover (JPEG, PNG or WebP; max 10 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { void upload(e.target.files, true); e.target.value = ""; }} /></label></div>
            <div className="admin-image"><strong>Gallery images</strong><div className="admin-gallery">{project.gallery.map((url, index) => <div key={`${url}-${index}`}><Image src={url} alt="" width={140} height={100} /><button type="button" onClick={() => updateProject({ ...project, gallery: project.gallery.filter((_, i) => i !== index) })}>Remove</button></div>)}</div><label>Upload gallery images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { void upload(e.target.files, false); e.target.value = ""; }} /></label></div>
            <details className="admin-group"><summary>Advanced</summary><label>Project identifier <span>Generated from the English name; use lowercase letters, numbers and hyphens.</span><input value={project.slug} onChange={(e) => updateProject({ ...project, slug: e.target.value })} /></label></details>
            <button type="button" className="admin-danger" onClick={() => { if (confirm("Remove this project? Save changes to publish the removal.")) { setProjects({ ...projects, items: projects.items.filter((_, i) => i !== selectedProject) }); setSelectedProject(0); } }}>Remove project</button>
          </div>}
        </>}
        {section === "services" && <>
          <div className="admin-list">
            {services.items.map((item, index) => <button type="button" key={index} className={selectedService === index ? "is-active" : ""} onClick={() => setSelectedService(index)}>{item.title.en || item.title.ka || "New service"}</button>)}
            <button type="button" onClick={() => { setSelectedService(services.items.length); setServices({ ...services, items: [...services.items, newService()] }); }}>+ Add service</button>
          </div>
          {service && <div className="admin-fields">
            <LocalizedFields label="Title" value={service.title} onChange={(title) => updateService({ ...service, title })} />
            <label>Image path<input value={service.image} onChange={(e) => updateService({ ...service, image: e.target.value })} /></label>
            {service.details.map((detail, index) => <div key={index}><LocalizedFields label={`Detail ${index + 1}`} value={detail} onChange={(value) => updateService({ ...service, details: service.details.map((item, i) => i === index ? value : item) })} />
              <button type="button" className="admin-text-button" disabled={service.details.length === 1} onClick={() => updateService({ ...service, details: service.details.filter((_, i) => i !== index) })}>Remove detail</button></div>)}
            <button type="button" className="admin-text-button" onClick={() => updateService({ ...service, details: [...service.details, emptyText()] })}>+ Add detail</button>
            <label className="admin-checkbox"><input type="checkbox" checked={!!service.custom} onChange={(e) => updateService({ ...service, custom: e.target.checked })} /> Show contact button instead of a list</label>
            <button type="button" className="admin-danger" onClick={() => { if (confirm("Remove this service? Save changes to publish the removal.")) { setServices({ ...services, items: services.items.filter((_, i) => i !== selectedService) }); setSelectedService(0); } }}>Remove service</button>
          </div>}
        </>}
        {section === "copy" && <><p className="admin-hint">Open a group to edit its text and links.</p><CopyFields value={copy} onChange={setCopy} onHeroUpload={uploadHero} />
          <details className="admin-group"><summary>Section headings and project labels</summary>
            <p className="admin-hint">These labels are saved with their respective Projects or Services tab.</p>
            <button type="button" onClick={() => setSection("projects")}>Go to projects</button>{" · "}
            <button type="button" onClick={() => setSection("services")}>Go to services</button>
          </details></>}
        {section === "projects" && <details className="admin-group"><summary>Project section labels</summary>
          {(["title", "scopeLabel", "outcomeLabel"] as const).map((key) => <LocalizedFields key={key} label={labelFor(key)} value={projects[key]} onChange={(value) => setProjects({ ...projects, [key]: value })} />)}
        </details>}
        {section === "services" && <details className="admin-group"><summary>Service section labels</summary>
          {(["title", "contactButton"] as const).map((key) => <LocalizedFields key={key} label={labelFor(key)} value={services[key]} onChange={(value) => setServices({ ...services, [key]: value })} />)}
        </details>}
      </fieldset>
    </div>
  </div>;
}
