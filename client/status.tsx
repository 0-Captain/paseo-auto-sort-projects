import type { WorkspaceIndicator } from "@getpaseo/plugin";
import type { ProjectRef } from "@getpaseo/plugin/client";
import { Icon, ProjectIcon } from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, View } from "react-native";
import type { Look } from "./look";

const DOT = 6;
const RING = 12;
const STROKE = 1.5;

export function Dot({ color, opacity }: { color: string; opacity?: number }) {
  return (
    <View
      style={{ width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: color, opacity }}
    />
  );
}

function useTurn(): Animated.AnimatedInterpolation<string> {
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let stopped = false;
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    AccessibilityInfo.isReduceMotionEnabled().then(
      (reduced) => {
        if (!reduced && !stopped) loop.start();
      },
      () => {},
    );
    return () => {
      stopped = true;
      loop.stop();
    };
  }, [turn]);
  return turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
}

function RunningRing({ color }: { color: string }) {
  const rotate = useTurn();
  const ring = {
    position: "absolute",
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: STROKE,
  } as const;
  return (
    <View style={{ width: RING, height: RING, alignItems: "center", justifyContent: "center" }}>
      <View style={{ ...ring, borderColor: color, opacity: 0.3 }} />
      <Animated.View
        style={{
          ...ring,
          borderColor: "transparent",
          borderTopColor: color,
          opacity: 0.9,
          transform: [{ rotate }],
        }}
      />
      <Dot color={color} />
    </View>
  );
}

function AlertMark({ color, ink }: { color: string; ink: string }) {
  return (
    <View
      style={{
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: color,
        alignItems: "center",
        justifyContent: "center",
        gap: 1,
      }}
    >
      <View style={{ width: 1, height: 3, backgroundColor: ink }} />
      <View style={{ width: 1, height: 1, backgroundColor: ink }} />
    </View>
  );
}

export function WaitingRing({ color }: { color: string }) {
  return (
    <View
      style={{
        width: 10,
        height: 10,
        borderRadius: 5,
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: color,
      }}
    />
  );
}

function BusyMark({ indicator, look }: { indicator: WorkspaceIndicator; look: Look }) {
  const { colors } = look;
  switch (indicator) {
    case "needs_input":
      return <AlertMark color={colors.markWarning} ink={colors.surface0} />;
    case "running":
      return <RunningRing color={colors.markRunning} />;
    case "waiting":
      return <WaitingRing color={colors.markRunning} />;
    case "failed":
      return <Dot color={colors.markDanger} />;
    case "attention":
      return <Dot color={colors.markSuccess} />;
    case "done":
      return null;
  }
}

const KIND_ICON = {
  directory: "Folder",
  local_checkout: "Monitor",
  checkout: "Monitor",
  worktree: "FolderGit2",
} as const;

/** The status in front of a row under its project. */
export function WorkspaceMark({
  indicator,
  kind,
  look,
}: {
  indicator: WorkspaceIndicator;
  kind: keyof typeof KIND_ICON;
  look: Look;
}) {
  if (indicator === "done") {
    return <Dot color={look.colors.foregroundMuted} opacity={0.2} />;
  }
  if (indicator === "failed") {
    return (
      <View>
        <Icon name={KIND_ICON[kind]} size={14} color={look.colors.foregroundMuted} />
        <View style={{ position: "absolute", right: -2, bottom: -2 }}>
          <Dot color={look.colors.markDanger} />
        </View>
      </View>
    );
  }
  return <BusyMark indicator={indicator} look={look} />;
}

/** A project's icon, with a status in its corner. */
export function ProjectMark({
  project,
  name,
  indicator,
  look,
}: {
  project: ProjectRef;
  name?: string;
  indicator: WorkspaceIndicator;
  look: Look;
}) {
  return (
    <View>
      <ProjectIcon project={project} size={16} displayName={name} />
      {indicator === "done" ? null : (
        <View
          style={{
            position: "absolute",
            right: -4,
            bottom: -4,
            width: RING,
            height: RING,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <BusyMark indicator={indicator} look={look} />
        </View>
      )}
    </View>
  );
}

const URGENCY: readonly WorkspaceIndicator[] = [
  "needs_input",
  "failed",
  "running",
  "waiting",
  "attention",
];

/** The status a folded project shows for the rows it hides. */
export function mostUrgent(indicators: readonly (WorkspaceIndicator | undefined)[]) {
  return URGENCY.find((indicator) => indicators.includes(indicator)) ?? "done";
}

