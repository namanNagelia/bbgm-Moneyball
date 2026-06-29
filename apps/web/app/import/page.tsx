'use client';

import {
  useState,
  useRef,
  useCallback,
  type DragEvent,
  type ChangeEvent,
} from 'react';
import Link from 'next/link';
import {
  PageHeading,
  Card,
  CardBody,
  StatBlock,
  Button,
} from '@/components/ui';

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

type DerivedStatus = 'ready' | 'failed' | 'skipped';

type ImportState =
  | { status: 'idle' }
  | { status: 'loading' }
  | {
      status: 'success';
      summary: SnapshotSummary;
      derived: DerivedStatus;
      derivedError?: string;
    }
  | { status: 'error'; message: string };

export default function ImportPage() {
  const [state, setState] = useState<ImportState>({ status: 'idle' });
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setState({ status: 'idle' });
    setSelectedFile(null);
    setUrl('');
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
      setUrl('');
    }
  }, []);

  const handleFileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setUrl('');
    }
  }, []);

  const handleUrlChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setUrl(e.target.value);
    if (e.target.value) setSelectedFile(null);
  }, []);

  const canSubmit =
    state.status !== 'loading' && (selectedFile !== null || url.trim() !== '');

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    setState({ status: 'loading' });

    try {
      let response: Response;
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        response = await fetch('/api/import', { method: 'POST', body: formData });
      } else {
        response = await fetch('/api/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url.trim() }),
        });
      }

      const data = (await response.json()) as
        | {
            ok: true;
            summary: SnapshotSummary;
            derived: DerivedStatus;
            derivedError?: string;
          }
        | { ok: false; error: string };

      if (data.ok) {
        setState({
          status: 'success',
          summary: data.summary,
          derived: data.derived,
          derivedError: data.derivedError,
        });
      } else {
        setState({ status: 'error', message: data.error });
      }
    } catch (err) {
      setState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Unexpected error.',
      });
    }
  }, [canSubmit, selectedFile, url]);

  if (state.status === 'success') {
    const { summary, derived, derivedError } = state;
    const counts: [string, number][] = [
      ['Teams', summary.counts.teams],
      ['Players', summary.counts.players],
      ['Rostered', summary.counts.activePlayers],
      ['Free agents', summary.counts.freeAgents],
      ['Prospects', summary.counts.draftProspects],
      ['Picks', summary.counts.draftPicks],
    ];

    return (
      <>
        <PageHeading
          overline={`Snapshot #${summary.snapshotId}`}
          title="Import complete"
          subtitle={`Season ${summary.season} loaded into the database.`}
        />

        <div className="mx-auto max-w-3xl space-y-6">
          <Card glow>
            <div className="grid grid-cols-3 gap-6 px-6 py-6 sm:grid-cols-6">
              {counts.map(([label, value]) => (
                <StatBlock
                  key={label}
                  label={label}
                  value={value}
                  size="md"
                  tone={label === 'Teams' ? 'cyan' : 'default'}
                />
              ))}
            </div>
          </Card>

          {derived === 'ready' && (
            <Card stripe="positive">
              <CardBody className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 items-center justify-center border border-positive/40 text-positive"
                >
                  ✓
                </span>
                <div className="text-sm">
                  <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-positive">
                    Derived data ready
                  </span>
                  <p className="text-text-secondary">
                    True values, archetypes, and draft projections computed.
                  </p>
                </div>
              </CardBody>
            </Card>
          )}

          {derived === 'failed' && (
            <Card stripe="negative">
              <CardBody className="space-y-1">
                <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-negative">
                  Derived data failed
                </span>
                <p className="text-sm text-text-primary">
                  Snapshot saved, but the sidecar didn&apos;t complete recompute.
                </p>
                {derivedError && (
                  <p className="font-mono text-xs text-text-tertiary">
                    {derivedError}
                  </p>
                )}
                <p className="text-xs text-text-secondary">
                  The sidecar may be down. Run <code className="font-mono text-cyan">make dev</code> and re-import.
                </p>
              </CardBody>
            </Card>
          )}

          <div className="flex justify-between gap-3">
            <Button variant="secondary" onClick={reset}>
              Import another
            </Button>
            <Link
              href="/"
              className="inline-flex items-center border border-cyan/60 bg-cyan/10 px-5 py-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan transition-all hover:bg-cyan/20 hover:glow-cyan-subtle"
            >
              Go to dashboard →
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeading
        overline="Front office"
        title="Import league export"
        subtitle="Upload a BBGM JSON export (plain or gzip), or paste a Dropbox link. We&apos;ll snapshot it and compute derived analytics."
      />

      <div className="mx-auto max-w-2xl">
        <Card glow>
          <CardBody className="space-y-6 px-6 py-6">
            <div
              role="button"
              tabIndex={0}
              aria-label="Drop zone — click or drag a file here"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ')
                  fileInputRef.current?.click();
              }}
              className={[
                'group relative cursor-pointer select-none border-2 border-dashed px-6 py-14 text-center transition-all',
                dragActive
                  ? 'border-cyan bg-cyan/10'
                  : selectedFile
                  ? 'border-cyan/60 bg-cyan/[0.04]'
                  : 'border-border hover:border-border-bright hover:bg-surface-2/40',
              ].join(' ')}
            >
              {selectedFile ? (
                <div className="space-y-1">
                  <p className="font-mono text-sm text-text-primary">
                    {selectedFile.name}
                  </p>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-text-tertiary">
                    {(selectedFile.size / 1024).toFixed(1)} KB — click to replace
                  </p>
                </div>
              ) : dragActive ? (
                <p className="font-display text-base font-semibold uppercase tracking-[0.18em] text-cyan">
                  Release to upload
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="font-display text-[15px] font-semibold uppercase tracking-[0.18em] text-text-primary">
                    Drop .json or .json.gz
                  </p>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-text-tertiary">
                    Or click to browse
                  </p>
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
              <span className="font-display text-[10px] font-semibold uppercase tracking-[0.24em] text-text-tertiary">
                or
              </span>
              <hr className="flex-1 border-border" />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="url-input"
                className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-text-secondary"
              >
                Paste a Dropbox / HTTPS link
              </label>
              <input
                id="url-input"
                type="url"
                value={url}
                onChange={handleUrlChange}
                placeholder="https://www.dropbox.com/..."
                className="w-full border border-border bg-bg-deep px-3 py-2.5 font-mono text-sm text-text-primary placeholder:text-text-tertiary focus:border-cyan focus:outline-none transition-colors"
              />
            </div>

            {state.status === 'error' && (
              <div className="border border-error-border bg-error-bg px-4 py-3">
                <p className="text-sm text-error-text">{state.message}</p>
              </div>
            )}

            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {state.status === 'loading' ? (
                <span className="inline-flex items-center gap-2">
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z"
                    />
                  </svg>
                  Uploading & computing
                </span>
              ) : (
                'Begin import'
              )}
            </Button>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
