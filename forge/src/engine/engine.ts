// Dubidu Case Context — deterministic engine.
//
// One source of truth for every number shown in Jira, Confluence, Rovo and MCP.
// Pure TypeScript, no imports: the same file is copied into forge/src/engine and
// backend/src/lib/engine (run `npm run sync:engine` at the repo root after editing).
//
// Rule from the PRD: numbers are computed here, never by an LLM. Language models
// (Rovo) only write short narrative on top of these results.

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Mood = "HAPPY" | "CALM" | "OKAY" | "FUSSY" | "SAD";

export const MOODS: Mood[] = ["HAPPY", "CALM", "OKAY", "FUSSY", "SAD"];
export const MOOD_LABEL: Record<Mood, string> = {
  HAPPY: "Happy",
  CALM: "Calm",
  OKAY: "Okay",
  FUSSY: "Fussy",
  SAD: "Sad",
};
export const MOOD_EMOJI: Record<Mood, string> = { HAPPY: "😄", CALM: "😌", OKAY: "🙂", FUSSY: "😣", SAD: "😢" };

/** Skill keys used by Dubidu smart matching (same as backend Skill enum, lower-case). */
export type SkillKey = "speech" | "communication" | "adhd" | "sensory" | "social" | "autism" | "academic";
export const SKILL_LABEL: Record<SkillKey, string> = {
  speech: "Speech delay",
  communication: "Communication",
  adhd: "ADHD & focus",
  sensory: "Sensory regulation",
  social: "Social interaction",
  autism: "Autism support",
  academic: "Academic skills",
};

export interface SessionRecord {
  /** Session number within the engagement (1, 2, 3 …) */
  number: number;
  /** ISO date-time of the session start */
  date: string;
  durationMin: number;
  /** Teacher display name, e.g. "Nielsen Dave, S.Pd" */
  teacher: string;
  /** Aspect → score on a 1–5 scale */
  scores: Record<string, number>;
  dailyNote: string;
  achievement?: string | null;
  homeTip?: string | null;
  sensoryNote?: string | null;
  improved: string[];
  attention: string[];
  needsAttention: boolean;
}

export interface MoodRecord {
  date: string; // YYYY-MM-DD
  mood: Mood;
}

export interface ReviewRecord {
  rating: number; // 1–5
  comment: string;
  /** Who wrote it, anonymised ("Parent") */
  author: string;
  /** Teacher the review is about */
  about: string;
  date: string;
}

export interface TeamMember {
  name: string;
  role: "Shadow teacher" | "Psychologist" | "Inclusion coordinator";
}

/** Anonymised view of one child. Never contains full name, contact, address or medical files. */
export interface ChildSnapshot {
  ref: string; // "DBD-12"
  initials: string; // "E.E."
  /** Nickname only (fictional in demo data), used in the parent-facing Wrap intro */
  nickname: string;
  schoolLevel: string; // "Elementary · Grade 2"
  primaryNeeds: string[];
  skillsNeeded: SkillKey[];
  city: string | null;
  ageYears: number | null;
  activeTeacher: string | null;
  phase: string | null;
  team: TeamMember[];
  /** Target score per aspect (default 4.0) */
  targets?: Record<string, number>;
  sessions: SessionRecord[];
  moods: MoodRecord[];
  reviews: ReviewRecord[];
}

export interface TeacherCandidate {
  id: string;
  name: string;
  headline: string;
  city: string | null;
  verified: boolean;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  childAgeMin: number | null;
  childAgeMax: number | null;
  /** 0–100 per skill */
  skills: Partial<Record<SkillKey, number>>;
  availability: string | null;
}

