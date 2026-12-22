import { Tabs } from "@base-ui/react/tabs";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { Link } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { useEffect, useRef, useState } from "react";

import {
  RelativeTimeLabel,
  resolveSidebarThreadStatus,
  ThreadTopStatusLabel,
} from "~/components/sidebar/SidebarThreadRow";
import { Button } from "~/components/ui/button";
import { appendToActivePrompt } from "~/linearTasks/composerBridge";
import { useQuietThreadShell } from "~/state/entities";
import { textDirection } from "~/textDirection";
import { buildThreadRouteParams } from "~/threadRoutes";
import { CeoAvatar, type CeoAvatarHandle } from "./CeoAvatar";
import { AT_WORK, setCeoPageOpen, useCeoBrief, type CeoBrief } from "./ceoThread";
import { StandingOrders } from "./StandingOrders";
import { useThreadLine } from "./threadLine";

type CeoTab = "desk" | "team" | "orders";

/** Covers the conversation of the CEO thread; the message box below stays in use. */
export default function CeoPage(props: {
  readonly threadRef: ScopedThreadRef;
  /** Height the message box covers at the bottom. */
  readonly bottomInset: number;
  readonly onFocusComposer: () => void;
}) {
  const gt = useGT();
  const brief = useCeoBrief();
  const avatarRef = useRef<CeoAvatarHandle>(null);
  const pokes = useRef(0);
  const [picked, setPicked] = useState<CeoTab | null>(null);
  const tab = picked ?? (brief.desk.length > 0 ? "desk" : "team");
  useShowReplyAfterSending(props.threadRef);

  const headline =
    brief.desk.length === 1
      ? gt`1 thread needs you`
      : brief.desk.length > 1
        ? gt`${{ count: brief.desk.length }} threads need you`
        : gt`Nothing needs you`;
  const working =
    brief.workingCount === 1
      ? gt`1 thread is working`
      : brief.workingCount > 1
        ? gt`${{ count: brief.workingCount }} threads are working`
        : gt`Nobody is working right now`;

  const answerPoke = () => {
    const thread = brief.desk[pokes.current++ % Math.max(1, brief.desk.length)];
    avatarRef.current?.say(thread ? thread.title : working);
  };
  const draft = (text: string) => {
    if (appendToActivePrompt(text)) props.onFocusComposer();
  };

  return (
    <div
      data-ceo-page
      className="absolute inset-x-0 top-0 z-10 scrollbar-gutter-both overflow-y-auto bg-background"
      style={{ bottom: props.bottomInset }}
    >
      <div className="chat-composer-lane w-full">
        <div className="mx-auto w-full max-w-(--chat-content-max-width) pt-4 pb-8">
          <div className="flex flex-col items-center gap-x-6 gap-y-2 sm:flex-row">
            <CeoAvatar ref={avatarRef} mood={brief.mood} className="size-44" onPoke={answerPoke} />
            <div className="flex min-w-0 flex-1 flex-col items-center gap-3 text-center sm:items-start sm:text-start">
              <div>
                <h2 className="text-xl font-semibold text-balance">{headline}</h2>
                <p className="text-sm text-muted-foreground">{working}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => draft(gt`What do you need from me today, most urgent first?`)}
                >
                  {gt`What do you need?`}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => draft(gt`Check every thread that is stuck and get it moving.`)}
                >
                  {gt`Unblock the team`}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => draft(gt`Give this to the right thread: `)}
                >
                  {gt`Delegate something`}
                </Button>
              </div>
            </div>
          </div>
          <Tabs.Root
            value={tab}
            onValueChange={(value) => setPicked(value as CeoTab)}
            className="mt-5"
          >
            <Tabs.List
              activateOnFocus
              aria-label={gt`CEO`}
              className="-mx-1 flex gap-4 border-b max-sm:justify-between max-sm:gap-2"
            >
              <TabLabel value="desk" count={brief.desk.length}>{gt`On your desk`}</TabLabel>
              <TabLabel value="team">{gt`The team`}</TabLabel>
              <TabLabel value="orders">{gt`Standing orders`}</TabLabel>
            </Tabs.List>
            <Tabs.Panel value="desk" className="outline-none">
              {brief.desk.length > 0 ? (
                <ThreadList threads={brief.desk} />
              ) : (
                <p className="py-6 text-sm text-muted-foreground">
                  {gt`Approvals, questions and failed runs land here.`}
                </p>
              )}
            </Tabs.Panel>
            <Tabs.Panel value="team" className="outline-none">
              <Team brief={brief} />
            </Tabs.Panel>
            <Tabs.Panel value="orders" className="outline-none">
              <StandingOrders environmentId={props.threadRef.environmentId} />
            </Tabs.Panel>
          </Tabs.Root>
        </div>
      </div>
    </div>
  );
}

