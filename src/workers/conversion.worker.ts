/// <reference lib="webworker" />

import { unzipArrayBuffer, zipToArrayBuffer } from "../core/archive";
import { pluginById } from "../plugins";
import type { ConvertDirection } from "../plugins/types";

type ConvertRequest = {
  id: string;
  pluginId: string;
  direction: ConvertDirection;
  fileName: string;
  source: ArrayBuffer;
};

type ConvertResponse = {
  id: string;
  ok: true;
  outputName: string;
  notes: string[];
  result: ArrayBuffer;
};

type ConvertErrorResponse = {
  id: string;
  ok: false;
  error: string;
};

async function runConversion(req: ConvertRequest): Promise<ConvertResponse | ConvertErrorResponse> {
  const plugin = pluginById.get(req.pluginId);
  if (!plugin) {
    return { id: req.id, ok: false, error: `Unknown plugin: ${req.pluginId}` };
  }

  if (!plugin.supports.includes(req.direction)) {
    return { id: req.id, ok: false, error: `Direction ${req.direction} is not supported by ${plugin.name}` };
  }

  try {
    const sourceTree = await unzipArrayBuffer(req.source);
    const output = await plugin.convert(sourceTree, req.direction);
    const result = await zipToArrayBuffer(output.tree);

    return {
      id: req.id,
      ok: true,
      outputName: output.suggestedName,
      notes: output.notes,
      result,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { id: req.id, ok: false, error: message };
  }
}

self.addEventListener("message", async (event: MessageEvent<ConvertRequest>) => {
  const response = await runConversion(event.data);
  if (response.ok) {
    self.postMessage(response, { transfer: [response.result] });
    return;
  }
  self.postMessage(response);
});

export {};
