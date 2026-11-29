import type { Metadata } from "next";
import Link from "next/link";
import { AlertIcon, TickIcon } from "@/components/icons";
import { buttonPrimary } from "@/components/state-panel";

export const metadata: Metadata = {
  title: "Tallied | Verify bank statements and payslips in minutes",
  description:
    "Get the document part of KYC done in minutes, not days. Tallied spots edited and AI-generated bank statements and payslips by checking whether everything adds up.",
};

const CATCHES = [
  {
    title: "Edited numbers",
    body: "Every running balance is recalculated. One changed figure throws off every line after it.",
  },
  {
    title: "AI-generated documents",
    body: "A statement made from scratch can look clean. We check that its story holds together across every document.",
  },
  {
    title: "Income that doesn't match",
    body: "The salary arriving in the account should match the take-home pay on the payslip.",
  },
  { title: "Unrealistic payslips", body: "Tax and National Insurance are recalculated from the stated salary." },
  {
    title: "Made-up employers",
    body: "Employers are checked against the public Companies House register, including how new they are.",
  },
  { title: "Tampered files", body: "A line in a different font, or a file changed after it was issued." },
];

const STEPS = [
  { title: "Upload the documents", body: "Bank statements and payslips, as PDFs or photos. No account needed." },
  {
    title: "Seven checks run",
    body: "Balances, payslips, employers, names and files, checked against each other in about two minutes.",
  },
  {
    title: "Get a clear verdict",
    body: "Looks good, needs a closer look, or high risk, with the evidence for every finding.",
  },
];

const USE_CASES = [
  { initial: "R", title: "Tenants and landlords", body: "Check a rental applicant's income before you offer a tenancy." },
  { initial: "L", title: "Loans and credit", body: "Confirm declared income before approving a personal loan." },
  { initial: "M", title: "Mortgage brokers", body: "Make sure statements and payslips support the application." },
  { initial: "C", title: "Car and asset finance", body: "Spot edited documents before a finance agreement is signed." },
  { initial: "B", title: "Buy now, pay later", body: "Verify income for larger purchase limits in minutes." },
  { initial: "F", title: "Fintech onboarding", body: "Add proof-of-income checks to customer onboarding." },
  { initial: "E", title: "Employers and HR", body: "Check the payslips candidates provide for their salary history." },
  { initial: "A", title: "Accountants and advisers", body: "Sense-check client documents before you rely on them." },
];

const PROMISES = [
  { title: "Deleted after checking", body: "Documents are deleted as soon as the check finishes. Reports after 24 hours." },
  { title: "Evidence, not guesses", body: "Every finding comes with its evidence, highlighted on the page where it can be." },
  { title: "You make the decision", body: "Tallied shows what's worth checking. It never accepts or rejects anyone." },
  { title: "Hosted in the EU", body: "No account and no cookies. Our servers are in Ireland." },
];

// The example report in the hero. Decorative only (hidden from screen readers).
const EXAMPLE_FLAGS: { text: string; ok: boolean }[] = [
  { text: "A balance jumps £900 with no transaction", ok: false },
  { text: "Payslip tax doesn't fit the salary", ok: false },
  { text: "Employer registered 5 weeks ago", ok: false },
  { text: "Same name on every document", ok: true },
];

const linkSecondary =
  "inline-flex min-h-12 items-center justify-center rounded-xl border border-ink px-6 py-3 text-lg font-medium text-ink transition-colors duration-150 hover:border-accent hover:text-accent";
const ctaPrimary = `${buttonPrimary} min-h-12 rounded-xl px-6 py-3 text-lg`;

