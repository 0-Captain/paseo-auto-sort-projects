import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";
import { SORT_ORDERS } from "./order";

export const preferences = defineSettings({
  id: "sections",
  scope: "device",
  version: 1,
  schema: z.object({
    collapsed: z.array(z.string()).default([]),
    projectOrder: z.enum(SORT_ORDERS).default("prompt"),
    workspaceOrder: z.enum(SORT_ORDERS).default("prompt"),
  }),
});
