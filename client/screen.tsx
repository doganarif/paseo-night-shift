import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import {
  type PluginScreenProps,
  useAgents,
  usePaseo,
  useRpc,
  useSettings,
} from "@getpaseo/plugin/client";
import { Icon, Loading, ProviderIcon, ScrollView, useToast } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Switch, Text, View } from "react-native";
import { type Chore, runRpc, type Shift, shift, statusRpc } from "../shared/shift";
import { ChoreCard, JobCard } from "./board";
import { ChoreEditor } from "./chore";
import { Hours } from "./hours";
import { Button, Card, Dot, inline, Lane, Meter, tiles } from "./parts";

const NEWEST = ["createdAt", "desc"] as const;
const SHOWN_JOBS = 10;

const isJob = (agent: PluginAgentSnapshot) => agent.labels["night-shift"] === "job";
// A job waiting on a permission prompt is still unfinished work, so it stays with the live ones.
const isLive = (agent: PluginAgentSnapshot) =>
  isJob(agent) &&
  (agent.status === "running" ||
    agent.status === "initializing" ||
    agent.attentionReason === "permission");
const isFinished = (agent: PluginAgentSnapshot) => isJob(agent) && !isLive(agent);

const failure = (error: unknown) => (error instanceof Error ? error.message : null);

