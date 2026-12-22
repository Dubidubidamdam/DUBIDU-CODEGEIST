import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  Heading,
  Inline,
  LineChart,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Tag,
  TagGroup,
  Text,
  TextArea,
  useProductContext,
} from "@forge/react";
import { invoke, rovo } from "@forge/bridge";
import { WrapDialog } from "./wrapDialog";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

interface Aspect {
  aspect: string;
  latest: number;
  average: number;
  change: number;
  trend: "up" | "down" | "flat";
  target: number;
  belowTarget: boolean;
  series: { session: number; date: string; value: number }[];
}
interface ChildSummary {
  ref: string;
  initials: string;
  schoolLevel: string;
  primaryNeeds: string[];
  activeTeacher: string | null;
  sessionCount: number;
}
interface PanelData {
  linked: boolean;
  issueKey: string | null;
  linkedVia?: string;
  warning?: string;
  dataMode: "live" | "demo";
  children: ChildSummary[];
  progress?: {
    childRef: string;
    initials: string;
    schoolLevel: string;
    primaryNeeds: string[];
    activeTeacher: string | null;
    phase: string | null;
    period: { from: string; to: string; days: number };
    sessionCount: number;
    totalSessionsAllTime: number;
    overallAverage: number;
    aspects: Aspect[];
    attention: { flagged: boolean; items: string[]; session: number | null; date: string | null };
    summary: string;
  };
  notes?: { notes: { session: number; date: string; dailyNote: string; achievement: string | null }[]; homeTips: string[] };
}

const AGENT = { type: "forge" as const, agentKey: "doobie-case-assistant", agentName: "Doobie Case Assistant" };
const trendLozenge = (a: Aspect) =>
  a.trend === "up" ? (
    <Lozenge appearance="success">▲ +{a.change}</Lozenge>
  ) : a.trend === "down" ? (
    <Lozenge appearance="removed">▼ {a.change}</Lozenge>
  ) : (
    <Lozenge appearance="default">steady</Lozenge>
  );

function LinkChildForm({ children, issueKey, onLinked, current }: { children: ChildSummary[]; issueKey: string | null; onLinked: () => void; current?: string }) {
  const [value, setValue] = useState<string | null>(current ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = children.map((c) => ({ label: `${c.ref} · ${c.initials} · ${c.schoolLevel} · ${c.primaryNeeds.join(", ")}`, value: c.ref }));
  return (
    <Stack space="space.100">
      <Select
        inputId="child-ref"
        placeholder="Choose a Dubidu child (pseudonymous reference)"
        options={options}
        value={options.find((o) => o.value === value)}
        onChange={(o: { value: string } | null) => setValue(o?.value ?? null)}
      />
      {error && <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>}
      <Button
        appearance="primary"
        isDisabled={!value || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const r = (await invoke("linkChild", { issueKey, childRef: value })) as Result<unknown>;
          setBusy(false);
          if (r.ok) onLinked();
          else setError(r.error);
        }}
      >
        {busy ? "Linking…" : "Link child"}
      </Button>
    </Stack>
  );
}

