import { gunzipSync } from "node:zlib";
import { bbgmExportSchema, type BBGMExport } from "./types.js";

export function isGzipped(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export function parseExport(bytes: Uint8Array): BBGMExport {
  const json = isGzipped(bytes)
    ? gunzipSync(bytes).toString("utf8")
    : Buffer.from(bytes).toString("utf8");
  const obj = JSON.parse(json);
  return bbgmExportSchema.parse(obj);
}
