// /api/forge/* — read-only API for the "Dubidu Case Context" Forge app (Codegeist 2026).
// Protected by X-Forge-Key (lib/forgeAuth.ts). All responses are anonymised (lib/forgeSnapshot.ts)
// and every number is computed by the shared deterministic engine (lib/engine/engine.ts).
import { Router } from "express";

import { prisma } from "../db.js";
import { buildWrap, computeProgress, findMatchingTeachers, sessionNotes, summarizeChild } from "../lib/engine/engine.js";
import { forgeLimiter, requireForgeKey } from "../lib/forgeAuth.js";
import { buildSnapshot, refOf, teacherCandidates } from "../lib/forgeSnapshot.js";
import { HttpError, param } from "../lib/http.js";

export const forgeRouter = Router();
forgeRouter.use(forgeLimiter, requireForgeKey);

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

async function snapshotOr404(ref: string) {
  const snap = await buildSnapshot(ref);
  if (!snap) throw new HttpError(404, `Child ${ref} not found`);
  return snap;
}

/** GET /api/forge/children — children that have a case reference (externalRef) */
forgeRouter.get("/children", async (_req, res) => {
  const children = await prisma.child.findMany({ where: { externalRef: { not: null } }, select: { id: true, externalRef: true }, orderBy: { externalRef: "asc" } });
  const snaps = await Promise.all(children.map((c) => buildSnapshot(refOf(c))));
  res.json({ children: snaps.filter((s) => !!s).map((s) => summarizeChild(s!)) });
});

/** GET /api/forge/children/:ref/snapshot — full anonymised snapshot (used by the Forge engine) */
forgeRouter.get("/children/:ref/snapshot", async (req, res) => {
  res.json({ child: await snapshotOr404(param(req, "ref")) });
});

/** GET /api/forge/children/:ref/progress?days=30 */
forgeRouter.get("/children/:ref/progress", async (req, res) => {
  res.json(computeProgress(await snapshotOr404(param(req, "ref")), num(req.query.days, 30)));
});

/** GET /api/forge/children/:ref/notes?limit=5 */
forgeRouter.get("/children/:ref/notes", async (req, res) => {
  res.json(sessionNotes(await snapshotOr404(param(req, "ref")), num(req.query.limit, 5)));
});

/** GET /api/forge/children/:ref/matches?city=Malang */
forgeRouter.get("/children/:ref/matches", async (req, res) => {
  const snap = await snapshotOr404(param(req, "ref"));
  res.json(findMatchingTeachers(snap, await teacherCandidates(), { city: req.query.city ? String(req.query.city) : null }));
});

/** GET /api/forge/children/:ref/wrap?year=2026 */
forgeRouter.get("/children/:ref/wrap", async (req, res) => {
  const year = req.query.year ? num(req.query.year, new Date().getFullYear()) : undefined;
  res.json(buildWrap(await snapshotOr404(param(req, "ref")), year));
});

/** GET /api/forge/teachers — verified teacher pool for smart matching */
forgeRouter.get("/teachers", async (_req, res) => {
  res.json({ teachers: await teacherCandidates() });
});