export interface ChildSummary {
  ref: string;
  initials: string;
  nickname: string;
  schoolLevel: string;
  primaryNeeds: string[];
  activeTeacher: string | null;
  phase: string | null;
  sessionCount: number;
  lastSessionDate: string | null;
  needsAttention: boolean;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DAY = 86_400_000;
const DEFAULT_TARGET = 4;

export const round1 = (n: number) => Math.round(n * 10) / 10;
export const round2 = (n: number) => Math.round(n * 100) / 100;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const dateOnly = (iso: string) => iso.slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthName = (m: number) => MONTHS[m] ?? "";

export function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function sortedSessions(s: ChildSnapshot) {
  return [...s.sessions].sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number);
}

export function aspectsOf(s: ChildSnapshot): string[] {
  const set = new Set<string>();
  for (const sess of s.sessions) for (const k of Object.keys(sess.scores)) set.add(k);
  return [...set];
}

function targetOf(s: ChildSnapshot, aspect: string) {
  return s.targets?.[aspect] ?? DEFAULT_TARGET;
}

export function summarizeChild(s: ChildSnapshot): ChildSummary {
  const sessions = sortedSessions(s);
  const last = sessions.at(-1);
  return {
    ref: s.ref,
    initials: s.initials,
    nickname: s.nickname,
    schoolLevel: s.schoolLevel,
    primaryNeeds: s.primaryNeeds,
    activeTeacher: s.activeTeacher,
    phase: s.phase,
    sessionCount: sessions.length,
    lastSessionDate: last ? dateOnly(last.date) : null,
    needsAttention: last?.needsAttention ?? false,
  };
}

// ---------------------------------------------------------------------------
// get-child-progress
// ---------------------------------------------------------------------------

export type Trend = "up" | "down" | "flat";

export interface AspectProgress {
  aspect: string;
  latest: number;
  average: number;
  /** Average of the first half of the period vs. the second half */
  change: number;
  trend: Trend;
  target: number;
  belowTarget: boolean;
  /** Last up-to-8 sessions, oldest first (for the trend chart) */
  series: { session: number; date: string; value: number }[];
}

export interface ProgressResult {
  childRef: string;
  initials: string;
  schoolLevel: string;
  primaryNeeds: string[];
  activeTeacher: string | null;
  phase: string | null;
  period: { days: number; from: string; to: string; anchoredToLastSession: boolean };
  sessionCount: number;
  totalSessionsAllTime: number;
  overallAverage: number;
  aspects: AspectProgress[];
  strongest: string | null;
  weakest: string | null;
  attention: { flagged: boolean; items: string[]; session: number | null; date: string | null };
  sources: { session: number; date: string; teacher: string }[];
  summary: string;
}

/**
 * Progress over a period that ends at the latest session (or `now`, whichever is earlier).
 * Anchoring to the last session keeps the demo meaningful whenever judges open it.
 */