export default function Landing() {
  return (
    <div className="space-y-20 sm:space-y-24">
      {/* Hero */}
      <section aria-labelledby="hero" className="grid items-center gap-12 lg:grid-cols-[3fr_2fr]">
        <div className="landing-rise min-w-0">
          <p className="inline-flex rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-hover">
            Financial document verification
          </p>
          <h1
            id="hero"
            className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl"
          >
            Verify bank statements and payslips in minutes.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-ink sm:text-xl">
            Get the document part of KYC done in minutes, not days.
          </p>
          <p className="mt-3 max-w-xl text-lg text-muted">
            Tallied spots edited and AI-generated documents by checking whether everything actually adds up, and shows
            you the evidence.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href="/check" className={ctaPrimary}>
              Check documents free
            </Link>
            <Link
              href="/check#samples"
              className="inline-flex min-h-11 items-center text-lg font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
            >
              Try a sample, no upload needed
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted">
            No account · Documents deleted after checking · Results in about 2 minutes
          </p>
        </div>

        <div aria-hidden="true" className="min-w-0">
          <div className="landing-float rounded-3xl border border-line bg-surface p-6 shadow-[0_30px_60px_rgba(27,42,65,0.10)]">
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Example report</span>
              <span>7 checks</span>
            </div>
            <div className="mt-4 rounded-2xl bg-risk-soft p-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-risk">Verdict</p>
              <p className="font-serif text-2xl font-semibold text-ink">High risk</p>
            </div>
            <ul className="mt-4 space-y-2.5">
              {EXAMPLE_FLAGS.map((f, i) => (
                <li
                  key={f.text}
                  className="landing-chip flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5 text-sm text-ink"
                  style={{ animationDelay: `${0.5 + i * 0.3}s` }}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                      f.ok ? "bg-good-soft text-good" : "bg-closer-soft text-closer"
                    }`}
                  >
                    {f.ok ? <TickIcon className="h-3.5 w-3.5" /> : <AlertIcon className="h-3.5 w-3.5" />}
                  </span>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* What it catches */}
      <section aria-labelledby="catches" data-section="catches">
        <div className="max-w-2xl">
          <h2 id="catches" className="text-3xl font-semibold leading-tight text-ink sm:text-4xl">
            Catch what a quick read misses
          </h2>
          <p className="mt-3 text-lg text-muted">
            A document made from scratch can look perfectly clean. So Tallied doesn&apos;t only ask &ldquo;was this
            edited?&rdquo;. It checks whether the whole story holds together.
          </p>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATCHES.map((c) => (
            <li key={c.title} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <h3 className="font-sans text-lg font-semibold text-ink">{c.title}</h3>
              <p className="mt-2 text-muted">{c.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section aria-labelledby="how" data-section="how" className="rounded-3xl bg-ink px-5 py-12 text-canvas sm:px-10 sm:py-14">
        <h2 id="how" className="text-3xl font-semibold text-canvas sm:text-4xl">
          How it works
        </h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent font-semibold text-surface">
                {i + 1}
              </span>
              <h3 className="mt-4 font-sans text-xl font-semibold text-canvas">{s.title}</h3>
              <p className="mt-2 text-canvas/80">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Use cases */}
      <section aria-labelledby="use-cases" data-section="use-cases">
        <div className="max-w-2xl">
          <h2 id="use-cases" className="text-3xl font-semibold leading-tight text-ink sm:text-4xl">
            Wherever someone&apos;s income has to be real
          </h2>
          <p className="mt-3 text-lg text-muted">The same checks work across industries. Here&apos;s where they help.</p>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((u) => (
            <li
              key={u.title}
              className="rounded-2xl border border-line bg-surface p-5 transition-colors duration-150 hover:border-accent/50"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft font-serif font-semibold text-accent-hover"
              >
                {u.initial}
              </span>
              <h3 className="mt-3 font-sans text-lg font-semibold text-ink">{u.title}</h3>
              <p className="mt-1 text-sm text-muted">{u.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-muted">
          Using it for something else? We&apos;d love to hear about it. There&apos;s a question for that on every
          report.
        </p>
      </section>

      {/* Privacy promises */}
      <section aria-labelledby="promises" data-section="privacy" className="rounded-3xl bg-accent-soft px-5 py-10 sm:px-10 sm:py-12">
        <h2 id="promises" className="sr-only">
          Our privacy promises
        </h2>
        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <li key={p.title}>
              <h3 className="font-sans text-lg font-semibold text-ink">{p.title}</h3>
              <p className="mt-1 text-ink">{p.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8">
          <Link href="/privacy" className="font-medium text-accent-hover underline underline-offset-4 hover:text-ink">
            Read how we handle data
          </Link>
        </p>
      </section>

      {/* Final call to action */}
      <section aria-labelledby="get-started" className="flex flex-col items-center pb-4 text-center">
        <h2 id="get-started" className="text-3xl font-semibold text-ink sm:text-4xl">
          See it work in two minutes
        </h2>
        <p className="mt-3 max-w-lg text-lg text-muted">
          Run a free check on real documents, or try one of three made-up applicants first.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <Link href="/check" className={ctaPrimary}>
            Check documents free
          </Link>
          <Link href="/check#samples" className={linkSecondary}>
            Try a sample
          </Link>
        </div>
      </section>
    </div>
  );
}
