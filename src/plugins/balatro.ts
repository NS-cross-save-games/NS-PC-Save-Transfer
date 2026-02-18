import { cloneTree, hasPrefixFile, normalizePath, removePrefix } from "../core/archive";
import type { ConvertOutput, ConvertDirection, GamePlugin } from "./types";

const SWITCH_PREFIX = ".lovegame";

function switchToPc(tree: Map<string, Uint8Array>): ConvertOutput {
  const output = new Map<string, Uint8Array>();

  for (const [path, data] of tree.entries()) {
    if (!normalizePath(path).startsWith(`${SWITCH_PREFIX}/`)) {
      continue;
    }
    const nextPath = removePrefix(path, SWITCH_PREFIX);
    output.set(nextPath, data.slice());
  }

  return {
    tree: output,
    suggestedName: "balatro-pc.zip",
    notes: ["Mapped .lovegame/* to PC root save directory."],
  };
}

function pcToSwitch(tree: Map<string, Uint8Array>): ConvertOutput {
  const output = new Map<string, Uint8Array>();

  for (const [path, data] of tree.entries()) {
    const normalized = normalizePath(path);
    const nextPath = normalized.startsWith(`${SWITCH_PREFIX}/`) ? normalized : `${SWITCH_PREFIX}/${normalized}`;
    output.set(nextPath, data.slice());
  }

  return {
    tree: output,
    suggestedName: "balatro-switch.zip",
    notes: ["Wrapped PC files into .lovegame/* for Switch layout."],
  };
}

export const balatroPlugin: GamePlugin = {
  id: "balatro",
  name: "Balatro",
  description: "Convert between Switch .lovegame layout and PC save directory layout.",
  supports: ["switch_to_pc", "pc_to_switch"],
  detect: (tree, direction) => {
    if (direction === "switch_to_pc") {
      return hasPrefixFile(tree, SWITCH_PREFIX);
    }
    return true;
  },
  convert: async (tree, direction: ConvertDirection) => {
    const source = cloneTree(tree);
    if (direction === "switch_to_pc") {
      return switchToPc(source);
    }
    return pcToSwitch(source);
  },
};
