import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import express from "express";
import {
  createPage,
  deletePage,
  getPageById,
  getPageBySlug,
  listPages,
  updatePage,
} from "./lib/store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-me";
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_COOKIE = "html_paste_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const passwordHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
const app = express();

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

function signSession(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function readSession(token) {
  if (!token || !token.includes(".")) {
    return null;
  }
  const [body, sig] = token.split(".", 2);
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  if (!payload.exp || Date.now() > payload.exp) {
    return null;
  }
  return payload;
}

function requireAuth(req, res, next) {
  const session = readSession(req.cookies[SESSION_COOKIE]);
  if (!session?.authenticated) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/me", (req, res) => {
  const session = readSession(req.cookies[SESSION_COOKIE]);
  res.json({ authenticated: Boolean(session?.authenticated) });
});

app.post("/api/auth/login", (req, res) => {
  const password = String(req.body?.password || "");
  if (!bcrypt.compareSync(password, passwordHash)) {
    return res.status(401).json({ error: "Invalid password" });
  }
  const token = signSession({
    authenticated: true,
    exp: Date.now() + SESSION_TTL_MS,
  });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
  });
  res.json({ ok: true });
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie(SESSION_COOKIE);
  res.json({ ok: true });
});

app.get("/api/pages", requireAuth, (_req, res) => {
  res.json({ pages: listPages(DATA_DIR) });
});

app.get("/api/pages/:id", requireAuth, (req, res) => {
  const page = getPageById(req.params.id, DATA_DIR);
  if (!page) {
    return res.status(404).json({ error: "Not found" });
  }
  res.json({ page });
});

app.post("/api/pages", requireAuth, (req, res) => {
  try {
    const page = createPage(
      {
        title: req.body?.title,
        html: req.body?.html,
        slug: req.body?.slug,
      },
      DATA_DIR,
    );
    res.status(201).json({ page });
  } catch (error) {
    if (error.code === "SLUG_EXISTS") {
      return res.status(409).json({ error: "Slug already exists" });
    }
    throw error;
  }
});

app.put("/api/pages/:id", requireAuth, (req, res) => {
  try {
    const page = updatePage(
      req.params.id,
      {
        title: req.body?.title,
        html: req.body?.html,
        slug: req.body?.slug,
      },
      DATA_DIR,
    );
    if (!page) {
      return res.status(404).json({ error: "Not found" });
    }
    res.json({ page });
  } catch (error) {
    if (error.code === "SLUG_EXISTS") {
      return res.status(409).json({ error: "Slug already exists" });
    }
    throw error;
  }
});

app.delete("/api/pages/:id", requireAuth, (req, res) => {
  const ok = deletePage(req.params.id, DATA_DIR);
  if (!ok) {
    return res.status(404).json({ error: "Not found" });
  }
  res.json({ ok: true });
});

app.get("/p/:slug", (req, res) => {
  const page = getPageBySlug(req.params.slug, DATA_DIR);
  if (!page) {
    return res.status(404).send("Page not found");
  }
  res.type("html").send(page.html);
});

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

fs.mkdirSync(DATA_DIR, { recursive: true });

app.listen(PORT, "127.0.0.1", () => {
  console.log(`html-paste listening on http://127.0.0.1:${PORT}`);
});
