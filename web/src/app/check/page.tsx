import type { Metadata } from "next";
import { FreshOnReturn } from "@/components/fresh-on-return";
import { TickIcon } from "@/components/icons";
import { SampleSection } from "@/components/sample-section";
import { UploadForm } from "@/components/upload-form";
import { CHECKS } from "@/lib/checks";

export const metadata: Metadata = {
  title: "Verify bank statements and payslips | Tallied",
  description:
    "Upload bank statements and payslips and get a free verification report in about two minutes, with the evidence for every finding.",
};

const PRIVACY = [
  "No account needed",
  "Documents deleted once the report is ready",
  "Report link expires after 24 hours",
  "You make the decision, we show the evidence",
];

// Layout from the approved "Upload + samples" screen: a wide column (form, then samples) and a
// narrow one ("What we check", "Your privacy, simply") that drops below it on phones.
export default function CheckPage() {
  return (
    <div className="mx-auto flex max-w-[1120px] flex-wrap gap-12">
      <div className="min-w-0 flex-[999_1_560px] space-y-7">
        <div className="space-y-3.5">
          <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">
            Verify bank statements and payslips
          </h1>
          <p className="max-w-[600px] text-lg leading-relaxed text-muted">
            For a rental application, a loan, a new customer, or anything else where someone&apos;s income matters.
            Upload the documents and get a free, plain-English report in about two minutes, with every flag shown on
            the document.
          </p>
          <a
            href="#samples"
            className="inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-accent hover:text-accent-hover"
          >
            No documents to hand? Try a sample <span aria-hidden="true">↓</span>
          </a>
        </div>
        {/* The form and the samples always start fresh, even when the page is shown again from the
            router's cache or the browser's back/forward cache. */}
        <FreshOnReturn>
          <div className="rounded-[20px] border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(27,42,65,0.04),0_12px_32px_rgba(27,42,65,0.05)] sm:p-7">
            <UploadForm />
          </div>
          <SampleSection />
        </FreshOnReturn>
      </div>

      <aside className="min-w-0 flex-[1_1_300px] space-y-5" aria-label="About the check">
        <section aria-labelledby="what-we-check" className="rounded-[20px] border border-line bg-surface p-6">
          <h2 id="what-we-check" className="text-[22px] font-semibold text-ink">
            What we check
          </h2>
          <ul className="mt-4 space-y-4">
            {CHECKS.map((c) => (
              <li key={c.title} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-good-soft text-good"
                >
                  <TickIcon className="h-3 w-3" />
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-ink">{c.title}</p>
                  <p className="text-sm leading-snug text-muted">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="privacy-simply" className="rounded-[20px] bg-accent-soft px-6 py-[22px]">
          <h2 id="privacy-simply" className="font-sans text-base font-semibold text-accent-hover">
            Your privacy, simply
          </h2>
          <ul className="mt-3 space-y-3 text-sm text-ink">
            {PRIVACY.map((line) => (
              <li key={line}>
                <span aria-hidden="true">✓ </span>
                {line}
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
