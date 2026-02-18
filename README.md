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
  - The Witcher 3

## Run and Deploy

Project source is in the `frontend/` directory.

### 1. Local development

```bash
cd frontend
npm install
npm run dev
```

### 2. Local production preview

```bash
cd frontend
npm run build
npm run preview
```

### 3. Deploy locally on port 8080 (for review)

```bash
cd frontend
npm run deploy:8080
```

### 4. Deploy to Cloudflare Pages

- Framework preset: `Vite`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `frontend`

CLI option:

```bash
cd frontend
npm run build
npx wrangler pages deploy dist --project-name <your-project-name>
```

## Contributing (Add a New Game Plugin)

### 1. Add a plugin file

Create a new file in `frontend/src/plugins/`, for example `myGame.ts`, and implement `GamePlugin`:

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

Import and add your plugin in `frontend/src/plugins/index.ts` to `PLUGINS`.

### 3. Add game metadata

Add a new entry in `frontend/src/data/games.ts`:

- `id` (must match plugin `id`)
- `name` and `nameZh`
- `appId`
- card image path
- `pcDirExample`, `pcToSwitchInputZip`, `pcToSwitchOutputZip`

### 4. Validate

```bash
cd frontend
npm run lint
npm run build
npm run test:e2e
```