export function computeProgress(s: ChildSnapshot, periodDays = 30, now = new Date()): ProgressResult {
  const all = sortedSessions(s);
  const days = Math.max(1, Math.min(366, Math.round(periodDays || 30)));
  const last = all.at(-1);
  const end = last ? Math.min(now.getTime(), new Date(last.date).getTime() + DAY) : now.getTime();
  const anchored = !!last && end < now.getTime();
  const start = end - days * DAY;
  let window = all.filter((x) => {
    const t = new Date(x.date).getTime();
    return t >= start && t <= end;
  });
  // Very short windows with no sessions fall back to the last 4 sessions so answers are never empty.
  if (window.length === 0) window = all.slice(-4);

  const aspects: AspectProgress[] = aspectsOf(s).map((aspect) => {
    const values = window.filter((x) => aspect in x.scores).map((x) => x.scores[aspect]!);
    const half = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, Math.max(1, half));
    const secondHalf = values.slice(Math.max(1, half));
    const change = values.length >= 2 ? round2(avg(secondHalf) - avg(firstHalf)) : 0;
    const trend: Trend = change >= 0.15 ? "up" : change <= -0.15 ? "down" : "flat";
    const latest = values.at(-1) ?? 0;
    const target = targetOf(s, aspect);
    const series = all
      .filter((x) => aspect in x.scores)
      .slice(-8)
      .map((x) => ({ session: x.number, date: dateOnly(x.date), value: x.scores[aspect]! }));
    return {
      aspect,
      latest,
      average: round2(avg(values)),
      change,
      trend,
      target,
      belowTarget: avg(values) < target,
      series,
    };
  });

  const byAvg = [...aspects].sort((a, b) => b.average - a.average);
  const lastInWindow = window.at(-1) ?? null;
  const attentionItems = lastInWindow ? [...lastInWindow.attention] : [];
  for (const a of aspects) if (a.trend === "down") attentionItems.push(`${a.aspect} is trending down (${a.change})`);

  const overall = round2(avg(aspects.map((a) => a.average)));
  const ups = aspects.filter((a) => a.trend === "up").map((a) => a.aspect);
  const downs = aspects.filter((a) => a.trend === "down").map((a) => a.aspect);
  const summary =
    window.length === 0
      ? `No sessions recorded yet for ${s.ref}.`
      : `${window.length} session(s) between ${formatDate(new Date(start).toISOString())} and ${formatDate(new Date(end - 1).toISOString())}. ` +
        `Overall average ${overall}/5.` +
        (ups.length ? ` Improving: ${ups.join(", ")}.` : "") +
        (downs.length ? ` Declining: ${downs.join(", ")}.` : "") +
        (byAvg[0] ? ` Strongest: ${byAvg[0].aspect} (${byAvg[0].average}).` : "") +
        (byAvg.at(-1) ? ` Needs most support: ${byAvg.at(-1)!.aspect} (${byAvg.at(-1)!.average}).` : "");

  return {
    childRef: s.ref,
    initials: s.initials,
    schoolLevel: s.schoolLevel,
    primaryNeeds: s.primaryNeeds,
    activeTeacher: s.activeTeacher,
    phase: s.phase,
    period: {
      days,
      from: dateOnly(new Date(start).toISOString()),
      to: dateOnly(new Date(end - 1).toISOString()),
      anchoredToLastSession: anchored,
    },
    sessionCount: window.length,
    totalSessionsAllTime: all.length,
    overallAverage: overall,
    aspects,
    strongest: byAvg[0]?.aspect ?? null,
    weakest: byAvg.at(-1)?.aspect ?? null,
    attention: {
      flagged: (lastInWindow?.needsAttention ?? false) || downs.length > 0,
      items: [...new Set(attentionItems)],
      session: lastInWindow?.number ?? null,
      date: lastInWindow ? dateOnly(lastInWindow.date) : null,
    },
    sources: window.map((x) => ({ session: x.number, date: dateOnly(x.date), teacher: x.teacher })),
    summary,
  };
}

// ---------------------------------------------------------------------------
// get-session-notes
// ---------------------------------------------------------------------------

export interface SessionNote {
  session: number;
  date: string;
  teacher: string;
  dailyNote: string;
  achievement: string | null;
  homeTip: string | null;
  sensoryNote: string | null;
  improved: string[];
  attention: string[];
  needsAttention: boolean;
  averageScore: number;
}

export function sessionNotes(s: ChildSnapshot, limit = 5): { childRef: string; notes: SessionNote[]; homeTips: string[] } {
  const n = Math.max(1, Math.min(20, Math.round(limit || 5)));
  const notes = sortedSessions(s)
    .slice(-n)
    .reverse()
    .map((x) => ({
      session: x.number,
      date: dateOnly(x.date),
      teacher: x.teacher,
      dailyNote: x.dailyNote,
      achievement: x.achievement ?? null,
      homeTip: x.homeTip ?? null,
      sensoryNote: x.sensoryNote ?? null,
      improved: x.improved,
      attention: x.attention,
      needsAttention: x.needsAttention,
      averageScore: round2(avg(Object.values(x.scores))),
    }));
  const homeTips = [...new Set(notes.map((x) => x.homeTip).filter((t): t is string => !!t))];
  return { childRef: s.ref, notes, homeTips };
}