export function NightShiftScreen({ theme, layout, host, navigation }: PluginScreenProps) {
  const { colors } = theme;
  const settings = useSettings(shift);
  const toast = useToast();
  const paseo = usePaseo();
  const getStatus = useRpc(statusRpc);
  const startJob = useRpc(runRpc);
  const revision = settings.status === "ready" ? settings.revision : null;
  const status = useQuery({
    queryKey: ["night-shift", "status", revision],
    queryFn: () => getStatus({}),
    enabled: revision !== null,
    refetchInterval: 60_000,
  });
  const providers = useQuery({
    queryKey: ["night-shift", "providers"],
    queryFn: () => paseo.providers.snapshot(),
  });
  const queries = useMemo(() => {
    const jobs = { hosts: [host.id], orderBy: NEWEST };
    return { live: { ...jobs, where: isLive }, finished: { ...jobs, where: isFinished } };
  }, [host.id]);
  const live = useAgents(queries.live);
  const finished = useAgents(queries.finished);
  const [editing, setEditing] = useState<Chore | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [hoursOpen, setHoursOpen] = useState(false);

  const page = { flex: 1, backgroundColor: colors.surface0 };
  const padding = layout.compact ? 16 : 24;

  if (settings.status === "loading") {
    return (
      <View style={page}>
        <Loading />
      </View>
    );
  }
  if (settings.status !== "ready") {
    return (
      <View style={{ ...page, padding, gap: 12 }}>
        <Text style={{ color: colors.foreground, fontSize: 15 }}>
          Night Shift could not load its settings.
        </Text>
        <Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>{settings.error}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button theme={theme} title="Try again" onPress={() => void settings.reload()} />
          {settings.status === "invalid" ? (
            <Button
              theme={theme}
              kind="danger"
              title="Reset settings"
              onPress={() => void settings.reset()}
            />
          ) : null}
        </View>
      </View>
    );
  }

  const values = settings.values;

  async function save(next: Shift) {
    const saved = await settings.save(next, revision ?? "");
    if (!saved) toast.error("Could not save Night Shift settings");
    return saved;
  }
  const set = (patch: Partial<Shift>) => void save({ ...values, ...patch });

  async function saveChore(chore: Chore) {
    const known = values.chores.some((entry) => entry.id === chore.id);
    const chores = known
      ? values.chores.map((entry) => (entry.id === chore.id ? chore : entry))
      : [...values.chores, chore];
    const saved = await save({ ...values, chores });
    if (saved) setEditing(null);
    return saved;
  }

  async function start(chore: Chore) {
    setStarting(chore.id);
    try {
      await startJob({ choreId: chore.id });
      toast.show(`Started ${chore.title}`, { variant: "success" });
      void status.refetch();
    } catch (error) {
      toast.error(failure(error) ?? "Could not start the job");
    } finally {
      setStarting(null);
    }
  }

  async function saveAndStart(chore: Chore) {
    if (await saveChore(chore)) await start(chore);
  }

  async function deleteChore(chore: Chore) {
    const chores = values.chores.filter((entry) => entry.id !== chore.id);
    if (await save({ ...values, chores })) setEditing(null);
  }

  const newChore = (): Chore => ({
    id: Date.now().toString(36),
    title: "",
    cwd: "",
    prompt: "",
    provider: "",
    modeId: null,
    enabled: true,
  });

  const provider = (id: string) =>
    providers.data?.entries.find((entry) => entry.provider === id);
  function modelLabel(chore: Chore) {
    const [id, ...rest] = chore.provider.split("/");
    const model = rest.join("/");
    return provider(id)?.models?.find((entry) => entry.id === model)?.label ?? model;
  }
  function modeLabel(chore: Chore) {
    if (!chore.modeId) return null;
    const modes = provider(chore.provider.split("/")[0])?.modes;
    return modes?.find((mode) => mode.id === chore.modeId)?.label ?? chore.modeId;
  }

  // Enabled chores in the order the shift takes them, switched-off ones after.
  const order = status.data?.order ?? [];
  const turn = (chore: Chore) => {
    const at = order.indexOf(chore.id);
    return at < 0 ? order.length : at;
  };
  const chores = [...values.chores].sort((a, b) => turn(a) - turn(b));

  const tone = {
    off: colors.foregroundMuted,
    idle: colors.foregroundMuted,
    working: colors.accent,
    holding: colors.statusWarning,
    done: colors.statusSuccess,
  };
  const headline = status.isPending ? "Checking the shift…" : (status.data?.detail ?? "No status");
  const problem = settings.saveError ?? failure(status.error);
  const budgets = status.data?.budgets ?? [];
  const open = navigation && ((agentId: string) => navigation.openAgent({ agentId }));
  const muted = { color: colors.foregroundMuted, fontSize: 12 };

  // A wide screen gets a board that fills the height; a narrow one stacks everything in one scroll.
  const stacked = layout.compact;
  const board = stacked
    ? ({ gap: 12 } as const)
    : ({ flex: 1, minHeight: 0, flexDirection: "row", gap: 12 } as const);

  const content = (
    <>
      <View style={{ ...inline, flexWrap: "wrap", gap: 12 }}>
        <View style={{ ...inline, flexGrow: 1, flexBasis: 240, minWidth: 0, gap: 12 }}>
          <Icon name="Moon" size={22} color={colors.foreground} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: "600" }}>
              Night Shift
            </Text>
            <View style={{ ...inline, gap: 6 }}>
              <Dot color={tone[status.data?.state ?? "off"]} />
              <Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>{headline}</Text>
            </View>
          </View>
        </View>
        <Button
          theme={theme}
          icon="Clock"
          title={`${values.start} – ${values.end} · up to ${values.maxJobs} a night`}
          onPress={() => setHoursOpen(true)}
        />
        <Switch
          accessibilityLabel="Night Shift"
          value={values.enabled}
          trackColor={{ true: colors.accent, false: colors.border }}
          onValueChange={(enabled) => set({ enabled })}
        />
      </View>

      {problem ? (
        <View style={{ ...inline, flexWrap: "wrap" }}>
          <Text style={{ color: colors.statusDanger, fontSize: 13 }}>{problem}</Text>
          {status.error ? (
            <Button theme={theme} title="Try again" onPress={() => void status.refetch()} />
          ) : null}
        </View>
      ) : null}

      {budgets.length > 0 ? (
        <View style={{ gap: 8 }}>
          <View style={tiles}>
            {budgets.map((entry) => (
              <Card key={entry.provider} theme={theme}>
                <View style={inline}>
                  <ProviderIcon provider={entry.provider} size={16} color={colors.foreground} />
                  <Text
                    style={{ flex: 1, color: colors.foreground, fontSize: 14, fontWeight: "600" }}
                  >
                    {provider(entry.provider)?.label ?? entry.provider}
                  </Text>
                  <Text
                    style={{
                      fontSize: 13,
                      color: entry.ok ? colors.statusSuccess : colors.foregroundMuted,
                    }}
                  >
                    {entry.ok ? "Spare" : "Holding"}
                  </Text>
                </View>
                {entry.problem ? <Text style={muted}>{entry.problem}</Text> : null}
                {entry.limits.map((limit) => (
                  <Meter key={limit.label} theme={theme} {...limit} />
                ))}
              </Card>
            ))}
          </View>
          <Text style={muted}>
            The tick marks even use. A job starts while every limit is at least {values.reserve}{" "}
            points under it.
          </Text>
        </View>
      ) : null}

      <View style={board}>
        <Lane
          theme={theme}
          fill={!stacked}
          title="Queue"
          count={chores.length}
          empty="A chore is a prompt the shift runs in a fresh worktree of one project."
          action={
            <Button
              theme={theme}
              icon="Plus"
              title="Add chore"
              onPress={() => setEditing(newChore())}
            />
          }
        >
          {chores.map((chore) => (
            <ChoreCard
              key={chore.id}
              theme={theme}
              chore={chore}
              next={values.enabled && order[0] === chore.id}
              model={modelLabel(chore)}
              mode={modeLabel(chore)}
              lastRun={status.data?.lastRun[chore.id]}
              failure={status.data?.failures[chore.id]}
              starting={starting === chore.id}
              onRun={() => void start(chore)}
              onEdit={() => setEditing(chore)}
              onToggle={(enabled) => void saveChore({ ...chore, enabled })}
            />
          ))}
        </Lane>
        <Lane
          theme={theme}
          fill={!stacked}
          title="Running"
          count={live.length}
          empty="Nothing is running."
        >
          {live.map((agent) => (
            <JobCard key={agent.id} theme={theme} agent={agent} onOpen={open} />
          ))}
        </Lane>
        <Lane
          theme={theme}
          fill={!stacked}
          title="Review"
          count={finished.length}
          empty="Finished jobs wait here until you archive them."
        >
          {finished.slice(0, SHOWN_JOBS).map((agent) => (
            <JobCard key={agent.id} theme={theme} agent={agent} onOpen={open} />
          ))}
          {finished.length > SHOWN_JOBS ? (
            <Text style={muted}>{finished.length - SHOWN_JOBS} older jobs not shown</Text>
          ) : null}
        </Lane>
      </View>

      {hoursOpen ? (
        <Hours shift={values} onChange={set} onClose={() => setHoursOpen(false)} />
      ) : null}
      {editing ? (
        <ChoreEditor
          key={editing.id}
          theme={theme}
          chore={editing}
          isNew={!values.chores.some((entry) => entry.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(chore) => void saveChore(chore)}
          onRun={(chore) => void saveAndStart(chore)}
          onDelete={() => void deleteChore(editing)}
        />
      ) : null}
    </>
  );

  return stacked ? (
    <ScrollView style={page} contentContainerStyle={{ padding, gap: 20 }}>
      {content}
    </ScrollView>
  ) : (
    <View style={{ ...page, padding, gap: 20 }}>{content}</View>
  );
}
