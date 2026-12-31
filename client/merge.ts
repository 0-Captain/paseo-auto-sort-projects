import type { ProjectRef } from "@getpaseo/plugin/client";

export interface ProjectIdentity {
  /** The daemon's cross-host key, such as the git remote. Null when the host sends none. */
  projectKey: string | null;
  customName: string | null;
}

export interface MergedProject {
  key: string;
  /** Supplies the section's name and icon. */
  lead: ProjectRef;
  projects: readonly ProjectRef[];
}

export function identityId(hostId: string, projectId: string): string {
  return `${hostId}\n${projectId}`;
}

/**
 * Merges the same project across hosts, by the rule of Paseo's default sidebar: projects with one
 * `projectKey` share a section, except on a host that has several projects with that key.
 */
export function mergeProjects(
  projects: readonly ProjectRef[],
  identities: ReadonlyMap<string, ProjectIdentity>,
): MergedProject[] {
  const identityOf = (ref: ProjectRef) => identities.get(identityId(ref.hostId, ref.id));
  const counts = new Map<string, number>();
  const onHost = (ref: ProjectRef) => `${ref.hostId}\n${identityOf(ref)?.projectKey}`;
  for (const ref of projects) counts.set(onHost(ref), (counts.get(onHost(ref)) ?? 0) + 1);

  const sections = new Map<string, ProjectRef[]>();
  for (const ref of projects) {
    const shared = identityOf(ref)?.projectKey;
    const key = shared && counts.get(onHost(ref)) === 1 ? `shared:${shared}` : ref.key;
    const section = sections.get(key);
    if (section) section.push(ref);
    else sections.set(key, [ref]);
  }
  return Array.from(sections, ([key, refs]) => ({
    key,
    lead: refs.find((ref) => identityOf(ref)?.customName) ?? refs[0],
    projects: refs,
  }));
}

/** Sections in the order their projects first appear in `recent`; the rest keep their order. */
export function orderSections<Section extends { projects: readonly { key: string }[] }>(
  sections: readonly Section[],
  recent: readonly string[],
): Section[] {
  const byProject = new Map(
    sections.flatMap((section) => section.projects.map((ref) => [ref.key, section] as const)),
  );
  const ordered = recent.flatMap((key) => byProject.get(key) ?? []);
  return [...new Set([...ordered, ...sections])];
}
