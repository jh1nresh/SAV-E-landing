"use client";

import { useState, type FormEvent } from "react";
import type { SiteLang } from "../site";
import { FEEDBACK } from "./landing-data";

export function useTestListSignup(lang: SiteLang, guideSlug?: string) {
  const [state, setState] = useState("");
  const busy = state === "submitting";
  const message = FEEDBACK[state];
  const showDirectDownload = state === "confirmed" || state === "preview";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "");
    const payload: Record<string, string> = { email };
    if (guideSlug) payload.guideSlug = guideSlug;
    if (lang !== "zh-Hant") payload.lang = lang;

    setState("submitting");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30_000),
      });
      const result = await response.json();
      const status =
        typeof result.state === "string" && Object.hasOwn(FEEDBACK, result.state)
          ? result.state
          : "unavailable";
      setState(status);
      if (status === "confirmed" || status === "preview") {
        form.reset();
      }
    } catch {
      setState("unavailable");
    }
  }

  function clearFeedbackOnInput() {
    if (!busy && state) setState("");
  }

  return { state, busy, message, showDirectDownload, handleSubmit, clearFeedbackOnInput };
}
