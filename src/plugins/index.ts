import { balatroPlugin } from "./balatro";
import { discoElysiumPlugin } from "./discoElysium";
import { persona3ReloadPlugin } from "./persona3Reload";
import { theWitcher3Plugin } from "./theWitcher3";
import type { GamePlugin } from "./types";

export const PLUGINS: GamePlugin[] = [
  balatroPlugin,
  discoElysiumPlugin,
  persona3ReloadPlugin,
  theWitcher3Plugin,
];

export const pluginById = new Map<string, GamePlugin>(PLUGINS.map((plugin) => [plugin.id, plugin]));
