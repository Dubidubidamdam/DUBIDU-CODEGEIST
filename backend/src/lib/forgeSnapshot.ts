// Builds the anonymised ChildSnapshot that the Forge app consumes.
// Only: case reference, initials, nickname, school level, needs, scores, session notes,
// moods and review text. NEVER full name, contacts, address, KTP or medical records.
import { prisma } from "../db.js";
import { ageFrom } from "./dates.js";
import type { ChildSnapshot, Mood, SkillKey, TeacherCandidate } from "./engine/engine.js";
import { childSkills, cityLabel, SKILL_KEY } from "./matching.js";

/** Report-card aspect names (Indonesian in the app) → English names used in Atlassian. */
const ASPECT_EN: Record<string, string> = {
  fokus: "Focus",
  "regulasi emosi": "Emotional regulation",
  komunikasi: "Communication",
  sosial: "Social interaction",
  "interaksi sosial": "Social interaction",
  kemandirian: "Independence",
  sensori: "Sensory regulation",
};
const aspectEn = (a: string) => ASPECT_EN[a.trim().toLowerCase()] ?? a;

const MOOD_EN: Record<string, Mood> = { SENANG: "HAPPY", TENANG: "CALM", BIASA: "OKAY", REWEL: "FUSSY", SEDIH: "SAD" };
const LEVEL_EN: Record<string, string> = { TK: "Kindergarten", SD: "Elementary", SMP: "Junior high" };

/** "Elisya Effriani" → "E.E." */
export function dottedInitials(fullName: string) {
  return (
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => `${w[0]!.toUpperCase()}.`)
      .join("") || "?"
  );
}

export const refOf = (child: { id: string; externalRef: string | null }) => child.externalRef ?? child.id;

export async function findChildByRef(ref: string) {
  return prisma.child.findFirst({
    where: { OR: [{ externalRef: ref.trim().toUpperCase() }, { id: ref.trim() }] },
    include: { needs: { include: { needOption: true } } },
  });
}

export async function buildSnapshot(ref: string): Promise<ChildSnapshot | null> {
  const child = await findChildByRef(ref);
  if (!child) return null;

  const [engagements, reports, checkins, consultations] = await Promise.all([
    prisma.engagement.findMany({
      where: { childId: child.id },
      include: { teacher: { include: { teacherProfile: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.sessionReport.findMany({
      where: { childId: child.id },
      include: { scores: true, session: true, teacher: { include: { teacherProfile: true } } },
      orderBy: { session: { startAt: "asc" } },
    }),
    prisma.moodCheckin.findMany({ where: { childId: child.id }, orderBy: { date: "asc" } }),
    // only the psychologist's name is used — never complaints or session results (medical data)
    prisma.consultation.findMany({ where: { childId: child.id }, select: { psychologist: { select: { user: { select: { fullName: true } } } } } }),
  ]);

  const teacherName = (u: { fullName: string; teacherProfile: { title: string | null } | null }) =>
    u.teacherProfile?.title ? `${u.fullName}, ${u.teacherProfile.title}` : u.fullName;
  const active = engagements.find((e) => e.status === "ACTIVE") ?? engagements[0];
  const teacherIds = [...new Set(engagements.map((e) => e.teacherUserId))];
  const reviews = await prisma.review.findMany({
    where: { targetUserId: { in: teacherIds }, authorId: child.parentId, status: "VISIBLE" },
    include: { target: { include: { teacherProfile: true } } },
  });

  const skills = childSkills({ diagnosis: child.diagnosis, needs: child.needs.map((n) => ({ needOption: { skill: n.needOption.skill } })) });

  return {
    ref: refOf(child),
    initials: dottedInitials(child.fullName),
    nickname: child.name,
    schoolLevel: [child.schoolLevel ? LEVEL_EN[child.schoolLevel] : null, child.grade].filter(Boolean).join(" · ") || "–",
    primaryNeeds: child.needs.map((n) => n.needOption.label),
    skillsNeeded: skills.map((s) => SKILL_KEY[s] as SkillKey),
    city: cityLabel(child.domicile),
    ageYears: ageFrom(child.birthDate),
    activeTeacher: active ? teacherName(active.teacher) : null,
    phase: active?.phase ?? null,
    team: [
      ...new Map(engagements.map((e) => [e.teacherUserId, { name: teacherName(e.teacher), role: "Shadow teacher" as const }])).values(),
      ...[...new Set(consultations.map((c) => c.psychologist.user.fullName))].map((name) => ({ name, role: "Psychologist" as const })),
    ],
    sessions: reports.map((r) => ({
      number: r.session.number,
      date: r.session.startAt.toISOString(),
      durationMin: Math.max(30, Math.round((r.session.endAt.getTime() - r.session.startAt.getTime()) / 60_000)),
      teacher: teacherName(r.teacher),
      scores: Object.fromEntries(r.scores.map((s) => [aspectEn(s.aspect), Math.round(s.value * 10) / 10])),
      dailyNote: r.dailyNote,
      achievement: r.achievement,
      homeTip: r.homeTip,
      sensoryNote: r.sensoryNote,
      improved: r.improved,
      attention: r.attention,
      needsAttention: r.needsAttention,
    })),
    moods: checkins.map((c) => ({ date: c.date.toISOString().slice(0, 10), mood: MOOD_EN[c.mood] ?? "OKAY" })),
    reviews: reviews
      .filter((r) => r.comment)
      .map((r) => ({ rating: r.rating, comment: r.comment!, author: "Parent", about: teacherName(r.target), date: r.createdAt.toISOString().slice(0, 10) })),
  };
}

export async function teacherCandidates(): Promise<TeacherCandidate[]> {
  const profiles = await prisma.teacherProfile.findMany({
    where: { verificationStatus: "VERIFIED", user: { isActive: true } },
    include: { user: true, skills: true },
  });
  return profiles.map((p) => ({
    id: p.id,
    name: p.title ? `${p.user.fullName}, ${p.title}` : p.user.fullName,
    headline: p.headline ?? "Shadow teacher",
    city: cityLabel(p.user.domicile),
    verified: true,
    rating: p.rating,
    reviewCount: p.reviewCount,
    experienceYears: p.experienceYears,
    childAgeMin: p.childAgeMin,
    childAgeMax: p.childAgeMax,
    skills: Object.fromEntries(p.skills.map((s) => [SKILL_KEY[s.skill], s.level])),
    availability: p.availability,
  }));
}
