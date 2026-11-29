"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  type CheckResult,
  type Finding,
  type Report,
  type ReportState,
  type Verdict,
  attachedSignals,
  checkWording,
  describe,
  findingsOf,
  gbp,
  loadReport,
  track,
} from "@/lib/report";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { FeedbackForm } from "./feedback-form";
import { AlertIcon, DashIcon, Spinner, TickIcon } from "./icons";
import { ReportProblem } from "./report-problem";
import { SampleNotice } from "./sample-notice";

// Many lenders and landlords look for the monthly payment to be at most this share of income.
const AFFORDABLE_PCT = 40;

const VERDICTS: Record<
  Verdict,
  { label: string; banner: string; eyebrow: string; icon: string; Icon: (p: { className?: string }) => React.ReactNode }
> = {
  looks_good: {
    label: "Looks good",
    banner: "border-good/25 bg-good-soft",
    eyebrow: "text-good",
    icon: "text-good",
    Icon: TickIcon,
  },
  needs_a_closer_look: {
    label: "Needs a closer look",
    banner: "border-closer/25 bg-closer-soft",
    eyebrow: "text-closer",
    icon: "text-closer",
    Icon: SearchIcon,
  },
  high_risk: {
    label: "High risk",
    banner: "border-risk/25 bg-risk-soft",
    eyebrow: "text-risk",
    icon: "text-risk",
    Icon: AlertIcon,
  },
};

export function ReportScreen({ id }: { id: string }) {
  const [state, setState] = useState<ReportState | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadReport(id).then((s) => {
      if (cancelled) return;
      setState(s);
      if (s.kind === "ready") track(id, "report_viewed");
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!state) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner /> Loading the report…
      </p>
    );
  }
  if (state.kind !== "ready") return <ReportProblem id={id} state={state} />;
  return <ReportView report={state.report} />;
}

