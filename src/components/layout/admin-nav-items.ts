import {
  ANALYTICS_ROLES,
  canManageTeam,
  canUseInbox,
  isProfessional,
  AUDIT_ROLES,
  BROADCAST_ROLES,
  DEVELOPMENT_REVIEW_ROLES,
  EMAIL_DELIVERY_ROLES,
  FILE_SCAN_ROLES,
  NOTIFICATION_HEALTH_ROLES,
  hasPlatformRole,
  LEASE_TEMPLATE_ROLES,
  LEGAL_ADMIN_ROLES,
  LISTING_REVIEW_ROLES,
  MARKET_ROLES,
  PLACEMENT_ROLES,
  REFERENCE_ROLES,
  REPORT_ROLES,
  REVIEW_MODERATION_ROLES,
  ROUTING_EXCEPTION_ROLES,
  SIGNING_OVERSIGHT_ROLES,
  SUBSCRIPTION_READ_ROLES,
  TAX_RULE_ROLES,
  USER_READ_ROLES,
  VERIFICATION_ROLES,
  type PlatformRole,
  type User,
} from "@/lib/api/auth";
import { ASSIST_ROLES } from "@/lib/api/assisted";
import { visibleNav } from "@/lib/portal";

/**
 * The portals' navigation. First the administrator portal: what the header shows in place of
 * Buy, Rent and the rest once an administrator has signed in. Each page is
 * listed only for the roles the API lets in (no `roles`: every administrator).
 * Hiding a link is a convenience; the API decides on every request.
 *
 * FR-046: a Finance Administrator's work is the "Finance" group (with Reports
 * and uploading a listing for an account), a Content Administrator's the
 * "Content" group (with provider reviews); neither is shown a queue the API
 * would refuse them.
 */
export type AdminNavItem = { href: string; label: string; roles?: readonly PlatformRole[] };
export type AdminNavGroup = { label: string; items: AdminNavItem[] };

export const ADMIN_HOME = "/admin";

const GROUPS: AdminNavGroup[] = [
  {
    label: "Reviews",
    items: [
      { href: "/admin/verifications", label: "Verifications", roles: VERIFICATION_ROLES },
      { href: "/admin/listings", label: "Listing reviews", roles: LISTING_REVIEW_ROLES },
      { href: "/admin/developments", label: "Development reviews", roles: DEVELOPMENT_REVIEW_ROLES },
      { href: "/admin/listing-reports", label: "Reported listings", roles: LISTING_REVIEW_ROLES },
      { href: "/admin/reviews", label: "Provider reviews", roles: REVIEW_MODERATION_ROLES },
      { href: "/admin/routing-exceptions", label: "Routing exceptions", roles: ROUTING_EXCEPTION_ROLES },
      // Routed requests with no reply; the holder is reminded, then the owners are told (API 0.76.0).
      { href: "/admin/unanswered-requests", label: "Unanswered requests", roles: ROUTING_EXCEPTION_ROLES },
    ],
  },
  {
    label: "Accounts",
    items: [
      { href: "/admin/users", label: "Accounts", roles: USER_READ_ROLES },
      // Businesses: suspended with a reason and reinstated (API 0.72.0).
      { href: "/admin/organisations", label: "Organisations", roles: USER_READ_ROLES },
      // Account deletion requests: verified, carried out or rejected with a reason (API 0.73.0).
      { href: "/admin/deletion-requests", label: "Deletion requests", roles: USER_READ_ROLES },
      // An advertiser who needs help has a listing uploaded for them (API 0.69.0).
      { href: "/admin/assisted-listings", label: "Upload a listing for an account", roles: ASSIST_ROLES },
      { href: "/admin/notifications", label: "App notifications", roles: BROADCAST_ROLES },
      { href: "/admin/leases", label: "All leases", roles: SIGNING_OVERSIGHT_ROLES },
      { href: "/admin/agreements", label: "All agreements", roles: SIGNING_OVERSIGHT_ROLES },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/admin/subscriptions", label: "Subscriptions", roles: SUBSCRIPTION_READ_ROLES },
      { href: "/admin/invoices", label: "Invoices", roles: SUBSCRIPTION_READ_ROLES },
      { href: "/admin/payments", label: "Online payments", roles: SUBSCRIPTION_READ_ROLES },
      { href: "/admin/subscription-plans", label: "Pricing packages", roles: SUBSCRIPTION_READ_ROLES },
      { href: "/admin/placements", label: "Featured and sponsored", roles: PLACEMENT_ROLES },
      { href: "/admin/tax-rules", label: "Tax rules", roles: TAX_RULE_ROLES },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/reference", label: "Reference data", roles: REFERENCE_ROLES },
      // The two levels of the Tradesmen directory (API 0.68.0) are reference sets like any other.
      { href: "/admin/reference?set=service_categories", label: "Tradesmen categories", roles: REFERENCE_ROLES },
      { href: "/admin/reference?set=service_trades", label: "Tradesmen services", roles: REFERENCE_ROLES },
      { href: "/admin/legal", label: "Legal documents", roles: LEGAL_ADMIN_ROLES },
      { href: "/admin/lease-templates", label: "Lease templates", roles: LEASE_TEMPLATE_ROLES },
    ],
  },
  {
    label: "Setup",
    items: [{ href: "/admin/markets", label: "Countries", roles: MARKET_ROLES }],
  },
  {
    label: "Insights",
    items: [
      { href: "/admin/reports", label: "Reports", roles: REPORT_ROLES },
      { href: "/admin/analytics", label: "Analytics", roles: ANALYTICS_ROLES },
      { href: "/admin/email-deliveries", label: "Email delivery", roles: EMAIL_DELIVERY_ROLES },
      { href: "/admin/notification-health", label: "Notification delivery", roles: NOTIFICATION_HEALTH_ROLES },
      { href: "/admin/file-scans", label: "Upload scanning", roles: FILE_SCAN_ROLES },
      { href: "/admin/audit", label: "Audit log", roles: AUDIT_ROLES },
    ],
  },
];

