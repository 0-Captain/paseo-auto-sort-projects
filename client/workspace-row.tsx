import {
  usePaseo,
  useTranslation,
  useWorkspace,
  type PluginSidebarViewProps,
  type WorkspaceRef,
} from "@getpaseo/plugin/client";
import type { PluginWorkspaceSnapshot } from "@getpaseo/plugin";
import { copyText, Icon, Modal, useToast } from "@getpaseo/plugin/client/ui";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View, type GestureResponderEvent } from "react-native";
import { ageLabel, timeFor, titleOf, type SortOrder } from "../shared/order";
import type { WorkspaceFacts } from "./facts";
import { FAINT, lookOf, type Look } from "./look";
import { Menu, type MenuAnchor } from "./menu";
import { messages } from "./messages";
import { MetaLine } from "./meta-line";
import { RowFill } from "./section";
import { ProjectMark, WaitingRing, WorkspaceMark } from "./status";

function useActions(reference: WorkspaceRef, workspace: PluginWorkspaceSnapshot | null) {
  const { t } = useTranslation(messages);
  const paseo = usePaseo();
  const toast = useToast();
  const [warnings, setWarnings] = useState<readonly string[]>([]);
  const attempt = async (work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error));
    }
  };
  const handle = () => paseo.workspaces.ref(reference);
  return {
    /** Why the last archive was held back; empty when there is nothing to confirm. */
    warnings,
    dismissWarnings: () => setWarnings([]),
    copy: (text: string) =>
      attempt(async () => {
        await copyText(text);
        toast.show(t("copied"));
      }),
    togglePin: () => attempt(() => handle().setPinned(workspace?.pinnedAt === null)),
    rename: (title: string) => attempt(() => handle().setTitle(title)),
    /** The host refuses to archive over unsaved work unless forced, and says what would be lost. */
    archive: (force: boolean) =>
      attempt(async () => {
        setWarnings([]);
        const result = await handle().archive({ force });
        if (result.warnings?.length) setWarnings(result.warnings.map((item) => item.message));
        else if (result.error) throw new Error(result.error);
      }),
  };
}

function RowButton({
  icon,
  label,
  look,
  onPress,
}: {
  icon: string;
  label: string;
  look: Look;
  onPress(event: GestureResponderEvent): void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={look.touch ? 10 : 2}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={(event) => {
        event.stopPropagation();
        onPress(event);
      }}
      style={{ width: 24, height: look.titleLine, alignItems: "center", justifyContent: "center" }}
    >
      <Icon
        name={icon}
        size={14}
        color={hovered ? look.colors.foreground : look.colors.foregroundMuted}
      />
    </Pressable>
  );
}

function TitleEditor({
  title,
  look,
  onDone,
}: {
  title: string;
  look: Look;
  /** Null when the edit was cancelled. */
  onDone(title: string | null): void;
}) {
  const { t } = useTranslation(messages);
  const text = useRef(title);
  const finished = useRef(false);
  const finish = (next: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(next && next !== title ? next : null);
  };
  return (
    <TextInput
      autoFocus
      selectTextOnFocus
      accessibilityLabel={t("rename")}
      defaultValue={title}
      onChangeText={(next) => {
        text.current = next;
      }}
      onSubmitEditing={() => finish(text.current.trim())}
      onBlur={() => finish(text.current.trim())}
      onKeyPress={(event) => {
        if (event.nativeEvent.key === "Escape") finish(null);
      }}
      style={{
        flex: 1,
        minWidth: 0,
        height: look.titleLine,
        padding: 0,
        color: look.colors.foreground,
        fontSize: look.base,
        outlineWidth: 0,
      }}
    />
  );
}

function Count({ icon, count, look }: { icon: ReactNode; count: number; look: Look }) {
  if (count === 0) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
      {icon}
      <Text style={{ color: look.colors.markRunning, fontSize: look.small }}>{count}</Text>
    </View>
  );
}

function ArchiveWarnings({
  title,
  warnings,
  look,
  onConfirm,
  onClose,
}: {
  title: string;
  warnings: readonly string[];
  look: Look;
  onConfirm(): void;
  onClose(): void;
}) {
  const { t } = useTranslation(messages);
  const { colors } = look;
  const button = { minHeight: 36, justifyContent: "center", paddingHorizontal: 12 } as const;
  return (
    <Modal
      title={t("archiveTitle", { workspace: title })}
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
    >
      <Modal.Content>
        {warnings.map((warning) => (
          <Text key={warning} style={{ color: colors.foreground, fontSize: look.base }}>
            {warning}
          </Text>
        ))}
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
          <Pressable accessibilityRole="button" onPress={onClose} style={button}>
            <Text style={{ color: colors.foreground, fontSize: look.base }}>{t("cancel")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onConfirm} style={button}>
            <Text style={{ color: colors.statusDanger, fontSize: look.base }}>
              {t("archiveAnyway")}
            </Text>
          </Pressable>
        </View>
      </Modal.Content>
    </Modal>
  );
}

