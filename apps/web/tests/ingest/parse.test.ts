import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { parseExport, isGzipped } from "../../lib/ingest/parse.js";

const FIXTURE_PATH = path.resolve(
  __dirname,
  "../fixtures/tiny-export.json"
);

describe("parseExport", () => {
  it("happy path — plain JSON", () => {
    const fileContent = readFileSync(FIXTURE_PATH);
    const result = parseExport(fileContent);

    expect(result.players.length).toBe(9);
    expect(result.teams.length).toBe(3);
    expect(result.gameAttributes.season).toBe(2027);
    expect(result.gameAttributes.salaryCap).toBe(100_000_000);
    expect(result.version).toBe(72);

    const p = result.players[0];
    expect(p.born?.year).toBe(1999);
    expect(p.ratings[0].ovr).toBe(74);
    expect(p.contract?.amount).toBe(18500000);
    expect(p.draft?.year).toBe(2021);

    const rookie = result.players.find(
      (pl) => (pl as any).contract.rookie === true
    );
    expect(rookie).toBeDefined();
  });

  it("happy path — gzipped JSON", () => {
    const fileContent = readFileSync(FIXTURE_PATH);
    const gzipped = gzipSync(fileContent);
    const result = parseExport(gzipped);

    expect(result.players.length).toBe(9);
    expect(result.teams.length).toBe(3);
    expect(result.gameAttributes.season).toBe(2027);
  });

  it("isGzipped — true for gzip magic bytes, false for plain JSON", () => {
    const fileContent = readFileSync(FIXTURE_PATH);
    const gzipped = gzipSync(fileContent);

    expect(isGzipped(gzipped)).toBe(true);
    expect(isGzipped(Buffer.from("{"))).toBe(false);
    expect(isGzipped(new Uint8Array([0x1f, 0x8b, 0x00]))).toBe(true);
    expect(isGzipped(new Uint8Array([0x7b]))).toBe(false);
  });

  it("throws SyntaxError on bad JSON", () => {
    const bad = Buffer.from('{"bad": json}');
    expect(() => parseExport(bad)).toThrow(SyntaxError);
  });

  it("throws on missing players[] array", () => {
    const invalid = Buffer.from(
      JSON.stringify({ version: 1, gameAttributes: { season: 2027 } })
    );
    expect(() => parseExport(invalid)).toThrow(/players/i);
  });

  it("throws on missing gameAttributes", () => {
    const invalid = Buffer.from(
      JSON.stringify({ version: 1, players: [] })
    );
    expect(() => parseExport(invalid)).toThrow(/gameAttributes/i);
  });

  it("defaults teams[] and draftPicks[] to empty arrays if missing", () => {
    const minimal = Buffer.from(
      JSON.stringify({
        version: 1,
        gameAttributes: { season: 2027 },
        players: [],
      })
    );
    const result = parseExport(minimal);
    expect(result.teams).toEqual([]);
    expect(result.draftPicks).toEqual([]);
  });
});
