"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import type { ApiError } from "@/lib/types";
import { uploadAndStart } from "@/lib/upload";
import { rememberUpload } from "@/lib/upload-store";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { CloseIcon, Spinner } from "./icons";
import { StatePanel, buttonSecondary } from "./state-panel";

const MAX_FILES = 12;
const MAX_FILE_MB = 10;
const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const ACCEPTED_EXT = /\.(pdf|jpe?g|png)$/i;

type Picked = { id: string; file: File };

/** "Bank statement" or "Payslip" from the file name, when it says; otherwise the file type. */
function fileKind(file: File): string {
  if (/pay[-_ ]?slip/i.test(file.name)) return "Payslip";
  if (/statement/i.test(file.name)) return "Bank statement";
  return /\.pdf$/i.test(file.name) || file.type === "application/pdf" ? "PDF" : "Photo";
}

function DropIcon() {
  return (
    <svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" className="text-accent">
      <rect x="9" y="5" width="22" height="30" rx="4" stroke="currentColor" strokeWidth="2" />
      <path d="M20 26V14M15 19l5-5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FileLinesIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 5h10M4 9h10M4 13h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseRent(raw: string): number | null {
  const cleaned = raw.replace(/[£,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 && value <= 100000 ? value : null;
}

/** What still stops the user submitting, worded as the button label. Null when ready. */
export function missingStep(fileCount: number, consent: boolean, rentOk: boolean): string | null {
  if (fileCount === 0 && !consent) return "Add a document and tick the consent box";
  if (fileCount === 0) return "Add at least one document";
  if (!rentOk) return "Enter the monthly payment";
  if (!consent) return "Tick the box above to continue";
  return null;
}

export function UploadForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const browseRef = useRef<HTMLButtonElement>(null);
  const rentId = useId();
  const rentHintId = useId();
  const rentErrorId = useId();
  const consentId = useId();
  const statusId = useId();
  const [rent, setRent] = useState("");
  const [rentTouched, setRentTouched] = useState(false);
  const [files, setFiles] = useState<Picked[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [limitReached, setLimitReached] = useState<ApiError | null>(null);
  const [sentPct, setSentPct] = useState(0);

  const reduce = usePrefersReducedMotion();
  const rentOk = parseRent(rent) !== null;
  const showRentError = rentTouched && rent.trim() !== "" && !rentOk;
  const blocker = missingStep(files.length, consent, rentOk);
  const label = submitting
    ? `Uploading… ${sentPct}%`
    : (blocker ?? `Check ${files.length} document${files.length === 1 ? "" : "s"}`);

  function addFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const problems: string[] = [];
    const next = [...files];
    for (const file of Array.from(list)) {
      if (!ACCEPTED_TYPES.includes(file.type) && !ACCEPTED_EXT.test(file.name)) {
        problems.push(`${file.name} isn't a PDF, JPG or PNG, so it wasn't added.`);
      } else if (file.size > MAX_FILE_MB * 1024 * 1024) {
        problems.push(`${file.name} is over ${MAX_FILE_MB} MB, so it wasn't added.`);
      } else if (file.size === 0) {
        problems.push(`${file.name} is empty, so it wasn't added.`);
      } else if (next.some((p) => p.file.name === file.name && p.file.size === file.size)) {
        continue; // already in the list
      } else if (next.length >= MAX_FILES) {
        problems.push(`You can add up to ${MAX_FILES} files, so ${file.name} wasn't added.`);
      } else {
        next.push({ id: crypto.randomUUID(), file });
      }
    }
    setFiles(next);
    setRejected(problems);
    setError(null);
  }

  function removeFile(id: string, index: number) {
    const remaining = files.filter((p) => p.id !== id);
    setFiles(remaining);
    setRejected([]);
    // Keep keyboard users in place: focus the next file's remove button (not the row that is
    // fading out), or the browse button when the list is empty.
    const target = remaining[Math.min(index, remaining.length - 1)];
    requestAnimationFrame(() => {
      const next = target
        ? document.querySelector<HTMLButtonElement>(`[data-remove-file="${target.id}"]`)
        : null;
      (next ?? browseRef.current)?.focus();
    });
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (blocker !== null || submitting) return;
    setSubmitting(true);
    setSentPct(0);
    setError(null);
    try {
      const outcome = await uploadAndStart(
        files.map((p) => p.file),
        String(parseRent(rent)),
        setSentPct,
      );
      if (outcome.ok) {
        rememberUpload(
          outcome.id,
          files.map((p) => p.file),
        );
        router.push(`/check/${outcome.id}`);
        return;
      }
      if (outcome.status === 429) setLimitReached(outcome.error);
      else setError(outcome.error);
    } catch {
      setError({
        code: "network",
        message: "We couldn't reach Tallied. Check your connection and try again.",
      });
    }
    setSubmitting(false);
  }

  if (limitReached) {
    return (
      <StatePanel
        tone="closer"
        title="You've reached today's limit"
        actions={
          <button type="button" className={buttonSecondary} onClick={() => setLimitReached(null)}>
            Back to the form
          </button>
        }
      >
        <p>{limitReached.message}</p>
        <p className="text-muted">
          Tallied is free, so each person can run 3 checks a day. The files you chose weren&apos;t
          uploaded or kept. You can still try the samples below: they don&apos;t count towards the 3.
        </p>
      </StatePanel>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-[22px]">
      <div className="max-w-80">
        <label htmlFor={rentId} className="block text-[13px] font-medium text-muted">
          Monthly payment they&apos;re applying for
        </label>
        <div className="relative mt-1.5">
          <span
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[15px] text-ink"
            aria-hidden="true"
          >
            £
          </span>
          <input
            id={rentId}
            name="monthly_rent"
            inputMode="decimal"
            autoComplete="off"
            placeholder="1,400"
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            onBlur={() => setRentTouched(true)}
            aria-describedby={showRentError ? `${rentHintId} ${rentErrorId}` : rentHintId}
            aria-invalid={showRentError}
            className="h-11 w-full rounded-[10px] border border-line-strong bg-canvas pl-7 pr-3.5 text-[15px] text-ink placeholder:text-muted/70 focus-visible:border-accent aria-invalid:border-risk"
          />
        </div>
        <p id={rentHintId} className="mt-1.5 text-[13px] text-muted">
          e.g. rent, a mortgage or a loan repayment
        </p>
        {showRentError ? (
          <p id={rentErrorId} className="mt-1 text-sm text-risk">
            Enter the payment as a number, like 1100 or 1,100.50.
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="sr-only">Bank statements and payslips</legend>
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-[1.5px] border-dashed px-6 py-9 text-center transition-colors duration-200 hover:border-accent hover:bg-accent-wash ${
            dragging ? "border-accent bg-accent-soft" : "border-line-dashed bg-canvas"
          }`}
        >
          <DropIcon />
          <p className="text-[17px] font-semibold text-ink">
            <span className="hidden sm:inline">Drop bank statements and payslips here</span>
            <span className="sm:hidden">Add bank statements and payslips</span>
          </p>
          <p className="text-sm text-muted">
            PDFs work best · up to {MAX_FILES} files, {MAX_FILE_MB} MB each ·{" "}
            <span className="hidden sm:inline">or </span>
            <button
              ref={browseRef}
              type="button"
              onClick={() => inputRef.current?.click()}
              className="min-h-11 font-semibold text-accent underline underline-offset-2 hover:text-accent-hover"
            >
              <span className="sm:hidden">choose files</span>
              <span className="hidden sm:inline">browse files</span>
            </button>
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="sr-only"
            tabIndex={-1}
            aria-label="Choose bank statements and payslips"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {rejected.length > 0 ? (
          <ul role="alert" className="mt-3 space-y-1 text-sm text-risk">
            {rejected.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : null}

        {files.length > 0 ? (
          <ul
            aria-label={`${files.length} file${files.length === 1 ? "" : "s"} to check`}
            className="mt-[22px] space-y-2.5"
          >
            <AnimatePresence initial={false}>
              {files.map(({ id, file }, index) => (
                <motion.li
                  key={id}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-3.5 rounded-xl border border-line-soft bg-surface py-2.5 pl-3.5 pr-1.5">
                    <span
                      aria-hidden="true"
                      className="flex h-[42px] w-[34px] shrink-0 items-center justify-center rounded-md border border-line bg-canvas text-faint"
                    >
                      <FileLinesIcon />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{file.name}</p>
                      <p className="text-[13px] text-muted">
                        {fileKind(file)} · {formatSize(file.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-remove-file={id}
                      onClick={() => removeFile(id, index)}
                      aria-label={`Remove ${file.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors duration-150 hover:bg-risk-soft hover:text-risk"
                    >
                      <CloseIcon />
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : null}
      </fieldset>

      <div className="flex items-start gap-3 rounded-[14px] border border-line-soft bg-canvas p-4">
        <input
          id={consentId}
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="h-[22px] w-[22px] shrink-0 accent-accent"
        />
        <label htmlFor={consentId} className="text-[15px] leading-normal text-ink">
          I have this person&apos;s permission to check these documents, and I understand they&apos;re deleted as soon
          as my report is ready.
        </label>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-risk/30 bg-risk-soft p-4 text-ink">
          {error.message}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={blocker !== null || submitting}
          aria-describedby={statusId}
          className="inline-flex h-[54px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-accent px-7 text-base font-semibold text-surface transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted sm:w-auto"
        >
          {submitting ? <Spinner /> : null}
          {label}
        </button>
        <span className="text-sm text-muted">Free during the beta · up to 3 checks a day</span>
        <p id={statusId} className="sr-only" aria-live="polite">
          {submitting
            ? "Uploading your documents."
            : blocker
              ? `Can't start yet. ${blocker}.`
              : "Ready to check."}
        </p>
      </div>
    </form>
  );
}
