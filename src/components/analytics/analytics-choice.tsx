"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { choiceSummary, noticeDue, type AnalyticsChoice } from "@/lib/analytics-choice";
import { currentChoice, setChoice, signalsAllow, subscribeChoice } from "@/lib/analytics/tracker";
import { saveAnalyticsChoice } from "@/lib/api/analytics-choice";
import type { ApiFailure } from "@/lib/api/http";

const noChoice = () => null;

/**
 * The visitor's analytics choice in this browser, and how to change it. A
 * signed-in person's choice is also stored on their account (API 0.80.0);
 * `choose` answers the failure when that did not work (the choice still
 * holds in this browser).
 */
export function useAnalyticsChoice() {
  const { status, refresh } = useAuth();
  const choice = useSyncExternalStore(subscribeChoice, currentChoice, noChoice);

  async function choose(next: AnalyticsChoice): Promise<ApiFailure | null> {
    setChoice(next);
    if (status !== "authenticated") return null;
    const result = await saveAnalyticsChoice(next);
    if (!result.ok) return result.failure;
    await refresh();
    return null;
  }

  return { choice, choose };
}

/** True after the first client render: the choice is only known in the browser. */
function useMounted(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

const subscribeNothing = () => () => undefined;

/**
 * The first-visit notice (FR-003 / FR-036): what is counted, with a button
 * to keep it and a button to turn it off. It is not shown under Do Not Track
 * or Global Privacy Control (nothing is counted then), to an administrator,
 * or once a choice exists.
 */
export function AnalyticsNotice() {
  const auth = useAuth();
  const mounted = useMounted();
  const { choice, choose } = useAnalyticsChoice();
  const [busy, setBusy] = useState(false);

  if (!mounted || auth.status === "loading") return null;
  const administrator = auth.status === "authenticated" && auth.scope === "admin";
  if (!noticeDue(signalsAllow(), choice, administrator)) return null;

  async function pick(next: AnalyticsChoice) {
    setBusy(true);
    // The choice holds in this browser even when the account could not be reached; the settings page shows that.
    await choose(next);
    setBusy(false);
  }

  return (
    <section
      aria-label="Counting visits"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface shadow-lg print:hidden"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6">
        <p className="text-sm leading-relaxed text-ink md:flex-1">
          We count visits to listings so that agents and owners can see how their listings are doing. There are no
          advertising trackers and your name is not attached.{" "}
          <Link href="/analytics-choice" className="font-medium underline underline-offset-2">
            Read more or change this later
          </Link>
          .
        </p>
        <div className="flex flex-wrap gap-3">
          <Button size="sm" disabled={busy} onClick={() => void pick("ALLOWED")}>
            OK
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void pick("REFUSED")}>
            Do not count my visits
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * `/analytics-choice`: the same choice as a setting, for everyone. Signed
 * in, it is stored on the account and follows the person to other browsers
 * and to the app.
 */
export function AnalyticsChoiceSetting() {
  const auth = useAuth();
  const mounted = useMounted();
  const { choice, choose } = useAnalyticsChoice();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<{ tone: "success" | "danger"; title: string; traceId?: string } | null>(null);

  if (!mounted || auth.status === "loading") {
    return <div className="h-40 rounded-lg bg-sunken" aria-busy="true" aria-label="Loading your choice" />;
  }
  const signals = signalsAllow();
  const signedIn = auth.status === "authenticated";
  const administrator = signedIn && auth.scope === "admin";
  const refused = choice === "REFUSED";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new FormData(event.currentTarget).get("choice") === "REFUSED" ? "REFUSED" : "ALLOWED";
    setBusy(true);
    setOutcome(null);
    const failure = await choose(next);
    setBusy(false);
    if (failure) {
      setOutcome({
        tone: "danger",
        title: "Your choice is kept in this browser, but we could not store it on your account. Try again.",
        traceId: failure.traceId,
      });
      return;
    }
    setOutcome({
      tone: "success",
      title: signedIn ? "Saved on your account. It applies wherever you sign in." : "Saved in this browser.",
    });
  }

  return (
    <>
      <p className="mt-4 font-medium text-ink" role="status">
        {administrator ? "Administrator sessions are never counted." : choiceSummary(signals, choice)}
      </p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <fieldset className="flex flex-col gap-3">
          <legend className="text-lg font-semibold">May we count your visits to listings?</legend>
          <label className="flex min-h-11 items-start gap-3">
            <input type="radio" name="choice" value="ALLOWED" defaultChecked={!refused} className="mt-1 size-4" />
            <span>
              <span className="font-medium text-ink">Yes, count my visits</span>
              <span className="block text-sm text-muted">Agents and owners see totals only, never who visited.</span>
            </span>
          </label>
          <label className="flex min-h-11 items-start gap-3">
            <input type="radio" name="choice" value="REFUSED" defaultChecked={refused} className="mt-1 size-4" />
            <span>
              <span className="font-medium text-ink">No, do not count my visits</span>
              <span className="block text-sm text-muted">Nothing is sent and the visit counter kept in this browser is removed.</span>
            </span>
          </label>
        </fieldset>
        {!signals && (
          <p className="text-sm text-muted">
            Your browser&apos;s own setting comes first: while it asks not to be tracked, nothing is counted whatever you choose
            here.
          </p>
        )}
        <div>
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy ? "Saving…" : "Save my choice"}
          </Button>
        </div>
        <div aria-live="polite">{outcome && <Alert tone={outcome.tone} title={outcome.title} traceId={outcome.traceId} />}</div>
      </form>
      {!signedIn && (
        <p className="mt-6 text-sm text-muted">
          This is kept in this browser only.{" "}
          <Link href="/sign-in?next=/analytics-choice" className="font-medium underline underline-offset-2">
            Sign in
          </Link>{" "}
          to store it on your account.
        </p>
      )}
    </>
  );
}
