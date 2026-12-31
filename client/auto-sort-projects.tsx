import {
  useHosts,
  useProject,
  useProjects,
  useSettings,
  useTranslation,
  useWorkspaces,
  type PluginSidebarViewProps,
  type ProjectRef,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import type { PluginWorkspaceSnapshot, WorkspaceIndicator } from "@getpaseo/plugin";
import { Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  compareNames,
  compareWorkspaces,
  NO_PROJECT,
  PINNED_ROWS,
  SORT_ORDERS,
  visibleRows,
  WORKSPACE_ROWS,
  type SortOrder,
} from "../shared/order";
import { preferences } from "../shared/preferences";
import type { WorkspaceFacts } from "./facts";
import { useProjectIdentities, useWorkspaceFacts } from "./host-data";
import { lookOf } from "./look";
import { Menu, type MenuAnchor } from "./menu";
import { identityId, mergeProjects, orderSections, type MergedProject } from "./merge";
import { messages } from "./messages";
import { MoreLink, ProjectHeader, SectionBar } from "./section";
import { mostUrgent } from "./status";
import { WorkspaceRow } from "./workspace-row";

const PINNED = "pinned";
const WORKSPACES = "workspaces";

interface Preferences {
  collapsed: string[];
  projectOrder: SortOrder;
  workspaceOrder: SortOrder;
}

/** What every row and section needs from the list. */
interface ListContext {
  view: PluginSidebarViewProps;
  now: number;
  order: SortOrder;
  facts: ReadonlyMap<string, WorkspaceFacts>;
  hostLabels: ReadonlyMap<string, string> | null;
  /** The status of each workspace that is not done, by key. */
  busy: ReadonlyMap<string, WorkspaceIndicator>;
  collapsed: ReadonlySet<string>;
  toggle(key: string): void;
}

function useMinute(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Rows({
  rows,
  collapsed,
  limit,
  hoisted,
  context,
}: {
  rows: readonly WorkspaceRef[];
  collapsed: boolean;
  limit: number;
  hoisted?: boolean;
  context: ListContext;
}) {
  const { t } = useTranslation(messages);
  const [expanded, setExpanded] = useState(false);
  const { view, facts, hostLabels, busy } = context;
  const visible = visibleRows(rows, {
    collapsed,
    expanded,
    limit,
    activeKey: view.active.workspace?.key,
    isBusy: (key) => busy.has(key),
  });
  return (
    <>
      {visible.rows.map((reference) => (
        <WorkspaceRow
          key={reference.key}
          reference={reference}
          facts={facts.get(identityId(reference.hostId, reference.id))}
          hostLabel={hostLabels?.get(reference.hostId)}
          hoisted={hoisted}
          order={context.order}
          now={context.now}
          view={view}
        />
      ))}
      {visible.hidden > 0 ? (
        <MoreLink
          label={expanded ? t("showLess") : t("showMore", { hidden: visible.hidden })}
          view={view}
          onPress={() => setExpanded(!expanded)}
        />
      ) : null}
    </>
  );
}

function Group({
  sectionKey,
  name,
  project,
  createIn,
  rows,
  context,
}: {
  sectionKey: string;
  name: string;
  project: ProjectRef | null;
  createIn: ProjectRef | null;
  rows: readonly WorkspaceRef[];
  context: ListContext;
}) {
  const collapsed = context.collapsed.has(sectionKey);
  return (
    <View style={{ paddingBottom: 14 }}>
      <ProjectHeader
        name={name}
        project={project}
        createIn={createIn}
        indicator={collapsed ? mostUrgent(rows.map((row) => context.busy.get(row.key))) : "done"}
        collapsed={collapsed}
        view={context.view}
        onToggle={() => context.toggle(sectionKey)}
      />
      <Rows rows={rows} collapsed={collapsed} limit={WORKSPACE_ROWS} context={context} />
    </View>
  );
}

function ProjectGroup({
  project,
  createIn,
  rows,
  context,
}: {
  project: MergedProject;
  createIn: ProjectRef;
  rows: readonly WorkspaceRef[];
  context: ListContext;
}) {
  const name = useProject(project.lead, (item) => item.displayName);
  if (name === null) return null;
  return (
    <Group
      sectionKey={project.key}
      name={name}
      project={project.lead}
      createIn={createIn}
      rows={rows}
      context={context}
    />
  );
}

function SortButton({
  values,
  view,
  onChange,
}: {
  values: Preferences;
  view: PluginSidebarViewProps;
  onChange(change: Partial<Preferences>): void;
}) {
  const { t } = useTranslation(messages);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const [hovered, setHovered] = useState(false);
  const look = lookOf(view);
  const choices = (key: "projectOrder" | "workspaceOrder") => ({
    title: t(key),
    items: SORT_ORDERS.map((order) => ({
      key: order,
      label: t(order),
      checked: values[key] === order,
      onSelect: () => onChange({ [key]: order }),
    })),
  });
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("sort")}
        hitSlop={look.touch ? 10 : 4}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onPress={(event) => {
          const { pageX, pageY } = event.nativeEvent;
          setAnchor({ x: pageX + 16, y: pageY + 16, align: "end" });
        }}
        style={{
          width: 24,
          height: 24,
          marginRight: -10,
          marginTop: look.titleAbove - look.titleBelow,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon
          name="ArrowDownWideNarrow"
          size={14}
          color={hovered || anchor ? look.colors.foreground : look.colors.foregroundMuted}
        />
      </Pressable>
      {anchor ? (
        <Menu
          title={t("sort")}
          groups={[choices("projectOrder"), choices("workspaceOrder")]}
          anchor={anchor}
          view={view}
          onClose={() => setAnchor(null)}
        />
      ) : null}
    </>
  );
}

function isListed(workspace: PluginWorkspaceSnapshot): boolean {
  return !workspace.background && workspace.archivingAt === null;
}

function Sidebar({
  view,
  values,
  onChange,
}: {
  view: PluginSidebarViewProps;
  values: Preferences;
  onChange(change: Partial<Preferences>): void;
}) {
  const { t } = useTranslation(messages);
  const look = lookOf(view);
  const now = useMinute();
  const hosts = useHosts();
  const { projectOrder, workspaceOrder } = values;

  const projects = useProjects({ orderBy: (a, b) => compareNames(a.displayName, b.displayName) });
  const identities = useProjectIdentities(hosts, projects);
  const merged = useMemo(() => mergeProjects(projects, identities), [projects, identities]);
  const sectionOf = useMemo(
    () => new Map(merged.flatMap((item) => item.projects.map((ref) => [ref.key, item.key]))),
    [merged],
  );

  const pinned = useWorkspaces({
    where: (item) => item.pinnedAt !== null && isListed(item),
    orderBy: compareWorkspaces(workspaceOrder),
  });
  const groups = useWorkspaces({
    where: (item) => item.pinnedAt === null && isListed(item),
    orderBy: compareWorkspaces(workspaceOrder),
    groupBy: (item) =>
      item.project ? (sectionOf.get(item.project.key) ?? item.project.key) : NO_PROJECT,
  });
  // Groups follow first appearance, so sorting the workspaces also sorts their projects. Pinned
  // rows still count toward their project's position.
  const ranked = useWorkspaces({
    where: isListed,
    orderBy: compareWorkspaces(projectOrder),
    groupBy: (item) => item.project?.key ?? NO_PROJECT,
  });
  const lastUsed = useWorkspaces({
    where: isListed,
    orderBy: compareWorkspaces("prompt"),
    groupBy: (item) => item.project?.key ?? NO_PROJECT,
  });
  const byIndicator = useWorkspaces({
    where: (item) => item.indicator !== "done" && isListed(item),
    groupBy: (item) => item.indicator,
  });
  const listed = useWorkspaces({ where: isListed });
  const facts = useWorkspaceFacts(hosts, listed);

  const rowsBySection = new Map(groups.map((group) => [group.key, group.items]));
  const loose = rowsBySection.get(NO_PROJECT) ?? [];
  // By name, `merged` is in order already and workspaces without a project come last.
  const sections = orderSections<MergedProject>(
    [...merged, ...(loose.length > 0 ? [LOOSE] : [])],
    projectOrder === "name" ? [] : ranked.map((group) => group.key),
  );

  // New workspaces start on the online host where the project was used last.
  const online = new Set(
    hosts.filter((host) => host.status === "online").map((host) => host.serverId),
  );
  const recent = lastUsed.map((group) => group.key);
  const createIn = (project: MergedProject): ProjectRef => {
    const rank = (ref: ProjectRef) => {
      const index = recent.indexOf(ref.key);
      return (online.has(ref.hostId) ? 0 : recent.length + 1) + (index < 0 ? recent.length : index);
    };
    return [...project.projects].sort((a, b) => rank(a) - rank(b))[0];
  };

  const collapsed = new Set(values.collapsed);
  const context: ListContext = {
    view,
    now,
    order: workspaceOrder,
    facts,
    hostLabels: hosts.length > 1 ? new Map(hosts.map((host) => [host.serverId, host.label])) : null,
    busy: new Map(
      byIndicator.flatMap((group) =>
        group.items.map((ref) => [ref.key, group.key as WorkspaceIndicator] as const),
      ),
    ),
    collapsed,
    toggle(key) {
      const next = new Set(collapsed);
      if (!next.delete(key)) next.add(key);
      onChange({ collapsed: [...next] });
    },
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      // On compact layouts the app's own controls float over the end of the list.
      contentContainerStyle={{ paddingBottom: look.touch ? 96 : 12 }}
    >
      {pinned.length > 0 ? (
        <>
          <SectionBar
            title={t("pinned")}
            collapsed={collapsed.has(PINNED)}
            view={view}
            onToggle={() => context.toggle(PINNED)}
          />
          <View style={{ paddingTop: look.touch ? 4 : 3, paddingBottom: look.touch ? 6 : 8 }}>
            <Rows
              rows={pinned}
              collapsed={collapsed.has(PINNED)}
              limit={PINNED_ROWS}
              hoisted
              context={context}
            />
          </View>
        </>
      ) : null}
      <SectionBar
        title={t("workspaces")}
        collapsed={collapsed.has(WORKSPACES)}
        spaced={pinned.length > 0}
        view={view}
        onToggle={() => context.toggle(WORKSPACES)}
      >
        <SortButton values={values} view={view} onChange={onChange} />
      </SectionBar>
      {collapsed.has(WORKSPACES) ? null : (
        <View style={{ paddingTop: look.touch ? 0 : 6 }}>
          {sections.map((project) =>
            project === LOOSE ? (
              <Group
                key={NO_PROJECT}
                sectionKey={NO_PROJECT}
                name={t("noProject")}
                project={null}
                createIn={null}
                rows={loose}
                context={context}
              />
            ) : (
              <ProjectGroup
                key={project.key}
                project={project}
                createIn={createIn(project)}
                rows={rowsBySection.get(project.key) ?? []}
                context={context}
              />
            ),
          )}
          {sections.length === 0 ? (
            <Text
              style={{ paddingHorizontal: 16, color: look.colors.foregroundMuted, fontSize: look.small }}
            >
              {t("empty")}
            </Text>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

/** Stands for the workspaces that belong to no project, so they take part in the order. */
const LOOSE: MergedProject = {
  key: NO_PROJECT,
  lead: { kind: "project", key: NO_PROJECT, hostId: "", id: NO_PROJECT },
  projects: [{ kind: "project", key: NO_PROJECT, hostId: "", id: NO_PROJECT }],
};

export function AutoSortProjects(view: PluginSidebarViewProps) {
  const { t } = useTranslation(messages);
  const settings = useSettings(preferences);
  if (settings.status === "loading") return null;
  if (settings.status !== "ready") {
    const { colors, fontSize } = view.theme;
    const text = { fontSize: fontSize?.sm ?? 12, paddingVertical: 4 };
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ ...text, color: colors.foregroundMuted }}>{t("readFailed")}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={settings.status === "invalid" ? settings.reset : settings.reload}
        >
          <Text style={{ ...text, color: colors.foreground }}>
            {t(settings.status === "invalid" ? "reset" : "retry")}
          </Text>
        </Pressable>
      </View>
    );
  }
  return (
    <Sidebar
      view={view}
      values={settings.values}
      onChange={(change) => {
        if (!settings.saving) void settings.save({ ...settings.values, ...change }, settings.revision);
      }}
    />
  );
}
