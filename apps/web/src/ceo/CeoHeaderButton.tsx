import { useGT } from "gt-react";

import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { CeoIcon } from "./CeoAvatar";
import { setCeoPageOpen, useCeoView } from "./ceoThread";

/** Switches the thread between the CEO page and its conversation. */
export function CeoHeaderButton() {
  const gt = useGT();
  const pageOpen = useCeoView((state) => state.pageOpen);
  const label = pageOpen ? gt`Show conversation` : gt`Show CEO page`;
  return (
    <SharedTooltipTrigger
      render={
        // A face, not a T3 button: those are square and fill with the theme's selection color.
        <button
          type="button"
          aria-label={label}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none transition-[background-color,scale] duration-150 [-webkit-app-region:no-drag] hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-safe:active:scale-95"
          onClick={() => setCeoPageOpen(!pageOpen)}
        />
      }
      label={label}
    >
      <CeoIcon className="size-6" />
    </SharedTooltipTrigger>
  );
}
