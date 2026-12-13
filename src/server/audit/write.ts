import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { getDatabase } from '@/server/database/client';

export type AuditActor = { id: string; email: string; name: string };
export type AuditInput = {
  actor?: AuditActor;
  action: string;
  targetId?: string;
  targetName?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  details?: Prisma.InputJsonValue;
  deduplicationKey?: string;
  /** When the event happened, if it is recorded later. Defaults to now. */
  occurredAt?: Date;
};

export function auditData({ actor, occurredAt, ...event }: AuditInput) {
  return {
    ...event,
    actorId: actor?.id,
    actorEmail: actor?.email,
    actorName: actor?.name,
    ...(occurredAt ? { createdAt: occurredAt } : {}),
  };
}

export async function writeAudit(event: AuditInput) {
  await getDatabase().auditEvent.createMany({ data: [auditData(event)], skipDuplicates: true });
}
