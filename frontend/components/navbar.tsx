"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ShieldCheck, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/cn";

const NAV_LINKS: { href: string; label: string }[] = [
  { href: "/", label: "Overview" },
  { href: "/auth", label: "Auth" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/todos", label: "Todos" },
  { href: "/admin", label: "Admin" },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-stroke-subtle bg-bg-base/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-mono text-sm">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-sky-400 shadow-glow">
            <ShieldCheck className="h-4 w-4 text-white" />
          </span>
          <span className="font-semibold tracking-tight">
            ТРСП <span className="text-text-secondary font-normal">/ кр3</span>
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "relative rounded-lg px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "text-text-primary"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-lg bg-white/5 border border-stroke-subtle"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <span className="relative">{l.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <span className="badge">
                <Sparkles className="h-3 w-3 text-accent" />
                {user.username} <span className="text-text-tertiary">·</span>{" "}
                <span className="font-mono text-[10px] uppercase">{user.role}</span>
              </span>
              <button
                onClick={logout}
                className="btn-ghost !py-1.5 !px-2.5 text-xs"
                aria-label="logout"
              >
                <LogOut className="h-3.5 w-3.5" />
                Выйти
              </button>
            </>
          ) : (
            <Link href="/auth" className="btn-primary !py-1.5 !px-3 text-xs">
              Войти
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
