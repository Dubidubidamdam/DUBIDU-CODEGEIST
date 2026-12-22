// Codegeist 2026 — tests for the shared engine (no database needed).
// Run: npm run test:forge
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildObservationReport, buildWrap, computeProgress, findMatchingTeachers, sessionNotes } from "../src/lib/engine/engine.js";
import { DEMO_TEACHERS, demoChild, demoChildren } from "../src/lib/engine/demo.js";

const elisya = demoChild("DBD-12")!;
const nadia = demoChild("DBD-21")!;

describe("demo data", () => {
  it("is deterministic and fictional", () => {
    assert.equal(demoChildren().length, 3);
    assert.equal(elisya.sessions.length, 42);
    assert.deepEqual(demoChild("dbd-12")!.sessions[5]!.scores, elisya.sessions[5]!.scores);
    for (const c of demoChildren()) assert.ok(!JSON.stringify(c).match(/@|\+62|\d{4}-\d{4}/), "no contact details");
  });
});

describe("computeProgress", () => {
  it("anchors the period to the last session and cites sources", () => {
    const p = computeProgress(elisya, 30, new Date("2027-02-01T00:00:00Z"));
    assert.equal(p.period.anchoredToLastSession, true);
    assert.ok(p.sessionCount >= 3);
    assert.equal(p.sources.length, p.sessionCount);
    assert.ok(p.aspects.every((a) => a.series.length <= 8));
    assert.equal(p.attention.flagged, true);
    assert.ok(p.attention.items.length > 0);
  });
  it("never returns an empty window", () => {
    const p = computeProgress(elisya, 1, new Date("2027-06-01T00:00:00Z"));
    assert.ok(p.sessionCount > 0);
  });
});

describe("sessionNotes", () => {
  it("returns newest first and de-duplicated home tips", () => {
    const n = sessionNotes(elisya, 4);
    assert.equal(n.notes.length, 4);
    assert.ok(n.notes[0]!.date >= n.notes[1]!.date);
    assert.equal(new Set(n.homeTips).size, n.homeTips.length);
  });
});

describe("findMatchingTeachers", () => {
  it("returns 3 verified teachers, excludes the current one and explains why", () => {
    const m = findMatchingTeachers(elisya, DEMO_TEACHERS);
    assert.equal(m.matches.length, 3);
    assert.ok(m.matches.every((t) => t.name !== elisya.activeTeacher));
    assert.ok(!m.matches.some((t) => t.name.startsWith("Kevin")), "unverified teacher excluded");
    assert.ok(m.matches.every((t) => t.whyAGoodFit.length > 0));
    assert.ok(m.matches[0]!.score >= m.matches[1]!.score);
  });
});

describe("buildWrap", () => {
  it("computes the year deterministically", () => {
    const a = buildWrap(elisya, 2026);
    const b = buildWrap(elisya, 2026);
    assert.deepEqual(a.stats, b.stats);
    assert.equal(a.compact, false);
    assert.equal(a.stats.sessions, 42);
    assert.ok(a.mostImproved && a.mostImproved.delta > 0);
    assert.equal(a.bestMoments.length, 3);
    assert.deepEqual(
      a.cards.map((c) => c.id),
      ["intro", "numbers", "skill", "moments", "mood", "themes", "team", "next", "outro"],
    );
  });
  it("uses only real achievements when an agent picks highlights", () => {
    const pool = buildWrap(elisya, 2026).achievementPool;
    const w = buildWrap(elisya, 2026, { highlights: [String(pool[0]!.session), "made-up moment"] });
    assert.equal(w.bestMoments.length, 1);
    assert.equal(w.bestMoments[0]!.session, pool[0]!.session);
  });
  it("shows a compact version with fewer than 4 sessions", () => {
    const w = buildWrap(nadia, 2026);
    assert.equal(w.compact, true);
    assert.ok(!w.cards.some((c) => c.id === "skill" || c.id === "themes"));
    assert.ok(w.cards.length >= 5);
  });
});

describe("buildObservationReport", () => {
  it("includes findings, recommendations, sources and a no-diagnosis disclaimer", () => {
    const r = buildObservationReport(elisya, { psychologistNotes: "  Calmer in small groups. " });
    assert.equal(r.psychologistNotes, "Calmer in small groups.");
    assert.ok(r.findings.length >= 5);
    assert.ok(r.sources.length > 0);
    assert.ok(r.recommendations.some((x) => /not a medical diagnosis/i.test(x)));
    assert.ok(!JSON.stringify(r).includes("Elisya"), "observation report uses initials, not the nickname");
  });
});

describe("/api/forge auth (no database needed)", () => {
  it("is protected by X-Forge-Key, not by the user JWT", async () => {
    process.env.DATABASE_URL ??= "postgresql://unused@localhost:5432/unused";
    process.env.JWT_SECRET ??= "test-secret";
    process.env.FORGE_API_KEY = "forge-test-key";
    const { createApp } = await import("../src/app.js");
    const server = createApp().listen(0);
    await new Promise((r) => server.once("listening", r));
    const { port } = server.address() as import("node:net").AddressInfo;
    try {
      const noKey = await fetch(`http://127.0.0.1:${port}/api/forge/children`);
      assert.equal(noKey.status, 401);
      assert.match(((await noKey.json()) as { error: string }).error, /X-Forge-Key/);
      const wrongKey = await fetch(`http://127.0.0.1:${port}/api/forge/teachers`, { headers: { "X-Forge-Key": "nope" } });
      assert.equal(wrongKey.status, 401);
    } finally {
      server.close();
    }
  });
});
