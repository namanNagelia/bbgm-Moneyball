"use client";

import { useState, useRef, useCallback, type DragEvent, type ChangeEvent } from "react";

interface SnapshotCounts {
  teams: number;
  players: number;
  activePlayers: number;
  freeAgents: number;
  draftProspects: number;
  draftPicks: number;
}

interface SnapshotSummary {
  snapshotId: number;
  season: number;
  counts: SnapshotCounts;
}

type DerivedStatus = "ready" | "failed" | "skipped";

type ImportState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; summary: SnapshotSummary; derived: DerivedStatus; derivedError?: string }
  | { status: "error"; message: string };

export default function ImportPage() {
  const [state, setState] = useState<ImportState>({ status: "idle" });
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setState({ status: "idle" });
    setSelectedFile(null);
    setUrl("");
    setDragActive(false);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
      setUrl("");
    }
  }, []);

  const handleFileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUrl("");
    }
  }, []);

  const handleUrlChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setUrl(e.target.value);
    if (e.target.value) setSelectedFile(null);
  }, []);

  const canSubmit =
    state.status !== "loading" && (selectedFile !== null || url.trim() !== "");

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setState({ status: "loading" });

    try {
      let response: Response;

      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        response = await fetch("/api/import", {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch("/api/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: url.trim() }),
        });
      }

      const data = (await response.json()) as
        | { ok: true; summary: SnapshotSummary; derived: DerivedStatus; derivedError?: string }
        | { ok: false; error: string };

      if (data.ok) {
        setState({
          status: "success",
          summary: data.summary,
          derived: data.derived,
          derivedError: data.derivedError,
        });
      } else {
        setState({ status: "error", message: data.error });
      }
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "An unexpected error occurred.",
      });
    }
  }, [canSubmit, selectedFile, url]);

  if (state.status === "success") {
    const { summary, derived, derivedError } = state;
    return (
      <main className="min-h-screen bg-background flex flex-col items-center justify-center p-8">
        <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-text-primary">Import complete</h2>
            <p className="text-sm text-text-secondary">
              Snapshot #{summary.snapshotId} — Season {summary.season}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
            {(
              [
                ["Teams", summary.counts.teams],
                ["Players (total)", summary.counts.players],
                ["Rostered players", summary.counts.activePlayers],
                ["Free agents", summary.counts.freeAgents],
                ["Draft prospects", summary.counts.draftProspects],
                ["Draft picks", summary.counts.draftPicks],
              ] as [string, number][]
            ).map(([label, value]) => (
              <div key={label} className="space-y-0.5">
                <dt className="text-xs text-text-secondary uppercase tracking-wider">{label}</dt>
                <dd className="text-2xl font-bold text-text-primary">{value}</dd>
              </div>
            ))}
          </dl>

          {derived === "ready" && (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-3">
              <svg
                className="h-4 w-4 flex-shrink-0 text-green-500"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="text-sm text-text-primary">Values, archetypes &amp; projections computed.</p>
            </div>
          )}
          {derived === "failed" && (
            <div className="rounded-lg border border-error-border bg-error-bg px-4 py-3 space-y-1">
              <p className="text-sm font-medium text-error-text">
                Snapshot saved, but derived data (values/archetypes/projections) failed to compute.
              </p>
              {derivedError && (
                <p className="text-xs text-error-text opacity-80">{derivedError}. The sidecar may be down.</p>
              )}
            </div>
          )}

          <button
            onClick={reset}
            className="w-full rounded-lg border border-border bg-background px-4 py-2 text-sm text-text-primary hover:border-accent hover:text-accent transition-colors cursor-pointer"
          >
            Import another
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-lg space-y-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-text-primary">Import league export</h1>
          <p className="text-sm text-text-secondary">
            Upload a BBGM JSON export (plain or gzip) to create a new snapshot.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-6 space-y-6">
          <div
            role="button"
            tabIndex={0}
            aria-label="Drop zone — click or drag a file here"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
            }}
            className={[
              "rounded-lg border-2 border-dashed px-6 py-12 text-center cursor-pointer transition-colors select-none",
              dragActive
                ? "border-accent bg-accent/5 text-accent"
                : selectedFile
                ? "border-accent/60 bg-accent/5 text-text-primary"
                : "border-border text-text-secondary hover:border-text-secondary/60 hover:text-text-primary",
            ].join(" ")}
          >
            {selectedFile ? (
              <div className="space-y-1">
                <p className="font-medium text-text-primary truncate">{selectedFile.name}</p>
                <p className="text-xs text-text-secondary">
                  {(selectedFile.size / 1024).toFixed(1)} KB — click to replace
                </p>
              </div>
            ) : dragActive ? (
              <p className="text-sm font-medium">Release to upload</p>
            ) : (
              <div className="space-y-2">
                <p className="text-sm">Drag &amp; drop a .json or .json.gz file here</p>
                <p className="text-xs">or click to browse</p>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.gz"
            onChange={handleFileChange}
            className="hidden"
            aria-hidden="true"
          />

          <div className="flex items-center gap-3">
            <hr className="flex-1 border-border" />
            <span className="text-xs text-text-secondary">or</span>
            <hr className="flex-1 border-border" />
          </div>

          <div className="space-y-2">
            <label htmlFor="url-input" className="block text-sm text-text-secondary">
              Paste a Dropbox or HTTPS link
            </label>
            <input
              id="url-input"
              type="url"
              value={url}
              onChange={handleUrlChange}
              placeholder="https://www.dropbox.com/..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-text-primary placeholder-text-secondary/50 focus:border-accent focus:outline-none transition-colors"
            />
          </div>

          {state.status === "error" && (
            <div className="rounded-lg border border-error-border bg-error-bg px-4 py-3">
              <p className="text-sm text-error-text">{state.message}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={[
              "w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors",
              canSubmit
                ? "bg-accent text-white hover:bg-accent-hover cursor-pointer"
                : "bg-surface border border-border text-text-secondary cursor-not-allowed opacity-50",
            ].join(" ")}
          >
            {state.status === "loading" ? (
              <span className="inline-flex items-center gap-2">
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"
                  />
                </svg>
                Uploading and computing…
              </span>
            ) : (
              "Import"
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
