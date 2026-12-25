import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Wrench } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { Countdown } from "@/components/maintenance/countdown";
import { env } from "@/lib/env";
import { maintenanceEndLabel, maintenanceEndsAt } from "@/lib/site-maintenance";

export const metadata: Metadata = {
  title: "Under maintenance",
  description: "RightProperty365 is under maintenance and will be back soon.",
  robots: { index: false, follow: false },
};

/**
 * The page every address shows while the site is under maintenance
 * (src/proxy.ts). It does not exist while maintenance is off.
 */
export default function MaintenancePage() {
  if (!env.maintenance) notFound();
  const endsAt = maintenanceEndsAt(env.maintenanceUntil);

  return (
    <main className="flex flex-1 items-center justify-center bg-soft px-4 py-16">
      <div className="enter-rise w-full max-w-2xl text-center">
        <Logo className="mx-auto h-9 sm:h-11" />
        <span className="mx-auto mt-10 flex size-14 items-center justify-center rounded-full bg-primary-soft">
          <Wrench className="size-7 text-primary-ink" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-3xl sm:text-4xl">We are under maintenance</h1>
        <p className="mx-auto mt-3 max-w-lg text-muted">
          {env.testSite ? "The RightProperty365 test site" : "RightProperty365"} is closed while we make
          improvements. Nothing you saved has been lost.
        </p>
        {endsAt !== null ? (
          <>
            <Countdown endsAt={endsAt} />
            <p className="mt-6 text-sm text-muted">
              We expect to be back on{" "}
              <time dateTime={new Date(endsAt).toISOString()} className="font-semibold text-ink">
                {maintenanceEndLabel(endsAt)}
              </time>{" "}
              (Harare time).
            </p>
          </>
        ) : (
          <p className="mt-8 text-lg font-semibold text-ink">We will be back shortly.</p>
        )}
      </div>
    </main>
  );
}
