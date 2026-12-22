// Fictional English demo dataset for Codegeist 2026.
//
// Deterministic (seeded PRNG) so that the Forge app's built-in demo mode, the backend seed
// (backend/prisma/seed-codegeist.ts) and the tests all see exactly the same numbers.
// Every child, teacher, psychologist and quote here is invented. No real person is described.

import type { ChildSnapshot, Mood, MoodRecord, ReviewRecord, SessionRecord, TeacherCandidate } from "./engine.js";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

export const DEMO_TEACHERS: TeacherCandidate[] = [
  { id: "t-nielsen", name: "Nielsen Dave, S.Pd", headline: "ADHD & sensory regulation specialist", city: "Malang", verified: true, rating: 4.9, reviewCount: 23, experienceYears: 6, childAgeMin: 5, childAgeMax: 12, skills: { adhd: 92, sensory: 88, academic: 75, communication: 70, social: 68, autism: 60, speech: 55 }, availability: "Mon–Fri, mornings" },
  { id: "t-laras", name: "Laras Wibowo, S.Psi", headline: "Emotional regulation & ADHD coach", city: "Malang", verified: true, rating: 4.8, reviewCount: 17, experienceYears: 5, childAgeMin: 6, childAgeMax: 14, skills: { adhd: 90, sensory: 91, social: 80, academic: 72, communication: 74, autism: 70, speech: 50 }, availability: "Mon–Thu, school hours" },
  { id: "t-fajar", name: "Fajar Nugroho, S.Pd", headline: "Focus & academic skills for inclusive classrooms", city: "Malang", verified: true, rating: 4.6, reviewCount: 12, experienceYears: 4, childAgeMin: 6, childAgeMax: 13, skills: { adhd: 84, academic: 90, sensory: 70, communication: 66, social: 64, autism: 58, speech: 45 }, availability: "Tue–Sat" },
  { id: "t-sari", name: "Sari Kusuma, S.Pd", headline: "Speech delay & early communication", city: "Surabaya", verified: true, rating: 4.9, reviewCount: 28, experienceYears: 8, childAgeMin: 4, childAgeMax: 8, skills: { speech: 95, communication: 93, social: 78, autism: 72, sensory: 60, adhd: 55, academic: 62 }, availability: "Mon–Fri" },
  { id: "t-bayu", name: "Bayu Pratama, S.Pd", headline: "Communication & social play", city: "Surabaya", verified: true, rating: 4.7, reviewCount: 14, experienceYears: 5, childAgeMin: 4, childAgeMax: 10, skills: { communication: 88, speech: 84, social: 86, autism: 75, sensory: 62, adhd: 60, academic: 58 }, availability: "Weekdays, afternoons" },
  { id: "t-wulan", name: "Wulan Sari, S.Psi", headline: "Autism support & social skills", city: "Malang", verified: true, rating: 4.8, reviewCount: 19, experienceYears: 7, childAgeMin: 7, childAgeMax: 15, skills: { autism: 94, social: 90, communication: 82, sensory: 80, adhd: 65, academic: 70, speech: 60 }, availability: "Mon–Fri" },
  { id: "t-dimas", name: "Dimas Aditya, S.Pd", headline: "Independence & daily living skills", city: "Batu", verified: true, rating: 4.5, reviewCount: 9, experienceYears: 3, childAgeMin: 6, childAgeMax: 15, skills: { autism: 82, social: 76, academic: 74, adhd: 70, sensory: 72, communication: 70, speech: 52 }, availability: "Weekends" },
  { id: "t-citra", name: "Citra Lestari, S.Pd", headline: "New teacher — early childhood (PAUD)", city: "Malang", verified: true, rating: 0, reviewCount: 0, experienceYears: 1, childAgeMin: 4, childAgeMax: 7, skills: { communication: 72, speech: 70, social: 70, sensory: 64, adhd: 60, autism: 55, academic: 60 }, availability: "Mon–Fri" },
  { id: "t-kevin", name: "Kevin Hartanto", headline: "Pending verification", city: "Malang", verified: false, rating: 0, reviewCount: 0, experienceYears: 2, childAgeMin: 5, childAgeMax: 12, skills: { adhd: 95, sensory: 95 }, availability: null },
];

interface ChildPlan {
  ref: string;
  nickname: string;
  initials: string;
  seed: number;
  schoolLevel: string;
  primaryNeeds: string[];
  skillsNeeded: ChildSnapshot["skillsNeeded"];
  city: string;
  ageYears: number;
  teacher: string;
  psychologist: string;
  coordinator: string;
  phase: string;
  /** first session date */
  start: string;
  sessions: number;
  /** aspect → [start score, end score] */
  curve: Record<string, [number, number]>;
  achievements: string[];
  improved: string[];
  attention: string[];
  tips: string[];
  notes: string[];
  reviews: { rating: number; comment: string; date: string }[];
  /** mark the latest report as "needs attention" (demo of the panel's attention list) */
  flagLast?: boolean;
}

