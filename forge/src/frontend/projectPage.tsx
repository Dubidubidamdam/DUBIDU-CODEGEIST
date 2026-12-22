import React, { useEffect, useState } from "react";
import ForgeReconciler, {
  Button,
  DynamicTable,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  useProductContext,
} from "@forge/react";
import { invoke, Modal, rovo } from "@forge/bridge";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
interface ChildSummary {
  ref: string;
  initials: string;
  schoolLevel: string;
  primaryNeeds: string[];
  activeTeacher: string | null;
  phase: string | null;
  sessionCount: number;
  lastSessionDate: string | null;
  needsAttention: boolean;
}
interface Data {
  projectKey: string | null;
  issues: { key: string; summary: string; status: string | null; assignee: string | null; childRef: string | null }[];
  children: ChildSummary[];
  dataMode: "live" | "demo";
}

const openWrap = (ref: string, issueKey?: string | null) =>
  new Modal({ resource: "wrap-ui", size: "max", title: `Dubidu Wrap — ${ref}`, context: { childRef: ref, issueKey: issueKey ?? null } }).open();

function App() {
  const context = useProductContext();
  const projectKey = (context?.extension as { project?: { key?: string } } | undefined)?.project?.key;
  const [state, setState] = useState<Result<Data> | null>(null);

  useEffect(() => {
    if (context) void invoke("listCases", { projectKey }).then((r) => setState(r as Result<Data>));
  }, [context, projectKey]);

  if (!state) return <Spinner label="Loading cases" />;
  if (!state.ok) return <SectionMessage appearance="error"><Text>{state.error}</Text></SectionMessage>;
  const { children, issues, dataMode } = state.data;
  const issueFor = (ref: string) => issues.find((i) => i.childRef === ref);

  return (
    <Stack space="space.300">
      <Inline space="space.100" alignBlock="center">
        <Heading size="medium">Dubidu Cases</Heading>
        {dataMode === "demo" && <Lozenge appearance="moved">Demo data</Lozenge>}
      </Inline>
      <Text>
        Every child supported through Dubidu, with the Jira Child Case that tracks it. Children are shown by pseudonymous reference and initials only.
      </Text>
      <DynamicTable
        head={{
          cells: [
            { key: "ref", content: "Child" },
            { key: "level", content: "School level" },
            { key: "needs", content: "Primary needs" },
            { key: "teacher", content: "Shadow teacher" },
            { key: "sessions", content: "Sessions" },
            { key: "status", content: "Latest report" },
            { key: "issue", content: "Jira case" },
            { key: "actions", content: "" },
          ],
        }}
        rows={children.map((c) => {
          const issue = issueFor(c.ref);
          return {
            key: c.ref,
            cells: [
              { key: "ref", content: `${c.ref} · ${c.initials}` },
              { key: "level", content: c.schoolLevel },
              { key: "needs", content: c.primaryNeeds.join(", ") },
              { key: "teacher", content: c.activeTeacher ?? "–" },
              { key: "sessions", content: String(c.sessionCount) },
              {
                key: "status",
                content: c.needsAttention ? <Lozenge appearance="removed">Needs attention</Lozenge> : <Lozenge appearance="success">On track</Lozenge>,
              },
              { key: "issue", content: issue ? <Link href={`/browse/${issue.key}`}>{issue.key}</Link> : <Text>Not linked</Text> },
              {
                key: "actions",
                content: (
                  <Inline space="space.050">
                    <Button spacing="compact" onClick={() => openWrap(c.ref, issue?.key)}>
                      Wrap
                    </Button>
                    <Button
                      spacing="compact"
                      appearance="subtle"
                      onClick={() =>
                        rovo
                          .open({ type: "forge", agentKey: "doobie-case-assistant", agentName: "Doobie Case Assistant", prompt: `Summarize ${c.ref}'s progress over the last month` })
                          .catch(() => undefined)
                      }
                    >
                      Ask Doobie
                    </Button>
                  </Inline>
                ),
              },
            ],
          };
        })}
      />
      {issues.length > 0 && (
        <Text size="small" color="color.text.subtlest">
          {issues.filter((i) => i.childRef).length} of {issues.length} issues in this project are linked to a Dubidu child.
        </Text>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