// ---------------------------------------------------------------------------
// find-matching-teachers (port of backend lib/matching.ts, profile-based, no swipe)
//   75% skill fit  → teacher level (0–100) on the skills the child needs,
//                    weighted ×1.5 for skills linked to the child's weakest aspects
//   15% rating     → rating/5 × 100 (new teachers without reviews = 70)
//   10% location   → same city 100, otherwise 45
// ---------------------------------------------------------------------------

/** Which teacher skill supports which report-card aspect. */
export const ASPECT_SKILL: Record<string, SkillKey[]> = {
  Focus: ["adhd", "academic"],
  "Emotional regulation": ["sensory", "adhd"],
  Communication: ["communication", "speech"],
  "Social interaction": ["social", "autism"],
  Independence: ["autism", "academic"],
  "Sensory regulation": ["sensory"],
};

export interface TeacherMatch {
  teacherId: string;
  name: string;
  headline: string;
  city: string | null;
  score: number;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  availability: string | null;
  whyAGoodFit: string[];
  caution: string | null;
}

export function matchScore(s: ChildSnapshot, t: TeacherCandidate, weakAspects: string[], city?: string | null) {
  const boosted = new Set(weakAspects.flatMap((a) => ASPECT_SKILL[a] ?? []));
  const needed = s.skillsNeeded.length ? s.skillsNeeded : (Object.keys(SKILL_LABEL) as SkillKey[]);
  let weight = 0;
  let total = 0;
  for (const k of needed) {
    const w = boosted.has(k) ? 1.5 : 1;
    weight += w;
    total += (t.skills[k] ?? 0) * w;
  }
  const need = weight ? total / weight : 50;
  const rating = t.reviewCount > 0 ? (t.rating / 5) * 100 : 70;
  const wanted = (city ?? s.city ?? "").toLowerCase();
  const location = wanted && t.city?.toLowerCase() === wanted ? 100 : 45;
  return Math.min(99, Math.round(need * 0.75 + rating * 0.15 + location * 0.1));
}

export function findMatchingTeachers(
  s: ChildSnapshot,
  candidates: TeacherCandidate[],
  opts: { city?: string | null; limit?: number; excludeCurrent?: boolean } = {},
): { childRef: string; city: string | null; weakAspects: string[]; matches: TeacherMatch[]; method: string } {
  const progress = computeProgress(s, 60);
  const weakAspects = [...progress.aspects]
    .sort((a, b) => a.average - b.average)
    .slice(0, 2)
    .map((a) => a.aspect);
  const city = opts.city?.trim() || s.city;
  const current = (s.activeTeacher ?? "").toLowerCase();
  const pool = candidates.filter((t) => t.verified && !(opts.excludeCurrent !== false && current && t.name.toLowerCase() === current));

  const ranked = pool
    .map((t) => {
      const score = matchScore(s, t, weakAspects, city);
      const why: string[] = [];
      const needed = s.skillsNeeded.length ? s.skillsNeeded : (Object.keys(SKILL_LABEL) as SkillKey[]);
      const best = [...needed].sort((a, b) => (t.skills[b] ?? 0) - (t.skills[a] ?? 0))[0];
      if (best && (t.skills[best] ?? 0) >= 75) why.push(`Strong in ${SKILL_LABEL[best]} (${t.skills[best]}/100), one of this child's core needs`);
      for (const a of weakAspects) {
        const k = (ASPECT_SKILL[a] ?? []).find((x) => (t.skills[x] ?? 0) >= 80);
        if (k) {
          why.push(`Can support ${a}, currently the child's lowest aspect`);
          break;
        }
      }
      if (t.reviewCount > 0) why.push(`Rated ${t.rating.toFixed(1)}/5 from ${t.reviewCount} parent reviews`);
      if (city && t.city?.toLowerCase() === city.toLowerCase()) why.push(`Based in ${t.city}, same city as the child`);
      if (s.ageYears != null && t.childAgeMin != null && t.childAgeMax != null && s.ageYears >= t.childAgeMin && s.ageYears <= t.childAgeMax)
        why.push(`Experienced with children aged ${t.childAgeMin}–${t.childAgeMax} (${t.experienceYears} yrs)`);
      const caution =
        city && t.city && t.city.toLowerCase() !== city.toLowerCase()
          ? `Lives in ${t.city}; confirm travel to ${city} sessions.`
          : t.reviewCount === 0
            ? "New on Dubidu — no parent reviews yet."
            : null;
      return {
        teacherId: t.id,
        name: t.name,
        headline: t.headline,
        city: t.city,
        score,
        rating: t.rating,
        reviewCount: t.reviewCount,
        experienceYears: t.experienceYears,
        availability: t.availability,
        whyAGoodFit: why.slice(0, 3),
        caution,
      };
    })
    .sort((a, b) => b.score - a.score || b.rating - a.rating || a.name.localeCompare(b.name));

  return {
    childRef: s.ref,
    city: city ?? null,
    weakAspects,
    matches: ranked.slice(0, Math.max(1, Math.min(10, opts.limit ?? 3))),
    method: "Dubidu smart matching: 75% skill fit (weighted to weakest aspects) · 15% rating · 10% location. Verified teachers only.",
  };
}