const PLANS: ChildPlan[] = [
  {
    ref: "DBD-12",
    nickname: "Elisya",
    initials: "E.E.",
    seed: 12,
    schoolLevel: "Elementary · Grade 2",
    primaryNeeds: ["ADHD", "Sensory regulation"],
    skillsNeeded: ["adhd", "sensory"],
    city: "Malang",
    ageYears: 8,
    teacher: "Nielsen Dave, S.Pd",
    psychologist: "Dr. Rina Hartono, M.Psi",
    coordinator: "Mrs. Ayu (Inclusion coordinator)",
    phase: "Term 2 targets",
    start: "2026-01-12",
    sessions: 42,
    flagLast: true,
    curve: { Focus: [2.2, 4.3], "Emotional regulation": [2.0, 3.4], Communication: [3.0, 4.0], "Social interaction": [2.6, 3.7], Independence: [2.8, 4.1] },
    achievements: [
      "Finished a 10-minute reading task without leaving her seat",
      "Asked a classmate to share crayons using a full sentence",
      "Used the breathing card by herself when the school bell rang",
      "Packed her school bag independently with the picture checklist",
      "Waited for her turn in a group game for the first time",
      "Raised her hand and answered a question in front of the class",
      "Stayed calm during the school assembly with headphones",
      "Completed a full worksheet with only one reminder",
      "Joined a group project and presented one slide",
      "Made spontaneous eye contact while greeting the teacher",
    ],
    improved: ["Spontaneous eye contact", "Task focus", "Following 2-step instructions", "Turn taking", "Using the calm-down card"],
    attention: ["Emotional regulation (school bell)", "Transitions after break time", "Crowded canteen"],
    tips: [
      "Use a visual timer for homework: 10 minutes work, 3 minutes movement.",
      "Practise the breathing card at home before bedtime.",
      "Give one instruction at a time and ask her to repeat it.",
      "Prepare her for noisy events by previewing them the night before.",
    ],
    notes: [
      "Arrived calm. Needed two prompts to start the maths worksheet but finished it. Sensory break at 10:00 helped.",
      "Good morning routine. Covered her ears when the bell rang; used headphones and recovered in 3 minutes.",
      "Participated in group reading. Answered two questions. Became restless after break; walk outside helped.",
      "Strong focus in the first hour. Asked for help appropriately instead of leaving her seat.",
    ],
    reviews: [
      { rating: 5, comment: "Mr. Nielsen is so patient. Elisya now tells us what she learned at school every day, and the visual timer tip changed our homework time.", date: "2026-11-02" },
    ],
  },
  {
    ref: "DBD-07",
    nickname: "Raka",
    initials: "R.A.",
    seed: 7,
    schoolLevel: "Kindergarten · TK B",
    primaryNeeds: ["Speech delay", "Communication"],
    skillsNeeded: ["speech", "communication"],
    city: "Surabaya",
    ageYears: 6,
    teacher: "Sari Kusuma, S.Pd",
    psychologist: "Dr. Rina Hartono, M.Psi",
    coordinator: "Mr. Hadi (Inclusion coordinator)",
    phase: "Adaptation phase",
    start: "2026-02-02",
    sessions: 38,
    curve: { Focus: [2.6, 3.6], "Emotional regulation": [3.0, 3.9], Communication: [1.8, 3.3], "Social interaction": [2.4, 3.5], Independence: [2.9, 3.8] },
    achievements: [
      "Said 'I want water' instead of pointing",
      "Named five animals during circle time",
      "Greeted a friend by name for the first time",
      "Sang two lines of a song with the class",
      "Used two-word phrases to ask for help",
      "Told the teacher about his weekend using a picture card",
    ],
    improved: ["Two-word phrases", "Naming objects", "Greeting peers", "Joint attention"],
    attention: ["Frustration when not understood", "Short attention in circle time"],
    tips: [
      "Narrate daily activities in short sentences while playing.",
      "Wait 5 seconds before helping so Raka can try to ask first.",
      "Read one picture book together every evening and point at objects.",
    ],
    notes: [
      "Used more words today. Pointed less and tried to say 'more' and 'finish'.",
      "Frustrated during snack time when not understood; picture card resolved it.",
      "Enjoyed singing; joined the last part of the song.",
    ],
    reviews: [{ rating: 5, comment: "Raka started calling his sister by name. We cried happy tears.", date: "2026-09-14" }],
  },
  {
    ref: "DBD-21",
    nickname: "Nadia",
    initials: "N.P.",
    seed: 21,
    schoolLevel: "Elementary · Grade 5",
    primaryNeeds: ["Autism support", "Social interaction"],
    skillsNeeded: ["autism", "social"],
    city: "Malang",
    ageYears: 11,
    teacher: "Wulan Sari, S.Psi",
    psychologist: "Dr. Rina Hartono, M.Psi",
    coordinator: "Mrs. Ayu (Inclusion coordinator)",
    phase: "Onboarding",
    start: "2026-12-01",
    sessions: 3,
    curve: { Focus: [3.2, 3.4], "Emotional regulation": [2.8, 3.0], Communication: [3.0, 3.2], "Social interaction": [2.2, 2.5], Independence: [3.4, 3.5] },
    achievements: ["Joined the class line without reminders", "Shared her drawing with a classmate"],
    improved: ["Following the class routine", "Sharing interests"],
    attention: ["Group work", "Unexpected schedule changes"],
    tips: ["Show tomorrow's schedule with pictures the evening before."],
    notes: ["First week. Observing routines and building trust. Preferred to work alone but accepted help."],
    reviews: [],
  },
];