/** Goes to the conversation once he sends a message, so the reply is in view. */
function useShowReplyAfterSending(threadRef: ScopedThreadRef) {
  const shell = useQuietThreadShell(threadRef);
  // Undefined until the thread loads; null while he has written nothing in it.
  const sentAt = shell === null ? undefined : (shell.latestUserAuthoredMessageAt ?? null);
  const previous = useRef(sentAt);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reacts to a message arriving in the thread, from here or another device
  useEffect(() => {
    if (previous.current !== undefined && sentAt !== previous.current) setCeoPageOpen(false);
    previous.current = sentAt;
  }, [sentAt]);
}

function TabLabel(props: {
  readonly value: CeoTab;
  readonly count?: number;
  readonly children: string;
}) {
  return (
    <Tabs.Tab
      value={props.value}
      className="-mb-px cursor-pointer border-b-2 border-transparent px-1 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-active:border-primary data-active:text-foreground"
    >
      {props.children}
      {props.count ? <span className="ms-1.5 tabular-nums">{props.count}</span> : null}
    </Tabs.Tab>
  );
}

function Team({ brief }: { readonly brief: CeoBrief }) {
  const gt = useGT();
  if (brief.teams.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">{gt`No open threads.`}</p>;
  }
  return brief.teams.map((team) => (
    <section key={team.id} aria-label={team.name ?? gt`No group`} className="pt-5">
      <h3 dir="auto" className="truncate text-xs font-medium text-muted-foreground">
        {team.name ?? gt`No group`}
      </h3>
      <ThreadList threads={team.threads} />
    </section>
  ));
}

function ThreadList({ threads }: { readonly threads: ReadonlyArray<EnvironmentThreadShell> }) {
  return (
    <ul className="divide-y">
      {threads.map((thread) => (
        <ThreadRow key={`${thread.environmentId}:${thread.id}`} thread={thread} />
      ))}
    </ul>
  );
}

function ThreadRow({ thread }: { readonly thread: EnvironmentThreadShell }) {
  const gt = useGT();
  const { status, topStatus } = resolveSidebarThreadStatus(
    thread,
    thread.lastVisitedAt ?? undefined,
    null,
    gt,
  );
  const reply = useThreadLine(thread, AT_WORK.has(status));
  return (
    <li>
      <Link
        to="/$environmentId/$threadId"
        params={buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id))}
        className="group/ceo-row -mx-2 block rounded-md px-2 py-2.5 outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="flex items-center gap-3">
          <span
            dir={textDirection(thread.title)}
            className="min-w-0 flex-1 truncate text-sm font-medium"
          >
            {thread.title}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {topStatus ? (
              <ThreadTopStatusLabel topStatus={topStatus} status={status} thread={thread} />
            ) : (
              <RelativeTimeLabel timestamp={thread.updatedAt} />
            )}
          </span>
        </span>
        {reply ? (
          <span dir="auto" className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
            {reply}
          </span>
        ) : null}
      </Link>
    </li>
  );
}
