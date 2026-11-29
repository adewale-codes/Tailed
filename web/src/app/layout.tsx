import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { MotionProvider } from "@/components/motion-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"] });
const sourceSerif = Source_Serif_4({ variable: "--font-serif", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Tallied | Verify bank statements and payslips",
  description:
    "Financial document verification: check whether bank statements and payslips add up, and spot edited or AI-generated documents.",
};

export const viewport: Viewport = { themeColor: "#FAF7F2" };

// `actions` is the @actions parallel route: each route's header buttons, chosen on the server from
// the URL (src/app/@actions). No client-side path check, so the first HTML is already right.
export default function RootLayout({ children, actions }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${sourceSerif.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-ink"
        >
          Skip to content
        </a>
        <header className="border-b border-line bg-canvas">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 text-ink">
              <LogoMark />
              <span className="font-serif text-[22px] font-semibold tracking-tight">Tallied</span>
            </Link>
            {actions}
          </div>
        </header>
        <MotionProvider>
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
            {children}
          </main>
        </MotionProvider>
        <footer className="border-t border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:px-6">
            <span>Tallied checks whether documents are consistent. It can&apos;t prove they&apos;re genuine.</span>
            <Link href="/privacy" className="font-medium text-accent underline-offset-4 hover:underline">
              Privacy
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
