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

export type DataTableData = {
  caption: string;
  /** The heading of the row-label column. */
  rowHeader: string;
  columns: string[];
  /** One cell per column: a number, or short text. */
  rows: { label: string; values: (number | string)[] }[];
};

/** A visual's exact figures, closed until the reader asks for them. */
export function DataTable({
  data,
  format,
}: {
  data: DataTableData;
  format: (value: number) => string;
}) {
  return (
    <details className="rounded-md border border-border-subtle px-3.5 py-2.5">
      <summary className="cursor-pointer rounded-xs type-label text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Show the data as a table
      </summary>
      <div className="mt-3">
        <Table className="caption-top">
          <TableCaption className="mt-0 mb-2 text-left">{data.caption}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="pl-0 whitespace-normal">
                {data.rowHeader}
              </TableHead>
              {data.columns.map((column) => (
                <TableHead
                  key={column}
                  scope="col"
                  className="px-1.5 text-right whitespace-normal last:pr-0"
                >
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((row) => (
              <TableRow key={row.label}>
                <th scope="row" className="py-2 pr-3 text-left type-label text-foreground">
                  {row.label}
                </th>
                {row.values.map((value, index) => (
                  <TableCell
                    key={data.columns[index]}
                    className={cn(
                      "px-1.5 text-right last:pr-0",
                      typeof value === "number" && "type-mono tabular-nums",
                    )}
                  >
                    {typeof value === "number" ? format(value) : value}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </details>
  );
}
