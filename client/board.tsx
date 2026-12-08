import type { PluginTheme } from "@getpaseo/plugin";
import { type AgentRef, useAgent, useWorkspace } from "@getpaseo/plugin/client";
import { Switch, Text, View } from "react-native";
import type { Chore } from "../shared/shift";
import { Button, Card, Chip, Dot, inline, when } from "./parts";

const folder = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;
const chips = { flexDirection: "row", flexWrap: "wrap", gap: 6 } as const;
const footer = { ...inline, flexWrap: "wrap", justifyContent: "space-between" } as const;

interface ChoreCardProps {
  theme: PluginTheme;
  chore: Chore;
  /** The shift takes this chore first. */
  next: boolean;
  model: string;
  mode: string | null;
  lastRun: string | undefined;
  failure: string | undefined;
  starting: boolean;
  onRun(): void;
  onEdit(): void;
  onToggle(enabled: boolean): void;
}

export function ChoreCard(props: ChoreCardProps) {
  const { theme, chore, next, model, mode, lastRun, failure, starting } = props;
  const { colors } = theme;
  return (
    <Card theme={theme}>
      <View style={inline}>
        <Text
          numberOfLines={2}
          style={{ flex: 1, color: colors.foreground, fontSize: 14, fontWeight: "600" }}
        >
          {chore.title}
        </Text>
        {next ? <Chip theme={theme} text="Next" color={colors.accent} /> : null}
        <Switch
          accessibilityLabel={`Run ${chore.title} on the shift`}
          value={chore.enabled}
          trackColor={{ true: colors.accent, false: colors.border }}
          onValueChange={props.onToggle}
        />
      </View>
      <View style={chips}>
        <Chip theme={theme} icon="Folder" text={folder(chore.cwd)} />
        <Chip theme={theme} provider={chore.provider.split("/")[0]} text={model} />
        {mode ? <Chip theme={theme} icon="Shield" text={mode} /> : null}
      </View>
      <Text numberOfLines={2} style={{ color: colors.foregroundMuted, fontSize: 13, lineHeight: 19 }}>
        {chore.prompt}
      </Text>
      {failure ? (
        <Text style={{ color: colors.statusDanger, fontSize: 12 }}>Could not start: {failure}</Text>
      ) : null}
      <View style={footer}>
        <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>
          {lastRun ? `Last ran ${when(lastRun)}` : "Never ran"}
        </Text>
        <View style={inline}>
          <Button
            theme={theme}
            icon="Play"
            title={starting ? "Starting…" : "Run now"}
            disabled={starting}
            onPress={props.onRun}
          />
          <Button theme={theme} icon="Pencil" title="Edit" onPress={props.onEdit} />
        </View>
      </View>
    </Card>
  );
}

interface JobCardProps {
  theme: PluginTheme;
  agent: AgentRef;
  /** Absent on a host that cannot navigate. */
  onOpen?: (agentId: string) => void;
}

export function JobCard({ theme, agent, onOpen }: JobCardProps) {
  const job = useAgent(agent);
  const workspace = useWorkspace(job?.workspaceId ?? "");
  if (!job) return null;
  const { colors } = theme;
  const [state, color] =
    job.attentionReason === "permission"
      ? ["Needs you", colors.statusWarning]
      : job.status === "error"
        ? ["Failed", colors.statusDanger]
        : job.status === "idle" || job.status === "closed"
          ? ["Done", colors.statusSuccess]
          : ["Running", colors.accent];
  const diff = workspace?.diffStat;
  return (
    <Card theme={theme}>
      <View style={inline}>
        <Dot color={color} />
        <Text
          numberOfLines={2}
          style={{ flex: 1, color: colors.foreground, fontSize: 14, fontWeight: "600" }}
        >
          {job.title ?? "Untitled job"}
        </Text>
      </View>
      <View style={chips}>
        <Chip theme={theme} icon="Folder" text={workspace?.projectDisplayName ?? folder(job.cwd)} />
        {workspace?.branch ? <Chip theme={theme} icon="GitBranch" text={workspace.branch} /> : null}
        {job.model ? <Chip theme={theme} provider={job.provider} text={job.model} /> : null}
        {diff ? <Chip theme={theme} text={`+${diff.additions} −${diff.deletions}`} /> : null}
      </View>
      <View style={footer}>
        <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>
          <Text style={{ color }}>{state}</Text> · {when(job.createdAt)}
        </Text>
        {onOpen ? <Button theme={theme} title="Open" onPress={() => onOpen(job.id)} /> : null}
      </View>
    </Card>
  );
}
