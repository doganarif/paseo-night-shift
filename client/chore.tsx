import type { PluginTheme } from "@getpaseo/plugin";
import { usePaseo } from "@getpaseo/plugin/client";
import {
  Modal,
  SettingsCard,
  SettingsSelect,
  TextInput,
} from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Text, View } from "react-native";
import type { Chore } from "../shared/shift";
import { Button } from "./parts";
import { presets } from "./presets";

interface ChoreEditorProps {
  theme: PluginTheme;
  chore: Chore;
  isNew: boolean;
  onClose(): void;
  onSave(chore: Chore): void;
  onRun(chore: Chore): void;
  onDelete(): void;
}

const failure = (error: unknown) => (error instanceof Error ? error.message : null);

export function ChoreEditor(props: ChoreEditorProps) {
  const { theme, chore, isNew, onClose, onSave, onRun, onDelete } = props;
  const { colors } = theme;
  const paseo = usePaseo();
  const [draft, setDraft] = useState(chore);
  const projects = useQuery({
    queryKey: ["night-shift", "projects"],
    queryFn: () => paseo.projects.list(),
  });
  const providers = useQuery({
    queryKey: ["night-shift", "providers"],
    queryFn: () => paseo.providers.snapshot(),
  });

  // Jobs run in a worktree, so only Git projects qualify.
  const projectOptions = (projects.data?.projects ?? [])
    .filter((project) => project.projectKind === "git")
    .map((project) => ({
      label: project.projectCustomName ?? project.projectDisplayName,
      value: project.projectRootPath,
    }));
  const ready = (providers.data?.entries ?? []).filter(
    (entry) => entry.enabled && entry.status === "ready",
  );
  const modelOptions = ready.flatMap((entry) =>
    (entry.models ?? [])
      .filter((model) => model.isSelectable !== false)
      .map((model) => ({
        label: `${entry.label ?? entry.provider} · ${model.label}`,
        value: `${entry.provider}/${model.id}`,
      })),
  );
  const provider = ready.find((entry) => entry.provider === draft.provider.split("/")[0]);
  const modeOptions = (provider?.modes ?? []).map((mode) => ({ label: mode.label, value: mode.id }));

  const unset = (label: string) => [{ label, value: "" }];
  const valid = Boolean(draft.title.trim() && draft.prompt.trim() && draft.cwd && draft.provider);
  const input = {
    color: colors.foreground,
    backgroundColor: colors.surface1,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  };

  return (
    <Modal
      title={isNew ? "New chore" : "Edit chore"}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Content>
        <SettingsCard>
          {isNew ? (
            <SettingsSelect
              label="Start from"
              value={presets.find((preset) => preset.title === draft.title)?.title ?? ""}
              options={[...unset("Blank"), ...presets.map(({ title }) => ({ label: title, value: title }))]}
              onValueChange={(title) => {
                const preset = presets.find((entry) => entry.title === title);
                setDraft({ ...draft, title: preset?.title ?? "", prompt: preset?.prompt ?? "" });
              }}
            />
          ) : null}
          <SettingsSelect
            label="Project"
            hint="The job gets its own worktree of this repository."
            error={failure(projects.error)}
            disabled={projects.isPending}
            value={draft.cwd}
            options={draft.cwd ? projectOptions : [...unset("Choose a project"), ...projectOptions]}
            onValueChange={(cwd) => setDraft({ ...draft, cwd })}
          />
          <SettingsSelect
            label="Model"
            hint="The shift spends this provider's spare quota."
            error={failure(providers.error)}
            disabled={providers.isPending}
            value={draft.provider}
            options={draft.provider ? modelOptions : [...unset("Choose a model"), ...modelOptions]}
            onValueChange={(value) => setDraft({ ...draft, provider: value, modeId: null })}
          />
          {modeOptions.length > 0 ? (
            <SettingsSelect
              label="Mode"
              hint="Pick one that never asks for permission, or the job waits for you."
              value={draft.modeId ?? provider?.defaultModeId ?? modeOptions[0].value}
              options={modeOptions}
              onValueChange={(modeId) => setDraft({ ...draft, modeId })}
            />
          ) : null}
        </SettingsCard>

        <View style={{ gap: 6 }}>
          <Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>Title</Text>
          <TextInput
            accessibilityLabel="Title"
            value={draft.title}
            onChangeText={(title) => setDraft({ ...draft, title })}
            placeholder="Raise test coverage"
            placeholderTextColor={colors.foregroundMuted}
            style={input}
          />
        </View>
        <View style={{ gap: 6 }}>
          <Text style={{ color: colors.foregroundMuted, fontSize: 13 }}>Prompt</Text>
          <TextInput
            accessibilityLabel="Prompt"
            value={draft.prompt}
            onChangeText={(prompt) => setDraft({ ...draft, prompt })}
            placeholder="What the agent should do. It cannot ask you anything."
            placeholderTextColor={colors.foregroundMuted}
            multiline
            textAlignVertical="top"
            style={{ ...input, minHeight: 120 }}
          />
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button theme={theme} kind="primary" title="Save" disabled={!valid} onPress={() => onSave(draft)} />
          {isNew ? null : (
            <>
              <Button theme={theme} title="Run now" disabled={!valid} onPress={() => onRun(draft)} />
              <Button theme={theme} kind="danger" title="Delete" onPress={onDelete} />
            </>
          )}
        </View>
      </Modal.Content>
    </Modal>
  );
}
