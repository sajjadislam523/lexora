import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { ScrollHint } from "./scroll-hint";
import {
  cellText,
  DISCLOSED_TABLE_REM,
  isNumeric,
  OPEN_TABLE_REM,
  tableMinWidth,
  type FigureTableData,
} from "./table-layout";

/** Cell gutters, flush with the table's right edge. */
const GUTTERS = "px-1.5 last:pr-0 sm:px-3 sm:last:pr-0";

/**
 * A table of a visual's figures. Wider than a phone, it scrolls on its own, can be focused and
 * scrolled with the keyboard, and keeps the row labels in view.
 */
export function FigureTable({
  data,
  label,
  room = OPEN_TABLE_REM,
}: {
  data: FigureTableData;
  /** The table's name for screen readers. */
  label: string;
  /** The width it has on a phone, in rem. */
  room?: number;
}) {
  const minWidth = tableMinWidth(data);
  const scrolls = minWidth > room;
  const rowLabel = cn("pr-1.5 pl-0 text-left sm:pr-3", scrolls && "sticky left-0 bg-card");
  const align = (column: number) => (isNumeric(data, column) ? "text-right" : "text-left");
  return (
    <>
      {scrolls ? <ScrollHint whole="every column" /> : null}
      <Table
        aria-label={label}
        className="caption-top"
        style={scrolls ? { minWidth: `${minWidth}rem` } : undefined}
        containerProps={
          scrolls
            ? {
                tabIndex: 0,
                role: "group",
                "aria-label": `${label} (scrolls sideways)`,
                className: "rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
              }
            : undefined
        }
      >
        {data.caption ? (
          <TableCaption className="mt-0 mb-2 text-left text-muted-foreground">
            {data.caption}
          </TableCaption>
        ) : null}
        <TableHeader>
          <TableRow>
            <TableHead
              scope="col"
              className={cn("tracking-normal whitespace-normal normal-case", rowLabel)}
            >
              {data.rowHeader}
            </TableHead>
            {data.columns.map((heading, column) => (
              <TableHead
                key={heading}
                scope="col"
                className={cn(
                  "tracking-normal whitespace-normal normal-case",
                  GUTTERS,
                  align(column),
                )}
              >
                {heading}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.rows.map((row) => (
            <TableRow key={row.label} className="hover:bg-transparent">
              <th scope="row" className={cn("py-2 type-label text-foreground", rowLabel)}>
                {row.label}
              </th>
              {row.values.map((value, column) => (
                <TableCell
                  key={data.columns[column]}
                  className={cn(
                    "whitespace-normal",
                    GUTTERS,
                    align(column),
                    typeof value === "number"
                      ? "type-mono tabular-nums"
                      : "type-caption text-muted-foreground",
                  )}
                >
                  {cellText(value)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

/** The exact figures of a visual that is drawn, closed until the reader asks for them. */
export function DataTable({ data, label }: { data: FigureTableData; label: string }) {
  return (
    <details className="rounded-md border border-border-subtle px-3.5 py-2.5">
      <summary className="cursor-pointer rounded-xs type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Show the data as a table
      </summary>
      <div className="mt-3">
        <FigureTable data={data} label={label} room={DISCLOSED_TABLE_REM} />
      </div>
    </details>
  );
}