export function WorkspaceRow({
  reference,
  facts,
  hostLabel,
  hoisted = false,
  order,
  now,
  view,
}: {
  reference: WorkspaceRef;
  facts: WorkspaceFacts | undefined;
  hostLabel: string | undefined;
  /** Outside its project's group, a row leads with the project's icon. */
  hoisted?: boolean;
  order: SortOrder;
  now: number;
  view: PluginSidebarViewProps;
}) {
  const { t } = useTranslation(messages);
  const workspace = useWorkspace(reference);
  const actions = useActions(reference, workspace);
  const [hovered, setHovered] = useState(false);
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  const [editing, setEditing] = useState(false);
  if (!workspace) return null;

  const look = lookOf(view);
  const { colors } = look;
  const title = titleOf(workspace);
  const active = view.active.workspace?.key === reference.key;
  const lit = hovered && !menu && !editing;

  const openMenuAt = (event: GestureResponderEvent, align: MenuAnchor["align"]) => {
    setHovered(false);
    setMenu({ x: event.nativeEvent.pageX, y: event.nativeEvent.pageY + 4, align });
  };
  // React Native has no context-menu event; the web renderer passes the browser's through.
  const contextMenu = {
    onContextMenu: (event: { preventDefault(): void; clientX: number; clientY: number }) => {
      event.preventDefault();
      setHovered(false);
      setMenu({ x: event.clientX, y: event.clientY, align: "start" });
    },
  };

  const { branch } = workspace;
  const items = [
    {
      key: "path",
      label: t("copyPath"),
      icon: "Copy",
      onSelect: () => actions.copy(workspace.directory),
    },
    ...(branch
      ? [
          {
            key: "branch",
            label: t("copyBranch"),
            icon: "Copy",
            onSelect: () => actions.copy(branch),
          },
        ]
      : []),
    { key: "rename", label: t("rename"), icon: "Pencil", onSelect: () => setEditing(true) },
    {
      key: "pin",
      label: t(workspace.pinnedAt ? "unpin" : "pin"),
      icon: workspace.pinnedAt ? "PinOff" : "Pin",
      onSelect: actions.togglePin,
    },
    {
      key: "archive",
      label: t("archive"),
      icon: "Archive",
      onSelect: () => actions.archive(false),
    },
  ];

  let trailing = (
    <Text
      style={{
        marginRight: -2,
        color: colors.foregroundMuted,
        opacity: FAINT,
        fontSize: look.small,
        lineHeight: look.titleLine,
      }}
    >
      {ageLabel(timeFor(order, workspace), now)}
    </Text>
  );
  if (lit || look.revealed) {
    trailing = (
      <View style={{ flexDirection: "row", gap: 2, marginRight: -10 }}>
        {look.revealed ? null : (
          <RowButton
            icon="Archive"
            label={t("archiveWorkspace", { workspace: title })}
            look={look}
            onPress={() => actions.archive(false)}
          />
        )}
        <RowButton
          icon="EllipsisVertical"
          label={t("actions", { workspace: title })}
          look={look}
          onPress={(event) => openMenuAt(event, "end")}
        />
      </View>
    );
  }

  return (
    <View
      onPointerEnter={(event) => {
        if (event.nativeEvent.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      style={{ marginHorizontal: 8, marginBottom: 2 }}
      {...contextMenu}
    >
      {active || lit ? (
        <RowFill color={colors.foreground} strength={active ? "selected" : "hover"} />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[t("open", { workspace: title }), workspace.indicatorLabel]
          .filter(Boolean)
          .join(", ")}
        accessibilityState={{ selected: active }}
        disabled={editing}
        onPress={() => view.navigation.openWorkspace(reference)}
        onLongPress={look.revealed ? (event) => openMenuAt(event, "start") : undefined}
        style={{
          flexDirection: "row",
          gap: 8,
          paddingVertical: look.rowPadding,
          paddingLeft: 8,
          paddingRight: 12,
        }}
      >
        <View
          style={{
            width: 16,
            height: look.titleLine,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {hoisted && workspace.project ? (
            <ProjectMark
              project={workspace.project}
              name={workspace.projectDisplayName ?? undefined}
              indicator={workspace.indicator}
              look={look}
            />
          ) : (
            <WorkspaceMark indicator={workspace.indicator} kind={workspace.kind} look={look} />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {editing ? (
              <TitleEditor
                title={title}
                look={look}
                onDone={(next) => {
                  setEditing(false);
                  if (next) void actions.rename(next);
                }}
              />
            ) : (
              <>
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    color: colors.foreground,
                    opacity: lit ? 1 : 0.76,
                    fontSize: look.base,
                    lineHeight: look.titleLine,
                  }}
                >
                  {title}
                </Text>
                <Count
                  icon={<WaitingRing color={colors.markRunning} />}
                  count={facts?.waitingOn ?? 0}
                  look={look}
                />
                <Count
                  icon={<Icon name="HeartPulse" size={12} color={colors.markRunning} />}
                  count={facts?.heartbeats ?? 0}
                  look={look}
                />
                {trailing}
              </>
            )}
          </View>
          <MetaLine hostLabel={hostLabel} facts={facts} labels={workspace.labels} look={look} />
        </View>
      </Pressable>
      {menu ? (
        <Menu
          title={title}
          groups={[{ items }]}
          anchor={menu}
          view={view}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {actions.warnings.length > 0 ? (
        <ArchiveWarnings
          title={title}
          warnings={actions.warnings}
          look={look}
          onConfirm={() => actions.archive(true)}
          onClose={actions.dismissWarnings}
        />
      ) : null}
    </View>
  );
}
