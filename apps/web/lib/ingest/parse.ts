import { gunzipSync } from "node:zlib";
import type { BBGMExport } from "./types";

export function isGzipped(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export function parseExport(bytes: Uint8Array): BBGMExport {
  const json = isGzipped(bytes)
    ? gunzipSync(bytes).toString("utf8")
    : Buffer.from(bytes).toString("utf8");
  const obj = JSON.parse(json) as Record<string, unknown>;

  if (!obj || typeof obj !== "object") {
    throw new Error("Export is not a JSON object");
  }
  if (!Array.isArray(obj.players)) {
    throw new Error("Export is missing the players[] array");
  }
  if (!obj.gameAttributes) {
    throw new Error("Export is missing gameAttributes");
  }
  if (!Array.isArray(obj.teams)) {
    obj.teams = [];
  }
  if (!Array.isArray(obj.draftPicks)) {
    obj.draftPicks = [];
  }

  return obj as unknown as BBGMExport;
}
