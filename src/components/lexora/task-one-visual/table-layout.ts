/** The table a Task 1 visual is, or carries its exact figures in. Pure. */
import { formatNumber, longestWord } from "./text";

export type FigureTableData = {
  /** What the figures measure, above the table. */
  caption?: string;
  /** The heading of the row-label column. */
  rowHeader: string;
  columns: string[];
  /** One cell per column: a number, or short text ("not on sale"). */
  rows: { label: string; values: (number | string)[] }[];
};

/** The widest table, in rem, that fits a 390px screen: on its own, and inside a disclosure. */
export const OPEN_TABLE_REM = 19.75;
export const DISCLOSED_TABLE_REM = 17.75;

const CHAR_REM = 0.5;
const GUTTERS_REM = 0.75;

export const cellText = (value: number | string) =>
  typeof value === "number" ? formatNumber(value) : value;

/** A column with any number in it lines up on the right; a column of words on the left. */
export const isNumeric = ({ rows }: FigureTableData, column: number) =>
  rows.some((row) => typeof row.values[column] === "number");

/** The narrowest table in which no word touches the next column, in rem. */
export function tableMinWidth({ rowHeader, columns, rows }: FigureTableData) {
  const rowLabels = longestWord([rowHeader, ...rows.map((row) => row.label)]);
  return columns.reduce(
    (width, heading, column) => {
      const cells = rows.map((row) => cellText(row.values[column]!));
      return width + longestWord([heading, ...cells]) * CHAR_REM + GUTTERS_REM;
    },
    // The first column has no gutter on its outer edge.
    rowLabels * CHAR_REM + GUTTERS_REM / 2,
  );
}
