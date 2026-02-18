import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const assets = [
  { id: "balatro", appId: 2379780 },
  { id: "disco-elysium", appId: 632470 },
  { id: "the-witcher-3", appId: 292030 },
];

const root = resolve(import.meta.dirname, "..");

async function download(url, target) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Download failed (${res.status}) ${url}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, buffer);
}

for (const asset of assets) {
  const url = `https://cdn.akamai.steamstatic.com/steam/apps/${asset.appId}/header.jpg`;
  const out = resolve(root, "public", "assets", "games", `${asset.id}.jpg`);
  await download(url, out);
  console.log(`Saved ${asset.id}: ${out}`);
}
