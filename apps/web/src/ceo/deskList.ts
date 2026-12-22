/** The CEO's own list of what waits on him, kept by its hourly check as `desk.json` in its folder. */
import { request } from "@t3tools/client-runtime/rpc";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { createEnvironmentQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import { WS_METHODS } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import { useSyncExternalStore } from "react";

import { useRetainedValue } from "~/components/Sidebar.logic";
import { connectionAtomRuntime } from "~/connection/runtime";
import { useProject } from "~/state/entities";
import { useEnvironmentQuery } from "~/state/query";

const DESK_FILE = "desk.json";
const MAX_NEED_LENGTH = 400;
/** The check runs hourly. An older list can still name threads, but not say that nothing waits. */
const FRESH_MS = 2 * 60 * 60 * 1000;

interface DeskItem {
  readonly threadId: string;
  readonly environmentId: string;
  readonly need: string;
  readonly since: string | null;
}

interface DeskList {
  readonly updatedAt: string;
  readonly items: ReadonlyArray<DeskItem>;
  /** False when an entry could not be read, so the list may miss something. */
  readonly complete: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isDate = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));

function readItem(value: unknown): DeskItem | null {
  if (!isRecord(value)) return null;
  const { threadId, environmentId, need, since } = value;
  if (typeof threadId !== "string" || typeof environmentId !== "string") return null;
  const text = typeof need === "string" ? need.replace(/\s+/gu, " ").trim() : "";
  if (text === "") return null;
  return {
    threadId,
    environmentId,
    need: text.slice(0, MAX_NEED_LENGTH),
    since: isDate(since) ? since : null,
  };
}

/** Null when the file is missing or isn't a desk list. */
function parseDeskList(contents: string): DeskList | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(contents);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || !isDate(parsed.updatedAt) || !Array.isArray(parsed.items)) return null;
  const items = parsed.items.map(readItem);
  return {
    updatedAt: parsed.updatedAt,
    items: items.filter((item) => item !== null),
    complete: !items.includes(null),
  };
}

const deskList = createEnvironmentQueryAtomFamily(connectionAtomRuntime, {
  label: "environment-data:ceo:desk-list",
  staleTimeMs: Number.POSITIVE_INFINITY,
  idleTtlMs: 60_000,
  execute: (input: { readonly cwd: string; readonly revision: string }) =>
    request(WS_METHODS.projectsReadFile, {
      cwd: input.cwd,
      relativePath: DESK_FILE,
      allowMissing: true,
    }).pipe(
      Effect.map((file) => ({
        list: file.exists === false || file.truncated ? null : parseDeskList(file.contents),
      })),
    ),
});

let focusCount = 0;
function subscribeToFocus(onChange: () => void) {
  const count = () => {
    focusCount += 1;
    onChange();
  };
  window.addEventListener("focus", count);
  return () => window.removeEventListener("focus", count);
}

/** Read again when the CEO thread's run changes and when the window regains focus. */
export function useDeskList(ceo: EnvironmentThreadShell | null): DeskList | null {
  const focus = useSyncExternalStore(subscribeToFocus, () => focusCount);
  const project = useProject(
    ceo === null ? null : { environmentId: ceo.environmentId, projectId: ceo.projectId },
  );
  const cwd = ceo?.worktreePath ?? project?.workspaceRoot ?? null;
  const run = ceo?.latestRun;
  const query = useEnvironmentQuery(
    ceo === null || cwd === null
      ? null
      : deskList({
          environmentId: ceo.environmentId,
          input: { cwd, revision: `${run?.runId ?? ""}:${run?.status ?? ""}:${focus}` },
        }),
  );
  return useRetainedValue(cwd, query.data)?.list ?? null;
}

export interface DeskEntry {
  readonly thread: EnvironmentThreadShell;
  /** What he has to do, in the CEO's words; null for a state T3 reports itself. */
  readonly need: string | null;
  readonly since: string | null;
}

/**
 * The CEO's list first, in its order, then threads T3 itself reports as waiting. An entry drops
 * out once its thread is settled, snoozed, gone, or has a newer message from him.
 */
export function mergeDesk(input: {
  readonly list: DeskList | null;
  readonly waiting: ReadonlyArray<EnvironmentThreadShell>;
  readonly threads: ReadonlyArray<EnvironmentThreadShell>;
  readonly now: string;
}): { readonly entries: ReadonlyArray<DeskEntry>; readonly certain: boolean } {
  const key = (environmentId: string, threadId: string) => `${environmentId}\n${threadId}`;
  const byKey = new Map(input.threads.map((item) => [key(item.environmentId, item.id), item]));
  const environments = new Set<string>(input.threads.map((item) => item.environmentId));
  const entries = new Map<string, DeskEntry>();
  let certain =
    input.list !== null &&
    input.list.complete &&
    Date.parse(input.now) - Date.parse(input.list.updatedAt) < FRESH_MS;
  for (const item of input.list?.items ?? []) {
    const itemKey = key(item.environmentId, item.threadId);
    const thread = byKey.get(itemKey);
    if (thread === undefined) {
      // A machine that isn't loaded can't show whether its thread still waits.
      if (!environments.has(item.environmentId)) certain = false;
      continue;
    }
    const answeredAt = thread.latestUserAuthoredMessageAt ?? null;
    if (
      entries.has(itemKey) ||
      thread.archivedAt !== null ||
      thread.settledOverride === "settled" ||
      effectiveSnoozed(thread, { now: input.now }) ||
      (answeredAt !== null && Date.parse(answeredAt) > Date.parse(input.list!.updatedAt))
    )
      continue;
    entries.set(itemKey, { thread, need: item.need, since: item.since });
  }
  for (const thread of input.waiting) {
    const threadKey = key(thread.environmentId, thread.id);
    if (!entries.has(threadKey)) entries.set(threadKey, { thread, need: null, since: null });
  }
  return { entries: [...entries.values()], certain };
}
