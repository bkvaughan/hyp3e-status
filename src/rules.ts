// Pure logic: no SDK imports, so everything here can be unit tested.
// Condition effects are summarised from Hyperborea 3E Vol. I, Tables 139-140
// (p.264) and the unarmed combat rules (p.271).

/** Token metadata key. One key holding one object, as all extensions share item.metadata. */
export const METADATA_KEY = "com.hyp3e-status/conditions";

export interface ConditionDef {
  id: string;
  label: string;
  /** Short rules reminder, in our own words. */
  effect: string;
  /** Printed page in Vol. I. */
  page: number;
  /** Badge background colour. */
  color: string;
  /** Glyph as an SVG path in a 24x24 box, using only absolute M L Q C Z. */
  icon: string;
  /** Fill the glyph instead of only stroking it. */
  filled?: boolean;
}

/** A circle as four cubic curves, because the map's path items have no arc command. */
function circle(cx: number, cy: number, r: number): string {
  const k = +(r * 0.5523).toFixed(3);
  return (
    `M${cx + r} ${cy} ` +
    `C${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} ` +
    `C${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} ` +
    `C${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r} ` +
    `C${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy} Z`
  );
}

const WEIGHT = "M7 10 L17 10 L20 20 L4 20 Z M9 10 C9 4 15 4 15 10";

// Colours group conditions by how severe the AC effect is:
// red = auto-hit, orange = -4 AC, amber = -2 AC, others by theme.
export const CONDITIONS: readonly ConditionDef[] = [
  {
    id: "defenceless",
    label: "Defenceless",
    effect: "Hit automatically, or slain outright. Bound, paralysed, asleep or unconscious.",
    page: 264,
    color: "#c62828",
    icon: "M12 3 L19 6 L19 12 Q19 18 12 21 Q5 18 5 12 L5 6 Z M4 20 L20 4",
  },
  {
    id: "prone",
    label: "Prone",
    effect: "-4 AC. Cannot attack.",
    page: 264,
    color: "#e65100",
    icon: `${circle(5.5, 14.5, 2)} M9 16 L20 16 M3 20 L21 20`,
  },
  {
    id: "stunned",
    label: "Stunned",
    effect: "-4 AC. Can only stagger at half movement.",
    page: 264,
    color: "#e65100",
    icon: "M12 4 L14.1 9.2 L19.6 9.5 L15.3 13.1 L16.7 18.5 L12 15.5 L7.3 18.5 L8.7 13.1 L4.4 9.5 L9.9 9.2 Z",
  },
  {
    id: "overborne",
    label: "Overborne",
    effect: "Counts as prone: -4 AC, cannot attack. Test of strength to break free.",
    page: 271,
    color: "#e65100",
    icon: "M12 3 L12 12 M8 8 L12 12 L16 8 M5 16.5 L19 16.5 M3 21 L21 21",
  },
  {
    id: "hindered",
    label: "Hindered",
    effect: "-2 AC. Off balance, held by a leg, or casting a spell.",
    page: 264,
    color: "#b26a00",
    icon: `${circle(7.5, 16.5, 4)} M10.5 13.5 L15 9 ${circle(17, 7, 2.5)}`,
  },
  {
    id: "grappled",
    label: "Grappled",
    effect: "Hindered: -2 AC. Only small weapons (WC 0-2), at -2 to hit. Test of strength to escape.",
    page: 271,
    color: "#b26a00",
    icon: `${circle(9, 12, 5)} ${circle(15, 12, 5)}`,
  },
  {
    id: "knocked-down",
    label: "Knocked down",
    effect: "Hindered: -2 AC, for 1 round.",
    page: 271,
    color: "#b26a00",
    icon: "M5 5 Q17 5 17 16 M13 12 L17 16 L21 12 M4 21 L20 21",
  },
  {
    id: "fleeing",
    label: "Fleeing",
    effect: "-2 AC. Each adjacent opponent gets one free attack.",
    page: 264,
    color: "#b26a00",
    icon: "M5 6 L11 12 L5 18 M13 6 L19 12 L13 18",
  },
  {
    id: "blind",
    label: "Blind",
    effect: "-4 to hit, AC and saves. Always loses initiative.",
    page: 264,
    color: "#6a1b9a",
    icon: `M2 12 Q12 3 22 12 Q12 21 2 12 Z ${circle(12, 12, 2.5)} M4 20 L20 4`,
  },
  {
    id: "invisible",
    label: "Invisible",
    effect: "+4 to hit and +4 AC. Ends on harming another creature.",
    page: 264,
    color: "#00838f",
    icon: "M6 20 L6 10 C6 2 18 2 18 10 L18 20 L15 17 L12 20 L9 17 Z M10 9.5 L10 11 M14 9.5 L14 11",
  },
  {
    id: "encumbered",
    label: "Encumbered",
    effect: "-1 AC, -10 MV.",
    page: 264,
    color: "#5d4037",
    icon: WEIGHT,
  },
  {
    id: "heavily-encumbered",
    label: "Heavily encumbered",
    effect: "-2 AC, -20 MV.",
    page: 264,
    color: "#3e2723",
    icon: WEIGHT,
    filled: true,
  },
  {
    id: "surprised",
    label: "Surprised",
    effect: "No action in round 1. May count as prone if caught completely unaware.",
    page: 266,
    color: "#1565c0",
    icon: `M12 4 L12 14 ${circle(12, 19, 1)}`,
  },
];

