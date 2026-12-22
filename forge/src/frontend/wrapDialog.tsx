import React, { useEffect, useState } from "react";
import {
  Button,
  ButtonGroup,
  Heading,
  Inline,
  Link,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from "@forge/react";
import { invoke } from "@forge/bridge";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
interface WrapPayload {
  wrap: { childRef: string; year: number; compact: boolean; cards: { id: string; title: string; narrative: string }[] };
  savedPage: { id: string; url: string; title: string } | null;
}

/**
 * The Dubidu Wrap as a native UI Kit modal (UI Kit modules cannot open a Custom UI modal).
 * The full story-card version is the issue action "Dubidu Wrap" (••• menu on the issue).
 */
export function WrapDialog({ childRef, onClose }: { childRef: string; onClose: () => void }) {
  const [state, setState] = useState<Result<WrapPayload> | null>(null);
  const [i, setI] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [page, setPage] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    void invoke("getWrap", { childRef })
      .then((r) => {
        const res = r as Result<WrapPayload>;
        setState(res);
        if (res.ok && res.data.savedPage) setPage(res.data.savedPage);
      })
      .catch((e) => setState({ ok: false, error: String(e?.message ?? e) }));
  }, [childRef]);

  const share = async () => {
    if (!state?.ok) return;
    setSharing(true);
    setShareError(null);
    try {
      const r = (await invoke("shareWrap", { childRef, year: state.data.wrap.year })) as Result<{ confluencePage: { url: string; title: string } }>;
      if (r.ok) setPage(r.data.confluencePage);
      else setShareError(r.error);
    } catch (e) {
      setShareError(String((e as Error)?.message ?? e));
    } finally {
      setSharing(false);
    }
  };

  const cards = state?.ok ? state.data.wrap.cards : [];
  const card = cards[i];

  return (
    <ModalTransition>
      <Modal onClose={onClose} width="large">
        <ModalHeader>
          <ModalTitle>✨ Dubidu Wrap {state?.ok ? state.data.wrap.year : ""} — {childRef}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          {!state && <Spinner label="Doobie is gathering the year" />}
          {state && !state.ok && (
            <SectionMessage appearance="error">
              <Text>{state.error}</Text>
            </SectionMessage>
          )}
          {card && (
            <Stack space="space.200">
              <ProgressBar value={(i + 1) / cards.length} ariaLabel={`Card ${i + 1} of ${cards.length}`} />
              <Inline space="space.100" alignBlock="center">
                <Lozenge appearance="new">
                  {i + 1} / {cards.length}
                </Lozenge>
                {state?.ok && state.data.wrap.compact && <Lozenge>Compact Wrap · few sessions so far</Lozenge>}
              </Inline>
              <Heading size="medium">{card.title}</Heading>
              {card.narrative.split("\n").filter(Boolean).map((line, k) => (
                <Text key={k}>{line}</Text>
              ))}
              {page && (
                <SectionMessage appearance="success">
                  <Text>
                    Saved in Confluence: <Link href={page.url} openNewTab>{page.title}</Link>
                  </Text>
                </SectionMessage>
              )}
              {shareError && (
                <SectionMessage appearance="error">
                  <Text>{shareError}</Text>
                </SectionMessage>
              )}
              <Text>Tip: the full story-card version is in this issue's ••• menu → Dubidu Wrap.</Text>
            </Stack>
          )}
        </ModalBody>
        <ModalFooter>
          <ButtonGroup>
            <Button onClick={() => setI((x) => Math.max(0, x - 1))} isDisabled={i === 0}>
              ← Back
            </Button>
            <Button onClick={() => setI((x) => Math.min(cards.length - 1, x + 1))} isDisabled={!cards.length || i >= cards.length - 1}>
              Next →
            </Button>
            <Button appearance="primary" onClick={share} isDisabled={!state?.ok || sharing}>
              {sharing ? "Saving…" : page ? "Update Confluence page" : "Share to Confluence"}
            </Button>
            <Button appearance="subtle" onClick={onClose}>
              Close
            </Button>
          </ButtonGroup>
        </ModalFooter>
      </Modal>
    </ModalTransition>
  );
}
