import { patchByte, tryInflateFromOffset } from "../core/binary";
import { cloneTree, hasPrefixFile, listBySuffix, normalizePath } from "../core/archive";
import type { ConvertDirection, ConvertOutput, GamePlugin } from "./types";

const MAGIC_OFFSET = 0x0c16;
const OFFZIP_LIKE_OFFSET = 0x0c;

function toPc(tree: Map<string, Uint8Array>): ConvertOutput {
  const output = new Map<string, Uint8Array>();
  const pngFiles = listBySuffix(tree, ".png").filter((path) => !normalizePath(path).startsWith("user.settings/"));

  for (const pngPath of pngFiles) {
    const normalized = normalizePath(pngPath);
    const baseName = normalized.slice(0, -4).split("/").pop();
    if (!baseName) {
      continue;
    }

    const savPath = `${normalized.slice(0, -4)}.sav`;
    const pngData = tree.get(normalized);
    const savData = tree.get(savPath);
    if (!pngData || !savData) {
      continue;
    }

    output.set(`gamesaves/${baseName}.png`, pngData.slice());

    const inflated = tryInflateFromOffset(savData, OFFZIP_LIKE_OFFSET);
    const pcSav = inflated ?? savData;
    output.set(`gamesaves/${baseName}.sav`, pcSav.slice());
  }

  const settingsTxt = tree.get("user.settings/settings.txt");
  if (settingsTxt) {
    output.set("user.settings", settingsTxt.slice());
  }

  return {
    tree: output,
    suggestedName: "the-witcher-3-pc.zip",
    notes: [
      "Mapped Switch save files to gamesaves/*.png + *.sav.",
      "When possible, .sav data is inflated from offset 0x0c to mimic offzip extraction.",
    ],
  };
}

function toSwitch(tree: Map<string, Uint8Array>): ConvertOutput {
  const output = new Map<string, Uint8Array>();
  const pngFiles = listBySuffix(tree, ".png").filter((path) => normalizePath(path).startsWith("gamesaves/"));
  const selected = pngFiles.sort((a, b) => b.localeCompare(a)).slice(0, 10);

  for (const pngPath of selected) {
    const normalized = normalizePath(pngPath);
    const baseName = normalized.replace(/^gamesaves\//, "").slice(0, -4);
    const savPath = `gamesaves/${baseName}.sav`;
    const pngData = tree.get(normalized);
    const savData = tree.get(savPath);

    if (!pngData || !savData) {
      continue;
    }

    output.set(`${baseName}.png`, pngData.slice());
    output.set(`${baseName}.sav`, patchByte(savData, MAGIC_OFFSET, 0x00));
  }

  const settings = tree.get("user.settings");
  if (settings) {
    output.set("user.settings/settings.txt", settings.slice());
  }

  return {
    tree: output,
    suggestedName: "the-witcher-3-switch.zip",
    notes: [
      "Selected up to 10 latest-named saves for Switch package.",
      `Patched byte at offset 0x${MAGIC_OFFSET.toString(16)} to improve compatibility.`
    ],
  };
}

export const theWitcher3Plugin: GamePlugin = {
  id: "the-witcher-3",
  name: "The Witcher 3",
  description: "Convert between Witcher 3 Switch and PC save layouts with optional binary transforms.",
  supports: ["switch_to_pc", "pc_to_switch"],
  detect: (tree, direction: ConvertDirection) => {
    if (direction === "switch_to_pc") {
      return hasPrefixFile(tree, "user.settings") || listBySuffix(tree, ".sav").length > 0;
    }
    return hasPrefixFile(tree, "gamesaves") && tree.has("user.settings");
  },
  convert: async (tree, direction: ConvertDirection) => {
    const source = cloneTree(tree);
    if (direction === "switch_to_pc") {
      return toPc(source);
    }
    return toSwitch(source);
  },
};
