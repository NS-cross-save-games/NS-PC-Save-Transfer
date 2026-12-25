# NS <-> PC Save Transfer

A pure frontend save conversion tool for Nintendo Switch and PC games.  
Users upload a zip archive, the browser performs extraction/transformation locally, and then downloads the converted zip archive.

## Features

- Fully client-side conversion (no backend file processing).
- Bidirectional conversion: `Switch -> PC` and `PC -> Switch`.
- Plugin-based architecture: each game converter is isolated and extensible.
- Currently implemented games:
  - Balatro
  - Disco Elysium
  - Persona 3 Reload (PC -> Switch only)
  - The Witcher 3

## Run and Deploy

This is a flat frontend project. Source files are in the repository root.

### 1. Local development

```bash
npm install
npm run dev
```

### 2. Local production preview

```bash
npm run build
npm run preview
```

### 3. Deploy locally on port 8080 (for review)

```bash
npm run deploy:8080
```

### 4. Deploy to Cloudflare Pages

- Framework preset: `Vite`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`

CLI option:

```bash
npm run build
npx wrangler pages deploy dist --project-name <your-project-name>
```

## Persona 3 Reload (PC → Switch)

Both platforms use the same GVAS header, class `/Script/xrd777.XRD777SaveGame`, and numeric `SaveDataArea` ID space, but serialize that area differently:

- **PC (Steam decrypted GVAS)**: ~26k repeated 49-byte `UInt32Property` records `(ID, value)` — sparse map.
- **Switch**: one `ArrayProperty(ByteProperty)` of 917,888 bytes = 229,472 little-endian `uint32` values, indexed directly by `ID` — dense array starting at `0x9c2`.

A real Switch save exported by JKSV is required as the template so the GVAS framing, array size and metadata stay byte-identical. Verified on Switch OLED with `JKSV/Persona 3 Reload/NoDLC_AllSLinks/` (15 slots). Reverse `Switch -> PC` is not implemented because the PC-side trailer layout is not yet verified.

### Prepare the input ZIP

1. In JKSV on Switch, **Backup** Persona 3 Reload. Copy `SaveData001` and `.nx_save_meta.bin` into `template/` of your ZIP.
2. On PC, decrypt Steam `SaveDataXXX.sav` (magic `0x0B650015`) to plaintext GVAS, then put the decrypted files under `pc/`:

```python
KEY = b"ae5zeitaix1joowooNgie3fahP5Ohph"
def dec(b, k):
    x = b ^ k
    return ((x >> 4) & 3) | ((x & 3) << 4) | (x & 0xcc)
plain = bytes(dec(b, KEY[j % len(KEY)]) for j, b in enumerate(data))
```

3. Optional: put a **NO-DLC** Switch/PC save at `nodlc/SaveData001` as an allowlist.

```text
input.zip
├── template/SaveData001          # readable Switch GVAS template
├── template/.nx_save_meta.bin    # optional, copied to output
├── pc/SaveData001..015           # decrypted PC GVAS
└── nodlc/SaveData001             # optional NO-DLC allowlist
```

Output: `SaveData001..015` in Switch dense-array layout (+ `.nx_save_meta.bin` when provided). Restore with JKSV → Persona 3 Reload → Restore, then load the slot in game.

### DLC conflict diagnosis

If JKSV restores all 15 slots but the game keeps showing your old progress and refuses to load with "downloadable content is not installed", the **source save references DLC you do not own** — this is not a transfer or conversion error. For example, some "100%" PC saves require the P5R/P4G Persona Sets and BGM Set.

The plugin reports record counts and, when `nodlc/SaveData001` is supplied, applies its ID set as a whitelist: only IDs present in the NO-DLC save are written, dropping DLC-only IDs (this is how a 100% save with 6,561 DLC-only IDs can be merged into a NO-DLC-compatible save). Without an allowlist, the output notes warn you to check the source save's DLC requirements.

## Contributing (Add a New Game Plugin)

### 1. Add a plugin file

Create a new file in `src/plugins/`, for example `myGame.ts`, and implement `GamePlugin`:

```ts
import type { GamePlugin } from "./types";

export const myGamePlugin: GamePlugin = {
  id: "my-game",
  name: "My Game",
  description: "Convert save files for My Game.",
  supports: ["switch_to_pc", "pc_to_switch"],
  detect: (tree, direction) => true,
  convert: async (tree, direction) => {
    return {
      tree,
      suggestedName: "my-game.zip",
      notes: [],
    };
  },
};
```

### 2. Register the plugin

Import and add your plugin in `src/plugins/index.ts` to `PLUGINS`.

### 3. Add game metadata

Add a new entry in `src/data/games.ts`:

- `id` (must match plugin `id`)
- `name` and `nameZh`
- `appId`
- card image path
- `pcDirExample`, `pcToSwitchInputZip`, `pcToSwitchOutputZip`

### 4. Validate

```bash
npm run lint
npm run build
npm run test:e2e
```
