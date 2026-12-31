import { expect, it } from "vitest";
import { factsOf } from "../client/facts";

const pullRequest = (extra: object) =>
  ({
    githubRuntime: {
      pullRequest: {
        url: "https://github.com/a/b/pull/12", title: "", state: "open", baseRefName: "main",
        headRefName: "x", isMerged: false, ...extra,
      },
    },
    scripts: [],
  }) as unknown as Parameters<typeof factsOf>[0];
const checks = (...statuses: string[]) => ({ checks: statuses.map((status) => ({ name: "c", status, url: null })) });
const script = (scriptName: string, extra: object = {}) => ({
  scriptName, type: "service", lifecycle: "running", health: "healthy", ...extra,
});

it("reads the pull request's number and state from any forge", () => {
  expect(factsOf(pullRequest({})).pullRequest).toMatchObject({ number: 12, state: "open" });
  expect(factsOf(pullRequest({ isMerged: true })).pullRequest?.state).toBe("merged");
  expect(factsOf(pullRequest({ state: "closed" })).pullRequest?.state).toBe("closed");
  expect(factsOf(pullRequest({ url: "https://gitlab.com/a/b/-/merge_requests/7" })).pullRequest?.number).toBe(7);
  expect(factsOf(pullRequest({ url: "https://example.com/x" })).pullRequest).toBeNull();
});
it("lets a failed check win over pending ones", () => {
  expect(factsOf(pullRequest(checks("pending", "failure"))).checks).toBe("failed");
  expect(factsOf(pullRequest(checks("pending", "success"))).checks).toBe("running");
  expect(factsOf(pullRequest(checks("skipped", "success"))).checks).toBe("passed");
  expect(factsOf(pullRequest({ checksStatus: "pending" })).checks).toBe("running");
  expect(factsOf(pullRequest({ checksStatus: "none" })).checks).toBeNull();
});
it("shows one running service, a failing one first", () => {
  const facts = (scripts: object[]) => factsOf({ scripts } as unknown as Parameters<typeof factsOf>[0]);
  expect(facts([script("web"), script("api", { health: "unhealthy" })]).service).toEqual({ name: "api", healthy: false });
  expect(facts([script("web", { lifecycle: "stopped" }), script("lint", { type: "script" })]).service).toBeNull();
  expect(facts([])).toEqual({ pullRequest: null, checks: null, service: null, waitingOn: 0, heartbeats: 0 });
});
