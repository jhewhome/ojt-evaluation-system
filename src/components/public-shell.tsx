import type { ReactNode } from "react";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-3 py-3 sm:px-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ojt-logo.png" alt="" className="h-10 w-10 shrink-0 rounded-md sm:h-11 sm:w-11" />
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-semibold">Polytechnic University of the Philippines</div>
            <div className="text-xs text-white/80">Institute of Technology · OJT Evaluation</div>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-4xl flex-1 px-3 py-5 sm:px-4 sm:py-8">{children}</main>
    </div>
  );
}
