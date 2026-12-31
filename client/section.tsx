import {
  useTranslation,
  type PluginSidebarViewProps,
  type ProjectRef,
} from "@getpaseo/plugin/client";
import type { WorkspaceIndicator } from "@getpaseo/plugin";
import { Icon } from "@getpaseo/plugin/client/ui";
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { FAINT, lookOf } from "./look";
import { messages } from "./messages";
import { ProjectMark } from "./status";

/** The fill of a hovered or selected row: the text colour, thinned over the sidebar's own. */
export function RowFill({ color, strength }: { color: string; strength: "hover" | "selected" }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        borderRadius: 8,
        backgroundColor: color,
        opacity: strength === "hover" ? 0.048 : 0.08,
      }}
    />
  );
}

/** The bar of a sidebar section, such as Pinned. Pressing it folds the section. */
export function SectionBar({
  title,
  collapsed,
  spaced = false,
  view,
  onToggle,
  children,
}: {
  title: string;
  collapsed: boolean;
  /** Follows another section. */
  spaced?: boolean;
  view: PluginSidebarViewProps;
  onToggle(): void;
  /** Controls on the right edge. */
  children?: ReactNode;
}) {
  const look = lookOf(view);
  const [hovered, setHovered] = useState(false);
  const { colors } = look;
  return (
    <View
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingRight: 20,
        marginTop: spaced ? look.sectionGap : 0,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: !collapsed }}
        onPress={onToggle}
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingLeft: 16,
          paddingTop: look.titleAbove,
          paddingBottom: look.titleBelow,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: hovered ? colors.foreground : colors.foregroundMuted,
            fontSize: look.small,
            lineHeight: look.textLine,
          }}
        >
          {title}
        </Text>
        <View style={{ opacity: hovered || look.revealed || collapsed ? FAINT : 0 }}>
          <Icon
            name={collapsed ? "ChevronRight" : "ChevronDown"}
            size={12}
            color={colors.foregroundMuted}
          />
        </View>
      </Pressable>
      {children}
    </View>
  );
}

/** The header of a project, or of the workspaces that belong to none. */
export function ProjectHeader({
  name,
  project,
  createIn,
  indicator,
  collapsed,
  view,
  onToggle,
}: {
  name: string;
  /** Supplies the icon. */
  project: ProjectRef | null;
  /** Where the plus button starts a workspace. */
  createIn: ProjectRef | null;
  indicator: WorkspaceIndicator;
  collapsed: boolean;
  view: PluginSidebarViewProps;
  onToggle(): void;
}) {
  const { t } = useTranslation(messages);
  const look = lookOf(view);
  const [hovered, setHovered] = useState(false);
  const { colors } = look;
  const plus = look.touch ? 44 : 24;
  return (
    <View
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 8,
        marginBottom: 2,
        paddingRight: 12,
      }}
    >
      {hovered ? <RowFill color={colors.foreground} strength="hover" /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ expanded: !collapsed }}
        onPress={onToggle}
        style={{
          flex: 1,
          minWidth: 0,
          minHeight: look.groupHeight,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingLeft: 8,
        }}
      >
        {project ? (
          <ProjectMark project={project} name={name} indicator={indicator} look={look} />
        ) : (
          <Icon name="Folder" size={16} color={colors.foregroundMuted} />
        )}
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            color: colors.foregroundMuted,
            fontSize: look.groupName,
            lineHeight: look.textLine,
            fontWeight: "500",
          }}
        >
          {name}
        </Text>
      </Pressable>
      {createIn ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("newWorkspace", { project: name })}
          onPress={() => view.navigation.openProject(createIn)}
          style={{
            width: plus,
            height: plus,
            alignItems: "center",
            justifyContent: "center",
            opacity: hovered || look.revealed ? 1 : 0,
          }}
        >
          <Icon name="Plus" size={15} color={colors.foregroundMuted} />
        </Pressable>
      ) : null}
      <View pointerEvents="none" style={{ marginLeft: 2, marginRight: -5 }}>
        <Icon
          name={collapsed ? "ChevronRight" : "ChevronDown"}
          size={14}
          color={colors.foregroundMuted}
        />
      </View>
    </View>
  );
}

export function MoreLink({
  label,
  view,
  onPress,
}: {
  label: string;
  view: PluginSidebarViewProps;
  onPress(): void;
}) {
  const look = lookOf(view);
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={onPress}
      style={{
        height: look.linkHeight,
        justifyContent: "center",
        marginHorizontal: 8,
        marginBottom: 2,
        paddingLeft: 8,
        paddingRight: 12,
      }}
    >
      <Text
        style={{
          color: hovered ? look.colors.foreground : look.colors.foregroundMuted,
          fontSize: look.small,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
