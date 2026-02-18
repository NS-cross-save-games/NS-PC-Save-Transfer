import JSZip from "jszip";

export type ArchiveTree = Map<string, Uint8Array>;

export function normalizePath(input: string): string {
  return input
    .replaceAll("\\", "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/");
}

export function cloneTree(tree: ArchiveTree): ArchiveTree {
  const next: ArchiveTree = new Map();
  for (const [path, data] of tree.entries()) {
    next.set(path, data.slice());
  }
  return next;
}

export async function unzipArrayBuffer(buffer: ArrayBuffer): Promise<ArchiveTree> {
  const zip = await JSZip.loadAsync(buffer);
  const tree: ArchiveTree = new Map();

  const tasks = Object.values(zip.files)
    .filter((entry) => !entry.dir)
    .map(async (entry) => {
      const normalized = normalizePath(entry.name);
      const data = await entry.async("uint8array");
      tree.set(normalized, data);
    });

  await Promise.all(tasks);
  return tree;
}

export async function zipToArrayBuffer(tree: ArchiveTree): Promise<ArrayBuffer> {
  const zip = new JSZip();
  const entries = [...tree.entries()].sort(([a], [b]) => a.localeCompare(b));

  for (const [path, data] of entries) {
    zip.file(normalizePath(path), data);
  }

  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

export function hasPrefixFile(tree: ArchiveTree, prefix: string): boolean {
  const normalizedPrefix = normalizePath(prefix).replace(/\/$/, "") + "/";
  for (const path of tree.keys()) {
    if (path.startsWith(normalizedPrefix)) {
      return true;
    }
  }
  return false;
}

export function listBySuffix(tree: ArchiveTree, suffix: string): string[] {
  const result: string[] = [];
  for (const path of tree.keys()) {
    if (path.toLowerCase().endsWith(suffix.toLowerCase())) {
      result.push(path);
    }
  }
  return result;
}

export function readUtf8(tree: ArchiveTree, path: string): string {
  const key = normalizePath(path);
  const content = tree.get(key);
  if (!content) {
    throw new Error(`File not found: ${key}`);
  }
  return new TextDecoder().decode(content);
}

export function writeUtf8(tree: ArchiveTree, path: string, content: string): void {
  tree.set(normalizePath(path), new TextEncoder().encode(content));
}

export function removePrefix(path: string, prefix: string): string {
  const normalizedPath = normalizePath(path);
  const normalizedPrefix = normalizePath(prefix).replace(/\/$/, "") + "/";
  if (!normalizedPath.startsWith(normalizedPrefix)) {
    return normalizedPath;
  }
  return normalizedPath.slice(normalizedPrefix.length);
}
