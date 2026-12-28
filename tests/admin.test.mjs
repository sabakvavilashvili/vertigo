import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

test("admin authentication, content, uploads and persistence", async () => {
  const dataDir = await mkdtemp(path.join(tmpdir(), "vertigo-test-"));
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const origin = `http://127.0.0.1:${port}`;
  const password = "test-password-not-for-production";
  let server;
  let output = "";

  async function start() {
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
      env: { ...process.env, NODE_ENV: "production", VERTIGO_DATA_DIR: dataDir, ADMIN_ORIGIN: origin, ADMIN_PASSWORD: password, ADMIN_SESSION_SECRET: "test-secret-with-more-than-32-characters" },
      stdio: ["ignore", "pipe", "pipe"]
    });
    server.stdout.on("data", (chunk) => { output += chunk; });
    server.stderr.on("data", (chunk) => { output += chunk; });
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw new Error(`Server exited: ${output}`);
      try { if ((await fetch(origin)).ok) return; } catch {}
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Server did not start: ${output}`);
  }
  async function stop() {
    if (server && server.exitCode === null) {
      server.kill("SIGTERM");
      await new Promise((resolve) => server.once("exit", resolve));
    }
  }
  function call(url, options = {}) {
    return fetch(origin + url, options);
  }
  try {
    await start();
    assert.equal((await call("/api/admin/content")).status, 401);
    assert.equal((await call("/api/admin/content", { headers: { cookie: "vertigo_admin=9999999999999.fake.invalid" } })).status, 401);
    assert.equal((await call("/api/admin/session", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ password }) })).status, 403);
    assert.equal((await call("/api/admin/session", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ password: "wrong" }) })).status, 401);
    const login = await call("/api/admin/session", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ password }) });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    assert.match(login.headers.get("set-cookie"), /HttpOnly/i);
    const headers = { origin, cookie, "content-type": "application/json" };
    const initial = await (await call("/api/admin/content", { headers: { cookie } })).json();

    const imageBytes = await readFile("public/images/projects/facade-inspection-tbilisi/1.jpg");
    const form = new FormData();
    form.append("file", new Blob([imageBytes], { type: "image/jpeg" }), "cover.jpg");
    assert.equal((await call("/api/admin/upload", { method: "POST", headers: { origin: "https://evil.example", cookie }, body: form })).status, 403);
    const upload = await call("/api/admin/upload", { method: "POST", headers: { origin, cookie }, body: form });
    assert.equal(upload.status, 200);
    const { url } = await upload.json();
    assert.match(url, /^\/uploads\/projects\//);
    const served = await call(url);
    assert.equal(served.headers.get("content-type"), "image/jpeg");
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), imageBytes);
    const badForm = new FormData();
    badForm.append("file", new Blob(["not an image"], { type: "image/jpeg" }), "fake.jpg");
    assert.equal((await call("/api/admin/upload", { method: "POST", headers: { origin, cookie }, body: badForm })).status, 400);
    const heroForm = new FormData();
    heroForm.append("category", "hero");
    heroForm.append("file", new Blob([imageBytes], { type: "image/jpeg" }), "hero.jpg");
    const heroUpload = await call("/api/admin/upload", { method: "POST", headers: { origin, cookie }, body: heroForm });
    assert.equal(heroUpload.status, 200);
    const { url: heroUrl } = await heroUpload.json();
    assert.match(heroUrl, /^\/uploads\/hero\//);
    assert.notEqual(heroUrl, url);
    assert.deepEqual(Buffer.from(await (await call(heroUrl)).arrayBuffer()), imageBytes);
    const legacyName = "00000000-0000-0000-0000-000000000000.jpg";
    await writeFile(path.join(dataDir, "uploads", legacyName), imageBytes);
    assert.equal((await call(`/uploads/${legacyName}`)).status, 200);

    const projects = structuredClone(initial.content.projects);
    projects.items.push({ ...projects.items[0], slug: "admin-test-project", name: { ka: "სატესტო", en: "Admin Test Project" }, image: url, gallery: [url] });
    const save = (section, value, version) => call("/api/admin/content", { method: "PUT", headers, body: JSON.stringify({ section, value, version }) });
    assert.equal((await save("projects", projects, initial.versions.projects)).status, 200);
    assert.equal((await save("projects", projects, initial.versions.projects)).status, 409);
    const duplicate = structuredClone(projects);
    duplicate.items.push(duplicate.items[0]);
    const latest = await (await call("/api/admin/content", { headers: { cookie } })).json();
    assert.equal((await save("projects", duplicate, latest.versions.projects)).status, 400);

    const services = structuredClone(latest.content.services);
    services.items[0].title.en = "Admin Test Service";
    const copy = structuredClone(latest.content.copy);
    copy.hero.title.en = "Admin Test Hero";
    copy.site.brand = "Admin Test Brand";
    copy.site.title.en = "Admin Test Page Title";
    copy.hero.slides.push({ src: heroUrl, alt: "Test hero" }, { src: heroUrl, alt: "Repeated hero" });
    const simultaneous = await Promise.all([
      save("services", services, initial.versions.services),
      save("copy", copy, initial.versions.copy)
    ]);
    assert.deepEqual(simultaneous.map((response) => response.status), [200, 200]);
    const afterConcurrentSaves = await (await call("/api/admin/content", { headers: { cookie } })).json();
    assert.equal(afterConcurrentSaves.content.services.items[0].title.en, "Admin Test Service");
    assert.equal(afterConcurrentSaves.content.copy.hero.title.en, "Admin Test Hero");
    const html = await (await call("/")).text();
    assert.match(html, /Admin Test Project/);
    assert.match(html, /Admin Test Service/);
    assert.match(html, /Admin Test Hero/);
    assert.match(html, /Admin Test Brand/);
    assert.match(html, /Admin Test Page Title/);
    assert.ok(html.includes(heroUrl));

    const oneHero = structuredClone(afterConcurrentSaves.content.copy);
    oneHero.hero.slides.pop();
    assert.equal((await save("copy", oneHero, afterConcurrentSaves.versions.copy)).status, 200);
    assert.equal((await call(heroUrl)).status, 200);
    const beforeRemove = await (await call("/api/admin/content", { headers: { cookie } })).json();
    const noHeroes = structuredClone(beforeRemove.content.copy);
    noHeroes.hero.slides = [];
    assert.equal((await save("copy", noHeroes, beforeRemove.versions.copy)).status, 400);
    const removeHero = structuredClone(beforeRemove.content.copy);
    removeHero.hero.slides = removeHero.hero.slides.filter((slide) => slide.src !== heroUrl);
    assert.equal((await save("copy", removeHero, initial.versions.copy)).status, 409);
    assert.equal((await call(heroUrl)).status, 200);
    assert.equal((await save("copy", removeHero, beforeRemove.versions.copy)).status, 200);
    assert.equal((await call(heroUrl)).status, 404);
    assert.equal((await call(url)).status, 200);

    await stop();
    await start();
    const afterRestart = await (await call("/api/admin/content", { headers: { cookie } })).json();
    assert.equal(afterRestart.content.projects.items.at(-1).slug, "admin-test-project");
    assert.equal(afterRestart.content.copy.hero.title.en, "Admin Test Hero");
    assert.equal((await call(url)).status, 200);
    const logout = await call("/api/admin/session", { method: "DELETE", headers: { origin, cookie } });
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get("set-cookie"), /Max-Age=0/i);
    for (let i = 0; i < 5; i++) {
      assert.equal((await call("/api/admin/session", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ password: "wrong" }) })).status, 401);
    }
    assert.equal((await call("/api/admin/session", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ password }) })).status, 429);
  } finally {
    await stop();
    await rm(dataDir, { recursive: true, force: true });
  }
});
