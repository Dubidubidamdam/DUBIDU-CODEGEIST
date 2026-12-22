// Local preview (npm run dev, outside Jira): renders the Wrap of demo child DBD-12 with the
// same engine the Forge functions use. Inside Jira the data always comes from the resolver.
import { buildWrap } from "../../../src/engine/engine";
import { demoChild } from "../../../src/engine/demo";
import type { WrapPayload } from "./main";

const child = demoChild("DBD-12")!;
export const demoPreview: WrapPayload = {
  wrap: buildWrap(child, 2026) as unknown as WrapPayload["wrap"],
  nickname: child.nickname,
  savedPage: null,
  meta: { dataMode: "demo" },
};
