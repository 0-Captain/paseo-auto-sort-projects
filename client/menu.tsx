import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Icon, Modal as SheetModal } from "@getpaseo/plugin/client/ui";
import { Fragment, useState } from "react";
import { Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { lookOf, type Look } from "./look";

export interface MenuItem {
  key: string;
  label: string;
  icon?: string;
  checked?: boolean;
  onSelect(): void;
}

export interface MenuGroup {
  title?: string;
  items: readonly MenuItem[];
}

/** Where a menu opens: its corner sits at the point, growing right (`start`) or left (`end`). */
export interface MenuAnchor {
  x: number;
  y: number;
  align: "start" | "end";
}

const WIDTH = 232;
const MARGIN = 8;

function MenuRow({ item, look, onClose }: { item: MenuItem; look: Look; onClose(): void }) {
  const [hovered, setHovered] = useState(false);
  const { colors } = look;
  const selectable = item.checked !== undefined;
  return (
    <Pressable
      accessibilityRole={selectable ? "radio" : "menuitem"}
      accessibilityLabel={item.label}
      accessibilityState={selectable ? { checked: item.checked } : undefined}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPress={() => {
        onClose();
        item.onSelect();
      }}
      style={({ pressed }) => ({
        minHeight: look.touch ? 44 : 28,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginHorizontal: look.touch ? 12 : 4,
        paddingHorizontal: look.touch ? 12 : 9,
        borderRadius: 6,
        backgroundColor: hovered || pressed ? colors.surface2 : undefined,
      })}
    >
      {item.icon ? (
        <View style={{ width: 16, alignItems: "center" }}>
          <Icon name={item.icon} size={14} color={colors.foregroundMuted} />
        </View>
      ) : null}
      <Text numberOfLines={1} style={{ flex: 1, color: colors.foreground, fontSize: look.base }}>
        {item.label}
      </Text>
      {item.checked ? <Icon name="Check" size={14} color={colors.foregroundMuted} /> : null}
    </Pressable>
  );
}

function MenuBody({
  groups,
  look,
  onClose,
}: {
  groups: readonly MenuGroup[];
  look: Look;
  onClose(): void;
}) {
  return groups.map((group, index) => (
    <Fragment key={group.title ?? index}>
      {index > 0 ? (
        <View style={{ height: 1, marginVertical: 4, backgroundColor: look.colors.border }} />
      ) : null}
      {group.title ? (
        <Text
          accessibilityRole="header"
          style={{
            color: look.colors.foregroundMuted,
            fontSize: look.small,
            lineHeight: look.textLine,
            paddingHorizontal: look.touch ? 24 : 13,
            paddingTop: 8,
            paddingBottom: 4,
          }}
        >
          {group.title}
        </Text>
      ) : null}
      {group.items.map((item) => (
        <MenuRow key={item.key} item={item} look={look} onClose={onClose} />
      ))}
    </Fragment>
  ));
}

/** A menu beside what opened it; on compact layouts, a sheet. */
export function Menu({
  title,
  groups,
  anchor,
  view,
  onClose,
}: {
  title: string;
  groups: readonly MenuGroup[];
  anchor: MenuAnchor;
  view: PluginSidebarViewProps;
  onClose(): void;
}) {
  const look = lookOf(view);
  const screen = useWindowDimensions();
  const [height, setHeight] = useState<number | null>(null);
  const body = <MenuBody groups={groups} look={look} onClose={onClose} />;

  if (look.touch) {
    return (
      <SheetModal title={title} open onOpenChange={(open) => (open ? undefined : onClose())}>
        <SheetModal.Content contentContainerStyle={{ padding: 0, paddingBottom: 8, gap: 0 }}>
          {body}
        </SheetModal.Content>
      </SheetModal>
    );
  }

  const left = anchor.align === "start" ? anchor.x : anchor.x - WIDTH;
  const dismissOnContextMenu = {
    onContextMenu: (event: { preventDefault(): void }) => {
      event.preventDefault();
      onClose();
    },
  };
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Pressable
        accessible={false}
        tabIndex={-1}
        onPress={onClose}
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
        {...dismissOnContextMenu}
      />
      <View
        role="menu"
        aria-label={title}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        style={{
          position: "absolute",
          left: Math.max(MARGIN, Math.min(left, screen.width - WIDTH - MARGIN)),
          top: Math.max(MARGIN, Math.min(anchor.y, screen.height - (height ?? 0) - MARGIN)),
          width: WIDTH,
          maxHeight: screen.height - 2 * MARGIN,
          // Placed only once its height is known, so it never jumps.
          opacity: height === null ? 0 : 1,
          borderWidth: 1,
          borderColor: look.colors.border,
          borderRadius: 8,
          backgroundColor: look.colors.surface1,
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
        }}
      >
        <ScrollView contentContainerStyle={{ paddingVertical: 4 }}>{body}</ScrollView>
      </View>
    </Modal>
  );
}
