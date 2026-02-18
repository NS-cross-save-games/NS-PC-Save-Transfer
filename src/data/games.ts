import type { ConvertDirection } from "../plugins/types";

export interface GameMeta {
  id: string;
  appId: number;
  name: string;
  nameZh: string;
  aliasesZh?: string[];
  subtitle: string;
  image: string;
  supports: ConvertDirection[];
  pcDirExample: string;
  pcToSwitchInputZip: string[];
  pcToSwitchOutputZip: string[];
}

export const GAMES: GameMeta[] = [
  {
    id: "balatro",
    appId: 2379780,
    name: "Balatro",
    nameZh: "小丑牌",
    aliasesZh: ["幸运小丑牌"],
    subtitle: "Switch .lovegame <-> PC save directory",
    image: "/assets/games/balatro.jpg",
    supports: ["switch_to_pc", "pc_to_switch"],
    pcDirExample: "C:\\Users\\$USER_NAME\\AppData\\Roaming\\Balatro",
    pcToSwitchInputZip: [
      "<root>/*",
      "<root>/<subdirs>/*",
    ],
    pcToSwitchOutputZip: [
      ".lovegame/*",
      ".lovegame/<subdirs>/*",
    ],
  },
  {
    id: "disco-elysium",
    appId: 632470,
    name: "Disco Elysium",
    nameZh: "极乐迪斯科",
    subtitle: "Switch SaveSlots <-> PC SaveGames",
    image: "/assets/games/disco-elysium.jpg",
    supports: ["switch_to_pc", "pc_to_switch"],
    pcDirExample: "C:\\Users\\$USER_NAME\\AppData\\LocalLow\\ZAUM Studio\\Disco Elysium\\SaveGames",
    pcToSwitchInputZip: [
      "SaveGames/*.jpg",
      "SaveGames/*.ntwtf.zip",
    ],
    pcToSwitchOutputZip: [
      "SaveSlots/<slot>/<slot>.jpg",
      "SaveSlots/<slot>/<slot>.zip",
      "SaveSlots/<slot>/<slot>.json",
      "SaveSlotCache/cache.json",
    ],
  },
  {
    id: "the-witcher-3",
    appId: 292030,
    name: "The Witcher 3",
    nameZh: "巫师 3：狂猎",
    subtitle: "Switch package <-> PC gamesaves + user.settings",
    image: "/assets/games/the-witcher-3.jpg",
    supports: ["switch_to_pc", "pc_to_switch"],
    pcDirExample: "C:\\Users\\$USER_NAME\\Documents\\The Witcher 3",
    pcToSwitchInputZip: [
      "gamesaves/*.png",
      "gamesaves/*.sav",
      "user.settings",
    ],
    pcToSwitchOutputZip: [
      "*.png",
      "*.sav",
      "user.settings/settings.txt",
    ],
  },
];

export const gameById = new Map(GAMES.map((game) => [game.id, game]));