const ASPECT_ORDER = ["Focus", "Emotional regulation", "Communication", "Social interaction", "Independence"];

function buildChild(p: ChildPlan): ChildSnapshot {
  const rnd = mulberry32(p.seed * 7919);
  const start = new Date(`${p.start}T01:30:00Z`).getTime();
  const end = new Date("2026-12-18T01:30:00Z").getTime();
  const step = p.sessions > 1 ? (end - start) / (p.sessions - 1) : 0;

  const sessions: SessionRecord[] = [];
  for (let i = 0; i < p.sessions; i++) {
    const progress = p.sessions > 1 ? i / (p.sessions - 1) : 1;
    // snap to a weekday morning
    const d = new Date(start + step * i);
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
    const scores: Record<string, number> = {};
    for (const aspect of ASPECT_ORDER) {
      const [a, b] = p.curve[aspect]!;
      // gentle S-curve + noise, with a small dip mid-year (school holiday regression)
      const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const dip = progress > 0.5 && progress < 0.6 ? -0.3 : 0;
      scores[aspect] = r1(clamp(a + (b - a) * ease + dip + (rnd() - 0.5) * 0.5, 1, 5));
    }
    const weakest = Object.entries(scores).sort((x, y) => x[1] - y[1])[0]!;
    const isLast = i === p.sessions - 1;
    const needsAttention = weakest[1] < 2.6 || rnd() < 0.12 || (isLast && p.flagLast === true);
    const hasAchievement = i % Math.max(1, Math.floor(p.sessions / p.achievements.length)) === 0 || i === p.sessions - 1;
    const achIdx = Math.min(p.achievements.length - 1, Math.floor(progress * p.achievements.length));
    sessions.push({
      number: i + 1,
      date: d.toISOString(),
      durationMin: rnd() < 0.2 ? 120 : 90,
      teacher: p.teacher,
      scores,
      dailyNote: p.notes[i % p.notes.length]!,
      achievement: hasAchievement ? p.achievements[achIdx]! : null,
      homeTip: p.tips[i % p.tips.length]!,
      sensoryNote: rnd() < 0.3 ? "Needed one sensory break (quiet corner, 5 minutes)." : null,
      improved: [p.improved[Math.floor(rnd() * p.improved.length)]!, ...(rnd() < 0.4 ? [p.improved[0]!] : [])].filter((v, j, arr) => arr.indexOf(v) === j),
      attention: needsAttention ? (isLast && p.flagLast ? [p.attention[0]!, p.attention[1]!] : [p.attention[Math.floor(rnd() * p.attention.length)]!]) : [],
      needsAttention,
    });
  }

  // mood check-ins: most school days, more positive as the year goes on
  const moods: MoodRecord[] = [];
  const moodStart = new Date(`${p.start}T00:00:00Z`).getTime();
  for (let t = moodStart; t <= end; t += 86_400_000) {
    const d = new Date(t);
    if (d.getUTCDay() === 0 || rnd() < 0.35) continue;
    const progress = (t - moodStart) / Math.max(1, end - moodStart);
    const x = rnd() + progress * 0.35;
    const mood: Mood = x > 0.95 ? "HAPPY" : x > 0.6 ? "CALM" : x > 0.35 ? "OKAY" : x > 0.15 ? "FUSSY" : "SAD";
    moods.push({ date: d.toISOString().slice(0, 10), mood });
  }

  const reviews: ReviewRecord[] = p.reviews.map((r) => ({ ...r, author: "Parent", about: p.teacher }));

  return {
    ref: p.ref,
    initials: p.initials,
    nickname: p.nickname,
    schoolLevel: p.schoolLevel,
    primaryNeeds: p.primaryNeeds,
    skillsNeeded: p.skillsNeeded,
    city: p.city,
    ageYears: p.ageYears,
    activeTeacher: p.teacher,
    phase: p.phase,
    team: [
      { name: p.teacher, role: "Shadow teacher" },
      { name: p.psychologist, role: "Psychologist" },
      { name: p.coordinator, role: "Inclusion coordinator" },
    ],
    targets: { Focus: 4, "Emotional regulation": 4, Communication: 4, "Social interaction": 4, Independence: 4 },
    sessions,
    moods,
    reviews,
  };
}

let cache: ChildSnapshot[] | null = null;

export function demoChildren(): ChildSnapshot[] {
  if (!cache) cache = PLANS.map(buildChild);
  return cache;
}

export function demoChild(ref: string): ChildSnapshot | null {
  const key = ref.trim().toUpperCase();
  return demoChildren().find((c) => c.ref === key) ?? null;
}

export const DEMO_REFS = PLANS.map((p) => p.ref);
