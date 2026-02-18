import { unzlibSync } from "fflate";

export function patchByte(data: Uint8Array, offset: number, value: number): Uint8Array {
  const cloned = data.slice();
  if (offset >= 0 && offset < cloned.length) {
    cloned[offset] = value;
  }
  return cloned;
}

export function tryInflateFromOffset(data: Uint8Array, offset: number): Uint8Array | null {
  if (offset < 0 || offset >= data.length) {
    return null;
  }

  try {
    return unzlibSync(data.subarray(offset));
  } catch {
    return null;
  }
}
