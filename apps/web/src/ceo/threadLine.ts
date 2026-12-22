/** What a thread last said, for the CEO page. Thread lists carry no message text, so it is read. */
import { request } from "@t3tools/client-runtime/rpc";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { createEnvironmentQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import { ORCHESTRATION_V2_WS_METHODS, type ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import { useRetainedValue } from "~/components/Sidebar.logic";
import { connectionAtomRuntime } from "~/connection/runtime";
import { useNowMinute } from "~/hooks/useNowMinute";
import { useEnvironmentQuery } from "~/state/query";

/** Markdown as one plain line, without its headings, tables and code. */
function plainLine(markdown: string): string | null {
  const text = markdown
    .replace(/```[\s\S]*?(```|$)/gu, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/gu, "$1")
    .replace(/^\s*(#{1,6}\s.*|\|.*|[-*_]{3,}\s*)$/gmu, "")
    .replace(/^\s*([-*>]|\d+\.)\s+/gmu, "")
    .replace(/[*`|]+/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
  return text === "" ? null : text.slice(0, 280);
}

// Only the line is kept, not the messages it came from.
const threadLine = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  label: "environment-data:ceo:thread-line",
  staleTimeMs: Number.POSITIVE_INFINITY,
  idleTtlMs: 5 * 60_000,
  execute: (input: { readonly threadId: ThreadId; readonly revision: string }) =>
    request(ORCHESTRATION_V2_WS_METHODS.getThreadProjection, {
      threadId: input.threadId,
      acceptPrunedOffWindowMessages: true,
      fields: ["messages"],
    }).pipe(
      Effect.map(({ messages }) => {
        const reply = messages.findLast(
          (message) => message.role === "assistant" && message.text.trim() !== "",
        );
        return { line: reply ? plainLine(reply.text) : null };
      }),
    ),
});

/** Read again when the thread's run changes, and each minute while it works. */
export function useThreadLine(thread: EnvironmentThreadShell, working: boolean): string | null {
  const nowMinute = useNowMinute();
  const run = thread.latestRun;
  const revision = `${run?.runId ?? ""}:${run?.status ?? ""}:${working ? nowMinute : ""}`;
  const query = useEnvironmentQuery(
    threadLine({ environmentId: thread.environmentId, input: { threadId: thread.id, revision } }),
  );
  return useRetainedValue(thread.id, query.data?.line ?? null);
}
