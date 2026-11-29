import Link from "next/link";
import { BackToReportLink } from "./back-to-report-link";

/**
 * The right-hand side of the site header. Each route picks its variant through the @actions
 * parallel route (src/app/@actions), on the server, so the first HTML already has the right
 * buttons: no flash, and correct with JavaScript off.
 * - "site": landing, privacy and anything else: "Free beta" and "Check documents".
 * - "beta": the upload, checking and report pages (as on the approved screens): "Free beta" only.
 * - "evidence": the evidence page: "Back to your report".
 */
export type HeaderVariant = "site" | "beta" | "evidence";

const pill = "rounded-full bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent-hover";

export function HeaderActions({ variant }: { variant: HeaderVariant }) {
  if (variant === "evidence") return <BackToReportLink />;
  if (variant === "beta") return <span className={pill}>Free beta</span>;
  return (
    <div className="flex items-center gap-3" data-header-actions="site">
      <span className="hidden rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-hover sm:inline">
        Free beta
      </span>
      <Link
        href="/check"
        className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-medium text-surface transition-colors duration-150 hover:bg-accent-hover"
      >
        Check documents
      </Link>
    </div>
  );
}
