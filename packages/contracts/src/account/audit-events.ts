import * as z from "zod";
import { hasNoNulByte, NO_NUL_MESSAGE } from "../ids.js";
import { SecurityEventMetadataSchema } from "./security-events.js";

export const AUDIT_ACTOR_TYPES = ["user", "bot", "system"] as const;
export const AuditActorTypeSchema = z.enum(AUDIT_ACTOR_TYPES);

export const AUDIT_OUTCOMES = ["success", "failure", "denied"] as const;
export const AuditOutcomeSchema = z.enum(AUDIT_OUTCOMES);
export type AuditOutcome = z.infer<typeof AuditOutcomeSchema>;

/** Small, flat, and content-free, like security event metadata. */
export const AuditEventMetadataSchema = SecurityEventMetadataSchema;
export type AuditEventMetadata = z.infer<typeof AuditEventMetadataSchema>;

export const AuditEventSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  organizationId: z.string(),
  spaceId: z.string().nullable(),
  spaceName: z.string().nullable(),
  actorType: AuditActorTypeSchema,
  actorId: z.string().nullable(),
  actorLabel: z.string().nullable(),
  /** A stable dotted name such as `tool.call` or `credential.deleted`. */
  action: z.string(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  targetLabel: z.string().nullable(),
  outcome: AuditOutcomeSchema,
  runId: z.string().nullable(),
  threadId: z.string().nullable(),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  metadata: AuditEventMetadataSchema,
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

/** Postgres stores no NUL byte in text, so a filter or cursor holding one can match no event. */
const FilterText = z.string().max(128).refine(hasNoNulByte, NO_NUL_MESSAGE);

export const AuditEventFilterSchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  spaceId: FilterText.optional(),
  actorId: FilterText.optional(),
  action: FilterText.optional(),
});
export type AuditEventFilter = z.infer<typeof AuditEventFilterSchema>;

export const AuditEventListInputSchema = AuditEventFilterSchema.extend({
  /** The id of the last event on the previous page; the next page starts just after it. */
  cursor: FilterText.optional(),
  limit: z.number().int().min(1).max(500).default(100),
});
export type AuditEventListInput = z.infer<typeof AuditEventListInputSchema>;

export const AuditEventPageSchema = z.object({
  events: z.array(AuditEventSchema),
  nextCursor: z.string().nullable(),
});
export type AuditEventPage = z.infer<typeof AuditEventPageSchema>;

// PaiBot: receipts in the activity log. Everything below is ours.

/** The most event ids one lookup may carry: a page of the log, at most. */
export const AUDIT_RECEIPT_LOOKUP_MAX = 500;

export const AUDIT_RECEIPT_STATES = [
  "valid",
  "broken",
  "empty",
  "not_configured",
  "unreachable",
] as const;

/** What the receipt chain is doing, as the log page shows it. */
export const AuditReceiptStatusSchema = z.object({
  /** `not_configured`: no receipt service is set up. `unreachable`: set up, but it did not answer. */
  state: z.enum(AUDIT_RECEIPT_STATES),
  /** Receipts the last check read, the start receipt included. */
  receiptCount: z.number().int().nonnegative().nullable(),
  checkedAt: z.string().nullable(),
  /** Only when `broken`: the kind of the first problem and the receipt it was found at, if any. */
  problem: z
    .object({ kind: z.string().max(64), receipt: z.number().int().positive().nullable() })
    .nullable(),
  /** Whether the reader may export the whole chain: the operator only. */
  canExport: z.boolean(),
});
export type AuditReceiptStatus = z.infer<typeof AuditReceiptStatusSchema>;

export const AuditReceiptedInputSchema = z.strictObject({
  eventIds: z.array(FilterText.min(1)).max(AUDIT_RECEIPT_LOOKUP_MAX),
});
export type AuditReceiptedInput = z.infer<typeof AuditReceiptedInputSchema>;

/** Which of the asked events have a receipt. Empty when receipts are off or unreachable. */
export const AuditReceiptedSchema = z.object({ receiptedIds: z.array(z.string()) });
export type AuditReceipted = z.infer<typeof AuditReceiptedSchema>;
