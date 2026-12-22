import { Tabs } from "@base-ui/react/tabs";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { Link } from "@tanstack/react-router";
import { useGT } from "gt-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { ThreadGroupIcon } from "~/components/ProjectFavicon";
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
import type { DeskEntry } from "./deskList";
import { StandingOrders } from "./StandingOrders";
import { useThreadLine } from "./threadLine";

type CeoTab = "desk" | "team" | "orders";

const SETTLED_LOOK: ReadonlySet<string> = new Set(["done", "woke"]);

/**
 * Takes the place of the CEO thread's conversation. It has no background, so a theme's wallpaper
 * runs behind it, and it scrolls under the message box as the conversation does.
 */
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
        : brief.deskCertain
          ? gt`Nothing needs you`
          : gt`No approvals or questions open`;
  const working =
    brief.workingCount === 1
      ? gt`1 thread is working`
      : brief.workingCount > 1
        ? gt`${{ count: brief.workingCount }} threads are working`
        : gt`Nobody is working right now`;

  const answerPoke = () => {
    const entry = brief.desk[pokes.current++ % Math.max(1, brief.desk.length)];
    avatarRef.current?.say(entry ? (entry.need ?? entry.thread.title) : working);
  };
  const draft = (text: string) => {
    if (appendToActivePrompt(text)) props.onFocusComposer();
  };

  return (
    <div data-ceo-page className="absolute inset-0 z-10">
      {/* Keeps text readable over a theme's wallpaper. It is the page's own color, so without one it
          can't be seen, and its edges fade so that it never looks like a card. */}
      <div aria-hidden className="chat-composer-lane pointer-events-none absolute inset-0">
        <div className="mx-auto h-full max-w-(--chat-content-max-width) [--veil-edge:0.75rem] sm:[--veil-edge:3rem]">
          <div
            className="mx-[calc(-1*var(--veil-edge))] h-full bg-background/50"
            style={{
              maskImage:
                "linear-gradient(to right, transparent, black var(--veil-edge), black calc(100% - var(--veil-edge)), transparent)",
            }}
          />
        </div>
      </div>
      {/* Rows fade out behind the message box instead of showing again below it. */}
      <div
        data-ceo-scroll
        className="absolute inset-0"
        style={{
          maskImage: `linear-gradient(to top, transparent 1rem, black ${props.bottomInset}px)`,
        }}
      >
        <div
          className="topbar-scroll-fade scrollbar-gutter-both h-full overflow-y-auto overscroll-y-contain"
          style={{ paddingBottom: props.bottomInset }}
        >
          <div className="chat-composer-lane w-full">
            <div className="mx-auto w-full max-w-(--chat-content-max-width) pt-(--workspace-titlebar-scroll-fade-height) pb-6">
              <div className="flex flex-col items-center gap-x-6 gap-y-2 sm:flex-row">
                <CeoAvatar
                  ref={avatarRef}
                  mood={brief.mood}
                  className="-mt-2 -mb-3 size-52 sm:-ms-2"
                  onPoke={answerPoke}
                />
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
                className="mt-4"
              >
                <Tabs.List
                  activateOnFocus
                  aria-label={gt`CEO`}
                  className="flex gap-6 border-b max-sm:justify-between max-sm:gap-2"
                >
                  <TabLabel value="desk" count={brief.desk.length}>{gt`On your desk`}</TabLabel>
                  <TabLabel value="team">{gt`The team`}</TabLabel>
                  <TabLabel value="orders">{gt`Standing orders`}</TabLabel>
                </Tabs.List>
                <Tabs.Panel value="desk" className="outline-none">
                  {brief.desk.length > 0 ? (
                    <ul className="divide-y">
                      {brief.desk.map((entry) => (
                        <DeskRow
                          key={`${entry.thread.environmentId}:${entry.thread.id}`}
                          {...entry}
                        />
                      ))}
                    </ul>
                  ) : (
                    <p className="py-6 text-sm text-muted-foreground">
                      {gt`Approvals, questions and decisions for you land here.`}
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

// The label starts at the message box's edge. The hit area and focus ring reach past it.
function TabLabel(props: {
  readonly value: CeoTab;
  readonly count?: number;
  readonly children: string;
}) {
  return (
    <Tabs.Tab
      value={props.value}
      className="group/ceo-tab -mx-2 -mb-px cursor-pointer rounded-md px-2 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-active:text-foreground"
    >
      {/* The theme's accent is `ring`; `primary` is a hue it derives for solid buttons. */}
      <span className="block border-b-2 border-transparent py-2 group-data-active/ceo-tab:border-ring">
        {props.children}
        {props.count ? <span className="ms-1.5 tabular-nums">{props.count}</span> : null}
      </span>
    </Tabs.Tab>
  );
}

function Team({ brief }: { readonly brief: CeoBrief }) {
  const gt = useGT();
  if (brief.teams.length === 0) {
    return <p className="py-6 text-sm text-muted-foreground">{gt`No open threads.`}</p>;
  }
  const grouped = brief.teams.some((team) => team.name !== null);
  return brief.teams.map((team) => (
    <section
      key={team.id}
      aria-label={team.name ?? gt`No group`}
      className={grouped ? "pt-6" : "pt-2"}
    >
      {grouped ? (
        <h3 className="mb-1 flex items-center gap-2 border-b pb-1.5 text-sm font-semibold">
          {team.icon ? <ThreadGroupIcon icon={team.icon} className="size-4 shrink-0" /> : null}
          <span dir="auto" className="min-w-0 truncate">
            {team.name ?? gt`No group`}
          </span>
        </h3>
      ) : null}
      <ul>
        {team.threads.map((thread) => (
          <TeamRow key={`${thread.environmentId}:${thread.id}`} thread={thread} />
        ))}
      </ul>
    </section>
  ));
}

function DeskRow({ thread, need, since }: DeskEntry) {
  return (
    <ThreadRow
      thread={thread}
      waitingSince={need === null ? undefined : (since ?? thread.updatedAt)}
    >
      {need === null ? (
        <LastReply thread={thread} />
      ) : (
        <span dir="auto" className="mt-0.5 block text-sm wrap-anywhere text-muted-foreground">
          {need}
        </span>
      )}
    </ThreadRow>
  );
}

function TeamRow({ thread }: { readonly thread: EnvironmentThreadShell }) {
  return (
    <ThreadRow thread={thread} compact>
      <LastReply thread={thread} compact />
    </ThreadRow>
  );
}

function LastReply(props: { readonly thread: EnvironmentThreadShell; readonly compact?: boolean }) {
  const { status } = resolveSidebarThreadStatus(props.thread, undefined, null, useGT());
  const reply = useThreadLine(props.thread, AT_WORK.has(status));
  if (reply === null) return null;
  return (
    <span
      dir="auto"
      className={
        props.compact
          ? "block truncate text-xs text-muted-foreground"
          : "mt-0.5 line-clamp-2 text-sm text-muted-foreground"
      }
    >
      {reply}
    </span>
  );
}

function ThreadRow(props: {
  readonly thread: EnvironmentThreadShell;
  /** Set on the CEO's own entries: a finished run still waits on him, so "Done" would mislead. */
  readonly waitingSince?: string | undefined;
  readonly compact?: boolean;
  readonly children: ReactNode;
}) {
  const { thread } = props;
  const gt = useGT();
  const { status, topStatus } = resolveSidebarThreadStatus(
    thread,
    thread.lastVisitedAt ?? undefined,
    null,
    gt,
  );
  return (
    <li>
      <Link
        to="/$environmentId/$threadId"
        params={buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id))}
        className={`-mx-2 block rounded-md px-2 outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${props.compact ? "py-1.5" : "py-2.5"}`}
      >
        <span className="flex items-center gap-3">
          <span
            dir={textDirection(thread.title)}
            className="min-w-0 flex-1 truncate text-sm font-medium"
          >
            {thread.title}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">
            {topStatus &&
            (props.waitingSince === undefined || !SETTLED_LOOK.has(topStatus.icon)) ? (
              <ThreadTopStatusLabel topStatus={topStatus} status={status} thread={thread} />
            ) : (
              <RelativeTimeLabel timestamp={props.waitingSince ?? thread.updatedAt} />
            )}
          </span>
        </span>
        {props.children}
      </Link>
    </li>
  );
}
