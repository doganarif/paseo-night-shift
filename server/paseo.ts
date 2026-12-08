import type { PluginHandlerContext } from "@getpaseo/plugin/server";

// A plugin installed from Git has only the plugin SDK to import, so the Paseo client's types
// are read off the API the SDK hands over.
export type Paseo = PluginHandlerContext["paseo"];
export type Agent = Awaited<ReturnType<Paseo["agents"]["list"]>>["entries"][number]["agent"];
export type Account = Awaited<ReturnType<Paseo["providers"]["listUsage"]>>["providers"][number];
