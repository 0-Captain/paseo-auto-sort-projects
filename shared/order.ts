export const NO_PROJECT = "no-project";

/** Rows shown before "Show more", as in Paseo's default sidebar. */
export const WORKSPACE_ROWS = 7;
export const PINNED_ROWS = 20;

export const SORT_ORDERS = ["prompt", "activity", "created", "name"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export interface SortableWorkspace {
  readonly id: string;
  readonly name: string;
  readonly title: string | null;
  readonly lastPromptAt: string | null;
  readonly statusEnteredAt: string | null;
  readonly createdAt: string | null;
}

function instant(...candidates: (string | null)[]): number {
  for (const candidate of candidates) {
    const time = Date.parse(candidate ?? "");
    if (!Number.isNaN(time)) return time;
  }
  return 0;
}

export function titleOf(workspace: Pick<SortableWorkspace, "name" | "title">): string {
  return workspace.title || workspace.name;
}

export function compareNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/**
 * The time a row shows, in epoch milliseconds: the one its list is sorted by, so the column always
 * reads in order. Sorted by name it is the last activity, as in the default sidebar. 0 if unknown.
 * A workspace without prompts counts from its creation.
 */
export function timeFor(order: SortOrder, workspace: SortableWorkspace): number {
  switch (order) {
    case "prompt":
      return instant(workspace.lastPromptAt, workspace.createdAt);
    case "created":
      return instant(workspace.createdAt);
    case "activity":
    case "name":
      return instant(workspace.statusEnteredAt, workspace.lastPromptAt, workspace.createdAt);
  }
}

/** Newest first, or A to Z, with a stable order for ties. */
export function compareWorkspaces(order: SortOrder) {
  return (a: SortableWorkspace, b: SortableWorkspace): number =>
    (order === "name"
      ? compareNames(titleOf(a), titleOf(b))
      : timeFor(order, b) - timeFor(order, a)) || a.id.localeCompare(b.id);
}

export interface VisibleRows<Row> {
  rows: readonly Row[];
  /** Rows behind "Show more"; 0 when there is nothing to toggle. */
  hidden: number;
}

/**
 * The rows a section draws. A folded section keeps the open workspace in view. A long one is cut at
 * `limit`, except for rows that are not done, and the open workspace leads when it was cut.
 */
export function visibleRows<Row extends { readonly key: string }>(
  rows: readonly Row[],
  options: {
    collapsed: boolean;
    expanded: boolean;
    limit: number;
    activeKey: string | undefined;
    isBusy(key: string): boolean;
  },
): VisibleRows<Row> {
  const isActive = (row: Row) => row.key === options.activeKey;
  if (options.collapsed) return { rows: rows.filter(isActive), hidden: 0 };
  const isShort = (row: Row, index: number) => index < options.limit || options.isBusy(row.key);
  const short = rows.filter(isShort);
  const lead = rows.filter((row, index) => !isShort(row, index) && isActive(row));
  const hidden = rows.length - short.length - lead.length;
  return { rows: options.expanded || hidden === 0 ? rows : [...lead, ...short], hidden };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "now", "5m", "3h", "2d", then a date such as "Jan 15": the default sidebar's labels. */
export function ageLabel(time: number, now: number): string {
  if (time === 0) return "";
  const elapsed = now - time;
  if (elapsed < MINUTE) return "now";
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h`;
  if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)}d`;
  const date = new Date(time);
  return `${date.toLocaleDateString("en-US", { month: "short" })} ${date.getDate()}`;
}
