import fs from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";

const DEFAULT_DATA_DIR = path.resolve("data");

function pagesPath(dataDir) {
  return path.join(dataDir, "pages.json");
}

function ensureStore(dataDir = DEFAULT_DATA_DIR) {
  fs.mkdirSync(dataDir, { recursive: true });
  const file = pagesPath(dataDir);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, "[]\n", "utf8");
  }
  return file;
}

function readPages(dataDir = DEFAULT_DATA_DIR) {
  const file = ensureStore(dataDir);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writePages(pages, dataDir = DEFAULT_DATA_DIR) {
  const file = ensureStore(dataDir);
  fs.writeFileSync(file, JSON.stringify(pages, null, 2) + "\n", "utf8");
}

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function listPages(dataDir) {
  return readPages(dataDir)
    .slice()
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export function getPageBySlug(slug, dataDir) {
  return readPages(dataDir).find((page) => page.slug === slug) ?? null;
}

export function getPageById(id, dataDir) {
  return readPages(dataDir).find((page) => page.id === id) ?? null;
}

export function createPage({ title, html, slug }, dataDir) {
  const pages = readPages(dataDir);
  const now = new Date().toISOString();
  const requested = slugify(slug);
  const finalSlug = requested || nanoid(10);
  if (pages.some((page) => page.slug === finalSlug)) {
    const error = new Error("Slug already exists");
    error.code = "SLUG_EXISTS";
    throw error;
  }
  const page = {
    id: nanoid(12),
    title: String(title || "Untitled").trim() || "Untitled",
    slug: finalSlug,
    html: String(html || ""),
    createdAt: now,
    updatedAt: now,
  };
  pages.push(page);
  writePages(pages, dataDir);
  return page;
}

export function updatePage(id, { title, html, slug }, dataDir) {
  const pages = readPages(dataDir);
  const index = pages.findIndex((page) => page.id === id);
  if (index === -1) {
    return null;
  }
  const current = pages[index];
  const requested = slug ? slugify(slug) : current.slug;
  if (requested !== current.slug && pages.some((page) => page.slug === requested)) {
    const error = new Error("Slug already exists");
    error.code = "SLUG_EXISTS";
    throw error;
  }
  const updated = {
    ...current,
    title: title !== undefined ? String(title).trim() || "Untitled" : current.title,
    html: html !== undefined ? String(html) : current.html,
    slug: requested,
    updatedAt: new Date().toISOString(),
  };
  pages[index] = updated;
  writePages(pages, dataDir);
  return updated;
}

export function deletePage(id, dataDir) {
  const pages = readPages(dataDir);
  const next = pages.filter((page) => page.id !== id);
  if (next.length === pages.length) {
    return false;
  }
  writePages(next, dataDir);
  return true;
}
