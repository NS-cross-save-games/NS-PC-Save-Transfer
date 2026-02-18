export function stableShortId(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const positive = hash >>> 0;
  return positive.toString(16).padStart(8, "0") + positive.toString(16).padStart(8, "0").slice(0, 7);
}

export function nowUtcIsoSecond(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}