function ReportView({ report }: { report: Report }) {
  const { verdict, checks, summary, affordability } = report.report;
  const findings = findingsOf(report);
  const flagged = checks.filter((c) => c.status === "flag");
  const notChecked = checks.filter((c) => c.status === "not_checked");
  // When every sign of editing sits on a document another check flagged, check 7 passes and its
  // signals are shown on that check's card. Don't also list it under "What looks fine".
  const signalsShownAbove = flagged.some((c) => attachedSignals(c).length > 0);
  const passed = checks.filter((c) => c.status === "pass" && !(c.id === "file_signals" && signalsShownAbove));
  const steps = nextSteps(report);
  const v = VERDICTS[verdict];
  const uid = useId();
  const hid = (name: string) => `${uid}-${name}`;
  const tone = verdict === "high_risk" ? "risk" : "closer";
  const docs = report.files.length;

  return (
    <div className="mx-auto max-w-[1100px] space-y-7">
      {report.sample ? <SampleNotice sample={report.sample} /> : null}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-[13px] text-muted">
            {docs} document{docs === 1 ? "" : "s"} · this page expires {expiryText(report.expires_at)}
          </p>
          <h1 className="text-[32px] font-semibold leading-tight text-ink">Your report</h1>
          <p className="text-sm text-muted">Monthly payment applied for: {gbp(affordability.monthly_rent)}</p>
        </div>
        <Link
          href="/check"
          className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-[18px] text-[15px] font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent"
        >
          Check another applicant
        </Link>
      </div>

      {/* Verdict */}
      <section
        aria-labelledby={hid("verdict")}
        data-section="verdict"
        className={`flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[20px] border p-5 sm:p-7 ${v.banner}`}
      >
        <span
          aria-hidden="true"
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-surface shadow-[0_6px_16px_rgba(27,42,65,0.08)] ${v.icon}`}
        >
          <v.Icon className="h-7 w-7" />
        </span>
        <div className="min-w-0 flex-[1_1_320px] space-y-1">
          <p className={`text-[13px] font-semibold uppercase tracking-[0.08em] ${v.eyebrow}`}>Verdict</p>
          <h2
            id={hid("verdict")}
            data-verdict-label
            className="text-[28px] font-semibold leading-tight text-ink sm:text-[32px]"
          >
            {v.label}
          </h2>
          {summary?.explanation ? (
            <p className="max-w-2xl text-[17px] leading-normal text-ink">{summary.explanation}</p>
          ) : null}
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Summary of the checks">
          {flagged.length > 0 ? (
            <li
              className={`rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold ${tone === "risk" ? "text-risk" : "text-closer"}`}
            >
              {flagged.length} to check
            </li>
          ) : null}
          {passed.length > 0 ? (
            <li className="rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold text-good">
              {passed.length} look{passed.length === 1 ? "s" : ""} fine
            </li>
          ) : null}
          {notChecked.length > 0 ? (
            <li className="rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold text-muted">
              {notChecked.length} couldn&apos;t check
            </li>
          ) : null}
        </ul>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_520px] space-y-7">
          {/* What doesn't add up */}
          {flagged.length > 0 ? (
            <section aria-labelledby={hid("flags")}>
              <h2 id={hid("flags")} className="text-[22px] font-semibold text-ink">
                What doesn&apos;t add up
              </h2>
              <ol className="mt-3.5 space-y-3">
                {flagged.map((check, i) => (
                  <FlagCard
                    key={check.id}
                    n={i + 1}
                    reportId={report.id}
                    check={check}
                    tone={tone}
                    findings={findings.filter((f) => f.check.id === check.id)}
                  />
                ))}
              </ol>
            </section>
          ) : null}

          {/* Couldn't check: shown honestly, never hidden */}
          {notChecked.length > 0 ? (
            <section aria-labelledby={hid("unchecked")}>
              <h2 id={hid("unchecked")} className="text-[22px] font-semibold text-ink">
                We couldn&apos;t check this
              </h2>
              <ul className="mt-3.5 overflow-hidden rounded-2xl border border-line bg-surface">
                {notChecked.map((check) => {
                  const w = checkWording(check);
                  return (
                    <li key={check.id} className="flex gap-3 border-b border-line-soft px-4 py-3.5 last:border-b-0">
                      <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-canvas text-muted">
                        <DashIcon className="h-3 w-3" />
                      </span>
                      <div>
                        <h3 className="font-sans text-[15px] font-semibold text-ink">{w.title}</h3>
                        <p className="text-sm text-muted">{w.explanation}</p>
                        <p className="mt-1 text-sm text-muted">
                          This doesn&apos;t mean anything is wrong. It means this part of the story is unchecked.
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {/* What looks fine */}
          {passed.length > 0 ? (
            <section aria-labelledby={hid("fine")}>
              <h2 id={hid("fine")} className="text-[22px] font-semibold text-ink">
                What looks fine
              </h2>
              <ul className="mt-3.5 overflow-hidden rounded-2xl border border-line bg-surface">
                {passed.map((check) => {
                  const w = checkWording(check);
                  return (
                    <li key={check.id} className="flex gap-3 border-b border-line-soft px-4 py-3.5 last:border-b-0">
                      <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-good-soft text-good">
                        <TickIcon className="h-3 w-3" />
                      </span>
                      <div>
                        <h3 className="font-sans text-[15px] font-semibold text-ink">{w.title}</h3>
                        <p className="text-sm text-muted">{w.explanation}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="min-w-0 flex-[1_1_280px] space-y-5" aria-label="Affordability and next steps">
          <AffordabilityPanel a={affordability} />

          {steps.length > 0 ? (
            <section aria-labelledby={hid("steps")} className="rounded-[20px] bg-accent-soft p-5 sm:p-6">
              <h2 id={hid("steps")} className="text-xl font-semibold text-ink">
                Suggested next steps
              </h2>
              <ol className="mt-4 space-y-3.5">
                {steps.map((step, i) => (
                  <li key={step} className="flex gap-2.5">
                    <span className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-surface">
                      {i + 1}
                    </span>
                    <span className="text-[15px] leading-normal text-ink">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <div className="space-y-2 px-1 text-[13px] leading-normal text-muted">
            <p>
              Tallied highlights what to check. It doesn&apos;t make the decision, and nothing here should be treated
              as proof on its own.
            </p>
            <p>
              This page expires {expiryText(report.expires_at)}. We delete the report and the page images 24 hours
              after the check, to protect the applicant&apos;s privacy. The original documents were deleted as soon as
              the check finished.
            </p>
          </div>
        </aside>
      </div>

      <FeedbackForm reportId={report.id} />
    </div>
  );
}

function FlagCard({
  n,
  reportId,
  check,
  findings,
  tone,
}: {
  n: number;
  reportId: string;
  check: CheckResult;
  findings: Finding[];
  tone: "closer" | "risk";
}) {
  const w = checkWording(check);
  const first = findings[0];
  const badge = tone === "risk" ? "bg-risk-soft text-risk" : "bg-closer-soft text-closer";
  return (
    <li className="flex gap-3.5 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <span
        aria-hidden="true"
        className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${badge}`}
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="font-sans text-base font-semibold text-ink">{w.title}</h3>
        <p className="text-[15px] leading-normal text-muted">{w.explanation}</p>
        {attachedSignals(check).length > 0 ? (
          <ul className="space-y-1 text-sm text-muted" aria-label="Supporting signals">
            {attachedSignals(check).map((e, i) => (
              <li key={i}>
                <span className="font-medium text-ink">Supporting signal:</span> {describe(e).title}
              </li>
            ))}
          </ul>
        ) : null}
        {first ? (
          <Link
            href={`/report/${reportId}/evidence/${first.id}`}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:text-accent-hover"
          >
            {first.evidence.page ? "Show me on the document" : "Show me the evidence"}
            {findings.length > 1 ? ` (${findings.length} places)` : ""}
            <span aria-hidden="true">→</span>
          </Link>
        ) : null}
      </div>
    </li>
  );
}

