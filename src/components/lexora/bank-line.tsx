import Link from "next/link";

/**
 * "12 saved · 8 learning · 2 known · 5 due": the bank's own filter counts, as text links into
 * those filters. No tiles and no zeros; a due sense is also counted under its stage, as in the
 * bank.
 */
export function BankLine({
  links,
}: {
  links: { filter: string; count: number; label: string; href: string }[];
}) {
  return (
    <p className="type-body text-muted-foreground">
      {links.map((link, index) => (
        <span key={link.filter}>
          {index > 0 ? <span aria-hidden> · </span> : null}
          <Link
            href={link.href}
            className="-my-1 rounded-sm py-1 text-ink underline-offset-4 hover:underline"
          >
            {link.count} {link.label}
            <span className="sr-only">
              {link.filter === "all" ? ": open your language bank" : ": show in your language bank"}
            </span>
          </Link>
        </span>
      ))}
    </p>
  );
}