/** The groups this administrator can open; a group with no page left is dropped. */
export function adminNavFor(user: User): AdminNavGroup[] {
  return visibleNav<PlatformRole, AdminNavItem>(GROUPS, (roles) => hasPlatformRole(user, roles));
}

/**
 * The professional portal: what agents, agencies, property managers, hosts,
 * developers and owners who advertise get in place of the public menus.
 * Customers (people who only search, enquire and book) keep the public site.
 * Organisation members get the full set; an owner without an organisation
 * gets the inbox, their listings and their documents.
 */
export const PORTAL_HOME = "/dashboard";

export function professionalNavFor(user: User): AdminNavGroup[] {
  if (!canUseInbox(user)) return [];
  const member = isProfessional(user);
  const leads: AdminNavItem[] = [
    { href: "/agent/requests", label: "Request inbox" },
    { href: "/agent/requests/funnel", label: "Lead conversion" },
    { href: "/agent/appointments", label: "Appointments" },
    { href: "/agent/venue-bookings", label: "Hourly bookings" },
  ];
  if (member) leads.push({ href: "/agent/contacts", label: "Contacts" });
  const listings: AdminNavItem[] = [{ href: "/agent/listings", label: "Your listings" }];
  if (member) listings.push({ href: "/agent/analytics", label: "Listing analytics" }, { href: "/agent/developments", label: "Development projects" });
  const lettings: AdminNavItem[] = member
    ? [
        { href: "/agent/applications", label: "Applications" },
        ...(canManageTeam(user) ? [{ href: "/agent/forms", label: "Application forms" }] : []),
        { href: "/agent/properties", label: "Properties" },
        { href: "/agent/tenancies", label: "Tenancies" },
        { href: "/agent/maintenance", label: "Maintenance" },
        { href: "/agent/inspections", label: "Inspections" },
      ]
    : [];
  const documents: AdminNavItem[] = [
    { href: "/agent/leases", label: "Leases" },
    { href: "/agent/lease-templates", label: "Lease templates" },
    { href: "/agent/agreements", label: "Agreements" },
  ];
  const business: AdminNavItem[] = [
    ...(member ? [{ href: "/agent/books", label: "Books" }, { href: "/agent/reviews", label: "Reviews" }] : []),
    ...(canManageTeam(user) ? [{ href: "/agent/team", label: "Your team" }] : []),
    { href: "/account/subscription", label: "Subscription" },
    { href: "/account/invoices", label: "Invoices" },
    // "List My Services in the Tradesmen Directory" (API 0.68.0): every role with a portal may.
    { href: "/account/tradesman-listing", label: "List my services" },
  ];
  return [
    { label: "Leads", items: leads },
    { label: "Listings", items: listings },
    { label: "Lettings", items: lettings },
    { label: "Documents", items: documents },
    { label: "Business", items: business },
  ].filter((group) => group.items.length > 0);
}

/** The portal a signed-in person has: its name on the header, its home page and its menus. */
export type Portal = { kind: "admin" | "professional"; badge: string; switchLabel: string; home: string; groups: AdminNavGroup[] };

/** The administrator portal for an administrator session, the professional portal for professionals, null for customers. */
export function portalFor(user: User, isAdmin: boolean): Portal | null {
  if (isAdmin) return { kind: "admin", badge: "Admin", switchLabel: "Admin view", home: ADMIN_HOME, groups: adminNavFor(user) };
  const groups = professionalNavFor(user);
  return groups.length > 0 ? { kind: "professional", badge: "Portal", switchLabel: "Portal view", home: PORTAL_HOME, groups } : null;
}

/** True when `pathname` is this page or one under it ("/admin/users/…" for "/admin/users"). */
export const isUnder = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
