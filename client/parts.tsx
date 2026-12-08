import type { PluginTheme } from "@getpaseo/plugin";
import { Icon, ProviderIcon, ScrollView } from "@getpaseo/plugin/client/ui";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

export const inline = { flexDirection: "row", alignItems: "center", gap: 8 } as const;

/** A row of cards that wraps, so a wide screen shows several side by side. */
export const tiles = { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 10 } as const;

export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });

interface ButtonProps {
  theme: PluginTheme;
  title: string;
  onPress(): void;
  icon?: string;
  kind?: "primary" | "plain" | "danger";
  disabled?: boolean;
}

export function Button(props: ButtonProps) {
  const { theme, title, onPress, icon, kind = "plain", disabled = false } = props;
  const { colors } = theme;
  const primary = kind === "primary";
  const ink =
    kind === "danger" ? colors.statusDanger : primary ? colors.accentForeground : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        ...inline,
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: primary ? colors.accent : colors.border,
        backgroundColor: primary ? colors.accent : "transparent",
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      {icon ? <Icon name={icon} size={14} color={ink} /> : null}
      <Text style={{ color: ink, fontSize: 13, fontWeight: "500" }}>{title}</Text>
    </Pressable>
  );
}

export function Dot({ color }: { color: string }) {
  return <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />;
}

interface ChipProps {
  theme: PluginTheme;
  text: string;
  icon?: string;
  /** Draws the provider's own icon instead of `icon`. */
  provider?: string;
  color?: string;
}

export function Chip({ theme, text, icon, provider, color }: ChipProps) {
  const ink = color ?? theme.colors.foregroundMuted;
  return (
    <View
      style={{
        ...inline,
        gap: 5,
        maxWidth: "100%",
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}
    >
      {provider ? <ProviderIcon provider={provider} size={12} color={ink} /> : null}
      {icon && !provider ? <Icon name={icon} size={12} color={ink} /> : null}
      <Text numberOfLines={1} style={{ color: ink, fontSize: 12, flexShrink: 1 }}>
        {text}
      </Text>
    </View>
  );
}

interface CardProps {
  theme: PluginTheme;
  children: ReactNode;
}

export function Card({ theme, children }: CardProps) {
  return (
    <View
      style={{
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 300,
        minWidth: 0,
        maxWidth: 560,
        gap: 10,
        padding: 12,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface0,
      }}
    >
      {children}
    </View>
  );
}

interface LaneProps {
  theme: PluginTheme;
  title: string;
  count: number;
  /** What the lane says when it holds nothing. */
  empty: string;
  /** Takes a share of the board's width and height, and scrolls its own cards. */
  fill: boolean;
  action?: ReactNode;
  children: ReactNode;
}

export function Lane({ theme, title, count, empty, fill, action, children }: LaneProps) {
  const { colors } = theme;
  const cards =
    count === 0 ? (
      <Text style={{ color: colors.foregroundMuted, fontSize: 13, lineHeight: 19, padding: 4 }}>
        {empty}
      </Text>
    ) : (
      <View style={tiles}>{children}</View>
    );
  return (
    <View
      style={{
        ...(fill ? { flex: 1, minWidth: 0 } : null),
        gap: 10,
        padding: 12,
        borderRadius: 12,
        backgroundColor: colors.surface1,
      }}
    >
      <View style={{ ...inline, minHeight: 30 }}>
        <Text style={{ color: colors.foreground, fontSize: 13, fontWeight: "600" }}>{title}</Text>
        <Text style={{ color: colors.foregroundMuted, fontSize: 13, flex: 1 }}>{count}</Text>
        {action}
      </View>
      {fill ? <ScrollView>{cards}</ScrollView> : cards}
    </View>
  );
}

interface MeterProps {
  theme: PluginTheme;
  label: string;
  used: number;
  /** Where even use stands; null draws no tick. */
  even: number | null;
  ok: boolean;
}

/** One limit as a bar, with a tick where steady use would be by now. */
export function Meter({ theme, label, used, even, ok }: MeterProps) {
  const { colors } = theme;
  const percent = (value: number) => `${Math.min(100, Math.max(0, value))}%` as const;
  const pace = even == null ? "" : ` · even use ${Math.round(even)}%`;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ ...inline, justifyContent: "space-between" }}>
        <Text style={{ color: colors.foreground, fontSize: 12 }}>{label}</Text>
        <Text style={{ color: colors.foregroundMuted, fontSize: 12 }}>
          {Math.round(used)}% used{pace}
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(used) }}
        style={{ height: 6, borderRadius: 3, backgroundColor: colors.border }}
      >
        <View
          style={{
            width: percent(used),
            height: 6,
            borderRadius: 3,
            backgroundColor: ok ? colors.statusSuccess : colors.statusWarning,
          }}
        />
        {even == null ? null : (
          <View
            style={{
              position: "absolute",
              left: percent(even),
              top: -3,
              width: 2,
              height: 12,
              borderRadius: 1,
              backgroundColor: colors.foreground,
            }}
          />
        )}
      </View>
    </View>
  );
}