const BY_ID = new Map(CONDITIONS.map((c) => [c.id, c]));

export function getCondition(id: string): ConditionDef | undefined {
  return BY_ID.get(id);
}

/**
 * Reads the conditions stored on a token. Metadata is untyped JSON that any
 * client or older version may have written, so validate rather than cast.
 * Returns known ids only, without duplicates, in the canonical display order.
 */
export function parseConditions(raw: unknown): string[] {
  if (typeof raw !== "object" || raw === null) return [];
  const list = (raw as { conditions?: unknown }).conditions;
  if (!Array.isArray(list)) return [];
  const present = new Set(list.filter((v): v is string => typeof v === "string"));
  return CONDITIONS.filter((c) => present.has(c.id)).map((c) => c.id);
}

export function withCondition(current: string[], id: string, on: boolean): string[] {
  const present = new Set(current);
  if (on) present.add(id);
  else present.delete(id);
  return CONDITIONS.filter((c) => present.has(c.id)).map((c) => c.id);
}

export type SharedState = "all" | "some" | "none";

/** Whether a condition is on every, some or none of several tokens. */
export function sharedState(lists: string[][], id: string): SharedState {
  const count = lists.filter((list) => list.includes(id)).length;
  if (count === 0) return "none";
  return count === lists.length ? "all" : "some";
}

// ---- Glyph paths -----------------------------------------------------------

export type PathOp =
  | ["M", number, number]
  | ["L", number, number]
  | ["Q", number, number, number, number]
  | ["C", number, number, number, number, number, number]
  | ["Z"];

const ARG_COUNT: Record<string, number> = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };

/** Parses the restricted SVG path syntax used by the condition icons. */
export function parsePath(d: string): PathOp[] {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const ops: PathOp[] = [];
  let i = 0;
  while (i < tokens.length) {
    const letter = tokens[i++];
    const count = ARG_COUNT[letter];
    if (count === undefined) throw new Error(`Unsupported path command "${letter}"`);
    const args = tokens.slice(i, i + count).map(Number);
    if (args.length !== count || args.some(Number.isNaN)) {
      throw new Error(`Bad arguments for path command "${letter}"`);
    }
    i += count;
    ops.push([letter, ...args] as PathOp);
  }
  return ops;
}

export function scalePath(ops: PathOp[], factor: number): PathOp[] {
  return ops.map(([letter, ...args]) => [letter, ...args.map((n) => n * factor)] as PathOp);
}

/** Side length of the box the icons are drawn in. */
export const ICON_BOX = 24;

/** Disc behind each glyph, in the same 24x24 box. */
export const BADGE_DISC = circle(12, 12, 11.5);

// ---- Badge placement -------------------------------------------------------

export interface Box {
  x: number;
  y: number;
  width: number;
}

export interface BadgeLayout {
  size: number;
  slots: { x: number; y: number }[];
}

/**
 * Places badges in rows across the top of a token, left to right.
 * Badges shrink as the count grows so that all thirteen still fit on the token.
 */
export function badgeLayout(box: Box, count: number): BadgeLayout {
  const perRow = count <= 3 ? 3 : count <= 8 ? 4 : 5;
  const cell = box.width / perRow;
  const size = cell * 0.9;
  const inset = (cell - size) / 2;
  const slots = Array.from({ length: count }, (_, i) => ({
    x: box.x + (i % perRow) * cell + inset,
    y: box.y + Math.floor(i / perRow) * cell + inset,
  }));
  return { size, slots };
}
