import Link from "next/link";
import type { ReactNode } from "react";
import type { FormStatus } from "@/lib/data";

const STATUS_STYLE: Record<FormStatus, { label: string; className: string }> = {
  NOT_STARTED: { label: "Not started", className: "bg-stone-100 text-stone-600" },
  SUBMITTED: { label: "Submitted", className: "bg-sky-100 text-sky-800" },
  SIGNED: { label: "Signed copy", className: "bg-emerald-100 text-emerald-800" },
};

export function StatusBadge({ status }: { status: FormStatus }) {
  const s = STATUS_STYLE[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${s.className}`}>{s.label}</span>;
}

export function Pill({ children, tone = "stone" }: { children: ReactNode; tone?: "stone" | "amber" | "emerald" | "red" }) {
  const tones = {
    stone: "bg-stone-100 text-stone-700",
    amber: "bg-amber-100 text-amber-800",
    emerald: "bg-emerald-100 text-emerald-800",
    red: "bg-red-100 text-red-700",
  };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="mb-1 inline-block text-sm text-stone-500 hover:text-brand">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-semibold text-stone-900 sm:text-2xl">{title}</h1>
          {subtitle && <div className="mt-1 break-words text-sm text-stone-600">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">{actions}</div>}
      </div>
    </div>
  );
}

export function AppShell({
  user,
  nav,
  unreadMessages = 0,
  messagesHref,
  newEvaluations = 0,
  submissionsHref,
  children,
}: {
  user: { firstName: string; lastName: string; role: string };
  nav: { href: string; label: string }[];
  unreadMessages?: number;
  messagesHref?: string;
  newEvaluations?: number;
  submissionsHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="bg-brand text-white shadow">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:px-4 md:gap-x-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ojt-logo.png" alt="" className="h-9 w-9 shrink-0 rounded-md sm:h-10 sm:w-10" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold">OJT Evaluation System</span>
              <span className="block truncate text-xs text-white/75">PUP Institute of Technology</span>
            </span>
          </Link>
          <nav className="order-3 flex w-full flex-wrap gap-1 md:order-none md:w-auto">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-md px-3 py-1.5 text-sm text-white/90 hover:bg-white/10">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 text-sm md:gap-3">
            {submissionsHref && (
              <Link
                href={submissionsHref}
                className="flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                <span>Evaluations</span>
                {newEvaluations > 0 && (
                  <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold leading-none text-stone-900">
                    {newEvaluations}
                  </span>
                )}
              </Link>
            )}
            {messagesHref && (
              <Link
                href={messagesHref}
                className="flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                <span>Messages</span>
                {unreadMessages > 0 && (
                  <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold leading-none text-stone-900">
                    {unreadMessages}
                  </span>
                )}
              </Link>
            )}
            <Link href="/account" className="max-w-[11rem] truncate text-white/90 hover:underline sm:max-w-none">
              {user.firstName} {user.lastName}
              <span className="ml-1 hidden text-white/60 sm:inline">({user.role === "ADVISER" ? "Adviser" : "Student"})</span>
            </Link>
            <form action="/logout" method="post" className="shrink-0">
              <button className="rounded-md border border-white/30 px-2.5 py-1 text-xs hover:bg-white/10">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-3 py-5 sm:px-4 sm:py-8">{children}</main>
    </div>
  );
}
