// Auth for the Forge app → backend channel (/api/forge/*).
// The Forge app sends `X-Forge-Key: <FORGE_API_KEY>`; the key is stored on the Forge side with
// `forge variables set --encrypt DUBIDU_API_KEY ...` and on Vercel as FORGE_API_KEY.
import { timingSafeEqual } from "node:crypto";

import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";

import { HttpError } from "./http.js";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function requireForgeKey(req: Request, _res: Response, next: NextFunction) {
  const expected = process.env.FORGE_API_KEY;
  if (!expected) return next(new HttpError(503, "FORGE_API_KEY belum diatur di server"));
  const got = req.header("x-forge-key") ?? "";
  if (!got || !safeEqual(got, expected)) return next(new HttpError(401, "X-Forge-Key tidak valid"));
  next();
}

/** 120 requests / minute per IP is plenty for Forge functions and blocks brute force. */
export const forgeLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false });
