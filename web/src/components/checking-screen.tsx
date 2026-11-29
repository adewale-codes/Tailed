"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiError, CheckStatus, Progress } from "@/lib/types";
import { UNREADABLE_CODES } from "@/lib/types";
import { CHECKS } from "@/lib/checks";
import { recallUpload } from "@/lib/upload-store";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { AlertIcon, DashIcon, Spinner, TickIcon } from "./icons";
import { StatePanel, buttonPrimary, buttonSecondary } from "./state-panel";

const POLL_MS = 1000;
const MAX_FAILED_POLLS = 4;

type Problem =
  | { kind: "not_found" }
  | { kind: "expired"; message: string }
  | { kind: "server"; message: string };

const RESULT: Record<CheckStatus, { text: string; badge: string; tone: string; Icon: typeof TickIcon }> = {
  pass: { text: "Looks fine", badge: "bg-good-soft text-good", tone: "text-good", Icon: TickIcon },
  flag: { text: "Worth a closer look", badge: "bg-closer-soft text-closer", tone: "text-closer", Icon: AlertIcon },
  not_checked: { text: "Couldn't check", badge: "bg-canvas text-muted", tone: "text-muted", Icon: DashIcon },
};

/** 0-100. Reading is the first 30%, the checks the next 60%, writing the report the rest. */
export function percentDone(p: Progress | null): number {
  if (!p) return 0;
  if (p.status === "done") return 100;
  const docs = p.documents.total ? p.documents.read / p.documents.total : 0;
  const checks = p.checks.filter((c) => c.done).length / p.checks.length;
  const writing = p.status === "writing" ? 0.05 : 0;
  return Math.round((docs * 0.3 + checks * 0.6 + writing) * 100);
}

function stageText(p: Progress | null): string {
  if (!p || p.status === "queued") return "Getting started";
  if (p.status === "reading") return `Reading documents (${p.documents.read} of ${p.documents.total})`;
  if (p.status === "checking") {
    return `Running checks (${p.checks.filter((c) => c.done).length} of ${p.checks.length})`;
  }
  if (p.status === "writing") return "Writing the report";
  if (p.status === "done") return "All checks done";
  return "Stopped";
}

