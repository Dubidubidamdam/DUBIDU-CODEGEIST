import React, { useCallback, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

import "./wrap.css";

type Mood = "HAPPY" | "CALM" | "OKAY" | "FUSSY" | "SAD";
export interface Card {
  id: "intro" | "numbers" | "skill" | "moments" | "mood" | "themes" | "team" | "next" | "outro";
  title: string;
  narrative: string;
  data: Record<string, any>;
}
export interface WrapPayload {
  wrap: {
    childRef: string;
    year: number;
    compact: boolean;
    stats: { sessions: number; hours: number; moodDays: number; firstSession: string | null; lastSession: string | null };
    cards: Card[];
  };
  nickname: string;
  savedPage: { id?: string; url: string; title: string } | null;
  meta: { dataMode: "live" | "demo" };
}
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const MOOD_EMOJI: Record<Mood, string> = { HAPPY: "😄", CALM: "😌", OKAY: "🙂", FUSSY: "😣", SAD: "😢" };
const MOOD_COLOR: Record<Mood, string> = { HAPPY: "#FFCB4C", CALM: "#7CC4A4", OKAY: "#8DB4E2", FUSSY: "#F2A07B", SAD: "#B9A6E0" };
const THEMES: Record<Card["id"], string> = {
  intro: "t-navy",
  numbers: "t-yellow",
  skill: "t-green",
  moments: "t-cream",
  mood: "t-sky",
  themes: "t-lilac",
  team: "t-cream",
  next: "t-navy",
  outro: "t-yellow",
};

const isForge = typeof window !== "undefined" && window.self !== window.top;
// @forge/bridge throws when loaded outside Atlassian, so it is imported lazily.
const bridge = () => import("@forge/bridge");
const invoke = async (name: string, payload: Record<string, unknown>) => (await bridge()).invoke(name, payload);
// Custom UI runs in a sandboxed iframe: plain target=_blank links and window.print() can be blocked,
// so external pages are opened through the Forge router.
const openExternal = async (url: string) => {
  if (isForge) await (await bridge()).router.open(url);
  else window.open(url, "_blank", "noopener");
};
/** Confluence's own PDF export of the saved Wrap page. */
const pdfUrl = (page: { id?: string; url: string }) => (page.id ? `${page.url.split("/wiki/")[0]}/wiki/spaces/flyingpdf/pdfpageexport.action?pageId=${page.id}` : page.url);

function Sparkline({ points }: { points: { month: string; value: number }[] }) {
  if (points.length < 2) return null;
  const w = 300;
  const h = 110;
  const min = Math.min(...points.map((p) => p.value)) - 0.3;
  const max = Math.max(...points.map((p) => p.value)) + 0.3;
  const x = (i: number) => 12 + (i * (w - 24)) / (points.length - 1);
  const y = (v: number) => h - 18 - ((v - min) / (max - min)) * (h - 36);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Monthly average score">
      <path d={`${d} L${x(points.length - 1)},${h - 18} L${x(0)},${h - 18} Z`} className="spark-fill" />
      <path d={d} className="spark-line" />
      {points.map((p, i) => (
        <g key={p.month}>
          <circle cx={x(i)} cy={y(p.value)} r={3.5} className="spark-dot" />
          <text x={x(i)} y={h - 4} textAnchor="middle" className="spark-label">
            {p.month.slice(0, 1)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function CardBody({ card, nickname }: { card: Card; nickname: string }) {
  const d = card.data;
  switch (card.id) {
    case "intro":
      return (
        <>
          <img className="doobie bounce" src="./doobie.png" alt="Doobie the polar bear" />
          <div className="chip">{d.childRef} · {d.schoolLevel}</div>
        </>
      );
    case "numbers":
      return (
        <div className="big-numbers">
          <div><span className="num">{d.sessions}</span><span>sessions</span></div>
          <div><span className="num">{d.hours}</span><span>hours of support</span></div>
          <div><span className="num">{d.moodDays}</span><span>mood check-in days</span></div>
        </div>
      );
    case "skill":
      return (
        <>
          <div className="skill-name">{d.aspect}</div>
          <div className="skill-delta">
            {d.from} <span className="arrow">→</span> <strong>{d.to}</strong> <span className="plus">+{d.delta}</span>
          </div>
          <Sparkline points={d.monthly ?? []} />
        </>
      );
    case "moments":
      return (
        <ol className="moments">
          {(d.moments ?? []).map((m: { session: number; date: string; text: string }) => (
            <li key={m.session}>
              <span className="star">★</span>
              <div>
                <div className="moment-text">{m.text}</div>
                <div className="moment-meta">Session {m.session} · {m.date}</div>
              </div>
            </li>
          ))}
        </ol>
      );
    case "mood": {
      const dist = (d.distribution ?? []) as { mood: Mood; label: string; percent: number; count: number }[];
      return (
        <>
          <div className="mood-bar">
            {dist.filter((x) => x.percent > 0).map((x) => (
              <div key={x.mood} style={{ width: `${x.percent}%`, background: MOOD_COLOR[x.mood] }} title={`${x.label} ${x.percent}%`} />
            ))}
          </div>
          <div className="mood-legend">
            {dist.map((x) => (
              <span key={x.mood}>{MOOD_EMOJI[x.mood]} {x.label} {x.percent}%</span>
            ))}
          </div>
          {d.bestMonth && <div className="chip">Brightest month: {d.bestMonth}</div>}
        </>
      );
    }
    case "themes":
      return (
        <div className="themes">
          {(d.themes ?? []).map((t: { theme: string; count: number }, i: number) => (
            <span key={t.theme} className="theme" style={{ fontSize: `${Math.max(14, 26 - i * 3)}px` }}>
              {t.theme} <em>×{t.count}</em>
            </span>
          ))}
        </div>
      );
    case "team":
      return (
        <>
          <ul className="team">
            {(d.team ?? []).map((t: { name: string; role: string; sessions?: number }) => (
              <li key={t.name}>
                <strong>{t.name}</strong>
                <span>{t.role}{t.sessions ? ` · ${t.sessions} sessions` : ""}</span>
              </li>
            ))}
          </ul>
          {d.parentQuote && <blockquote>“{d.parentQuote.text}”<cite>— a parent</cite></blockquote>}
        </>
      );
    case "next":
      return (
        <ul className="next">
          {(d.nextFocus ?? []).map((f: { aspect: string; current: number; target: number; recommendation: string }) => (
            <li key={f.aspect}>
              <div className="next-head"><strong>{f.aspect}</strong><span>{f.current} → {f.target}</span></div>
              <div className="progress"><div style={{ width: `${Math.min(100, (f.current / f.target) * 100)}%` }} /></div>
              <p>{f.recommendation}</p>
            </li>
          ))}
        </ul>
      );
    case "outro":
      return <img className="doobie" src="./doobie-sleep.png" alt={`Doobie says goodbye to ${nickname}`} />;
  }
}

function App() {
  const [state, setState] = useState<Result<WrapPayload> | null>(null);
  const [i, setI] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareResult, setShareResult] = useState<{ id?: string; url: string; title: string } | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [ctx, setCtx] = useState<{ childRef?: string; issueKey?: string | null }>({});

  useEffect(() => {
    (async () => {
      if (!isForge) {
        // local preview only (npm run dev): demo data rendered by the shared engine
        const { demoPreview } = await import("./preview");
        setState({ ok: true, data: demoPreview });
        return;
      }
      const c = (await (await bridge()).view.getContext()) as { extension?: { modal?: { childRef?: string; issueKey?: string | null } } };
      const modal = c.extension?.modal ?? {};
      setCtx(modal);
      setState((await invoke("getWrap", { childRef: modal.childRef, issueKey: modal.issueKey })) as Result<WrapPayload>);
    })().catch((e) => setState({ ok: false, error: String(e?.message ?? e) }));
  }, []);

  const cards = state?.ok ? state.data.wrap.cards : [];
  const next = useCallback(() => setI((x) => Math.min(cards.length - 1, x + 1)), [cards.length]);
  const prev = useCallback(() => setI((x) => Math.max(0, x - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev]);

  const [touchX, setTouchX] = useState<number | null>(null);
  const saved = shareResult ?? (state?.ok ? state.data.savedPage : null);

  const share = async () => {
    if (!state?.ok) return;
    setSharing(true);
    setShareError(null);
    const r = (await invoke("shareWrap", { childRef: state.data.wrap.childRef, issueKey: ctx.issueKey ?? null, year: state.data.wrap.year })) as Result<{
      confluencePage: { id: string; url: string; title: string };
    }>;
    setSharing(false);
    if (r.ok) setShareResult(r.data.confluencePage);
    else setShareError(r.error);
  };

  const card = cards[i];
  const theme = card ? THEMES[card.id] : "t-navy";
  const progress = useMemo(() => cards.map((_, k) => (k < i ? 1 : k === i ? 0.999 : 0)), [cards, i]);

  if (!state) return <div className="center"><img className="doobie bounce small" src="./doobie.png" alt="" /><p>Doobie is gathering the year…</p></div>;
  if (!state.ok) return <div className="center error"><p>{state.error}</p></div>;

  return (
    <div className="stage">
      <div
        className={`story ${theme}`}
        onTouchStart={(e) => setTouchX(e.touches[0]!.clientX)}
        onTouchEnd={(e) => {
          if (touchX == null) return;
          const dx = e.changedTouches[0]!.clientX - touchX;
          if (dx < -40) next();
          if (dx > 40) prev();
          setTouchX(null);
        }}
      >
        <div className="bars">
          {progress.map((p, k) => (
            <button key={k} className="bar" onClick={() => setI(k)} aria-label={`Card ${k + 1}`}>
              <div style={{ width: `${p * 100}%` }} />
            </button>
          ))}
        </div>
        <div className="brand">dubidu · wrap {state.data.wrap.year}{state.data.meta.dataMode === "demo" ? " · demo data" : ""}</div>
        <div key={card!.id} className="card-anim">
          <h1>{card!.title}</h1>
          <div className="body"><CardBody card={card!} nickname={state.data.nickname} /></div>
          <p className="narrative">{card!.narrative}</p>
          {card!.id === "outro" && (
            <div className="share">
              {saved ? (
                <button className="btn primary" onClick={() => void openExternal(saved.url)}>Open in Confluence ↗</button>
              ) : (
                <button className="btn primary" onClick={share} disabled={sharing || !isForge}>{sharing ? "Saving to Confluence…" : "Share to Confluence"}</button>
              )}
              {saved && <button className="btn" onClick={share} disabled={sharing}>{sharing ? "Updating…" : "Update page"}</button>}
              <button className="btn" disabled={!saved} title={saved ? "Confluence PDF export" : "Share to Confluence first"} onClick={() => saved && void openExternal(pdfUrl(saved))}>
                Export PDF
              </button>
              {shareError && <p className="err">{shareError}</p>}
              {saved ? (
                <p className="hint">Saved as “{saved.title}”. Export PDF opens Confluence's PDF export to send to the family.</p>
              ) : (
                <p className="hint">Share to Confluence first to keep a permanent copy and export it as PDF.</p>
              )}
            </div>
          )}
        </div>
        <button className="nav left" onClick={prev} disabled={i === 0} aria-label="Previous">‹</button>
        <button className="nav right" onClick={next} disabled={i === cards.length - 1} aria-label="Next">›</button>
      </div>
      <p className="foot">Numbers are computed from Dubidu session reports · not a medical diagnosis · {i + 1}/{cards.length}</p>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
