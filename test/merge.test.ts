import { expect, test } from "vitest";
import { identityId, mergeProjects, orderSections, type ProjectIdentity } from "../client/merge";

const same = (actual: unknown, expected: unknown) => expect(actual).toEqual(expected);
const ref = (hostId: string, id: string) =>
  ({ kind: "project", key: `${hostId}/${id}`, hostId, id }) as const;
const known = (...rows: [string, string, string | null, string?][]) =>
  new Map<string, ProjectIdentity>(
    rows.map(([host, id, projectKey, customName]) => [
      identityId(host, id),
      { projectKey, customName: customName ?? null },
    ]),
  );
const shape = (sections: { projects: readonly { key: string }[] }[]) =>
  sections.map((section) => section.projects.map((item) => item.key));

test("the same project on two hosts shares a section", () => {
  const sections = mergeProjects(
    [ref("a", "1"), ref("b", "2"), ref("b", "3")],
    known(["a", "1", "remote:x"], ["b", "2", "remote:x", "Named"], ["b", "3", "remote:y"]),
  );
  same(shape(sections), [["a/1", "b/2"], ["b/3"]]);
  same(sections[0].lead.key, "b/2");
});

test("projects without a shared key stay apart", () => {
  const refs = [ref("a", "1"), ref("b", "2"), ref("c", "3")];
  same(mergeProjects(refs, known(["a", "1", null], ["b", "2", null])).length, 3);
});

test("two projects with one key on a host stay apart, as in the default sidebar", () => {
  const sections = mergeProjects(
    [ref("a", "1"), ref("a", "2"), ref("b", "3")],
    known(["a", "1", "remote:x"], ["a", "2", "remote:x"], ["b", "3", "remote:x"]),
  );
  same(shape(sections), [["a/1"], ["a/2"], ["b/3"]]);
});

test("a section takes the position of its most recent project", () => {
  const sections = [
    { projects: [{ key: "a/1" }] },
    { projects: [{ key: "a/2" }, { key: "b/2" }] },
    { projects: [{ key: "a/3" }] },
  ];
  same(shape(orderSections(sections, ["b/2", "no-project", "a/1", "a/2"])), [
    ["a/2", "b/2"],
    ["a/1"],
    ["a/3"],
  ]);
});
