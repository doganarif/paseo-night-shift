import type { PluginServerContext } from "@getpaseo/plugin/server";
import { startNight } from "./server/night";
import { runRpc, shift, statusRpc } from "./shared/shift";

export default function contribute(server: PluginServerContext) {
  const night = startNight(server.registerSettings(shift), server.notifications);
  server.handle(statusRpc, (_input, { paseo }) => night.status(paseo));
  server.handle(runRpc, ({ choreId }, { paseo }) => night.run(paseo, choreId));
  const unhook = server.addHook("agent.turn.before", async (_turn, { paseo }) => {
    night.wake(paseo);
  });
  return () => {
    unhook();
    night.stop();
  };
}
