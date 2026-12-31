import {
  getPaseoClient,
  type PluginHostSummary,
  type ProjectRef,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import { useEffect, useState } from "react";
import { factsOf, type PaseoApi, type WorkspaceFacts } from "./facts";
import { identityId, type ProjectIdentity } from "./merge";

type Entries<T> = readonly (readonly [id: string, value: T])[];

/** Records a host's API carries and plugin snapshots do not. */
interface Feed<T> {
  // Kept across mounts, so reopening the sidebar does not flicker while hosts answer.
  known: ReadonlyMap<string, T>;
  load(api: PaseoApi, isStopped: () => boolean): Promise<Entries<T>>;
  subscribe(api: PaseoApi, learn: (entries: Entries<T>) => void): () => void;
}

const identities: Feed<ProjectIdentity> = {
  known: new Map(),
  async load(api) {
    return (await api.projects.list()).projects.map(identityEntry);
  },
  subscribe: (api, learn) =>
    api.projects.subscribe((update) => {
      if (update.kind === "upsert") learn([identityEntry(update.project)]);
    }),
};

function identityEntry(project: {
  projectId: string;
  projectKey?: string;
  projectCustomName?: string | null;
}) {
  return [
    project.projectId,
    { projectKey: project.projectKey ?? null, customName: project.projectCustomName ?? null },
  ] as const;
}

const facts: Feed<WorkspaceFacts> = {
  known: new Map(),
  async load(api, isStopped) {
    const entries: (readonly [string, WorkspaceFacts])[] = [];
    let cursor: string | undefined;
    do {
      const page = await api.workspaces.list({ page: { limit: 200, cursor } });
      for (const workspace of page.entries) entries.push([workspace.id, factsOf(workspace)]);
      cursor = page.pageInfo.nextCursor ?? undefined;
    } while (cursor && !isStopped());
    return entries;
  },
  subscribe: (api, learn) =>
    api.workspaces.subscribe((update) => {
      if (update.kind === "upsert") learn([[update.workspace.id, factsOf(update.workspace)]]);
    }),
};

function useFeed<T>(
  feed: Feed<T>,
  hosts: readonly PluginHostSummary[],
  wanted: readonly { key: string; hostId: string; id: string }[],
): ReadonlyMap<string, T> {
  const [records, setRecords] = useState(feed.known);
  const online = hosts.filter((host) => host.status === "online").map((host) => host.serverId);
  const onlineKey = online.sort().join("\n");
  // Asking again for a record nothing is known about also recovers from a replaced connection.
  const missingKey = wanted
    .filter((ref) => online.includes(ref.hostId) && !records.has(identityId(ref.hostId, ref.id)))
    .map((ref) => ref.key)
    .sort()
    .join("\n");

  useEffect(() => {
    let stopped = false;
    const cleanups: (() => void)[] = [];
    for (const serverId of onlineKey ? onlineKey.split("\n") : []) {
      // An update that lands while the list loads is newer than the list.
      const updated = new Set<string>();
      const learn = (entries: Entries<T>) => {
        if (stopped || entries.length === 0) return;
        const next = new Map(feed.known);
        for (const [id, value] of entries) next.set(identityId(serverId, id), value);
        feed.known = next;
        setRecords(next);
      };
      // A host that drops between render and here throws; the effect runs again once it is back.
      try {
        const api = getPaseoClient(serverId);
        cleanups.push(
          feed.subscribe(api, (entries) => {
            for (const [id] of entries) updated.add(id);
            learn(entries);
          }),
        );
        feed
          .load(api, () => stopped)
          .then(
            (entries) => learn(entries.filter(([id]) => !updated.has(id))),
            () => {},
          );
      } catch {}
    }
    return () => {
      stopped = true;
      for (const cleanup of cleanups) cleanup();
    };
  }, [feed, onlineKey, missingKey]);
  return records;
}

/** Cross-host project keys, by `identityId`. */
export function useProjectIdentities(
  hosts: readonly PluginHostSummary[],
  projects: readonly ProjectRef[],
): ReadonlyMap<string, ProjectIdentity> {
  return useFeed(identities, hosts, projects);
}

/** Pull requests, checks and services, by `identityId`. */
export function useWorkspaceFacts(
  hosts: readonly PluginHostSummary[],
  workspaces: readonly WorkspaceRef[],
): ReadonlyMap<string, WorkspaceFacts> {
  return useFeed(facts, hosts, workspaces);
}
