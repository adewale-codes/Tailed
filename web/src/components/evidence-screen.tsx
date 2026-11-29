"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import {
  type BBox,
  type Evidence,
  type Finding,
  type Report,
  type ReportState,
  checkWording,
  describe,
  fileLabel,
  findingsOf,
  loadReport,
  supportingSignals,
  track,
} from "@/lib/report";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { Spinner } from "./icons";
import { ReportProblem } from "./report-problem";
import { SampleNotice } from "./sample-notice";
import { StatePanel, buttonPrimary } from "./state-panel";

type Tone = "closer" | "risk";

export function EvidenceScreen({ id, findingId }: { id: string; findingId: string }) {
  const [state, setState] = useState<ReportState | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadReport(id).then((s) => {
      if (cancelled) return;
      setState(s);
      if (s.kind === "ready") track(id, "evidence_opened");
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!state) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Spinner /> Loading the evidence…
      </p>
    );
  }
  if (state.kind !== "ready") return <ReportProblem id={id} state={state} />;
  return <EvidenceView report={state.report} initialId={findingId} />;
}

function EvidenceView({ report, initialId }: { report: Report; initialId: string }) {
  const findings = findingsOf(report);
  const pathname = usePathname();
  // The URL is the source of truth, so back/forward and shared links work. Switching uses
  // history.pushState, which Next.js folds into the router without reloading the page.
  const fromUrl = pathname?.split("/evidence/")[1] ?? initialId;
  const selected = findings.find((f) => f.id === decodeURIComponent(fromUrl));
  const tone: Tone = report.report.verdict === "high_risk" ? "risk" : "closer";
  const headingRef = useRef<HTMLHeadingElement>(null);

  function select(f: Finding) {
    if (f.id === selected?.id) return;
    window.history.pushState(null, "", `/report/${report.id}/evidence/${f.id}`);
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  }

  if (findings.length === 0 || !selected) {
    return (
      <StatePanel
        title={findings.length === 0 ? "Nothing to show here" : "We couldn't find that finding"}
        headingLevel={1}
        actions={
          <Link href={`/report/${report.id}`} className={buttonPrimary}>
            Back to the report
          </Link>
        }
      >
        <p>
          {findings.length === 0
            ? "None of the checks flagged a problem, so there's no evidence to show."
            : "The link may be out of date. Pick a finding from the report instead."}
        </p>
      </StatePanel>
    );
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      {/* "Back to your report" sits in the site header on this page, as on the approved screen. */}
      {report.sample ? (
        <div className="mb-5">
          <SampleNotice sample={report.sample} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-start gap-7">
        <FindingsNav findings={findings} selected={selected} onSelect={select} tone={tone} />

        <div className="min-w-0 flex-[999_1_560px]">
          <FindingDetail
            key={selected.id}
            report={report}
            finding={selected}
            tone={tone}
            headingRef={headingRef}
          />
        </div>
      </div>
    </div>
  );
}

function where(f: Finding): string {
  return `${fileLabel(f.file)}${f.evidence.page ? ` · page ${f.evidence.page}` : ""}`;
}

function FindingsNav({
  findings,
  selected,
  onSelect,
  tone,
}: {
  findings: Finding[];
  selected: Finding;
  onSelect: (f: Finding) => void;
  tone: Tone;
}) {
  const active = tone === "risk" ? "border-risk bg-risk-soft" : "border-closer bg-closer-soft";
  const badge = tone === "risk" ? "bg-risk-soft text-risk" : "bg-closer-soft text-closer";
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // On phones the list scrolls sideways: keep the chosen finding in view.
    const el = listRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected.id]);
  return (
    <nav aria-label="Findings" className="min-w-0 flex-[1_1_256px] lg:max-w-[256px]">
      <h2 className="font-sans text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
        {findings.length} thing{findings.length === 1 ? "" : "s"} to check
      </h2>
      {/* A swipeable row on phones, a list beside the page on wide screens. */}
      <ul
        ref={listRef}
        className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
      >
        {findings.map((f, i) => {
          const current = f.id === selected.id;
          return (
            <li key={f.id} className="w-64 shrink-0 snap-start lg:w-auto">
              <button
                type="button"
                onClick={() => onSelect(f)}
                aria-current={current ? "true" : undefined}
                className={`flex h-full w-full items-start gap-3 rounded-[14px] border p-3.5 text-left transition-colors duration-150 ${
                  current ? active : "border-line bg-surface hover:border-accent"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${
                    current ? "bg-surface text-ink" : badge
                  }`}
                >
                  {i + 1}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold leading-snug text-ink">{f.title}</span>
                  <span className={`truncate text-[13px] ${current ? (tone === "risk" ? "text-risk" : "text-closer") : "text-muted"}`}>
                    {where(f)}
                  </span>
                  <span className="sr-only">, check {f.check.number}: {checkWording(f.check).title}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 hidden text-[13px] leading-normal text-muted lg:block">
        Tap a finding to see exactly where it is on the documents.
      </p>
    </nav>
  );
}

function FindingDetail({
  report,
  finding,
  tone,
  headingRef,
}: {
  report: Report;
  finding: Finding;
  tone: Tone;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const e = finding.evidence;
  const info = describe(e);
  const signals = supportingSignals(report, finding);
  const page = e.page ?? 1;
  const size = finding.file?.pages?.find((p) => p.page === page) ?? null;
  const headingId = useId();
  const signalsId = useId();
  const reduce = usePrefersReducedMotion();
  const c = info.comparison;
  const highlightable = Boolean(e.page && e.bboxes.length > 0 && size && finding.file);

  return (
    <motion.article
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      aria-labelledby={headingId}
      data-section="finding"
      className="space-y-5"
    >
      <div className="space-y-1.5">
        <h1
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="text-[26px] font-semibold leading-tight text-ink sm:text-[30px]"
        >
          {info.title}
        </h1>
        <p className="text-base text-muted">
          {fileLabel(finding.file)}
          {e.page ? ` · page ${e.page}` : ""}
          <span className="sr-only">. Check {finding.check.number}: {checkWording(finding.check).title}</span>
        </p>
      </div>

      {highlightable && finding.file && size && e.page ? (
        <PageWithHighlight
          reportId={report.id}
          fileKey={finding.file.key}
          page={e.page}
          width={size.width}
          height={size.height}
          boxes={e.bboxes}
          primary={e.primary ?? 0}
          approximate={e.approximate}
          tone={tone}
          part="close-up"
        />
      ) : null}

      {c ? (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Figure label={c.expectedLabel} value={c.expected} note={c.expectedNote} />
          <Figure label={c.shownLabel} value={c.shown} note={c.shownNote} />
          {c.difference ? (
            <Figure label={c.differenceLabel ?? "Difference"} value={c.difference} note={c.differenceNote} tone={tone} />
          ) : null}
        </dl>
      ) : null}

      {info.facts.length > 0 ? (
        <dl className="overflow-hidden rounded-2xl border border-line bg-surface text-sm">
          {info.facts.map((f) => (
            <div key={f.label} className="flex justify-between gap-4 border-b border-line-soft px-4 py-2.5 last:border-b-0">
              <dt className="text-muted">{f.label}</dt>
              <dd className="text-right font-medium tabular-nums text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {signals.length > 0 ? (
        <section className="rounded-2xl border border-line bg-surface p-5" aria-labelledby={signalsId}>
          <h2 id={signalsId} className="font-sans text-[15px] font-semibold text-ink">
            Other signals on this {e.page ? "page" : "document"}
          </h2>
          <ul className="mt-2.5 space-y-2.5 text-[15px]">
            {signals.map((s, i) => (
              <Signal key={i} evidence={s} />
            ))}
          </ul>
        </section>
      ) : null}

      {highlightable && finding.file && size && e.page ? (
        <PageWithHighlight
          reportId={report.id}
          fileKey={finding.file.key}
          page={e.page}
          width={size.width}
          height={size.height}
          boxes={e.bboxes}
          primary={e.primary ?? 0}
          approximate={e.approximate}
          tone={tone}
          part="page"
        />
      ) : (
        <div className="space-y-4">
          <p className="rounded-2xl border border-line bg-surface p-4 text-ink">
            {e.kind === "modified_after_period"
              ? "This finding is about the file's hidden details (when it was created and changed, and by which program), not a line on the page. Here is the first page for reference."
              : "This finding isn't tied to one line, so there's nothing to highlight. Here is the page for reference."}
          </p>
          {finding.file && size ? (
            <PageWithHighlight
              reportId={report.id}
              fileKey={finding.file.key}
              page={page}
              width={size.width}
              height={size.height}
              boxes={[]}
              primary={0}
              approximate={false}
              tone={tone}
              part="page"
            />
          ) : null}
        </div>
      )}
    </motion.article>
  );
}

function Figure({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: Tone }) {
  const coloured = tone === "risk" ? "bg-risk-soft text-risk" : tone === "closer" ? "bg-closer-soft text-closer" : "";
  return (
    <div className={`rounded-2xl p-4 ${tone ? coloured : "border border-line bg-surface text-muted"}`}>
      <dt className="text-[13px]">{label}</dt>
      <dd className="mt-0.5 text-[22px] font-semibold tabular-nums text-ink">{value}</dd>
      {note ? <dd className="mt-0.5 text-[13px]">{note}</dd> : null}
    </div>
  );
}

function Signal({ evidence }: { evidence: Evidence }) {
  const info = describe(evidence);
  return (
    <li className="flex gap-2 text-muted">
      <span aria-hidden="true">•</span>
      <div>
        <p className="text-ink">{info.title}</p>
        <p className="text-sm">{info.facts.map((f) => `${f.label}: ${f.value}`).join(" · ")}</p>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// The page image and its highlight
// ---------------------------------------------------------------------------

/** Box as percentages of the page, padded a little so the line isn't clipped. */
function toPercent(b: BBox, width: number, height: number) {
  const padX = width * 0.006;
  const padY = height * 0.003;
  const x0 = Math.max(0, b.x0 - padX);
  const x1 = Math.min(width, b.x1 + padX);
  const top = Math.max(0, b.top - padY);
  const bottom = Math.min(height, b.bottom + padY);
  return {
    left: `${(x0 / width) * 100}%`,
    top: `${(top / height) * 100}%`,
    width: `${((x1 - x0) / width) * 100}%`,
    height: `${((bottom - top) / height) * 100}%`,
  };
}

/**
 * The close-up window: the full text width, and exactly three whole rows (the line before, the
 * flagged line, the line after), so no row is cut in half.
 *
 * The row height is the distance from the line before to the flagged line, when the finding has a
 * box for the line before (balance findings do). Otherwise it is the flagged box's own height. The
 * flagged row is centred on its box, and the window is that row plus one row above and below. Near
 * the top or bottom of the page the window slides to stay on the page, keeping its height.
 */
export function closeUpWindow(boxes: BBox[], primary: number, width: number, height: number) {
  const key = boxes[primary];
  const lineH = key.bottom - key.top;
  const before = boxes
    .filter((b, i) => i !== primary && b.bottom <= key.top + lineH / 2)
    .sort((a, b) => b.top - a.top)[0];
  const pitch = before && key.top - before.top > 0 ? key.top - before.top : lineH;
  const rowTop = (key.top + key.bottom) / 2 - pitch / 2;
  const h = Math.min(height, pitch * 3);
  const top = Math.min(Math.max(0, rowTop - pitch), height - h);
  const xs = boxes.flatMap((b) => [b.x0, b.x1]);
  const left = Math.max(0, Math.min(...xs) - width * 0.03);
  const right = Math.min(width, Math.max(...xs) + width * 0.03);
  return { left, top, w: right - left, h };
}

const cardClass =
  "rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(27,42,65,0.04),0_18px_40px_rgba(27,42,65,0.07)] sm:p-5";

/**
 * One part of the evidence: the close-up of the flagged line (shown first, like the highlighted
 * row on the approved screen) or the whole page with the highlight on it (shown last).
 */
function PageWithHighlight({
  reportId,
  fileKey,
  page,
  width,
  height,
  boxes,
  primary,
  approximate,
  tone,
  part,
}: {
  reportId: string;
  fileKey: string;
  page: number;
  width: number;
  height: number;
  boxes: BBox[];
  primary: number;
  approximate: boolean;
  tone: Tone;
  part: "close-up" | "page";
}) {
  const src = `/api/checks/${reportId}/pages/${fileKey}/${page}`;
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const key = boxes[primary];

  const crop = key ? closeUpWindow(boxes, primary, width, height) : null;

  const overlays = (scaleTo: { left: number; top: number; w: number; h: number }) =>
    boxes.map((b, i) => {
      const shifted = { x0: b.x0 - scaleTo.left, x1: b.x1 - scaleTo.left, top: b.top - scaleTo.top, bottom: b.bottom - scaleTo.top };
      return (
        <Highlight
          key={i}
          style={toPercent(shifted, scaleTo.w, scaleTo.h)}
          primary={i === primary}
          approximate={approximate}
          tone={tone}
        />
      );
    });

  if (part === "close-up") {
    if (!crop || status === "error") return null;
    return (
      <div className={cardClass}>
        <CloseUp
          src={src}
          pageWidth={width}
          crop={crop}
          focusRight={key ? key.x1 : crop.left + crop.w}
          ready={status === "ready"}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
        >
          {status === "ready" ? overlays(crop) : null}
        </CloseUp>
      </div>
    );
  }

  return (
    <figure className={cardClass}>
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-ink">Page {page}</span>
        {key ? (
          <span className="text-muted">
            {approximate
              ? "Highlighted area is our best estimate from a photo or scan."
              : boxes.length > 1
                ? "The solid box is the line in question. The dashed box is the line before it."
                : "The highlighted line is the one in question."}
          </span>
        ) : null}
      </figcaption>
      <div
        className="relative w-full overflow-hidden rounded-lg border border-line-soft bg-surface"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`Page ${page} of the document${key ? ", with the flagged line highlighted" : ""}`}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
          className="absolute inset-0 h-full w-full select-none"
        />
        {status === "loading" ? (
          <div className="absolute inset-0 flex items-center justify-center text-muted">
            <Spinner className="h-6 w-6" />
          </div>
        ) : null}
        {status === "error" ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-ink">
            We couldn&apos;t load this page image. It may have been deleted with the report.
          </div>
        ) : null}
        {status === "ready" ? overlays({ left: 0, top: 0, w: width, h: height }) : null}
      </div>
    </figure>
  );
}

// Below 1024px, close-up text is drawn at about 1.5 CSS pixels per PDF point (8.5pt type becomes
// ~13px), the size of normal reading text, and the strip scrolls sideways inside its card when
// that's wider. From 1024px up it is scaled to fit the card, so it never scrolls.
const CLOSE_UP_SCALE = 1.5;

function CloseUp({
  src,
  pageWidth,
  crop,
  focusRight,
  ready,
  onLoad,
  onError,
  children,
}: {
  src: string;
  pageWidth: number;
  crop: { left: number; top: number; w: number; h: number };
  focusRight: number;
  ready: boolean;
  onLoad: () => void;
  onError: () => void;
  children: React.ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el || !ready) return;
    const overflow = el.scrollWidth > el.clientWidth + 1;
    setScrollable(overflow);
    if (overflow) {
      // Amounts sit at the right of a line, so start with its right end in view.
      const px = ((focusRight - crop.left) / crop.w) * el.scrollWidth;
      el.scrollLeft = Math.max(0, px - el.clientWidth + 16);
    }
  }, [ready, focusRight, crop.left, crop.w]);

  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-ink">The line in question</span>
        {scrollable ? <span className="text-muted">Swipe or scroll sideways to see the whole line.</span> : null}
      </figcaption>
      <div
        ref={scroller}
        className="overflow-x-auto rounded-lg border border-line-soft bg-surface"
        tabIndex={scrollable ? 0 : -1}
        role={scrollable ? "region" : undefined}
        aria-label={scrollable ? "Close-up of the flagged line, scrollable" : undefined}
      >
        <div
          // Wide screens (lg, 1024px and up): always the card's width, never a sideways scroll.
          // Narrower: at least reading size, scrolling inside this card if that's wider.
          className="relative w-[max(100%,var(--close-up-w))] overflow-hidden lg:w-full"
          style={
            {
              "--close-up-w": `${Math.round(crop.w * CLOSE_UP_SCALE)}px`,
              aspectRatio: `${crop.w} / ${crop.h}`,
            } as React.CSSProperties
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            onLoad={onLoad}
            onError={onError}
            className="absolute max-w-none select-none"
            style={{
              width: `${(pageWidth / crop.w) * 100}%`,
              left: `${(-crop.left / crop.w) * 100}%`,
              top: `${(-crop.top / crop.h) * 100}%`,
            }}
          />
          {children}
        </div>
      </div>
    </figure>
  );
}

function Highlight({
  style,
  primary,
  approximate,
  tone,
}: {
  style: React.CSSProperties;
  primary: boolean;
  approximate: boolean;
  tone: Tone;
}) {
  const reduce = usePrefersReducedMotion();
  const colours =
    tone === "risk" ? "border-risk bg-risk/15" : "border-closer bg-closer/15";
  if (!primary) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute rounded-sm border border-dashed border-muted/70 bg-muted/5"
        style={style}
      />
    );
  }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute" style={style} data-highlight="primary">
      <div className={`absolute inset-0 rounded-sm border-2 mix-blend-multiply ${approximate ? "border-dashed" : ""} ${colours}`} />
      <AnimatePresence>
        {!reduce ? (
          // A gentle pulse when it appears: an outline that grows and fades, twice.
          <motion.div
            className={`absolute -inset-1 rounded-md border-2 ${tone === "risk" ? "border-risk" : "border-closer"}`}
            initial={{ opacity: 0.7, scale: 1 }}
            animate={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.5, ease: "easeOut", repeat: 1, repeatDelay: 0.1 }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
