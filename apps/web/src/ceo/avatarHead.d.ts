export type CeoMood = "idle" | "working" | "needsYou" | "sleeping";

export interface AvatarHead {
  readonly say: (text: string, ms?: number) => void;
  readonly poke: () => void;
  readonly setMood: (mood: CeoMood) => void;
  readonly dispose: () => void;
}

export function createAvatarHead(
  container: HTMLElement,
  options: {
    readonly THREE: typeof import("three");
    readonly mood?: CeoMood;
    readonly onPoke?: () => void;
    readonly interactive?: boolean;
    /** Caps the drawing rate; 0 follows the display. */
    readonly fps?: number;
  },
): AvatarHead;
