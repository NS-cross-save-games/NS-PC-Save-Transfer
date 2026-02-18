import { cloneTree, hasPrefixFile, listBySuffix, normalizePath, readUtf8, writeUtf8 } from "../core/archive";
import type { ConvertDirection, ConvertOutput, GamePlugin } from "./types";
import { nowUtcIsoSecond, stableShortId } from "./utils";

interface SwitchSlotMeta {
  fileName: string;
}

function collectPcBaseNames(tree: Map<string, Uint8Array>): string[] {
  const jpgPaths = listBySuffix(tree, ".jpg");
  const names = new Set<string>();

  for (const path of jpgPaths) {
    const normalized = normalizePath(path);
    const trimmed = normalized.startsWith("SaveGames/") ? normalized.slice("SaveGames/".length) : normalized;
    if (!trimmed.endsWith(".jpg")) {
      continue;
    }
    const base = trimmed.slice(0, -4);
    if (tree.has(`SaveGames/${base}.ntwtf.zip`) || tree.has(`${base}.ntwtf.zip`)) {
      names.add(base);
    }
  }

  return [...names].sort((a, b) => a.localeCompare(b));
}

function toSwitch(tree: Map<string, Uint8Array>): ConvertOutput {
  const output = new Map<string, Uint8Array>();
  const cache: Array<Record<string, string | number>> = [];
  const baseNames = collectPcBaseNames(tree);

  for (const baseName of baseNames) {
    const sourceJpg = tree.get(`SaveGames/${baseName}.jpg`) ?? tree.get(`${baseName}.jpg`);
    const sourceZip = tree.get(`SaveGames/${baseName}.ntwtf.zip`) ?? tree.get(`${baseName}.ntwtf.zip`);
    if (!sourceJpg || !sourceZip) {
      continue;
    }

    const slotId = `${stableShortId(baseName)}${Math.floor(Math.random() * 10)}`.slice(0, 15);
    const slotPrefix = `SaveSlots/${slotId}/${slotId}`;

    output.set(`${slotPrefix}.jpg`, sourceJpg.slice());
    output.set(`${slotPrefix}.zip`, sourceZip.slice());

    const slotMeta = {
      version: 1,
      dateCreatedUTC: nowUtcIsoSecond(),
      uniqueName: stableShortId(`${baseName}-${Date.now()}`),
      fileName: baseName,
      title: "Transferred from PC",
      subTitle: "",
    };

    output.set(`${slotPrefix}.json`, new TextEncoder().encode(JSON.stringify(slotMeta, null, 2)));
    cache.push(slotMeta);
  }

  writeUtf8(output, "SaveSlotCache/cache.json", JSON.stringify(cache, null, 2));

  return {
    tree: output,
    suggestedName: "disco-elysium-switch.zip",
    notes: [`Generated ${cache.length} slot(s) in SaveSlots and SaveSlotCache/cache.json.`],
  };
}

function toPc(tree: Map<string, Uint8Array>): ConvertOutput {
  const output = new Map<string, Uint8Array>();
  const slots = new Set<string>();

  for (const path of tree.keys()) {
    const normalized = normalizePath(path);
    const match = normalized.match(/^SaveSlots\/([^/]+)\/\1\.json$/);
    if (match) {
      slots.add(match[1]);
    }
  }

  for (const slotId of slots) {
    const metaPath = `SaveSlots/${slotId}/${slotId}.json`;
    const jpgPath = `SaveSlots/${slotId}/${slotId}.jpg`;
    const zipPath = `SaveSlots/${slotId}/${slotId}.zip`;
    if (!tree.has(metaPath) || !tree.has(jpgPath) || !tree.has(zipPath)) {
      continue;
    }

    const metaText = readUtf8(tree, metaPath);
    const meta = JSON.parse(metaText) as SwitchSlotMeta;
    const baseName = meta.fileName;

    const jpg = tree.get(jpgPath);
    const slotZip = tree.get(zipPath);
    if (!jpg || !slotZip) {
      continue;
    }

    output.set(`SaveGames/${baseName}.jpg`, jpg.slice());
    output.set(`SaveGames/${baseName}.ntwtf.zip`, slotZip.slice());
  }

  return {
    tree: output,
    suggestedName: "disco-elysium-pc.zip",
    notes: ["Mapped SaveSlots entries to SaveGames/*.jpg + *.ntwtf.zip."],
  };
}

export const discoElysiumPlugin: GamePlugin = {
  id: "disco-elysium",
  name: "Disco Elysium",
  description: "Convert SaveSlots/SaveSlotCache Switch layout and SaveGames PC layout.",
  supports: ["switch_to_pc", "pc_to_switch"],
  detect: (tree, direction: ConvertDirection) => {
    if (direction === "switch_to_pc") {
      return hasPrefixFile(tree, "SaveSlots");
    }
    return listBySuffix(tree, ".ntwtf.zip").length > 0;
  },
  convert: async (tree, direction: ConvertDirection) => {
    const source = cloneTree(tree);
    if (direction === "switch_to_pc") {
      return toPc(source);
    }
    return toSwitch(source);
  },
};
