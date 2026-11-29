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

export default function CheckPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 lg:flex-row lg:items-start">
      <div className="min-w-0 lg:flex-[2]">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          Verify bank statements and payslips
        </h1>
        <p className="mt-3 max-w-xl text-lg text-muted">
          Upload the documents and get a free verification report in about two minutes. Tallied checks whether
          everything adds up, flags documents that look edited or AI-generated, and shows you the evidence.
        </p>
        <a
          href="#samples"
          className="mt-3 inline-flex min-h-11 items-center gap-2 font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline"
        >
          No documents to hand? Try a sample <span aria-hidden="true">↓</span>
        </a>
        {/* The form and the samples always start fresh, even when the page is shown again from the
            router's cache or the browser's back/forward cache. */}
        <FreshOnReturn>
          <div className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-8">
            <UploadForm />
          </div>
          <SampleSection />
        </FreshOnReturn>
      </div>

      <aside className="min-w-0 space-y-5 lg:sticky lg:top-6 lg:flex-1" aria-label="About the check">
        <section aria-labelledby="what-we-check" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="what-we-check" className="text-xl font-semibold text-ink">
            What we check
          </h2>
          <ul className="mt-4 space-y-4">
            {CHECKS.map((c) => (
              <li key={c.title} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-good-soft text-good"
                >
                  <TickIcon className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="font-medium text-ink">{c.title}</p>
                  <p className="text-sm text-muted">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="privacy-simply" className="rounded-2xl bg-accent-soft p-5 sm:p-6">
          <h2 id="privacy-simply" className="font-sans text-base font-semibold text-accent-hover">
            Your privacy, simply
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-ink">
            <li>No account needed.</li>
            <li>Documents are deleted as soon as the check finishes.</li>
            <li>The report is deleted after 24 hours.</li>
            <li>You make the decision. We show the evidence.</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
