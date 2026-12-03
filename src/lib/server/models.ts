import "server-only";
import mongoose, { Schema, type Model } from "mongoose";

function model<T>(name: string, schema: Schema): Model<T> {
  return (mongoose.models[name] as Model<T>) || (mongoose.model(name, schema) as unknown as Model<T>);
}

export interface ZoneDoc {
  id: string; area: string; name: string; nameGu: string; capacity: number; booked: number;
  gate: string; color: string; publicOpen: boolean; order: number;
}
export interface RegistrationDoc {
  passId: string; token: string; name: string; mobile: string; city: string; members: number; zoneId: string;
  source: string; utm: string; status: "active" | "cancelled"; admittedCount: number;
  firstAdmittedAt?: Date; lastAdmittedAt?: Date; createdAt: Date; updatedAt: Date;
  admitRequestId?: string; admitGate?: string; admitDeviceId?: string; admitOffline?: boolean;
}
export interface FreeLinkDoc {
  code: string; label: string; zoneId: string; maxSeats: number; usedSeats: number; registrations: number;
  visits: number; status: "ACTIVE" | "CLOSED"; notes: string; createdAt: Date; updatedAt: Date;
}
export interface ScanLogDoc {
  passId: string; result: string; count: number; gate: string; deviceId: string; requestId?: string; note: string;
  createdAt: Date; updatedAt: Date;
}

const ZoneSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    area: { type: String, enum: ["floor", "boxes", "flanks", "bowl"], required: true },
    name: { type: String, required: true, trim: true },
    nameGu: { type: String, default: "", trim: true },
    capacity: { type: Number, required: true, min: 0 },
    booked: { type: Number, default: 0, min: 0 },
    gate: { type: String, default: "" },
    color: { type: String, default: "#0E4A55" },
    publicOpen: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { collection: "zones", timestamps: true }
);
export const Zone = model<ZoneDoc>("Zone", ZoneSchema);

const RegistrationSchema = new Schema(
  {
    passId: { type: String, required: true, unique: true }, // human readable, e.g. SNS-00042
    token: { type: String, required: true, unique: true }, // unguessable public pass URL token
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, unique: true },
    city: { type: String, default: "", trim: true },
    members: { type: Number, required: true, min: 1 },
    zoneId: { type: String, required: true, index: true },
    source: { type: String, default: "public", index: true }, // 'public' or free-link code
    utm: { type: String, default: "" },
    status: { type: String, enum: ["active", "cancelled"], default: "active", index: true },
    admittedCount: { type: Number, default: 0, min: 0 },
    firstAdmittedAt: { type: Date },
    lastAdmittedAt: { type: Date },
    // Who let this person in: lets a retried request from the same device be recognised as the same entry.
    admitRequestId: { type: String },
    admitGate: { type: String },
    admitDeviceId: { type: String },
    admitOffline: { type: Boolean },
  },
  { collection: "registrations", timestamps: true }
);
RegistrationSchema.index({ createdAt: -1 });
export const Registration = model<RegistrationDoc>("Registration", RegistrationSchema);

const FreeLinkSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },
    label: { type: String, required: true, trim: true },
    zoneId: { type: String, required: true, index: true },
    maxSeats: { type: Number, default: 0, min: 0 }, // people; 0 = unlimited (zone capacity still applies)
    usedSeats: { type: Number, default: 0, min: 0 },
    registrations: { type: Number, default: 0, min: 0 },
    visits: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ["ACTIVE", "CLOSED"], default: "ACTIVE" },
    notes: { type: String, default: "" },
  },
  { collection: "free_links", timestamps: true }
);
export const FreeLink = model<FreeLinkDoc>("FreeLink", FreeLinkSchema);

const ScanLogSchema = new Schema(
  {
    passId: { type: String, default: "", index: true },
    result: { type: String, required: true }, // admitted | already_admitted | invalid | cancelled | not_found | lookup
    count: { type: Number, default: 0 },
    gate: { type: String, default: "" },
    deviceId: { type: String, default: "" },
    requestId: { type: String }, // idempotency key from the scanner device
    note: { type: String, default: "" },
  },
  { collection: "scan_logs", timestamps: true }
);
ScanLogSchema.index({ requestId: 1 }, { unique: true, sparse: true });
ScanLogSchema.index({ createdAt: -1 });
export const ScanLog = model<ScanLogDoc>("ScanLog", ScanLogSchema);

const CounterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } }, { collection: "counters" });
export const Counter = model<{ _id: string; seq: number }>("Counter", CounterSchema);

export async function nextSeq(name: string): Promise<number> {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
  return doc!.seq;
}
