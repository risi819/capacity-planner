import { describe, expect, it } from "vitest";
import { buildGrid, displayName, level, monthTotals, parsePercent, yearAverage } from "../capacity";

describe("capacity", () => {
  const grid = buildGrid(["a", "b"], [
    { user_id: "a", month: 1, percent: 80 },
    { user_id: "b", month: 1, percent: 50 },
    { user_id: "b", month: 12, percent: 100 },
    { user_id: "x", month: 1, percent: 99 },
  ]);

  it("baut ein Raster und ignoriert Unbekannte", () => {
    expect(grid.a[0]).toBe(80);
    expect(grid.b[11]).toBe(100);
    expect(grid.x).toBeUndefined();
  });

  it("summiert pro Monat und berechnet freie Kapazität", () => {
    const t = monthTotals(grid, ["a", "b"], 100);
    expect(t[0]).toEqual({ total: 130, capacity: 200, free: 70, ratio: 0.65 });
    expect(t[1].total).toBe(0);
    expect(t[11].free).toBe(100);
  });

  it("freie Kapazität wird nie negativ", () => {
    expect(monthTotals({ a: [120, ...Array(11).fill(0)] }, ["a"], 100)[0].free).toBe(0);
  });

  it("stuft Auslastung ein", () => {
    expect(level(0, 100)).toBe("empty");
    expect(level(30, 100)).toBe("low");
    expect(level(60, 100)).toBe("mid");
    expect(level(90, 100)).toBe("high");
    expect(level(100, 100)).toBe("full");
    expect(level(60, 60)).toBe("full");
  });

  it("parst Eingaben", () => {
    expect(parsePercent("80")).toBe(80);
    expect(parsePercent(" 75 % ")).toBe(75);
    expect(parsePercent("")).toBe(0);
    expect(parsePercent("abc")).toBeNull();
    expect(parsePercent("-5")).toBeNull();
    expect(parsePercent("12.5")).toBeNull();
  });

  it("Namen und Durchschnitt", () => {
    expect(displayName({ first_name: "Anna", last_name: "Muster", email: "a@b.ch" })).toBe("Anna Muster");
    expect(displayName({ first_name: null, last_name: null, email: "a@b.ch" })).toBe("a@b.ch");
    expect(yearAverage([100, 50, 0])).toBe(50);
  });
});
