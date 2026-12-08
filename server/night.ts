import type { PaseoAgent, PaseoApi } from "@getpaseo/client";
import type { RpcOutput } from "@getpaseo/plugin";
import type { PluginNotifications, PluginSettings } from "@getpaseo/plugin/server";
import type { Chore, Shift, shift, statusRpc } from "../shared/shift";
import { budget, providerOf, queue, shiftStart } from "./shift";

type Status = RpcOutput<typeof statusRpc>;

const JOB = "night-shift";
const CHORE = "night-shift.chore";
const SCREEN = "night-shift";
const MINUTE = 60_000;

const UNATTENDED =
  "You are running unattended overnight in a fresh worktree. Nobody can answer questions, " +
  "so make reasonable choices yourself, commit your work, and end with a short summary of " +
  "what changed and what to check.";

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

// A job stuck on a permission prompt would hold the queue all night, so it does not count.
const busy = (job: PaseoAgent) =>
  !job.archivedAt &&
  (job.status === "running" || job.status === "initializing") &&
  job.pendingPermissions.length === 0;

/** Every agent Night Shift has started, newest first. The agent list is the only record kept. */
async function jobs(paseo: PaseoApi) {
  const { entries } = await paseo.agents.list({
    filter: { labels: { [JOB]: "job" }, includeArchived: true },
    sort: [{ key: "created_at", direction: "desc" }],
    page: { limit: 100 },
  });
  return entries.map((entry) => entry.agent);
}

async function launch(paseo: PaseoApi, chore: Chore) {
  const workspace = await paseo.workspaces.create({
    source: { kind: "worktree", cwd: chore.cwd, action: "branch-off" },
    title: `Night Shift: ${chore.title}`,
  });
  try {
    return await workspace.agents.create({
      config: {
        provider: chore.provider,
        systemPrompt: UNATTENDED,
        ...(chore.modeId ? { modeId: chore.modeId } : {}),
      },
      title: chore.title,
      prompt: chore.prompt,
      labels: { [JOB]: "job", [CHORE]: chore.id },
    });
  } catch (error) {
    await workspace.archive();
    throw error;
  }
}

/** Where the shift stands, and the chore to start now if there is one. */
async function survey(
  paseo: PaseoApi,
  shift: Shift,
  failures: ReadonlyMap<string, string>,
  now: Date,
): Promise<Status & { next?: Chore }> {
  const usage = await paseo.providers.listUsage();
  const providers = new Set(shift.chores.filter((chore) => chore.enabled).map(providerOf));
  const budgets = [...providers].map((provider) =>
    budget(
      provider,
      usage.providers.find((account) => account.providerId === provider),
      shift.reserve,
      now.getTime(),
    ),
  );
  const all = await jobs(paseo);
  const lastRun = new Map<string, string>();
  for (const job of all) {
    const chore = job.labels[CHORE];
    if (chore && !lastRun.has(chore)) lastRun.set(chore, job.createdAt);
  }
  const waiting = queue(shift.chores, lastRun);
  const base = {
    budgets,
    order: waiting.map((chore) => chore.id),
    lastRun: Object.fromEntries(lastRun),
    failures: Object.fromEntries(failures),
  };
  if (!shift.enabled) return { ...base, state: "off", detail: "Off" };
  const began = shiftStart(now, shift.start, shift.end);
  if (!began) return { ...base, state: "idle", detail: `Next shift starts at ${shift.start}` };

  const running = all.find(busy);
  if (running) {
    return { ...base, state: "working", detail: `Working on ${running.title ?? "a chore"}` };
  }
  const tonight = all.filter((job) => Date.parse(job.createdAt) >= began.getTime());
  if (tonight.length >= shift.maxJobs) {
    return { ...base, state: "done", detail: `Done for tonight: ${plural(tonight.length, "job")}` };
  }
  const startable = waiting.filter((chore) => !failures.has(chore.id));
  const next = startable.find(
    (chore) => budgets.find((entry) => entry.provider === providerOf(chore))?.ok,
  );
  if (next) return { ...base, state: "working", detail: `Starting ${next.title}`, next };
  return {
    ...base,
    state: "holding",
    detail: startable.length ? "Waiting for spare quota" : "No chore to run",
  };
}

export function startNight(
  settings: PluginSettings<typeof shift.schema>,
  notifications: PluginNotifications,
) {
  // Chores that could not start this shift. They are skipped until the next one.
  const failures = new Map<string, string>();
  let paseo: PaseoApi | undefined;
  let began: Date | null = null;
  let asked = false;
  let ticking = false;

  async function report(since: Date) {
    if (!paseo) return;
    const all = await jobs(paseo);
    const ran = all.filter((job) => Date.parse(job.createdAt) >= since.getTime()).length;
    if (ran + failures.size === 0) return;
    const parts = [`${plural(ran, "job")} ran`];
    if (failures.size) parts.push(`${plural(failures.size, "chore")} could not start`);
    await notifications.send({
      title: "Night Shift report",
      body: `${parts.join(", ")}.`,
      key: `night-shift:${since.toISOString()}`,
      open: { type: "screen", screenId: SCREEN },
    });
  }

  async function tick() {
    const saved = await settings.read();
    if (saved.status !== "ready") return;
    const now = new Date();
    const current = saved.values.enabled
      ? shiftStart(now, saved.values.start, saved.values.end)
      : null;
    if (!current) {
      if (began) await report(began);
      began = null;
      asked = false;
      failures.clear();
      return;
    }
    began = current;
    if (!paseo) {
      if (asked) return;
      asked = true;
      await notifications.send({
        title: "Night Shift is waiting",
        body: "Open Paseo once so the shift can reach the daemon.",
        open: { type: "screen", screenId: SCREEN },
      });
      return;
    }
    const { next } = await survey(paseo, saved.values, failures, now);
    if (!next) return;
    try {
      await launch(paseo, next);
    } catch (error) {
      failures.set(next.id, message(error));
      console.error(`Could not start "${next.title}":`, error);
    }
  }

  const timer = setInterval(() => {
    if (ticking) return;
    ticking = true;
    tick()
      .catch((error) => console.error("Night Shift tick failed:", error))
      .finally(() => {
        ticking = false;
      });
  }, MINUTE);

  return {
    /**
     * A plugin's timer gets no Paseo API of its own; handlers and hooks do, and it is the same
     * connection for the life of the process. They hand it over here.
     */
    wake(api: PaseoApi) {
      paseo = api;
    },
    async status(api: PaseoApi): Promise<Status> {
      paseo = api;
      const saved = await settings.read();
      if (saved.status !== "ready") throw new Error(saved.error);
      const { next: _next, ...status } = await survey(api, saved.values, failures, new Date());
      return status;
    },
    async run(api: PaseoApi, choreId: string) {
      paseo = api;
      const saved = await settings.read();
      if (saved.status !== "ready") throw new Error(saved.error);
      const chore = saved.values.chores.find((entry) => entry.id === choreId);
      if (!chore) throw new Error("This chore no longer exists");
      const agent = await launch(api, chore);
      failures.delete(choreId);
      return { agentId: agent.id };
    },
    stop() {
      clearInterval(timer);
    },
  };
}
