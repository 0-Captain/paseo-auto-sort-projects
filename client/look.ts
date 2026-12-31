import type { PluginSidebarViewProps } from "@getpaseo/plugin/client";
import { Platform } from "react-native";

type Theme = PluginSidebarViewProps["theme"];

/** Opacity of a `foregroundMuted` glyph or text that the default sidebar draws fainter still. */
export const FAINT = 0.65;

function isDark(theme: Theme): boolean {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(theme.colors.surface0);
  if (!hex) return true;
  const [red, green, blue] = hex.slice(1).map((part) => parseInt(part, 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 < 128;
}

/**
 * The default sidebar's measurements. It draws larger targets on touch, and grows with the
 * interface size but never shrinks below its own.
 */
export function lookOf(view: PluginSidebarViewProps) {
  const { theme } = view;
  const touch = view.layout.compact;
  const base = theme.fontSize?.base ?? 14;
  const scale = Math.max(1, base / 14);
  const px = (value: number) => Math.round(value * scale);
  const dark = isDark(theme);
  return {
    touch,
    /** Without a hovering pointer, row controls are always drawn. */
    revealed: touch || Platform.OS !== "web",
    colors: {
      ...theme.colors,
      // Tones the default sidebar uses that plugin themes do not carry. Its status marks are louder
      // than the `status*` colours, which its metadata uses.
      markSuccess: dark ? "#35c264" : "#299f51",
      markDanger: dark ? "#f7796d" : "#f12e2f",
      markWarning: dark ? "#db932e" : "#b37824",
      markRunning: dark ? "#5caaf6" : "#268ae0",
      merged: dark ? "#a890d5" : "#7347af",
    },
    small: theme.fontSize?.sm ?? 12,
    base,
    groupName: px(13),
    textLine: px(16),
    titleLine: px(20),
    rowPadding: px(8),
    groupHeight: px(touch ? 44 : 30),
    linkHeight: px(touch ? 36 : 24),
    titleAbove: px(touch ? 16 : 8),
    titleBelow: px(touch ? 4 : 8),
    sectionGap: touch ? 0 : 1,
  };
}

export type Look = ReturnType<typeof lookOf>;
