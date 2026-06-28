export const runtime = "nodejs";

import { parseExport } from "@/lib/ingest/parse";
import { writeSnapshot } from "@/lib/ingest/snapshot";
import { getDb } from "@/lib/db/client";
import { normalizeDropboxUrl } from "@/lib/ingest/url";
import { recomputeAll, SidecarError } from "@/lib/sidecar";
import { ZodError } from "zod";

type ErrorKind = "parse" | "fetch" | "write" | "unknown";

function errorResponse(
  message: string,
  kind: ErrorKind,
  status: number
): Response {
  return Response.json({ ok: false, error: message, kind }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get("content-type") ?? "";

  let bytes: Uint8Array;
  let sourceFilename: string;

  if (contentType.startsWith("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch (err) {
      console.error("[import] Failed to parse multipart form data:", err);
      return errorResponse("Failed to parse form data", "parse", 400);
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return errorResponse(
        'Expected a "file" field in the multipart body',
        "parse",
        400
      );
    }

    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch (err) {
      console.error("[import] Failed to read uploaded file bytes:", err);
      return errorResponse("Failed to read uploaded file", "parse", 400);
    }

    sourceFilename = file.name;
  } else if (contentType.includes("application/json")) {
    let body: unknown;
    try {
      body = await request.json();
    } catch (err) {
      console.error("[import] Failed to parse JSON body:", err);
      return errorResponse("Invalid JSON body", "parse", 400);
    }

    if (
      typeof body !== "object" ||
      body === null ||
      typeof (body as Record<string, unknown>).url !== "string"
    ) {
      return errorResponse('JSON body must have a "url" string field', "parse", 400);
    }

    const rawUrl = (body as Record<string, unknown>).url as string;
    const fetchUrl = normalizeDropboxUrl(rawUrl);

    let fetchResponse: Response;
    try {
      fetchResponse = await fetch(fetchUrl);
    } catch (err) {
      console.error("[import] Failed to fetch URL:", fetchUrl, err);
      return errorResponse(
        `Failed to fetch the provided URL: ${(err as Error).message}`,
        "fetch",
        400
      );
    }

    if (!fetchResponse.ok) {
      return errorResponse(
        `URL returned HTTP ${fetchResponse.status}`,
        "fetch",
        400
      );
    }

    try {
      bytes = new Uint8Array(await fetchResponse.arrayBuffer());
    } catch (err) {
      console.error("[import] Failed to read fetch response bytes:", err);
      return errorResponse("Failed to read remote file contents", "fetch", 400);
    }

    try {
      const pathname = new URL(fetchUrl).pathname;
      sourceFilename = pathname.split("/").filter(Boolean).pop() ?? fetchUrl;
    } catch {
      sourceFilename = fetchUrl;
    }
  } else {
    return errorResponse(
      "Unsupported Content-Type. Send multipart/form-data (file upload) or application/json ({ url }).",
      "unknown",
      415
    );
  }

  let parsed: ReturnType<typeof parseExport>;
  try {
    parsed = parseExport(bytes);
  } catch (err) {
    console.error("[import] Failed to parse export:", err);
    if (err instanceof ZodError) {
      return errorResponse(
        `Export validation failed: ${err.issues.map((e) => `${String(e.path.join("."))}: ${e.message}`).join("; ")}`,
        "parse",
        400
      );
    }
    if (err instanceof SyntaxError) {
      return errorResponse(`Invalid JSON: ${err.message}`, "parse", 400);
    }
    return errorResponse(
      `Failed to parse export: ${(err as Error).message}`,
      "parse",
      400
    );
  }

  let summary: ReturnType<typeof writeSnapshot>;
  try {
    summary = writeSnapshot(getDb(), parsed, { sourceFilename });
  } catch (err) {
    console.error("[import] Failed to write snapshot:", err);
    return errorResponse(
      `Database write failed: ${(err as Error).message}`,
      "write",
      500
    );
  }

  let derived: "ready" | "failed" | "skipped" = "skipped";
  let derivedError: string | undefined;
  try {
    await recomputeAll(summary.snapshotId);
    derived = "ready";
  } catch (e) {
    derived = "failed";
    derivedError =
      e instanceof SidecarError
        ? `${e.endpoint} → ${e.status}`
        : (e as Error).message;
    console.error("[import] sidecar recompute failed", e);
  }

  return Response.json({ ok: true, summary, derived, derivedError }, { status: 200 });
}
