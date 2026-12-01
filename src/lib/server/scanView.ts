import "server-only";
import { Registration, Zone } from "./models";
import { maskMobile } from "./http";

export async function passView(passId: string) {
  const reg = await Registration.findOne({ passId }).lean();
  if (!reg) return null;
  const zone = await Zone.findOne({ id: reg.zoneId }).lean();
  return {
    passId: reg.passId,
    name: reg.name,
    city: reg.city,
    mobile: maskMobile(reg.mobile),
    members: reg.members,
    admittedCount: reg.admittedCount,
    remaining: Math.max(0, reg.members - reg.admittedCount),
    status: reg.status,
    source: reg.source,
    firstAdmittedAt: reg.firstAdmittedAt ?? null,
    zone: zone ? { id: zone.id, name: zone.name, nameGu: zone.nameGu, gate: zone.gate, color: zone.color } : null,
  };
}
