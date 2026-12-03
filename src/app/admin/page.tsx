import type { Metadata } from "next";
import { requireRole } from "@/lib/server/auth";
import { getAdminSummary, type AdminSummary } from "@/lib/server/summary";
import { AdminApp } from "./AdminApp";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin · સંબંધોનો સેતુ", robots: { index: false } };

// The server checks the login and reads the overview numbers in the same request,
// so the dashboard arrives in the first HTML: no blank screen, no second round trip.
export default async function AdminPage() {
  const admin = Boolean(await requireRole("admin"));
  let summary: AdminSummary | null = null;
  if (admin) {
    try {
      summary = await getAdminSummary();
    } catch {
      summary = null; // the client loads it instead
    }
  }
  return <AdminApp initialAuthed={admin} initialSummary={summary} />;
}
