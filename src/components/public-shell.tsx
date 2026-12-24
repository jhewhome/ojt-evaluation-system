import type { ReactNode } from "react";

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/forms/pup-logo.png" alt="" className="h-10 w-10" />
          <div className="leading-tight">
            <div className="text-sm font-semibold">Polytechnic University of the Philippines</div>
            <div className="text-xs text-white/80">Institute of Technology · OJT Evaluation</div>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