function AffordabilityPanel({ a }: { a: Report["report"]["affordability"] }) {
  // As on the approved screen: the share of what actually arrives in the account, with the
  // payslip figure as a second opinion. Payslip only when the statements show no income.
  const pct = a.rent_pct_of_account_income ?? a.rent_pct_of_payslip_net;
  const basis = a.rent_pct_of_account_income ? "money paid in" : "take-home pay";
  const value = pct === null ? null : Number(pct);
  const over = value !== null && value > AFFORDABLE_PCT;
  const headingId = useId();
  const reduce = usePrefersReducedMotion();
  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      <h2 id={headingId} className="text-xl font-semibold text-ink">
        Affordability
      </h2>
      {a.average_monthly_income_in_account || a.payslip_net_pay ? (
        <dl className="grid grid-cols-2 gap-2.5">
          {a.average_monthly_income_in_account ? (
            <div className="rounded-xl bg-canvas p-3">
              <dt className="text-xs text-muted">Paid in (statements)</dt>
              <dd className="text-[22px] font-semibold tabular-nums text-ink">
                {wholePounds(a.average_monthly_income_in_account)}
              </dd>
            </div>
          ) : null}
          {a.payslip_net_pay ? (
            <div className="rounded-xl bg-closer-soft p-3">
              <dt className="text-xs text-closer">Payslip says</dt>
              <dd className="text-[22px] font-semibold tabular-nums text-ink">{wholePounds(a.payslip_net_pay)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {value === null ? (
        <p className="text-sm text-ink">
          We couldn&apos;t work out the applicant&apos;s monthly income from these documents, so we can&apos;t compare
          it with the monthly payment of {gbp(a.monthly_rent)}.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="flex justify-between gap-3 text-sm text-ink">
            <span>Payment as share of {basis}</span>
            <span className="font-semibold tabular-nums">{value}%</span>
          </p>
          <div
            className="h-2 overflow-hidden rounded-full bg-line-soft"
            role="img"
            aria-label={`The monthly payment is ${value}% of monthly income`}
          >
            {reduce ? (
              <div
                className={`h-full origin-left rounded-full ${over ? "bg-closer" : "bg-accent"}`}
                style={{ transform: `scaleX(${Math.min(value, 100) / 100})` }}
              />
            ) : (
              <motion.div
                className={`h-full origin-left rounded-full ${over ? "bg-closer" : "bg-accent"}`}
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: Math.min(value, 100) / 100 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            )}
          </div>
          <p className="text-[13px] leading-snug text-muted">
            The monthly payment of {gbp(a.monthly_rent)} is {value}% of the {basis}. Many lenders and landlords look
            for {AFFORDABLE_PCT}% or less.
            {a.rent_pct_of_account_income && a.rent_pct_of_payslip_net
              ? ` Using the payslip figure it would be ${a.rent_pct_of_payslip_net}%.`
              : ""}
          </p>
        </div>
      )}
      {a.months_covered ? (
        <p className="flex justify-between border-t border-line-soft pt-3 text-sm text-muted">
          <span>Months of statements</span>
          <span className="font-semibold text-ink">{Number(a.months_covered).toLocaleString("en-GB")}</span>
        </p>
      ) : null}
    </section>
  );
}

/** "£2,652": the affordability tiles show whole pounds, as on the approved screen, so they fit at any width. */
function wholePounds(value: string | null): string {
  const n = Number(value);
  if (value === null || !Number.isFinite(n)) return gbp(value);
  return n.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
}

function SearchIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 30" fill="none" aria-hidden="true" className={className}>
      <circle cx="13" cy="13" r="8" stroke="currentColor" strokeWidth="2.4" />
      <path d="M19 19l6 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function nextSteps(report: Report): string[] {
  const steps = [
    ...(report.report.summary?.next_steps ?? []),
    ...report.report.checks.filter((c) => c.status !== "pass").flatMap((c) => checkWording(c).next_steps),
  ];
  return [...new Set(steps)];
}

function expiryText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "in 24 hours";
  return `at ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} on ${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`;
}
