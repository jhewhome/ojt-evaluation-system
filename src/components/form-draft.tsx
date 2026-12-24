"use client";

import { useEffect, useRef, useState } from "react";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const SKIP_TYPES = new Set(["hidden", "file", "password", "submit", "button"]);

function draftFields(form: HTMLFormElement, exclude: string[]) {
  return Array.from(form.elements).filter((el): el is Field => {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return false;
    if (!el.name || exclude.includes(el.name)) return false;
    return !(el instanceof HTMLInputElement && SKIP_TYPES.has(el.type));
  });
}

// React-controlled inputs ignore direct `.value =` assignments, so go through the native setter.
function setNativeValue(el: Field, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Keeps an unsubmitted copy of the surrounding form in this browser's localStorage. */
export function FormDraft({ storageKey, exclude = [] }: { storageKey: string; exclude?: string[] }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState<"idle" | "restored" | "saved">("idle");
  const excludeKey = exclude.join("|");

  useEffect(() => {
    const form = anchor.current?.closest("form");
    if (!form) return;
    const exclude = excludeKey ? excludeKey.split("|") : [];

    let saved: Record<string, string | boolean> | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) saved = JSON.parse(raw);
    } catch {
      localStorage.removeItem(storageKey);
    }

    const touched = new Set<string>();
    const restore = () => {
      if (!saved) return;
      for (const el of draftFields(form, exclude)) {
        if (touched.has(el.name) || !(el.name in saved)) continue;
        const v = saved[el.name];
        if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
          el.checked = Boolean(v);
        } else if (typeof v === "string" && el.value !== v) {
          setNativeValue(el, v);
        }
      }
    };

    // Other client widgets in the form may hydrate after this one and reset their
    // controlled inputs, so re-apply the draft a few times during the first second.
    const retries: ReturnType<typeof setTimeout>[] = [];
    if (saved) {
      restore();
      for (const ms of [100, 400, 1000]) retries.push(setTimeout(restore, ms));
      setStatus("restored");
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = (e: Event) => {
      const target = e.target as Field | null;
      if (e.isTrusted && target?.name) touched.add(target.name);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const data: Record<string, string | boolean> = {};
        for (const el of draftFields(form, exclude)) {
          data[el.name] =
            el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio") ? el.checked : el.value;
        }
        try {
          localStorage.setItem(storageKey, JSON.stringify(data));
          setStatus("saved");
        } catch {
          // Storage full or disabled (e.g. private mode): the form still works, just without a draft.
        }
      }, 600);
    };

    form.addEventListener("input", save);
    form.addEventListener("change", save);
    return () => {
      clearTimeout(timer);
      retries.forEach(clearTimeout);
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
    };
  }, [storageKey, excludeKey]);

  return (
    <span ref={anchor} className="block text-xs text-stone-500">
      {status === "restored" && (
        <>
          Restored your unsaved answers from this device.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              localStorage.removeItem(storageKey);
              window.location.reload();
            }}
          >
            Discard draft
          </button>
        </>
      )}
      {status === "saved" && "Draft saved on this device. Your answers are only sent when you press Submit."}
    </span>
  );
}

/** Removes a saved draft once the form has been submitted. */
export function ClearDraft({ storageKey }: { storageKey: string }) {
  useEffect(() => {
    localStorage.removeItem(storageKey);
  }, [storageKey]);
  return null;
}
