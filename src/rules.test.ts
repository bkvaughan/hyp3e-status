import { describe, expect, it } from "vitest";
import {
  BADGE_DISC,
  CONDITIONS,
  badgeLayout,
  parseConditions,
  parsePath,
  scalePath,
  sharedState,
  withCondition,
} from "./rules";

describe("CONDITIONS", () => {
  it("has thirteen conditions with unique ids", () => {
    expect(CONDITIONS).toHaveLength(13);
    expect(new Set(CONDITIONS.map((c) => c.id)).size).toBe(13);
  });

  it("has an icon that parses for every condition", () => {
    for (const c of CONDITIONS) {
      expect(parsePath(c.icon).length, c.id).toBeGreaterThan(0);
    }
    expect(parsePath(BADGE_DISC).length).toBe(6);
  });

  it("keeps every icon inside the 24x24 box", () => {
    for (const c of CONDITIONS) {
      for (const [, ...args] of parsePath(c.icon)) {
        for (const n of args) {
          expect(n, c.id).toBeGreaterThanOrEqual(0);
          expect(n, c.id).toBeLessThanOrEqual(24);
        }
      }
    }
  });
});

describe("parseConditions", () => {
  it("returns nothing for missing or malformed metadata", () => {
    expect(parseConditions(undefined)).toEqual([]);
    expect(parseConditions(null)).toEqual([]);
    expect(parseConditions("prone")).toEqual([]);
    expect(parseConditions({})).toEqual([]);
    expect(parseConditions({ conditions: "prone" })).toEqual([]);
  });

  it("drops unknown ids, non-strings and duplicates", () => {
    expect(parseConditions({ conditions: ["prone", "nope", 3, "prone", null] })).toEqual(["prone"]);
  });

  it("returns ids in canonical order", () => {
    expect(parseConditions({ conditions: ["surprised", "blind", "defenceless"] })).toEqual([
      "defenceless",
      "blind",
      "surprised",
    ]);
  });
});

describe("withCondition", () => {
  it("adds in canonical order and does not duplicate", () => {
    expect(withCondition(["blind"], "prone", true)).toEqual(["prone", "blind"]);
    expect(withCondition(["prone"], "prone", true)).toEqual(["prone"]);
  });

  it("removes", () => {
    expect(withCondition(["prone", "blind"], "prone", false)).toEqual(["blind"]);
    expect(withCondition([], "prone", false)).toEqual([]);
  });
});

describe("sharedState", () => {
  it("reports all, some and none", () => {
    const lists = [["prone", "blind"], ["prone"]];
    expect(sharedState(lists, "prone")).toBe("all");
    expect(sharedState(lists, "blind")).toBe("some");
    expect(sharedState(lists, "stunned")).toBe("none");
  });
});

describe("parsePath", () => {
  it("parses each supported command", () => {
    expect(parsePath("M1 2 L3 4.5 Q1 2 3 4 C1 2 3 4 5 6 Z")).toEqual([
      ["M", 1, 2],
      ["L", 3, 4.5],
      ["Q", 1, 2, 3, 4],
      ["C", 1, 2, 3, 4, 5, 6],
      ["Z"],
    ]);
  });

  it("rejects commands the map cannot draw", () => {
    expect(() => parsePath("M0 0 A5 5 0 0 1 10 10")).toThrow(/Unsupported/);
    expect(() => parsePath("M0 0 l1 1")).toThrow(/Unsupported/);
  });

  it("rejects missing arguments", () => {
    expect(() => parsePath("M1")).toThrow(/Bad arguments/);
  });

  it("scales coordinates", () => {
    expect(scalePath([["M", 1, 2], ["Z"]], 3)).toEqual([["M", 3, 6], ["Z"]]);
  });
});

describe("badgeLayout", () => {
  const box = { x: 100, y: 200, width: 150 };

  it("puts up to three badges in one row inside the token", () => {
    const { size, slots } = badgeLayout(box, 3);
    expect(size).toBeCloseTo(45);
    expect(slots.map((s) => s.y)).toEqual([202.5, 202.5, 202.5]);
    expect(slots[0].x).toBeCloseTo(102.5);
    expect(slots[2].x + size).toBeLessThanOrEqual(box.x + box.width);
  });

  it("wraps and shrinks so all thirteen stay on the token", () => {
    const { size, slots } = badgeLayout(box, 13);
    expect(slots).toHaveLength(13);
    for (const s of slots) {
      expect(s.x).toBeGreaterThanOrEqual(box.x);
      expect(s.x + size).toBeLessThanOrEqual(box.x + box.width);
      expect(s.y + size).toBeLessThanOrEqual(box.y + box.width);
    }
  });

  it("returns no slots for no badges", () => {
    expect(badgeLayout(box, 0).slots).toEqual([]);
  });
});
