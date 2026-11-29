"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { type Sample, SAMPLES, sampleFiles, sampleUrl } from "@/lib/samples";
import type { ApiError } from "@/lib/types";
import { uploadAndStart } from "@/lib/upload";
import { rememberUpload } from "@/lib/upload-store";
import { DocumentIcon, Spinner } from "./icons";

const OUTCOME_BADGE: Record<Sample["outcome"]["tone"], string> = {
  good: "bg-good-soft text-good",
  closer: "bg-closer-soft text-closer",
  risk: "bg-risk-soft text-risk",
};

/**
 * "No documents to hand? Try a sample": runs a real check, through the normal pipeline, on
 * made-up documents. Samples have their own daily limit and need no consent: nobody real is in them.
 */
export function SampleSection() {
  const router = useRouter();
  const headingId = useId();
  const statusId = useId();
  const [running, setRunning] = useState<Sample["id"] | null>(null);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);

  async function run(sample: Sample) {
    if (running) return;
    setRunning(sample.id);
    setPct(0);
    setError(null);
    try {
      const files = await sampleFiles(sample);
      const outcome = await uploadAndStart(files, String(sample.rent), setPct, { sample: sample.id });
      if (outcome.ok) {
        rememberUpload(outcome.id, files);
        router.push(`/check/${outcome.id}`);
        return;
      }
      setError(outcome.error);
    } catch {
      setError({ code: "network", message: "We couldn't reach Tallied. Check your connection and try again." });
    }
    setRunning(null);
  }

  return (
    <section
      id="samples"
      aria-labelledby={headingId}
      data-section="samples"
      className="mt-7 scroll-mt-6 space-y-4"
    >
      <div className="space-y-1.5">
        <h2 id={headingId} className="text-[28px] font-semibold leading-tight text-ink">
          No documents to hand? Try a sample
        </h2>
        <p className="text-base leading-relaxed text-muted">
          Run a real check on made-up documents. The applicant, their employer and Northgate Bank are fictional.
          Samples don&apos;t count towards your 3 free checks a day.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-risk/30 bg-risk-soft p-4 text-ink">
          {error.message}
        </div>
      ) : null}

      <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {SAMPLES.map((sample) => {
          const titleId = `${headingId}-${sample.id}`;
          const busy = running === sample.id;
          const label = busy ? `Running the sample… ${pct}%` : "Run this sample";
          return (
            <li
              key={sample.id}
              data-sample={sample.id}
              aria-labelledby={titleId}
              className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-[18px]"
            >
              <p className="self-start">
                <span className="sr-only">Result: </span>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-[13px] font-semibold ${OUTCOME_BADGE[sample.outcome.tone]}`}
                >
                  {sample.outcome.label}
                </span>
              </p>
              <h3 id={titleId} className="text-lg font-semibold leading-snug text-ink">
                {sample.title}
              </h3>
              <p className="text-sm leading-normal text-muted">{sample.summary}</p>

              <details className="group text-[13px] text-muted">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-md hover:text-ink [&::-webkit-details-marker]:hidden">
                  {sample.docs.length} documents · open any of them first
                  <span aria-hidden="true" className="transition-transform duration-150 group-open:rotate-180">
                    ▾
                  </span>
                </summary>
                <p className="mb-1">Monthly payment £{sample.rent.toLocaleString("en-GB")}</p>
                <ul aria-label={`Documents in “${sample.title}”`}>
                  {sample.docs.map((doc) => (
                    <li key={doc.file}>
                      <a
                        href={sampleUrl(sample, doc)}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex min-h-11 items-center gap-2 text-sm text-accent underline underline-offset-4 hover:text-accent-hover"
                      >
                        <DocumentIcon className="h-4 w-4 shrink-0" />
                        {doc.label}
                        <span className="sr-only"> (PDF, opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </details>

              <button
                type="button"
                onClick={() => run(sample)}
                disabled={running !== null}
                // Starts with the visible text, so voice control users can say what they see.
                aria-label={`${label}: ${sample.title}`}
                aria-describedby={statusId}
                className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-semibold text-surface transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
              >
                {busy ? <Spinner /> : null}
                {label}
              </button>
            </li>
          );
        })}
      </ul>
      <p id={statusId} className="sr-only" aria-live="polite">
        {running ? "Uploading the sample documents." : ""}
      </p>
    </section>
  );
}
