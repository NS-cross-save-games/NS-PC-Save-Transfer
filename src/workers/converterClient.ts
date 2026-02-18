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

type WorkerResponse = ConvertResponse | ConvertErrorResponse;

const worker = new Worker(new URL("./conversion.worker.ts", import.meta.url), { type: "module" });

function randomId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function convertArchive(params: {
  pluginId: string;
  direction: ConvertDirection;
  file: File;
}): Promise<{ blob: Blob; outputName: string; notes: string[] }> {
  const source = await params.file.arrayBuffer();
  const id = randomId();

  return new Promise((resolve, reject) => {
    const handleMessage = (event: MessageEvent<WorkerResponse>) => {
      const payload = event.data;
      if (payload.id !== id) {
        return;
      }

      worker.removeEventListener("message", handleMessage);

      if (!payload.ok) {
        reject(new Error(payload.error));
        return;
      }

      resolve({
        blob: new Blob([payload.result], { type: "application/zip" }),
        outputName: payload.outputName,
        notes: payload.notes,
      });
    };

    worker.addEventListener("message", handleMessage);

    const request: ConvertRequest = {
      id,
      pluginId: params.pluginId,
      direction: params.direction,
      fileName: params.file.name,
      source,
    };

    worker.postMessage(request, { transfer: [source] });
  });
}