// ---------------------------------------------------------------------------
// Dubidu Wrap — year in review
// ---------------------------------------------------------------------------

export interface WrapCard {
  id: "intro" | "numbers" | "skill" | "moments" | "mood" | "themes" | "team" | "next" | "outro";
  title: string;
  narrative: string;
  data: Record<string, unknown>;
}

export interface WrapResult {
  childRef: string;
  year: number;
  compact: boolean;
  stats: {
    sessions: number;
    hours: number;
    moodDays: number;
    firstSession: string | null;
    lastSession: string | null;
  };
  mostImproved: { aspect: string; from: number; to: number; delta: number; monthly: { month: string; value: number }[] } | null;
  aspectDeltas: { aspect: string; from: number; to: number; delta: number }[];
  bestMoments: { session: number; date: string; text: string }[];
  /** All achievements of the year, so an agent can pick different best moments */
  achievementPool: { session: number; date: string; text: string; averageScore: number }[];
  mood: { distribution: { mood: Mood; label: string; count: number; percent: number }[]; bestMonth: string | null; positivePercent: number };
  themes: { theme: string; count: number }[];
  team: { name: string; role: string; sessions?: number }[];
  parentQuote: { text: string; rating: number; about: string } | null;
  nextFocus: { aspect: string; current: number; target: number; recommendation: string }[];
  cards: WrapCard[];
}

const FOCUS_TIPS: Record<string, string> = {
  Focus: "Short, timed work blocks (5–10 min) with a visual timer, then a movement break.",
  "Emotional regulation": "Practise a calm-down routine (breathing, quiet corner) before loud or busy moments.",
  Communication: "Model full sentences and wait 5 seconds before helping, so the child can start the exchange.",
  "Social interaction": "Plan one structured play activity with a peer each week, guided by the teacher.",
  Independence: "Use a picture checklist for daily routines and fade prompts step by step.",
  "Sensory regulation": "Plan regular sensory breaks and offer headphones or a quiet corner before overload.",
};

