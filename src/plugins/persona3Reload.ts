import { normalizePath } from "../core/archive";
import type { ConvertOutput, ConvertDirection, GamePlugin } from "./types";

/**
 * Persona 3 Reload: PC (Steam decrypted GVAS) -> Switch (JKSV backup) layout.
 *
 * Both platforms share the same GVAS header (0x000..0x593), class name
 * `/Script/xrd777.XRD777SaveGame` and `SaveDataHeadder` struct, and the same
 * numeric SaveDataArea ID space. What differs is serialization:
 *
 * - PC:    `SaveDataArea` is ~26k repeated 49-byte `UInt32Property` records
 *          carrying (numeric ID, uint32 value) — a sparse map.
 * - Switch: `SaveDataArea` is a single `ArrayProperty(ByteProperty)` whose
 *          91,888-byte payload holds 229,472 little-endian u32 values,
 *          indexed directly by ID — a dense array.
 *
 * The converter needs a real Switch save as template so GVAS framing, class
 * metadata, array size and JKSV `.nx_save_meta.bin` stay intact. It also
 * supports an optional NO-DLC allowlist save to diagnose/strip DLC-only IDs,
 * which otherwise cause the game to refuse loading with "downloadable content
 * is not installed".
 */

const REC_PAT = (() => {
  const enc = new TextEncoder();
  const parts = [
    new Uint8Array([0x0d, 0x00, 0x00, 0x00]),
    enc.encode("SaveDataArea\0"),
    new Uint8Array([0x0f, 0x00, 0x00, 0x00]),
    enc.encode("UInt32Property\0"),
    new Uint8Array([0x04, 0x00, 0x00, 0x00]),
  ];
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
})();
const REC_STRIDE = 49;
const ARR_OFF = 0x9c2;
const ARR_LEN = 917888;
const U32_CAP = ARR_LEN / 4;
const CLASS_RANGE = [0x571, 0x593] as const;
const BYTE_PROP = new TextEncoder().encode("ByteProperty\0");
const BYTE_PROP_OFF = 0x9b0;
const META_NAME = ".nx_save_meta.bin";

function matchesAt(data: Uint8Array, pos: number): boolean {
  if (data[pos] !== 0x0d || data[pos + 1] !== 0 || data[pos + 2] !== 0 || data[pos + 3] !== 0) {
    return false;
  }
  for (let k = 4; k < REC_PAT.length; k += 1) {
    if (data[pos + k] !== REC_PAT[k]) {
      return false;
    }
  }
  return true;
}

function parsePcRecords(data: Uint8Array): Map<number, number> {
  const records = new Map<number, number>();
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let pos = 0; pos + REC_STRIDE <= data.length; pos += 1) {
    if (!matchesAt(data, pos)) {
      continue;
    }
    const id = view.getUint32(pos + 40, true);
    if (id < U32_CAP) {
      records.set(id, view.getUint32(pos + 45, true));
    }
    pos += REC_STRIDE - 1;
  }
  return records;
}

function isGvasMagic(data: Uint8Array): boolean {
  return data.length >= CLASS_RANGE[1] &&
    data[0] === 0x47 && data[1] === 0x56 && data[2] === 0x41 && data[3] === 0x53;
}

const CLASS_NAME = new TextEncoder().encode("/Script/xrd777.XRD777SaveGame\0");

function hasClassHeader(data: Uint8Array): boolean {
  for (let i = 0; i < CLASS_NAME.length; i += 1) {
    if (data[CLASS_RANGE[0] + 4 + i] !== CLASS_NAME[i]) {
      return false;
    }
  }
  return true;
}

function sameClassHeader(a: Uint8Array, b: Uint8Array): boolean {
  for (let i = CLASS_RANGE[0]; i < CLASS_RANGE[1]; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function hasBytePropertyArray(data: Uint8Array): boolean {
  for (let k = 0; k < BYTE_PROP.length; k += 1) {
    if (data[BYTE_PROP_OFF + k] !== BYTE_PROP[k]) {
      return false;
    }
  }
  return true;
}

function isSwitchTemplate(data: Uint8Array): boolean {
  return isGvasMagic(data) &&
    data.length >= ARR_OFF + ARR_LEN &&
    hasClassHeader(data) &&
    hasBytePropertyArray(data);
}

function slotFiles(tree: Map<string, Uint8Array>, prefix: string): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  const normalizedPrefix = normalizePath(prefix).replace(/\/$/, "") + "/";
  for (const [path, data] of tree.entries()) {
    const normalized = normalizePath(path);
    if (!normalized.startsWith(normalizedPrefix)) {
      continue;
    }
    const rest = normalized.slice(normalizedPrefix.length);
    if (!rest.includes("/") && /^SaveData\d{3}$/.test(rest)) {
      out.set(rest, data);
    }
  }
  return out;
}

function findTemplate(tree: Map<string, Uint8Array>): { path: string; data: Uint8Array } | null {
  for (const prefix of ["template", "switch_template", "switch"]) {
    const candidates = slotFiles(tree, prefix);
    const data = candidates.get("SaveData001");
    if (data && isSwitchTemplate(data)) {
      return { path: `${prefix}/SaveData001`, data };
    }
  }
  return null;
}

function findPcSlots(tree: Map<string, Uint8Array>): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  for (const prefix of ["pc", "steam", ""]) {
    for (const [name, data] of slotFiles(tree, prefix)) {
      if (!out.has(name) && isGvasMagic(data) && parsePcRecords(data).size > 0) {
        out.set(name, data);
      }
    }
    if (out.size > 0) {
      break;
    }
  }
  return out;
}

