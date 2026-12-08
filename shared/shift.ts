import { defineRpc, defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const chore = z.object({
  id: z.string(),
  title: z.string().min(1),
  cwd: z.string().min(1),
  prompt: z.string().min(1),
  /** `provider/model`, as Paseo names an agent's model. */
  provider: z.string().min(1),
  modeId: z.string().nullable(),
  enabled: z.boolean(),
});

export const shift = defineSettings({
  id: "shift",
  scope: "host",
  version: 1,
  schema: z.object({
    enabled: z.boolean().default(false),
    start: clock.default("01:00"),
    end: clock.default("07:00"),
    /** Points every limit must sit below even use before a job starts. */
    reserve: z.number().int().min(0).max(90).default(20),
    maxJobs: z.number().int().min(1).max(20).default(3),
    chores: z.array(chore).default([]),
  }),
});

export type Chore = z.infer<typeof chore>;
export type Shift = z.infer<typeof shift.schema>;

export const statusRpc = defineRpc({
  name: "night-shift.status",
  input: z.object({}),
  output: z.object({
    state: z.enum(["off", "idle", "working", "holding", "done"]),
    detail: z.string(),
    budgets: z.array(
      z.object({
        provider: z.string(),
        ok: z.boolean(),
        /** Why nothing can be spent, when there is no limit to show. */
        problem: z.string().nullable(),
        limits: z.array(
          z.object({
            label: z.string(),
            used: z.number(),
            /** Where even use stands now; null for a limit that reports no reset time. */
            even: z.number().nullable(),
            ok: z.boolean(),
          }),
        ),
      }),
    ),
    /** Enabled chores in the order the shift takes them. */
    order: z.array(z.string()),
    /** When each chore last ran, by chore id. */
    lastRun: z.record(z.string(), z.string()),
    /** Chores that could not start this shift, by chore id. */
    failures: z.record(z.string(), z.string()),
  }),
});

export const runRpc = defineRpc({
  name: "night-shift.run",
  input: z.object({ choreId: z.string() }),
  output: z.object({ agentId: z.string() }),
});
