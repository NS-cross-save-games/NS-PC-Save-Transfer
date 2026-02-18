import { balatroPlugin } from "./balatro";
import { discoElysiumPlugin } from "./discoElysium";
import { theWitcher3Plugin } from "./theWitcher3";
import type { GamePlugin } from "./types";

export const PLUGINS: GamePlugin[] = [balatroPlugin, discoElysiumPlugin, theWitcher3Plugin];

export const pluginById = new Map<string, GamePlugin>(PLUGINS.map((plugin) => [plugin.id, plugin]));
