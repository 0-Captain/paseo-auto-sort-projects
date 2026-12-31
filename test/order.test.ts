import { describe, expect, it } from "vitest";
// The query engine Paseo runs behind useWorkspaces; the package does not export it.
import { createCollectionQuery } from "../node_modules/@getpaseo/plugin/dist/client/query.js";
import { ageLabel, compareWorkspaces, timeFor, visibleRows, type SortOrder } from "../shared/order";

const day = (n: number) => `2026-01-0${n}T00:00:00Z`;
const workspace = (id: string, project: string, times: Partial<Record<"lastPromptAt" | "statusEnteredAt" | "createdAt", string>> = {}, title: string | null = null) => ({
  id, hostId: "h", ref: { key: id }, project, name: id, title,
  lastPromptAt: null, statusEnteredAt: null, createdAt: null, ...times,
});
const grouped = (order: SortOrder, items: ReturnType<typeof workspace>[]) =>
  (createCollectionQuery<any>()(items, {
    orderBy: compareWorkspaces(order),
    groupBy: (item: any) => item.project,
  }) as any[]).map((group) => [group.key, group.items.map((ref: any) => ref.key)]);

describe("order", () => {
  const items = [
    workspace("a1", "a", { lastPromptAt: day(3), statusEnteredAt: day(8), createdAt: day(1) }, "Zebra"),
    workspace("b1", "b", { lastPromptAt: day(2), statusEnteredAt: day(3), createdAt: day(2) }, "item 10"),
    workspace("b2", "b", { lastPromptAt: day(5), statusEnteredAt: day(6), createdAt: day(1) }, "Item 2"),
    workspace("c1", "c", { createdAt: day(4) }, "apple"),
  ];
  it("sorts projects and their workspaces by the last prompt", () => {
    expect(grouped("prompt", items)).toEqual([["b", ["b2", "b1"]], ["c", ["c1"]], ["a", ["a1"]]]);
  });
  it("sorts by status change, creation and name", () => {
    expect(grouped("activity", items)).toEqual([["a", ["a1"]], ["b", ["b2", "b1"]], ["c", ["c1"]]]);
    expect(grouped("created", items)).toEqual([["c", ["c1"]], ["b", ["b1", "b2"]], ["a", ["a1"]]]);
    expect(grouped("name", items)).toEqual([["c", ["c1"]], ["b", ["b2", "b1"]], ["a", ["a1"]]]);
  });
  it("compares instants, not strings, and survives bad dates", () => {
    const early = workspace("a", "a", { lastPromptAt: "2026-01-02T01:00:00+08:00" });
    const late = workspace("b", "b", { lastPromptAt: "2026-01-01T20:00:00Z" });
    expect(compareWorkspaces("prompt")(early, late)).toBeGreaterThan(0);
    expect(timeFor("prompt", workspace("x", "x", { lastPromptAt: "bad", createdAt: day(1) }))).toBe(Date.parse(day(1)));
    expect(timeFor("created", workspace("x", "x"))).toBe(0);
  });
});

describe("visible rows", () => {
  const rows = Array.from({ length: 10 }, (_, index) => ({ key: String(index) }));
  const see = (options: Partial<Parameters<typeof visibleRows>[1]>) => {
    const { rows: shown, hidden } = visibleRows(rows, {
      collapsed: false, expanded: false, limit: 7, activeKey: undefined, isBusy: () => false, ...options,
    });
    return [shown.map((row) => row.key).join(""), hidden];
  };
  it("cuts a long section but keeps rows that are not done", () => {
    expect(see({})).toEqual(["0123456", 3]);
    expect(see({ isBusy: (key) => key === "8" })).toEqual(["01234568", 2]);
    expect(see({ expanded: true })).toEqual(["0123456789", 3]);
  });
  it("leads with the open workspace when it was cut", () => {
    expect(see({ activeKey: "9" })).toEqual(["90123456", 2]);
    expect(see({ activeKey: "2" })).toEqual(["0123456", 3]);
  });
  it("shows everything when only the open workspace was cut", () => {
    expect(see({ limit: 9, activeKey: "9" })).toEqual(["0123456789", 0]);
  });
  it("keeps only the open workspace in a folded section", () => {
    expect(see({ collapsed: true, activeKey: "4" })).toEqual(["4", 0]);
    expect(see({ collapsed: true })).toEqual(["", 0]);
  });
});

it("labels ages at the unit boundaries", () => {
  const now = new Date(2026, 0, 20, 12).getTime();
  const hour = 3_600_000;
  expect(ageLabel(0, now)).toBe("");
  expect(ageLabel(now + 5_000, now)).toBe("now");
  expect(ageLabel(now - 59 * 60_000, now)).toBe("59m");
  expect(ageLabel(now - hour, now)).toBe("1h");
  expect(ageLabel(now - 24 * hour, now)).toBe("1d");
  expect(ageLabel(now - 7 * 24 * hour, now)).toBe("Jan 13");
});
