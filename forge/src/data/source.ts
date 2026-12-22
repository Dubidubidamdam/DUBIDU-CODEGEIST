// Where child data comes from.
//
// • Live mode  — DUBIDU_API_URL + DUBIDU_API_KEY are set (forge variables set --encrypt):
//                data is read from the Dubidu backend (Express + Prisma + PostgreSQL) through
//                GET /api/forge/* with the X-Forge-Key header.
// • Demo mode  — no variables set (default for judges): a built-in, fictional English dataset
//                (engine/demo.ts) is used, so the app works right after installation.
//
// Either way the snapshot goes through the same deterministic engine.

import api from "@forge/api";

import type { ChildSnapshot, ChildSummary, TeacherCandidate } from "../engine/engine";
import { summarizeChild } from "../engine/engine";
import { DEMO_TEACHERS, demoChild, demoChildren } from "../engine/demo";
import { normalizeRef } from "../services/atlassian";

export class ChildNotFoundError extends Error {
  constructor(public ref: string) {
    super(`No Dubidu child found for reference "${ref}".`);
  }
}

const baseUrl = () => (process.env.DUBIDU_API_URL ?? "").replace(/\/+$/, "");
const apiKey = () => process.env.DUBIDU_API_KEY ?? "";

export function dataMode(): "live" | "demo" {
  return baseUrl() && apiKey() ? "live" : "demo";
}

async function backend<T>(path: string): Promise<T> {
  const res = await api.fetch(`${baseUrl()}/api/forge${path}`, {
    headers: { "X-Forge-Key": apiKey(), Accept: "application/json" },
  });
  if (res.status === 404) throw new ChildNotFoundError(decodeURIComponent(path.split("/")[2] ?? ""));
  if (!res.ok) throw new Error(`Dubidu backend responded ${res.status} for ${path}`);
  return (await res.json()) as T;
}

export async function listChildren(): Promise<ChildSummary[]> {
  if (dataMode() === "live") {
    const body = await backend<{ children: ChildSummary[] }>("/children");
    return body.children;
  }
  return demoChildren().map(summarizeChild);
}

export async function getSnapshot(ref: string): Promise<ChildSnapshot> {
  const key = normalizeRef(ref);
  if (dataMode() === "live") {
    const body = await backend<{ child: ChildSnapshot }>(`/children/${encodeURIComponent(key)}/snapshot`);
    return body.child;
  }
  const child = demoChild(key);
  if (!child) throw new ChildNotFoundError(key);
  return child;
}

export async function getTeacherCandidates(): Promise<TeacherCandidate[]> {
  if (dataMode() === "live") {
    const body = await backend<{ teachers: TeacherCandidate[] }>("/teachers");
    return body.teachers;
  }
  return DEMO_TEACHERS;
}