export function buildWrap(s: ChildSnapshot, year?: number, opts: { highlights?: string[] } = {}): WrapResult {
  const all = sortedSessions(s);
  const y = year ?? (all.at(-1) ? new Date(all.at(-1)!.date).getUTCFullYear() : new Date().getUTCFullYear());
  const sessions = all.filter((x) => new Date(x.date).getUTCFullYear() === y);
  const moods = s.moods.filter((m) => m.date.startsWith(String(y)));
  const compact = sessions.length < 4;

  const hours = round1(sessions.reduce((sum, x) => sum + x.durationMin, 0) / 60);
  const moodDays = new Set(moods.map((m) => m.date)).size;

  // aspect deltas: avg of first 3 sessions vs. last 3 sessions of the year
  const k = Math.min(3, Math.max(1, Math.floor(sessions.length / 2)));
  const aspectDeltas = aspectsOf(s)
    .map((aspect) => {
      const vals = sessions.filter((x) => aspect in x.scores).map((x) => x.scores[aspect]!);
      if (vals.length < 2) return null;
      const from = round2(avg(vals.slice(0, k)));
      const to = round2(avg(vals.slice(-k)));
      return { aspect, from, to, delta: round2(to - from) };
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => b.delta - a.delta);

  const top = aspectDeltas[0];
  const mostImproved = top
    ? {
        ...top,
        monthly: MONTHS.map((m, i) => {
          const vals = sessions.filter((x) => new Date(x.date).getUTCMonth() === i && top.aspect in x.scores).map((x) => x.scores[top.aspect]!);
          return vals.length ? { month: m, value: round2(avg(vals)) } : null;
        }).filter((x): x is { month: string; value: number } => !!x),
      }
    : null;

  const achievementPool = sessions
    .filter((x) => x.achievement)
    .map((x) => ({ session: x.number, date: dateOnly(x.date), text: x.achievement!, averageScore: round2(avg(Object.values(x.scores))) }));
  // default pick: highest-scoring sessions, spread across the year (one per quarter when possible)
  const picked: typeof achievementPool = [];
  const byScore = [...achievementPool].sort((a, b) => b.averageScore - a.averageScore || b.session - a.session);
  const quarter = (d: string) => Math.floor(Number(d.slice(5, 7)) / 4);
  for (const a of byScore) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => quarter(p.date) === quarter(a.date) || p.text === a.text)) picked.push(a);
  }
  for (const a of byScore) {
    if (picked.length >= 3) break;
    if (!picked.includes(a) && !picked.some((p) => p.text === a.text)) picked.push(a);
  }
  let bestMoments = picked.sort((a, b) => a.date.localeCompare(b.date)).map(({ session, date, text }) => ({ session, date, text }));
  if (opts.highlights?.length) {
    // An agent may choose best moments; we keep only ones that really exist in the data.
    const chosen: typeof achievementPool = [];
    for (const raw of opts.highlights) {
      const h = raw.trim().toLowerCase();
      const asNumber = /^(?:session\s*|#|s)?(\d+)$/.exec(h)?.[1];
      const hit = asNumber ? achievementPool.find((a) => String(a.session) === asNumber) : achievementPool.find((a) => a.text.toLowerCase() === h);
      if (hit && !chosen.includes(hit)) chosen.push(hit);
    }
    if (chosen.length) bestMoments = chosen.slice(0, 3).map(({ session, date, text }) => ({ session, date, text }));
  }

  const counts = new Map<Mood, number>(MOODS.map((m) => [m, 0]));
  for (const m of moods) counts.set(m.mood, (counts.get(m.mood) ?? 0) + 1);
  const distribution = MOODS.map((m) => ({
    mood: m,
    label: MOOD_LABEL[m],
    count: counts.get(m) ?? 0,
    percent: moods.length ? Math.round(((counts.get(m) ?? 0) / moods.length) * 100) : 0,
  }));
  const positive = (m: Mood) => m === "HAPPY" || m === "CALM";
  let bestMonth: string | null = null;
  let bestShare = -1;
  for (let i = 0; i < 12; i++) {
    const inMonth = moods.filter((m) => Number(m.date.slice(5, 7)) - 1 === i);
    if (inMonth.length < 3) continue;
    const share = inMonth.filter((m) => positive(m.mood)).length / inMonth.length;
    if (share > bestShare) {
      bestShare = share;
      bestMonth = MONTHS[i]!;
    }
  }
  const positivePercent = moods.length ? Math.round((moods.filter((m) => positive(m.mood)).length / moods.length) * 100) : 0;

  const themeCount = new Map<string, number>();
  for (const x of sessions) for (const t of x.improved) themeCount.set(t, (themeCount.get(t) ?? 0) + 1);
  const themes = [...themeCount.entries()]
    .map(([theme, count]) => ({ theme, count }))
    .sort((a, b) => b.count - a.count || a.theme.localeCompare(b.theme))
    .slice(0, 5);

  const teacherSessions = new Map<string, number>();
  for (const x of sessions) teacherSessions.set(x.teacher, (teacherSessions.get(x.teacher) ?? 0) + 1);
  const team = [
    ...[...teacherSessions.entries()].map(([name, n]) => ({ name, role: "Shadow teacher", sessions: n })),
    ...s.team.filter((t) => t.role !== "Shadow teacher" || !teacherSessions.has(t.name)).map((t) => ({ name: t.name, role: t.role })),
  ];
  const quoteSrc = s.reviews
    .filter((r) => r.date.startsWith(String(y)) && r.comment)
    .sort((a, b) => b.rating - a.rating || b.comment.length - a.comment.length)[0];
  const parentQuote = quoteSrc ? { text: quoteSrc.comment, rating: quoteSrc.rating, about: quoteSrc.about } : null;

  const lastVals = (aspect: string) => {
    const vals = sessions.filter((x) => aspect in x.scores).map((x) => x.scores[aspect]!);
    return round2(avg(vals.slice(-3)));
  };
  const nextFocus = aspectsOf(s)
    .map((aspect) => ({ aspect, current: lastVals(aspect), target: targetOf(s, aspect) }))
    .filter((a) => a.current > 0)
    .sort((a, b) => a.current - a.target - (b.current - b.target))
    .filter((a, i) => a.current < a.target || i < 2)
    .slice(0, 3)
    .map((a) => ({ ...a, recommendation: FOCUS_TIPS[a.aspect] ?? `Keep practising ${a.aspect.toLowerCase()} in short daily routines.` }));

  const name = s.nickname || s.initials;
  const stats = {
    sessions: sessions.length,
    hours,
    moodDays,
    firstSession: sessions[0] ? dateOnly(sessions[0].date) : null,
    lastSession: sessions.at(-1) ? dateOnly(sessions.at(-1)!.date) : null,
  };

  const cards: WrapCard[] = [
    {
      id: "intro",
      title: `${name}'s ${y} with Dubidu`,
      narrative: compact
        ? `${name}'s Dubidu journey has just begun — here is a first look at ${y}.`
        : `What a year! Doobie looked back at every session, check-in and note from ${y}. Let's celebrate ${name}'s journey.`,
      data: { childRef: s.ref, initials: s.initials, schoolLevel: s.schoolLevel },
    },
    {
      id: "numbers",
      title: "This year in numbers",
      narrative: `${stats.sessions} sessions, ${hours} hours of one-on-one support and ${moodDays} days of mood check-ins. Every one of them counted.`,
      data: stats,
    },
  ];
  if (!compact && mostImproved) {
    cards.push({
      id: "skill",
      title: "Most improved skill",
      narrative: `${mostImproved.aspect} grew the most: from ${mostImproved.from} to ${mostImproved.to} out of 5 (+${mostImproved.delta}).`,
      data: mostImproved,
    });
  }
  if (bestMoments.length) {
    cards.push({
      id: "moments",
      title: compact ? "First wins" : "Best moments",
      narrative: bestMoments.map((m) => `${formatDate(m.date)} — ${m.text}`).join(" · "),
      data: { moments: bestMoments },
    });
  }
  if (moods.length) {
    const topMood = [...distribution].sort((a, b) => b.count - a.count)[0]!;
    cards.push({
      id: "mood",
      title: "Mood of the year",
      narrative: `${positivePercent}% of check-ins were happy or calm. Most common mood: ${topMood.label} ${MOOD_EMOJI[topMood.mood]}.${bestMonth ? ` Brightest month: ${bestMonth}.` : ""}`,
      data: { distribution, bestMonth, positivePercent },
    });
  }
  if (!compact && themes.length) {
    cards.push({
      id: "themes",
      title: "What kept showing up",
      narrative: `Teachers kept writing "${themes[0]!.theme}" — it appeared in ${themes[0]!.count} session reports.`,
      data: { themes },
    });
  }
  cards.push({
    id: "team",
    title: "The team behind the scenes",
    narrative: parentQuote
      ? `"${parentQuote.text}" — a parent, about ${parentQuote.about}`
      : `${team.map((t) => t.name).join(", ")} supported ${name} this year.`,
    data: { team, parentQuote },
  });
  if (nextFocus.length) {
    cards.push({
      id: "next",
      title: `Focus for ${y + 1}`,
      narrative: nextFocus.map((f) => `${f.aspect} (${f.current} → ${f.target})`).join(", "),
      data: { nextFocus },
    });
  }
  cards.push({
    id: "outro",
    title: "Keep going!",
    narrative: `Thank you for being part of ${name}'s journey. Share this Wrap with the family and the school team.`,
    data: {},
  });

  return {
    childRef: s.ref,
    year: y,
    compact,
    stats,
    mostImproved,
    aspectDeltas,
    bestMoments,
    achievementPool,
    mood: { distribution, bestMonth, positivePercent },
    themes,
    team,
    parentQuote,
    nextFocus,
    cards,
  };
}

