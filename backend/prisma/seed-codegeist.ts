// ============================================================================
//  Seed Codegeist 2026 — fictional English demo data for the Forge app
//  3 children (DBD-12, DBD-07, DBD-21), ±80 sessions across 2026 with gradually
//  rising scores, mood check-ins, parent reviews and 9 shadow teachers.
//  Uses the SAME generator as the Forge demo mode (src/lib/engine/demo.ts), so the
//  live backend and the built-in demo show identical numbers.
//
//  Run:  npm run db:seed:codegeist     (idempotent: removes earlier Codegeist demo rows first)
// ============================================================================
import bcrypt from "bcryptjs";

import { prisma, type Mood, type Skill } from "../src/db.js";
import { DEMO_TEACHERS, demoChildren } from "../src/lib/engine/demo.js";

const DOMAIN = "@codegeist.demo";
const MOOD_ID: Record<string, Mood> = { HAPPY: "SENANG", CALM: "TENANG", OKAY: "BIASA", FUSSY: "REWEL", SAD: "SEDIH" };
const SKILL_ENUM: Record<string, Skill> = {
  speech: "SPEECH",
  communication: "COMMUNICATION",
  adhd: "ADHD",
  sensory: "SENSORY",
  social: "SOCIAL",
  autism: "AUTISM",
  academic: "ACADEMIC",
};
// English need labels used by the demo → category + matching skill
const NEED_META: Record<string, { category: "KOMUNIKASI" | "SOSIAL" | "AKADEMIK" | "SENSORIK" | "PERILAKU"; skill: Skill }> = {
  ADHD: { category: "PERILAKU", skill: "ADHD" },
  "Sensory regulation": { category: "SENSORIK", skill: "SENSORY" },
  "Speech delay": { category: "KOMUNIKASI", skill: "SPEECH" },
  Communication: { category: "KOMUNIKASI", skill: "COMMUNICATION" },
  "Autism support": { category: "SOSIAL", skill: "AUTISM" },
  "Social interaction": { category: "SOSIAL", skill: "SOCIAL" },
};

const nameOnly = (n: string) => n.split(",")[0]!.trim();
const titleOf = (n: string) => n.split(",")[1]?.trim() || null;
const slug = (n: string) => nameOnly(n).toLowerCase().replace(/[^a-z]+/g, ".");

async function main() {
  const passwordHash = await bcrypt.hash("codegeist-demo-2026", 10);

  // 1. clean previous run
  await prisma.child.deleteMany({ where: { externalRef: { in: demoChildren().map((c) => c.ref) } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });

  // 2. need options
  const needIds = new Map<string, string>();
  for (const [label, meta] of Object.entries(NEED_META)) {
    const n = await prisma.needOption.upsert({ where: { label }, create: { label, category: meta.category, skill: meta.skill, order: 100 }, update: {} });
    needIds.set(label, n.id);
  }

  // 3. teachers (all demo children's teachers are part of DEMO_TEACHERS)
  const teacherUserIds = new Map<string, string>();
  for (const t of DEMO_TEACHERS) {
    const user = await prisma.user.create({
      data: {
        role: "TEACHER",
        fullName: nameOnly(t.name),
        email: `${slug(t.name)}${DOMAIN}`,
        passwordHash,
        domicile: t.city ? `${t.city}, Jawa Timur` : null,
        isDemo: true,
        teacherProfile: {
          create: {
            title: titleOf(t.name),
            headline: t.headline,
            experienceYears: t.experienceYears,
            childAgeMin: t.childAgeMin,
            childAgeMax: t.childAgeMax,
            availability: t.availability,
            verificationStatus: t.verified ? "VERIFIED" : "PENDING",
            verifiedAt: t.verified ? new Date("2026-01-05") : null,
            rating: t.rating,
            reviewCount: t.reviewCount,
            pricePerSession: 150000,
            skills: {
              create: Object.entries(t.skills).map(([k, level]) => ({ skill: SKILL_ENUM[k]!, selfLevel: level!, level: level! })),
            },
          },
        },
      },
    });
    teacherUserIds.set(t.name, user.id);
  }

  // 4. children with parents, engagement, sessions, reports, moods, reviews
  for (const c of demoChildren()) {
    const parent = await prisma.user.create({
      data: { role: "PARENT", fullName: `Parent of ${c.ref}`, email: `parent.${c.ref.toLowerCase()}${DOMAIN}`, passwordHash, domicile: `${c.city}, Jawa Timur`, isDemo: true },
    });
    const level = c.schoolLevel.startsWith("Kindergarten") ? "TK" : c.schoolLevel.startsWith("Elementary") ? "SD" : "SMP";
    const child = await prisma.child.create({
      data: {
        parentId: parent.id,
        name: c.nickname,
        // fictional; dotted initials are derived from this, so keep exactly two words (no "(demo)" suffix)
        fullName: `${c.nickname} ${c.initials.split(".")[1] ?? ""}`.trim(),
        externalRef: c.ref,
        schoolLevel: level,
        grade: c.schoolLevel.split("·")[1]?.trim() ?? null,
        domicile: `${c.city}, Jawa Timur`,
        birthDate: c.ageYears ? new Date(Date.UTC(2026 - c.ageYears, 5, 1)) : null,
        diagnosis: c.primaryNeeds.join(" & "),
        needs: { create: c.primaryNeeds.filter((n) => needIds.has(n)).map((n) => ({ needOptionId: needIds.get(n)! })) },
      },
    });
    const teacherId = teacherUserIds.get(c.activeTeacher!)!;
    const engagement = await prisma.engagement.create({
      data: {
        childId: child.id,
        teacherUserId: teacherId,
        parentId: parent.id,
        status: "ACTIVE",
        ratePerSession: 150000,
        totalSessions: Math.max(48, c.sessions.length),
        frequency: "2x a week",
        location: `Inclusive school, ${c.city}`,
        phase: c.phase,
        startDate: new Date(c.sessions[0]!.date),
      },
    });
    for (const s of c.sessions) {
      const start = new Date(s.date);
      await prisma.session.create({
        data: {
          engagementId: engagement.id,
          number: s.number,
          startAt: start,
          endAt: new Date(start.getTime() + s.durationMin * 60_000),
          status: "DONE",
          report: {
            create: {
              childId: child.id,
              teacherUserId: teacherId,
              dailyNote: s.dailyNote,
              achievement: s.achievement ?? null,
              homeTip: s.homeTip ?? null,
              sensoryNote: s.sensoryNote ?? null,
              improved: s.improved,
              attention: s.attention,
              needsAttention: s.needsAttention,
              createdAt: start,
              scores: { create: Object.entries(s.scores).map(([aspect, value]) => ({ aspect, value })) },
            },
          },
        },
      });
    }
    await prisma.moodCheckin.createMany({
      data: c.moods.map((m) => ({ childId: child.id, userId: parent.id, date: new Date(`${m.date}T00:00:00Z`), mood: MOOD_ID[m.mood]!, pointsEarned: 5 })),
      skipDuplicates: true,
    });
    // one review per (parent, teacher): keep the most recent
    const review = [...c.reviews].sort((a, b) => b.date.localeCompare(a.date))[0];
    if (review) {
      await prisma.review.create({
        data: { authorId: parent.id, targetUserId: teacherId, rating: review.rating, comment: review.comment, createdAt: new Date(review.date) },
      });
    }
    console.log(`✓ ${c.ref}: ${c.sessions.length} sessions, ${c.moods.length} check-ins`);
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
