import { useGT } from "gt-react";

import { Button } from "~/components/ui/button";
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
        <Button
          variant="ghost-muted"
          size="icon-sm"
          aria-label={label}
          className="me-1.5 shrink-0 [-webkit-app-region:no-drag]"
          onClick={() => setCeoPageOpen(!pageOpen)}
        />
      }
      label={label}
    >
      <CeoIcon className="size-6" />
    </SharedTooltipTrigger>
  );
}
