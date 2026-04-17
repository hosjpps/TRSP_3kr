import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { ToastProvider } from "@/components/toast";
import { Navbar } from "@/components/navbar";

export const metadata: Metadata = {
  title: "ТРСП КР3 — FastAPI Security Suite",
  description:
    "Basic Auth · JWT · RBAC · SQLite CRUD · Rate-limit — задания 6.1–8.2",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>
        <AuthProvider>
          <ToastProvider>
            <div className="relative min-h-screen">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-radial-fade" />
              <div className="pointer-events-none absolute inset-0 grid-bg opacity-70" />
              <div className="relative">
                <Navbar />
                <main className="mx-auto w-full max-w-6xl px-4 py-10">
                  {children}
                </main>
                <footer className="mx-auto max-w-6xl px-4 pb-12 pt-20 text-xs text-text-tertiary">
                  <div className="flex items-center justify-between border-t border-stroke-subtle pt-6">
                    <span className="font-mono">
                      ТРСП · КР3 · задания 6.1 – 8.2
                    </span>
                    <span>FastAPI · Next.js 15 · Tailwind</span>
                  </div>
                </footer>
              </div>
            </div>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