function buildSwitchSave(template: Uint8Array, records: Map<number, number>): Uint8Array {
  const output = template.slice();
  const view = new DataView(output.buffer, output.byteOffset, output.byteLength);
  for (const [id, value] of records) {
    view.setUint32(ARR_OFF + id * 4, value, true);
  }
  return output;
}

function convertPcToSwitch(tree: Map<string, Uint8Array>): ConvertOutput {
  const template = findTemplate(tree);
  if (!template) {
    throw new Error(
      "Missing Switch template: add template/SaveData001 (a readable GVAS backup exported by JKSV on Switch).",
    );
  }

  const pcSlots = findPcSlots(tree);
  if (pcSlots.size === 0) {
    throw new Error(
      "No PC GVAS saves found: add decrypted SaveData001..015 under pc/ (Steam encrypted .sav must be decrypted first).",
    );
  }
  for (const [slot, data] of pcSlots) {
    if (!isGvasMagic(data) || !sameClassHeader(template.data, data)) {
      throw new Error(`Save class header mismatch in ${slot}; expected /Script/xrd777.XRD777SaveGame.`);
    }
  }

  const allowlist = slotFiles(tree, "nodlc");
  const allowIds = allowlist.get("SaveData001") ?? allowlist.values().next().value;
  const allowSet = allowIds && isGvasMagic(allowIds) ? new Set(parsePcRecords(allowIds).keys()) : null;

  const output = new Map<string, Uint8Array>();
  const meta = tree.get(normalizePath(`template/${META_NAME}`)) ?? tree.get(normalizePath(META_NAME));
  if (meta) {
    output.set(META_NAME, meta.slice());
  }

  let mapped = 0;
  let dropped = 0;
  for (const [slot, data] of [...pcSlots.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    let records = parsePcRecords(data);
    if (allowSet) {
      const filtered = new Map<number, number>();
      for (const [id, value] of records) {
        if (allowSet.has(id)) {
          filtered.set(id, value);
        } else {
          dropped += 1;
        }
      }
      records = filtered;
    }
    mapped += records.size;
    output.set(slot, buildSwitchSave(template.data, records));
  }

  const notes = [
    `Mapped ${mapped} sparse PC records into the ${U32_CAP}-slot Switch dense ArrayProperty across ${pcSlots.size} slot(s).`,
  ];
  if (allowSet) {
    notes.push(
      `NO-DLC allowlist applied: dropped ${dropped} DLC-only ID(s) absent from nodlc/SaveData001. ` +
        "This avoids the 'downloadable content is not installed' load error.",
    );
  } else {
    notes.push(
      "DLC check: if the game says required downloadable content is not installed, the source save references DLC. " +
        "Provide nodlc/SaveData001 (a NO-DLC save) to filter DLC-only IDs, or use a NO-DLC save source.",
    );
  }
  notes.push("Restore via JKSV -> Persona 3 Reload -> Restore, then load the slot in game.");

  return {
    tree: output,
    suggestedName: "persona-3-reload-switch.zip",
    notes,
  };
}

export const persona3ReloadPlugin: GamePlugin = {
  id: "persona-3-reload",
  name: "Persona 3 Reload",
  description: "Convert PC decrypted GVAS sparse UInt32Property saves to Switch dense ArrayProperty saves, with DLC conflict diagnosis.",
  supports: ["pc_to_switch"],
  detect: (tree, direction: ConvertDirection) => {
    if (direction !== "pc_to_switch") {
      return false;
    }
    return findTemplate(tree) !== null && findPcSlots(tree).size > 0;
  },
  convert: async (tree, direction: ConvertDirection) => {
    if (direction !== "pc_to_switch") {
      throw new Error("Only PC -> Switch conversion is implemented and verified for Persona 3 Reload.");
    }
    return convertPcToSwitch(tree);
  },
};
