import { openExternalUrl, useTranslation } from "@getpaseo/plugin/client";
import { Icon } from "@getpaseo/plugin/client/ui";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { WorkspaceFacts } from "./facts";
import type { Look } from "./look";
import { messages } from "./messages";

const PULL_REQUEST_ICON = {
  open: "GitPullRequest",
  merged: "GitMerge",
  closed: "GitPullRequestClosed",
} as const;
const CHECK_ICON = { passed: "CircleCheck", failed: "CircleX", running: "Contrast" } as const;

function Item({
  icon,
  tint,
  label,
  color,
  shrink,
  look,
}: {
  icon: string;
  tint: string;
  label: string;
  color?: string;
  /** How readily the item gives up its width. */
  shrink: number;
  look: Look;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        minWidth: 12,
        flexShrink: shrink,
      }}
    >
      <Icon name={icon} size={12} color={tint} />
      <Text
        numberOfLines={1}
        style={{
          flexShrink: 1,
          minWidth: 0,
          color: color ?? look.colors.foregroundMuted,
          fontSize: look.small,
          lineHeight: look.textLine,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function Label({ name, look }: { name: string; look: Look }) {
  return (
    <View style={{ flexShrink: 1, minWidth: 0, borderRadius: 999, overflow: "hidden" }}>
      <View
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          backgroundColor: look.colors.foregroundMuted,
          opacity: 0.16,
        }}
      />
      <Text
        numberOfLines={1}
        style={{
          paddingHorizontal: 6,
          color: look.colors.foregroundMuted,
          fontSize: look.small,
          lineHeight: look.textLine,
        }}
      >
        {name}
      </Text>
    </View>
  );
}

/** The line under a workspace's title: host, pull request, checks, service, labels. */
export function MetaLine({
  hostLabel,
  facts,
  labels,
  look,
}: {
  hostLabel: string | undefined;
  facts: WorkspaceFacts | undefined;
  labels: readonly string[];
  look: Look;
}) {
  const { t } = useTranslation(messages);
  const { colors } = look;
  const items: ReactNode[] = [];
  if (hostLabel) {
    items.push(
      <Item
        key="host"
        icon="Server"
        tint={colors.foregroundMuted}
        label={hostLabel}
        shrink={100}
        look={look}
      />,
    );
  }
  const pullRequest = facts?.pullRequest;
  if (pullRequest) {
    const { state, number, url } = pullRequest;
    const tint = { open: colors.statusSuccess, merged: colors.merged, closed: colors.statusDanger };
    items.push(
      <Pressable
        key="pull-request"
        accessibilityRole="link"
        accessibilityLabel={t("pullRequest", { number })}
        hitSlop={4}
        onPress={(event) => {
          event.stopPropagation();
          void openExternalUrl(url);
        }}
        style={{ flexShrink: 0 }}
      >
        <Item
          icon={PULL_REQUEST_ICON[state]}
          tint={tint[state]}
          label={state === "open" ? String(number) : `${number} ${t(state)}`}
          shrink={0}
          look={look}
        />
      </Pressable>,
    );
  }
  if (facts?.checks) {
    const tint = {
      passed: colors.statusSuccess,
      failed: colors.statusDanger,
      running: colors.statusWarning,
    }[facts.checks];
    items.push(
      <Item
        key="checks"
        icon={CHECK_ICON[facts.checks]}
        tint={tint}
        label={t(facts.checks)}
        color={facts.checks === "passed" ? undefined : tint}
        shrink={0}
        look={look}
      />,
    );
  }
  if (facts?.service) {
    const { name, healthy } = facts.service;
    items.push(
      <Item
        key="service"
        icon="Globe"
        tint={healthy ? colors.statusSuccess : colors.statusDanger}
        label={name}
        color={healthy ? undefined : colors.statusDanger}
        shrink={1}
        look={look}
      />,
    );
  }
  for (const name of labels) items.push(<Label key={`label:${name}`} name={name} look={look} />);
  if (items.length === 0) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>{items}</View>
  );
}
