import type { getPaseoClient } from "@getpaseo/plugin/client";

export type PaseoApi = ReturnType<typeof getPaseoClient>;
type PaseoWorkspace = Awaited<ReturnType<PaseoApi["workspaces"]["list"]>>["entries"][number];

export type CheckState = "passed" | "failed" | "running";

/** What the default sidebar shows about a workspace that plugin snapshots do not carry. */
export interface WorkspaceFacts {
  pullRequest: { url: string; number: number; state: "open" | "merged" | "closed" } | null;
  checks: CheckState | null;
  service: { name: string; healthy: boolean } | null;
  waitingOn: number;
  heartbeats: number;
}

type PullRequest = NonNullable<NonNullable<PaseoWorkspace["githubRuntime"]>["pullRequest"]>;

/** GitHub uses /pull/N, Gitea and Forgejo /pulls/N, GitLab /-/merge_requests/N. */
function pullRequestNumber(url: string): number | null {
  const match = /\/(?:pull|pulls|merge_requests)\/(\d+)(?:[/?#]|$)/.exec(url);
  return match ? Number(match[1]) : null;
}

function checkState(pullRequest: PullRequest): CheckState | null {
  const statuses = pullRequest.checks?.map((check) => check.status) ?? [];
  if (statuses.length > 0) {
    if (statuses.includes("failure")) return "failed";
    return statuses.includes("pending") ? "running" : "passed";
  }
  switch (pullRequest.checksStatus) {
    case "success":
      return "passed";
    case "failure":
      return "failed";
    case "pending":
      return "running";
    default:
      return null;
  }
}

export function factsOf(
  workspace: Pick<PaseoWorkspace, "githubRuntime" | "scripts" | "waitingOn" | "heartbeatCount">,
): WorkspaceFacts {
  const pullRequest = workspace.githubRuntime?.pullRequest ?? null;
  const number = pullRequest ? pullRequestNumber(pullRequest.url) : null;
  const services = (workspace.scripts ?? []).filter(
    (script) => script.lifecycle === "running" && script.type === "service",
  );
  // One service fits on the row, and a failing one is the one to act on.
  const service = services.find((script) => script.health === "unhealthy") ?? services[0];
  return {
    pullRequest:
      pullRequest && number !== null
        ? {
            url: pullRequest.url,
            number,
            state:
              pullRequest.isMerged || pullRequest.state === "merged"
                ? "merged"
                : pullRequest.state === "open"
                  ? "open"
                  : "closed",
          }
        : null,
    checks: pullRequest && number !== null ? checkState(pullRequest) : null,
    service: service
      ? { name: service.scriptName, healthy: service.health !== "unhealthy" }
      : null,
    waitingOn: workspace.waitingOn ?? 0,
    heartbeats: workspace.heartbeatCount ?? 0,
  };
}
