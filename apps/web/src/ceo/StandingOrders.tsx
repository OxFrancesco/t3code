import { useAtomValue } from "@effect/atom-react";
import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ScheduledTask } from "@t3tools/contracts";
import { Link } from "@tanstack/react-router";
import { useGT, useMessages } from "gt-react";
import { useState } from "react";

import { ScheduledRelativeLabel } from "~/components/settings/ScheduledRelativeLabel";
import { scheduleLabel } from "~/components/settings/scheduledTasksSettings.logic";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { stackedThreadToast, toastManager } from "~/components/ui/toast";
import { useClientSettings } from "~/hooks/useSettings";
import { useEnvironmentQuery } from "~/state/query";
import { serverEnvironment } from "~/state/server";
import { useAtomCommand } from "~/state/use-atom-command";
import { isCeoThread, useCeoView } from "./ceoThread";

const ORDERS_TASK_TITLE = "Master thread";

/** The CEO's recurring instructions: the scheduled task that wakes its thread. */
export function StandingOrders(props: { readonly environmentId: EnvironmentId }) {
  const { environmentId } = props;
  const gt = useGT();
  const query = useEnvironmentQuery(
    serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
    useMessages(),
  );
  const task = query.data?.tasks.find(
    (item) => isCeoThread(item.threadId) && item.title === ORDERS_TASK_TITLE,
  );
  if (task) {
    return <Orders environmentId={environmentId} task={task} timeZone={query.data?.timeZone} />;
  }
  if (query.data === null && query.error === null) return <Skeleton className="mt-4 h-24 w-full" />;
  return (
    <div className="flex flex-col items-start gap-3 py-4 text-sm text-muted-foreground">
      <p>{query.error ?? gt`There are no standing orders for this thread.`}</p>
      <Button
        size="sm"
        variant="outline"
        render={<Link to="/settings/scheduled-tasks" search={{ environmentId }} />}
      >
        {gt`Open scheduled tasks`}
      </Button>
    </div>
  );
}

function Orders(props: {
  readonly environmentId: EnvironmentId;
  readonly task: ScheduledTask;
  readonly timeZone: string | undefined;
}) {
  const { environmentId, task } = props;
  const gt = useGT();
  const m = useMessages();
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  const canEdit = useAtomValue(serverEnvironment.upsertScheduledTask.permissionAtom(environmentId));
  const setEnabled = useAtomCommand(serverEnvironment.setScheduledTaskEnabled, {
    label: "standing orders toggle",
  });
  const upsert = useAtomCommand(serverEnvironment.upsertScheduledTask, {
    label: "standing orders save",
  });
  const draft = useCeoView((state) => state.ordersDraft);
  const [busy, setBusy] = useState(false);
  const { schedule } = task;
  const changedElsewhere = draft !== null && draft.base !== task.prompt;

  const reportFailure = (title: string, error: unknown) =>
    toastManager.add(
      stackedThreadToast({
        type: "error",
        title,
        description: thrownErrorMessage(error, m) ?? String(error),
      }),
    );

  const toggle = async (enabled: boolean) => {
    setBusy(true);
    const result = await setEnabled({ environmentId, input: { id: task.id, enabled } });
    setBusy(false);
    if (result._tag === "Failure" && !isAtomCommandInterrupted(result)) {
      reportFailure(gt`Could not update the standing orders`, squashAtomCommandFailure(result));
    }
  };

  const save = async () => {
    const prompt = draft?.text.trim();
    if (!prompt || busy || schedule.type === "webhook") return;
    setBusy(true);
    // Everything but the text goes back as stored; omitted fields keep their stored values.
    const result = await upsert({
      environmentId,
      input: {
        id: task.id,
        requireExisting: true,
        title: task.title,
        prompt,
        enabled: task.enabled,
        schedule,
        projectId: task.projectId,
        workspaceStrategy: task.workspaceStrategy,
        modelSelection: task.modelSelection,
        runtimeMode: task.runtimeMode,
        interactionMode: task.interactionMode,
      },
    });
    setBusy(false);
    if (result._tag === "Success") useCeoView.setState({ ordersDraft: null });
    else if (!isAtomCommandInterrupted(result)) {
      reportFailure(gt`Could not save the standing orders`, squashAtomCommandFailure(result));
    }
  };

  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex items-center gap-3">
        <Switch
          checked={task.enabled}
          disabled={!canEdit || busy}
          aria-label={gt`Run the standing orders`}
          onCheckedChange={(enabled) => void toggle(enabled)}
        />
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          {scheduleLabel(schedule, timestampFormat, props.timeZone, task.nextRunAt, m)}
          {task.enabled && task.nextRunAt !== null ? (
            <>
              {" · "}
              {gt`next`} <ScheduledRelativeLabel value={task.nextRunAt} />
            </>
          ) : task.enabled ? null : (
            ` · ${gt`off`}`
          )}
        </p>
        {draft === null && canEdit && schedule.type !== "webhook" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              useCeoView.setState({ ordersDraft: { base: task.prompt, text: task.prompt } })
            }
          >
            {gt`Edit`}
          </Button>
        ) : null}
      </div>
      {draft === null ? (
        <p dir="auto" className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
          {task.prompt}
        </p>
      ) : (
        <>
          <Textarea
            autoFocus
            rows={11}
            value={draft.text}
            disabled={busy}
            aria-label={gt`Standing orders`}
            onChange={(event) =>
              useCeoView.setState({ ordersDraft: { ...draft, text: event.currentTarget.value } })
            }
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
              event.preventDefault();
              if (!changedElsewhere) void save();
            }}
          />
          {changedElsewhere ? (
            <p role="alert" className="text-sm text-warning-foreground">
              {gt`The saved orders changed while you were editing. Saving replaces them with your text.`}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => useCeoView.setState({ ordersDraft: null })}
            >
              {gt`Cancel`}
            </Button>
            <Button size="sm" disabled={busy || !draft.text.trim()} onClick={() => void save()}>
              {changedElsewhere ? gt`Replace` : gt`Save`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
