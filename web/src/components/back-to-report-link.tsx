"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const className = "inline-flex min-h-11 items-center gap-2 font-semibold text-accent hover:text-accent-hover";

/**
 * "← Back to your report" on the evidence page (/report/<id>/evidence/<finding>).
 *
 * The server HTML links to "..", which the browser resolves to /report/<id>/ (Next.js then drops
 * the trailing slash), so it works before hydration and with JavaScript off. Once hydrated it
 * becomes a client-side link to /report/<id>. Reading the id this way, not from the route params,
 * keeps the header out of the page's streamed (Suspense) part, so it never shows a placeholder.
 */
export function BackToReportLink() {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    const id = window.location.pathname.match(/^\/report\/([^/]+)\/evidence\//)?.[1];
    // Reading the URL after hydration is the point here: the server can't know it without
    // making the header wait for the request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (id) setHref(`/report/${id}`);
  }, []);
  const text = (
    <>
      <span aria-hidden="true">←</span> Back to your report
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {text}
    </Link>
  ) : (
    <a href=".." className={className}>
      {text}
    </a>
  );
}
