import type { Metadata } from "next";
import { Geist, Geist_Mono, Anton, Bebas_Neue, Instrument_Serif } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

const bebasNeue = Bebas_Neue({
  variable: "--font-bebas",
  weight: "400",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

const TICKER_ITEMS = [
  "grind the grind",
  "skills pay the bills",
  "don't fly solo",
  "coding is a superpower",
];

export const metadata: Metadata = {
  title: "ALP2",
  description: "LeetCode solution scoring",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${anton.variable} ${bebasNeue.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)]">
        <div className="ticker text-base sm:text-lg">
          <div className="ticker__track py-1.5">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
              <span key={i} className="ticker__item">
                <span className="px-4">{item}</span>
                <span aria-hidden className="condensed-label px-2 not-italic">
                  ✦
                </span>
              </span>
            ))}
          </div>
        </div>

        <header className="border-b-2 border-[var(--border)]">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
            <Link href={user ? "/dashboard" : "/"} className="pill-mark text-sm">
              ALP2
            </Link>
            <nav className="condensed-label flex items-center gap-4 text-sm">
              {user ? (
                <>
                  <Link href="/dashboard" className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    Dashboard
                  </Link>
                  <Link href="/knowledge-tree" className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    Knowledge Tree
                  </Link>
                  <Link href="/submit" className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    Submit
                  </Link>
                  <form action={signOut}>
                    <button type="submit" className="hover:underline hover:decoration-2 hover:underline-offset-4">
                      Log out
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/login" className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    Log in
                  </Link>
                  <Link href="/signup" className="hover:underline hover:decoration-2 hover:underline-offset-4">
                    Sign up
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
