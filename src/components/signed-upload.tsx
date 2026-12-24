"use client";

import type { FormKey } from "@/lib/forms";
import type { ActionResult } from "./action-form";
import { ActionForm } from "./action-form";

export function SignedUploadForm({
  action,
  replace,
  form,
}: {
  action: (fd: FormData) => Promise<ActionResult>;
  replace?: boolean;
  form: FormKey;
}) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-2.5">
      {form === "STUDENT_INTERN" ? (
        <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-stone-700">
          <div className="font-medium text-stone-900">Before uploading, verify page 3 is complete:</div>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="confirmFinalGrade" required className="mt-0.5 h-3.5 w-3.5 accent-[#7b1113]" />
            <span>FINAL GRADE (Class Standing, Portfolio, Training Supervisor, Total) is filled in</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="confirmSummaryGrade" required className="mt-0.5 h-3.5 w-3.5 accent-[#7b1113]" />
            <span>SUMMARY OF GRADE (Training Supervisor, Internship Adviser, Total) is filled in</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="confirmSignatures" required className="mt-0.5 h-3.5 w-3.5 accent-[#7b1113]" />
            <span>All &ldquo;Signature over Full Name&rdquo; sections (Evaluator, Student-Intern, Adviser) are signed</span>
          </label>
        </div>
      ) : (
        <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-stone-700">
          <label className="flex items-start gap-2">
            <input type="checkbox" name="confirmSignatures" required className="mt-0.5 h-3.5 w-3.5 accent-[#7b1113]" />
            <span>I confirm all signatory / &ldquo;Signature over Full Name&rdquo; sections on this form are filled up and signed.</span>
          </label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="file"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          required
          className="max-w-[15rem] text-xs file:mr-2 file:rounded-md file:border-0 file:bg-stone-100 file:px-2.5 file:py-1 file:text-xs"
        />
        <button className="btn-secondary btn-sm">{replace ? "Replace signed copy" : "Upload signed copy"}</button>
      </div>
    </ActionForm>
  );
}
