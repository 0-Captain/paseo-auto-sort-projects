import type { PluginClientContext } from "@getpaseo/plugin/client";
import { messages } from "./client/messages";
import { AutoSortProjects } from "./client/auto-sort-projects";

export default function contribute(client: PluginClientContext) {
  return client.addSidebarView({
    id: "auto-sort-projects",
    title: messages.message("title"),
    description: messages.message("description"),
    Component: AutoSortProjects,
  });
}