function App() {
  const context = useProductContext();
  const issueKey = (context?.extension as { issue?: { key?: string } } | undefined)?.issue?.key ?? null;
  const [state, setState] = useState<Result<PanelData> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string; url?: string } | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [notes, setNotes] = useState("");
  const [relinking, setRelinking] = useState(false);
  const [wrapOpen, setWrapOpen] = useState(false);

  const load = async () => {
    setState(null);
    setState((await invoke("getPanel", { issueKey })) as Result<PanelData>);
  };
  useEffect(() => {
    if (context) void load();
  }, [context, issueKey]);

  if (!state) return <Spinner label="Loading Dubidu context" />;
  if (!state.ok)
    return (
      <SectionMessage appearance="error" title="Dubidu could not load this case">
        <Text>{state.error}</Text>
        <Button onClick={load}>Try again</Button>
      </SectionMessage>
    );

  const data = state.data;
  if (!data.linked || !data.progress || relinking) {
    return (
      <Stack space="space.200">
        {data.warning && (
          <SectionMessage appearance="warning">
            <Text>{data.warning}</Text>
          </SectionMessage>
        )}
        <SectionMessage appearance="information" title={relinking ? "Change linked child" : "No Dubidu child linked yet"}>
          <Text>
            Link this Child Case issue to a Dubidu child. Only the pseudonymous reference (e.g. DBD-12) is stored on the issue — never the child's
            name or contact details. Tip: an issue summary containing a reference such as "DBD-12" is linked automatically.
          </Text>
        </SectionMessage>
        <LinkChildForm
          children={data.children}
          issueKey={data.issueKey}
          current={data.progress?.childRef}
          onLinked={() => {
            setRelinking(false);
            void load();
          }}
        />
        {relinking && <Button appearance="subtle" onClick={() => setRelinking(false)}>Cancel</Button>}
        {data.dataMode === "demo" && <Text size="small" color="color.text.subtlest">Demo mode: fictional English demo data.</Text>}
      </Stack>
    );
  }

  const p = data.progress;
  const chartData = p.aspects.flatMap((a) => a.series.map((s) => ({ session: `S${s.session}`, score: s.value, aspect: a.aspect })));
  const ref = p.childRef;

  const askDoobie = (prompt: string) =>
    rovo.open({ ...AGENT, prompt: `${prompt} (child ${ref}, Jira issue ${data.issueKey ?? ""})` }).catch(() =>
      setMessage({ kind: "error", text: "Rovo Chat could not be opened. Make sure Rovo is enabled on this site, then open Rovo Chat → Doobie Case Assistant." }),
    );

  return (
    <Stack space="space.200">
      {/* Header */}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Heading size="small">{p.initials}</Heading>
        <Lozenge appearance="new">{ref}</Lozenge>
        <Lozenge>{p.schoolLevel}</Lozenge>
        {p.phase && <Lozenge appearance="inprogress">{p.phase}</Lozenge>}
        {data.dataMode === "demo" && <Lozenge appearance="moved">Demo data</Lozenge>}
      </Inline>
      <TagGroup>
        {p.primaryNeeds.map((n) => (
          <Tag key={n} text={n} color="purpleLight" />
        ))}
      </TagGroup>
      <Text>
        <Strong>Active teacher:</Strong> {p.activeTeacher ?? "–"} · <Strong>Sessions:</Strong> {p.totalSessionsAllTime} total, {p.sessionCount} in the last{" "}
        {p.period.days} days · <Strong>Average:</Strong> {p.overallAverage}/5
      </Text>

      {/* Attention */}
      {p.attention.flagged && p.attention.items.length > 0 ? (
        <SectionMessage appearance="warning" title={`Needs attention · session ${p.attention.session} (${p.attention.date})`}>
          {p.attention.items.map((i) => (
            <Text key={i}>• {i}</Text>
          ))}
        </SectionMessage>
      ) : (
        <SectionMessage appearance="success" title="Nothing flagged in the latest report">
          <Text>Latest report: session {p.attention.session} ({p.attention.date}).</Text>
        </SectionMessage>
      )}

      {/* Trend */}
      <LineChart data={chartData} xAccessor="session" yAccessor="score" colorAccessor="aspect" title="Score trend per aspect" subtitle="Last 8 sessions · scale 1–5" height={280} />

      <Stack space="space.050">
        {p.aspects.map((a) => (
          <Inline key={a.aspect} space="space.100" alignBlock="center" spread="space-between">
            <Text>
              <Strong>{a.aspect}</Strong> · avg {a.average} · latest {a.latest}
            </Text>
            <Inline space="space.050">
              {trendLozenge(a)}
              {a.belowTarget ? <Lozenge appearance="moved">avg below target {a.target}</Lozenge> : <Lozenge appearance="success">on target</Lozenge>}
            </Inline>
          </Inline>
        ))}
      </Stack>

      {data.notes?.notes[0] && (
        <Box>
          <Text>
            <Strong>Latest note (session {data.notes.notes[0].session}, {data.notes.notes[0].date}):</Strong> {data.notes.notes[0].dailyNote}
          </Text>
          {data.notes.homeTips[0] && <Text>🏠 Home tip: {data.notes.homeTips[0]}</Text>}
        </Box>
      )}

      {message && (
        <SectionMessage appearance={message.kind === "success" ? "success" : "error"}>
          <Text>
            {message.text} {message.url && <Link href={message.url} openNewTab>Open in Confluence</Link>}
          </Text>
        </SectionMessage>
      )}

      {/* Actions */}
      <ButtonGroup>
        <Button appearance="primary" onClick={() => askDoobie("Summarize this child's progress over the last month")}>
          🐻‍❄️ Ask Doobie
        </Button>
        <Button
          onClick={() => setWrapOpen(true)}
        >
          ✨ Generate Wrap
        </Button>
        <Button onClick={() => setShowReport(!showReport)}>📝 Draft observation report</Button>
      </ButtonGroup>

      {showReport && (
        <Stack space="space.100">
          <TextArea
            name="psychologistNotes"
            placeholder="Optional psychologist notes to include (no names or contact details)"
            value={notes}
            onChange={(e) => setNotes(String(e.target.value ?? ""))}
          />
          <Button
            appearance="primary"
            isDisabled={busy === "report"}
            onClick={async () => {
              setBusy("report");
              setMessage(null);
              const r = (await invoke("draftObservation", { issueKey: data.issueKey, childRef: ref, psychologistNotes: notes })) as Result<{
                confluencePage: { url: string; title: string };
              }>;
              setBusy(null);
              if (r.ok) {
                setShowReport(false);
                setMessage({ kind: "success", text: `Created "${r.data.confluencePage.title}" and commented on the issue.`, url: r.data.confluencePage.url });
              } else setMessage({ kind: "error", text: r.error });
            }}
          >
            {busy === "report" ? "Creating page…" : "Create report in Confluence"}
          </Button>
        </Stack>
      )}

      <Inline space="space.100">
        <Button appearance="subtle" onClick={() => askDoobie("Find a replacement shadow teacher for this child")}>
          Find replacement teacher
        </Button>
        <Button appearance="subtle" onClick={() => askDoobie("What should we focus on in the next sessions?")}>
          Next focus
        </Button>
        <Button appearance="subtle" onClick={() => setRelinking(true)}>
          Change child
        </Button>
        <Button appearance="subtle" onClick={load}>
          Refresh
        </Button>
      </Inline>
      <Text size="small" color="color.text.subtlest">
        Source: Dubidu session report cards, {p.period.from} → {p.period.to}. Not a medical diagnosis.
      </Text>
      {wrapOpen && <WrapDialog childRef={ref} onClose={() => setWrapOpen(false)} />}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
