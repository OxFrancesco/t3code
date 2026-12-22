/** The one thread that runs all the others, and what its CEO page shows about them. */
import {
  partitionThreadList,
  type ThreadListPartition,
} from "@t3tools/client-runtime/state/thread-list";
import {
  resolveThreadListRowStatus,
  type ThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { create } from "zustand";

import { useNowMinute } from "~/hooks/useNowMinute";
import { useDelegatedUnderParent, useQuietThreadShells } from "~/state/entities";
import type { CeoMood } from "./avatarHead";
import { mergeDesk, useDeskList, type DeskEntry } from "./deskList";

const CEO_THREAD_ID =
  "thread:project:5c2e2bde-178f-4ee5-81b9-cd3fead96bda:05e2c20f-f25f-4f69-b9dd-3e7a1090d363";
/** Points the page at another thread, so a test server can show it. */
const THREAD_OVERRIDE_KEY = "t3code:ceo:thread:v1";

function readThreadId(): string {
  try {
    return localStorage.getItem(THREAD_OVERRIDE_KEY) ?? CEO_THREAD_ID;
  } catch {
    return CEO_THREAD_ID;
  }
}
const ceoThreadId = readThreadId();

export const isCeoThread = (threadId: string | null | undefined) => threadId === ceoThreadId;

interface OrdersDraft {
  /** The saved text the edit started from, to notice a change made elsewhere meanwhile. */
  readonly base: string;
  readonly text: string;
}

/** Whether the page or the conversation shows, and unsaved edits, kept while he visits other threads. */
export const useCeoView = create<{
  readonly pageOpen: boolean;
  readonly ordersDraft: OrdersDraft | null;
}>(() => ({ pageOpen: true, ordersDraft: null }));

export const setCeoPageOpen = (pageOpen: boolean) => useCeoView.setState({ pageOpen });

const WAITS_ON_HIM: ReadonlySet<ThreadListStatus> = new Set([
  "approval",
  "input",
  "action",
  "request",
  "failed",
  "limited",
]);
/** Statuses of a thread that is busy on its own. */
export const AT_WORK: ReadonlySet<ThreadListStatus> = new Set(["preparing", "working", "waiting"]);

export interface CeoTeam {
  readonly id: string;
  /** Null for threads outside any group. */
  readonly name: string | null;
  readonly icon: NonNullable<EnvironmentThreadShell["group"]>["icon"];
  readonly threads: ReadonlyArray<EnvironmentThreadShell>;
}

export interface CeoBrief {
  readonly desk: ReadonlyArray<DeskEntry>;
  /** Whether an empty desk means nothing waits, rather than that nothing is known to wait. */
  readonly deskCertain: boolean;
  readonly teams: ReadonlyArray<CeoTeam>;
  readonly workingCount: number;
  readonly mood: CeoMood;
}

/** Open threads in sidebar order: neither settled nor snoozed, without subagents and side chats. */
function openThreads(partition: ThreadListPartition<EnvironmentThreadShell>) {
  return [...partition.pinnedThreads, ...partition.workingThreads, ...partition.activeThreads];
}

export function useCeoBrief(): CeoBrief {
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const now = `${useNowMinute()}:00.000Z`;
  const deskList = useDeskList(threads.find((thread) => isCeoThread(thread.id)) ?? null);
  const open = openThreads(partitionThreadList({ threads, delegatedUnderParent, now }));
  const waiting: EnvironmentThreadShell[] = [];
  const teams = new Map<
    string,
    { name: string | null; icon: CeoTeam["icon"]; threads: EnvironmentThreadShell[] }
  >();
  let workingCount = 0;
  let ceoWorking = false;
  for (const thread of open) {
    const status = resolveThreadListRowStatus(thread);
    if (isCeoThread(thread.id)) {
      ceoWorking = AT_WORK.has(status);
      continue;
    }
    if (WAITS_ON_HIM.has(status)) waiting.push(thread);
    if (AT_WORK.has(status)) workingCount += 1;
    const key = thread.group?.id ?? "";
    const team = teams.get(key) ?? {
      name: thread.group?.name ?? null,
      icon: undefined,
      threads: [],
    };
    team.icon ??= thread.group?.icon;
    team.threads.push(thread);
    teams.set(key, team);
  }
  const { entries: desk, certain } = mergeDesk({ list: deskList, waiting, threads, now });
  return {
    desk,
    deskCertain: certain,
    teams: [...teams.entries()]
      .map(([id, team]) => ({ id, ...team }))
      .sort((a, b) => Number(a.name === null) - Number(b.name === null)),
    workingCount,
    mood:
      desk.length > 0
        ? "needsYou"
        : workingCount > 0 || ceoWorking
          ? "working"
          : open.length > 1
            ? "idle"
            : "sleeping",
  };
}
