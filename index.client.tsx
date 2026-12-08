import type { PluginClientContext, PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { NightShiftScreen } from "./client/screen";
import { statusRpc } from "./shared/shift";

const SCREEN = "night-shift";

function NightShiftItem({ currentScreen, openScreen }: PluginSidebarItemProps) {
  return (
    <SidebarRow
      icon="Moon"
      active={currentScreen?.screenId === SCREEN}
      onPress={() => openScreen({ screenId: SCREEN })}
    />
  );
}

export default function contribute(client: PluginClientContext) {
  const screen = client.addScreen({ id: SCREEN, title: "Night Shift", Component: NightShiftScreen });
  const item = client.addSidebarHeaderItem({
    id: SCREEN,
    title: "Night Shift",
    Component: NightShiftItem,
  });
  const command = client.addCommandCenterItem({
    id: "open",
    title: "Open Night Shift",
    icon: "Moon",
    keywords: ["night", "shift", "chores", "quota", "overnight"],
    context: "global",
    onSelect: ({ openScreen }) => openScreen({ screenId: SCREEN }),
  });
  // The daemon-side timer has no Paseo API until it serves a call; this is that call.
  client.rpc(statusRpc, {}).catch(() => {});
  return () => {
    command();
    item();
    screen();
  };
}
