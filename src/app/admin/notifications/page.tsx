import type { Metadata } from "next";
import { AppNotifications } from "@/components/admin/app-notifications";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "App notifications", robots: { index: false, follow: false } };

// Read in the browser with the administrator's session; nothing is rendered on the server.
export default function AppNotificationsPage() {
  return (
    <Container className="max-w-5xl py-10 md:py-14">
      <AppNotifications />
    </Container>
  );
}
