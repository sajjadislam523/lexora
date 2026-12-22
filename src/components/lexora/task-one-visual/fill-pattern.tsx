export type FillPatternKind = "hatch" | "dots" | "lines";

const TILE = 5;

/**
 * A fill that tells one mark from another without colour. Reference it as `url(#id)`. An id is
 * looked up in the whole page, so build it from `useId()`.
 */
export function FillPattern({
  id,
  kind,
  stroke,
  fill,
}: {
  id: string;
  kind: FillPatternKind;
  /** The series' own colour, as `stroke-*` and `fill-*` utilities. */
  stroke: string;
  fill: string;
}) {
  return (
    <pattern
      id={id}
      width={TILE}
      height={TILE}
      patternUnits="userSpaceOnUse"
      patternTransform={kind === "hatch" ? "rotate(45)" : undefined}
    >
      <rect width={TILE} height={TILE} className="fill-card" />
      {kind === "hatch" ? (
        <line x1={1} x2={1} y1={0} y2={TILE} strokeWidth={2} className={stroke} />
      ) : null}
      {kind === "dots" ? <circle cx={2.5} cy={2.5} r={1.4} className={fill} /> : null}
      {kind === "lines" ? (
        <line x1={0} x2={TILE} y1={2} y2={2} strokeWidth={1.75} className={stroke} />
      ) : null}
    </pattern>
  );
}
