import { apiFetch } from "@/lib/api/http";

/**
 * Announcements (API 0.65.0): a notification an administrator writes for
 * everybody who is signed in on the mobile app. The API queues it; within a
 * few seconds each of those people gets it in their notifications, and a push
 * on their phone unless they switched announcements off.
 */
export type Broadcast = {
  id: string;
  title: string;
  body: string;
  /** A path in the app, e.g. `/listings`. */
  link: string;
  status: "QUEUED" | "SENT";
  created_by_name: string;
  created_at: string;
  /** People who got it in their notifications (0 until sent). Not a count of people who saw it. */
  recipients: number;
  sent_at: string | null;
};

export type BroadcastPage = {
  items: Broadcast[];
  page: number;
  page_size: number;
  total: number;
  /** False when the server has no push provider: announcements then reach the in-app list only. */
  push_enabled: boolean;
  limits: { title: number; body: number; link: number };
};

export const adminListBroadcasts = (page = 1) =>
  apiFetch<BroadcastPage>(`/v1/admin/notifications/broadcasts?page=${page}`, { cache: "no-store" });

export const adminSendBroadcast = (input: { title: string; body: string; link?: string }) =>
  apiFetch<Broadcast>("/v1/admin/notifications/broadcasts", { method: "POST", body: input });

/** Where a tap on the notification can lead: pages the app and the website both have. */
export const BROADCAST_LINKS: { value: string; label: string }[] = [
  { value: "/account/notifications", label: "The notifications list" },
  { value: "/", label: "The home page" },
  { value: "/listings", label: "All listings" },
  { value: "/listings?deal=sale", label: "Property for sale" },
  { value: "/listings?deal=rent", label: "Rentals & Short-Lets" },
  { value: "/venues", label: "Venues" },
  { value: "/tradesmen", label: "The Tradesmen directory" },
  { value: "/directory", label: "The professionals directory" },
  { value: "/pricing", label: "Pricing" },
];

/** What is wrong with a link an administrator typed, or "" when it is fine. */
export function broadcastLinkProblem(link: string, max = 300): string {
  if (!link.startsWith("/") || link.startsWith("//")) return "Start with a single /, for example /listings.";
  if (/\s|\\/.test(link)) return "A link cannot contain spaces.";
  if (link.length > max) return `Keep the link to ${max} characters.`;
  return "";
}