// ---------------------------------------------------------------------------
// Observation report (content only; rendering lives in the Forge templates)
// ---------------------------------------------------------------------------

export interface ObservationReport {
  childRef: string;
  title: string;
  period: ProgressResult["period"];
  identity: { initials: string; schoolLevel: string; primaryNeeds: string[]; activeTeacher: string | null; phase: string | null };
  progress: ProgressResult;
  findings: string[];
  recommendations: string[];
  homeNotes: string[];
  psychologistNotes: string | null;
  sources: string[];
}

export function buildObservationReport(s: ChildSnapshot, opts: { periodDays?: number; psychologistNotes?: string | null } = {}): ObservationReport {
  const progress = computeProgress(s, opts.periodDays ?? 30);
  const notes = sessionNotes(s, 5);
  const findings: string[] = [];
  for (const a of progress.aspects) {
    const dir = a.trend === "up" ? "improving" : a.trend === "down" ? "declining" : "stable";
    findings.push(`${a.aspect}: average ${a.average}/5, latest ${a.latest}/5, ${dir} (${a.change >= 0 ? "+" : ""}${a.change}) — target ${a.target}.`);
  }
  if (progress.attention.items.length) findings.push(`Flagged in the latest report (session ${progress.attention.session}): ${progress.attention.items.join("; ")}.`);
  const recommendations = progress.aspects
    .filter((a) => a.belowTarget)
    .sort((a, b) => a.average - b.average)
    .slice(0, 3)
    .map((a) => `${a.aspect}: ${FOCUS_TIPS[a.aspect] ?? "continue structured practice."}`);
  if (!recommendations.length) recommendations.push("All aspects are at or above target — consider raising targets for the next term.");
  recommendations.push("This report is not a medical diagnosis. Discuss any clinical concerns with the assigned psychologist.");
  return {
    childRef: s.ref,
    title: `Observation report — ${s.ref} — ${progress.period.from} to ${progress.period.to}`,
    period: progress.period,
    identity: {
      initials: s.initials,
      schoolLevel: s.schoolLevel,
      primaryNeeds: s.primaryNeeds,
      activeTeacher: s.activeTeacher,
      phase: s.phase,
    },
    progress,
    findings,
    recommendations,
    homeNotes: notes.homeTips.slice(0, 4),
    psychologistNotes: opts.psychologistNotes?.trim() || null,
    sources: progress.sources.map((x) => `Session ${x.session} · ${formatDate(x.date)} · ${x.teacher}`),
  };
}