export function CheckingScreen({ id }: { id: string }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [upload] = useState(() => recallUpload(id));
  const reportLinkRef = useRef<HTMLAnchorElement>(null);
  const reduce = usePrefersReducedMotion();

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    async function poll() {
      try {
        const res = await fetch(`/api/checks/${id}/progress`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok && data) {
          failures = 0;
          setProgress(data as Progress);
          if (data.status === "done" || data.status === "failed") return; // stop polling
        } else if (res.status === 404) {
          setProblem({ kind: "not_found" });
          return;
        } else if (res.status === 410) {
          setProblem({ kind: "expired", message: data?.error?.message ?? "" });
          return;
        } else if (++failures >= MAX_FAILED_POLLS) {
          setProblem({ kind: "server", message: data?.error?.message ?? "" });
          return;
        }
      } catch {
        if (cancelled) return;
        if (++failures >= MAX_FAILED_POLLS) {
          setProblem({ kind: "server", message: "" });
          return;
        }
      }
      timer = setTimeout(poll, POLL_MS);
    }

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, attempt]);

  const done = progress?.status === "done";
  useEffect(() => {
    if (done) reportLinkRef.current?.focus();
  }, [done]);

  const retry = useCallback(() => {
    setProblem(null);
    setAttempt((n) => n + 1);
  }, []);

  if (problem) return <ProblemState problem={problem} onRetry={retry} />;
  if (progress?.status === "failed") return <FailedState error={progress.error} names={upload?.names} />;

  const percent = percentDone(progress);
  const unreadable = (progress?.files ?? []).filter((f) => f.status === "unreadable");
  const running = !done;
  const finished = (progress?.checks ?? []).filter((c) => c.status);
  const latest = finished.at(-1);
  const announcement = done
    ? "All the checks are done. Your report is ready."
    : latest?.status
      ? `${finished.length} of ${progress?.checks.length ?? 7} checks done. ${latest.label}: ${RESULT[latest.status].text}.`
      : "";

  return (
    <div className="mx-auto max-w-[1056px] space-y-8">
      <div className="space-y-2.5">
        <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-accent-hover">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full bg-accent ${done ? "" : "checking-dot"}`} />
          {done ? "Done" : "Checking now"}
        </p>
        <h1 className="text-[32px] font-semibold leading-tight text-ink sm:text-[40px]">
          {done ? "Your report is ready" : "Reading your documents"}
        </h1>
        <p className="text-[17px] text-muted">
          {done
            ? "All the checks are done. Open the report to see what we found."
            : "Usually under two minutes. Keep this page open and your report will appear here."}
        </p>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="flex flex-wrap items-start gap-8">
        <DocumentPreview
          id={id}
          progress={progress}
          localUrl={upload?.previewUrl ?? null}
          names={upload?.names}
          scanning={running}
        />

        <div className="min-w-0 flex-[1_1_380px] space-y-5">
          <ProgressBar percent={percent} label={stageText(progress)} count={progress?.checks.length ?? 7} />

          <ol className="overflow-hidden rounded-2xl border border-line bg-surface" aria-label="The checks">
            {(progress?.checks ?? placeholderChecks()).map((check) => (
              <CheckRow
                key={check.id}
                number={check.number}
                label={CHECKS[check.number - 1]?.title ?? check.label}
                status={check.status}
                active={progress?.status === "checking" && !check.done}
              />
            ))}
          </ol>

          {unreadable.length > 0 ? (
            <div className="rounded-xl border border-closer/30 bg-closer-soft p-4 text-ink" role="status">
              <p className="font-medium">
                We couldn&apos;t read {unreadable.length === 1 ? "one file" : `${unreadable.length} files`}, so
                we&apos;re checking the rest.
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {unreadable.map((f) => (
                  <li key={f.key}>
                    <span className="font-medium">{fileName(upload?.names, f.key)}:</span>{" "}
                    {f.status === "unreadable" ? f.message : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <AnimatePresence>
            {done ? (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Link
                  ref={reportLinkRef}
                  href={`/report/${id}`}
                  className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-accent text-base font-semibold text-surface transition-colors duration-150 hover:bg-accent-hover"
                >
                  View report
                  <ArrowIcon />
                </Link>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 9h10M10 5l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function fileName(names: string[] | undefined, key: string): string {
  return names?.[Number(key) - 1] ?? `File ${key}`;
}

function placeholderChecks(): Progress["checks"] {
  return CHECKS.map((c, i) => ({ id: `pending-${i}`, number: i + 1, label: c.title, done: false, status: null }));
}

function ProgressBar({ percent, label, count }: { percent: number; label: string; count: number }) {
  const reduce = usePrefersReducedMotion();
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3 text-sm text-muted">
        <span>{label}</span>
        <span>{count} checks</span>
      </div>
      <div
        role="progressbar"
        aria-label="Check progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%, ${label}`}
        className="h-2 overflow-hidden rounded-full bg-line-soft"
      >
        {reduce ? (
          // Reduced motion: a plain bar set straight to its value, no animation calls at all.
          <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${percent / 100})` }} />
        ) : (
          <motion.div
            className="h-full origin-left rounded-full bg-accent"
            initial={false}
            animate={{ scaleX: percent / 100 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        )}
      </div>
    </div>
  );
}

function CheckRow({
  number,
  label,
  status,
  active,
}: {
  number: number;
  label: string;
  status: CheckStatus | null;
  active: boolean;
}) {
  const result = status ? RESULT[status] : null;
  const reduce = usePrefersReducedMotion();
  return (
    <li className="flex items-center gap-3.5 border-b border-line-soft px-5 py-4 last:border-b-0">
      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {result ? (
            <motion.span
              key="result"
              // Reduced motion: appear in the final state, without a scale or fade.
              initial={reduce ? false : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className={`flex h-7 w-7 items-center justify-center rounded-full ${result.badge}`}
            >
              <result.Icon className="h-3.5 w-3.5" />
            </motion.span>
          ) : (
            <motion.span
              key="waiting"
              exit={reduce ? undefined : { opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.15 }}
              className="flex h-7 w-7 items-center justify-center"
            >
              {active ? (
                <Spinner className="h-7 w-7 text-accent" />
              ) : (
                <span className="h-7 w-7 rounded-full border-2 border-line" />
              )}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold text-ink">
          <span className="sr-only">Check {number}: </span>
          {label}
        </span>
        <span className={`text-sm ${result ? result.tone : "text-muted"}`}>
          {result ? result.text : active ? "Checking…" : "Waiting"}
        </span>
      </span>
    </li>
  );
}

function DocumentPreview({
  id,
  progress,
  localUrl,
  names,
  scanning,
}: {
  id: string;
  progress: Progress | null;
  localUrl: string | null;
  names: string[] | undefined;
  scanning: boolean;
}) {
  const reduce = usePrefersReducedMotion();
  const preview = progress?.preview;
  const src = preview ? `/api/checks/${id}/pages/${preview.file}/${preview.page}` : localUrl;
  const [loaded, setLoaded] = useState<string | null>(null);
  const total = progress?.documents.total ?? names?.length ?? 0;
  const read = progress?.documents.read ?? 0;
  const title = preview ? fileName(names, preview.file) : (names?.[0] ?? "Your documents");

  return (
    <section
      aria-label="Document being read"
      className="relative min-w-0 flex-[1_1_420px] overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(27,42,65,0.04),0_18px_40px_rgba(27,42,65,0.07)] sm:p-7"
    >
      <div className="flex items-baseline justify-between gap-3 border-b border-line-soft pb-3.5">
        <span className="truncate font-serif text-lg font-semibold text-ink">{title}</span>
        {preview ? <span className="shrink-0 text-[13px] text-muted">Page {preview.page}</span> : null}
      </div>
      <figure className="relative mx-auto mt-4 aspect-[1/1.414] w-full max-w-sm overflow-hidden rounded-lg border border-line-soft bg-surface">
        <SkeletonPage />
        {src ? (
          // A rendered page from our own API (or the user's own photo); next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            onLoad={() => setLoaded(src)}
            className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-300 ${
              loaded === src ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : null}
        {scanning && !reduce ? (
          <motion.div
            aria-hidden="true"
            data-scan-line
            className="absolute inset-x-0 h-0.5 bg-accent shadow-[0_0_0_6px_rgba(15,110,110,0.10),0_0_24px_8px_rgba(15,110,110,0.18)]"
            initial={{ top: "0%" }}
            animate={{ top: "100%" }}
            transition={{ duration: 2.8, ease: "easeInOut", repeat: Infinity, repeatType: "reverse" }}
          />
        ) : null}
        <figcaption className="sr-only">Preview of the document being read</figcaption>
      </figure>
      <div className="mt-4 flex justify-between gap-3 text-[13px] text-muted">
        <span>
          {total ? `${read} of ${total} document${total === 1 ? "" : "s"} read` : "Getting started"}
        </span>
        <span>
          {total} document{total === 1 ? "" : "s"}
        </span>
      </div>
    </section>
  );
}

/** A plain drawing of a statement, shown until the real first page is available. */
function SkeletonPage() {
  const widths = ["w-1/2", "w-5/6", "w-4/6", "w-5/6", "w-3/6", "w-4/6", "w-5/6", "w-2/6", "w-4/6", "w-5/6"];
  return (
    <div aria-hidden="true" className="absolute inset-0 p-[8%]">
      <div className="h-3 w-1/3 rounded-sm bg-ink/15" />
      <div className="mt-2 h-2 w-1/4 rounded-sm bg-line" />
      <div className="mt-[12%] space-y-[6%]">
        {widths.map((w, i) => (
          <div key={i} className="flex items-center justify-between gap-2">
            <div className={`h-1.5 rounded-sm bg-line ${w}`} />
            <div className="h-1.5 w-1/6 rounded-sm bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}

function FailedState({ error, names }: { error?: ApiError; names?: string[] }) {
  const unreadable = error && UNREADABLE_CODES.has(error.code);
  if (unreadable) {
    return (
      <StatePanel
        tone="closer"
        title="We couldn't read these documents"
        headingLevel={1}
        actions={
          <Link href="/check" className={buttonPrimary}>
            Try different files
          </Link>
        }
      >
        <p>{error.message}</p>
        <p className="text-muted">
          {names && names.length > 0 ? `Files: ${names.join(", ")}. ` : ""}
          PDFs downloaded straight from online banking or the payroll portal work best. The files
          have already been deleted.
        </p>
      </StatePanel>
    );
  }
  return (
    <StatePanel
      tone="risk"
      title="Something went wrong on our side"
      headingLevel={1}
      actions={
        <Link href="/check" className={buttonPrimary}>
          Start a new check
        </Link>
      }
    >
      <p>{error?.message ?? "We couldn't finish checking these documents."}</p>
      <p className="text-muted">Your documents have already been deleted. Please try again.</p>
    </StatePanel>
  );
}

function ProblemState({ problem, onRetry }: { problem: Problem; onRetry: () => void }) {
  if (problem.kind === "not_found") {
    return (
      <StatePanel
        title="We couldn't find this check"
        headingLevel={1}
        actions={
          <Link href="/check" className={buttonPrimary}>
            Start a new check
          </Link>
        }
      >
        <p>The link may be mistyped. Check links are long, so make sure you copied all of it.</p>
      </StatePanel>
    );
  }
  if (problem.kind === "expired") {
    return (
      <StatePanel
        title="This check has been deleted"
        headingLevel={1}
        actions={
          <Link href="/check" className={buttonPrimary}>
            Start a new check
          </Link>
        }
      >
        <p>
          {problem.message ||
            "We delete every report and its documents 24 hours after the check, to protect the applicant's privacy."}
        </p>
      </StatePanel>
    );
  }
  return (
    <StatePanel
      tone="risk"
      title="We've lost touch with the checking service"
      headingLevel={1}
      actions={
        <>
          <button type="button" onClick={onRetry} className={buttonPrimary}>
            Try again
          </button>
          <Link href="/check" className={buttonSecondary}>
            Start a new check
          </Link>
        </>
      }
    >
      <p>
        {problem.message ||
          "This is a problem on our side. Your check may still be running, so try again in a moment."}
      </p>
    </StatePanel>
  );
}
