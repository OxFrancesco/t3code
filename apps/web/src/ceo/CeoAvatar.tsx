import { useEffect, useEffectEvent, useRef, useState, type Ref, useImperativeHandle } from "react";

import { cn } from "~/lib/utils";
import type { AvatarHead, CeoMood } from "./avatarHead";
import flatAvatar from "./avatar2d.webp";
import { useCeoBrief } from "./ceoThread";

export interface CeoAvatarHandle {
  readonly say: (text: string) => void;
}

/** His avatar in 3D. The flat drawing shows until it loads, and stays where 3D can't run. */
export function CeoAvatar(props: {
  readonly mood: CeoMood;
  readonly className?: string;
  /** Reacts to dragging, clicks and the keyboard. Icons inside a button leave that to it. */
  readonly onPoke?: (() => void) | undefined;
  readonly ref?: Ref<CeoAvatarHandle>;
}) {
  const interactive = props.onPoke !== undefined;
  const containerRef = useRef<HTMLSpanElement>(null);
  const headRef = useRef<AvatarHead | null>(null);
  const [live, setLive] = useState(false);
  const poke = useEffectEvent(() => props.onPoke?.());
  const readMood = useEffectEvent(() => props.mood);

  useImperativeHandle(props.ref, () => ({ say: (text) => headRef.current?.say(text, 3200) }), []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- owns the WebGL scene inside this element
  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    let head: AvatarHead | null = null;
    let cancelled = false;
    const stop = () => {
      head?.dispose();
      head = null;
      headRef.current = null;
      setLive(false);
    };
    void Promise.all([import("three"), import("./avatarHead")])
      .then(([THREE, { createAvatarHead }]) => {
        if (cancelled) return;
        head = createAvatarHead(container, {
          THREE,
          mood: readMood(),
          interactive,
          fps: interactive ? 0 : 20,
          onPoke: () => poke(),
        });
        container.querySelector("canvas")?.addEventListener("webglcontextlost", stop);
        headRef.current = head;
        setLive(true);
      })
      // No WebGL, or the file didn't load: the drawing stays.
      .catch(() => undefined);
    return () => {
      cancelled = true;
      stop();
    };
  }, [interactive]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- passes the mood to the WebGL scene
  useEffect(() => {
    headRef.current?.setMood(props.mood);
  }, [props.mood]);

  return (
    <span
      ref={containerRef}
      data-ceo-avatar={live ? "3d" : "flat"}
      className={cn(
        "relative block shrink-0 [&>canvas]:rounded-full [&>canvas]:focus-visible:ring-2 [&>canvas]:focus-visible:ring-ring [&>canvas]:focus-visible:ring-inset",
        props.className,
      )}
    >
      {live ? null : (
        <img src={flatAvatar} alt="" className="absolute inset-0 size-full rounded-full" />
      )}
    </span>
  );
}

/** The small live head for the sidebar row and the thread header. */
export function CeoIcon(props: { readonly className?: string }) {
  const { mood } = useCeoBrief();
  return <CeoAvatar mood={mood} {...props} />;
}
