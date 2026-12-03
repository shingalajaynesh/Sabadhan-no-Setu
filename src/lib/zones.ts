// Shared (client + server) zone shape. The 4 map areas are fixed by the stadium geometry;
// names, capacity, gate and public/invite-only are editable by admins and stored in MongoDB.
export type MapArea = "floor" | "boxes" | "flanks" | "bowl";

export interface ZoneView {
  id: string;
  area: MapArea;
  name: string;
  nameGu: string;
  capacity: number; // people
  booked: number; // people
  gate: string;
  color: string;
  publicOpen: boolean;
  order: number;
}

// All four zones are open to the public (plan v2). Placeholder defaults: capacities are the 25 Oct 2026 Ek Duje Ke Liye seat counts (couples x 2)
// for the same stadium areas. Replace names/capacities in Admin -> Zones once confirmed.
export const DEFAULT_ZONES: Omit<ZoneView, "booked">[] = [
  { id: "zone-a", area: "floor", name: "Zone A", nameGu: "ઝોન A", capacity: 800, gate: "Gate B", color: "#0E4A55", publicOpen: true, order: 1 },
  { id: "zone-b", area: "boxes", name: "Zone B", nameGu: "ઝોન B", capacity: 1248, gate: "Gate C", color: "#8C6A2F", publicOpen: true, order: 2 },
  { id: "zone-c", area: "flanks", name: "Zone C", nameGu: "ઝોન C", capacity: 1778, gate: "Gate C / D", color: "#A9532A", publicOpen: true, order: 3 },
  { id: "zone-d", area: "bowl", name: "Zone D", nameGu: "ઝોન D", capacity: 1860, gate: "Gate D", color: "#55693F", publicOpen: true, order: 4 },
];

export function seatsLeft(z: Pick<ZoneView, "capacity" | "booked">) {
  return Math.max(0, z.capacity - z.booked);
}

/**
 * What the public may see of a zone: no seat counts. Capacity becomes 1 (has room) or 0 (Housefull),
 * so the form can still block a full zone, but the real numbers never leave the server.
 */
export function publicZones(zones: ZoneView[]): ZoneView[] {
  return zones.map((z) => ({ ...z, capacity: seatsLeft(z) > 0 ? 1 : 0, booked: 0 }));
}
