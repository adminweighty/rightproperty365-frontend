import type { Metadata } from "next";
import { NotificationHealthScreen } from "@/components/admin/notification-health";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Notification delivery", robots: { index: false, follow: false } };

// Read in the browser with the administrator's session; nothing is rendered on the server.
export default function NotificationHealthPage() {
  return (
    <Container className="max-w-5xl py-10 md:py-14">
      <NotificationHealthScreen />
    </Container>
  );
}
