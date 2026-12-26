import { ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";

/** A link that opens a new tab, so that text not yet saved on this page stays. */
export function NewTabLink({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank">
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
        <ExternalLink data-icon="inline-end" aria-hidden />
      </a>
    </Button>
  );
}
