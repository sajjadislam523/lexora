import { ArrowLeft } from "lucide-react";
import Link from "next/link";

/** The way back, above a page's title. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    // In a block of its own, so the link's negative margin doesn't cancel the space below it.
    <div>
      <Link
        href={href}
        className="-my-1 inline-flex items-center gap-1.5 rounded-sm py-1 type-label text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {children}
      </Link>
    </div>
  );
}
