// Pure calculations behind the Owner Home dashboard. No React, no Firebase.
//
// Input is what the app already loads per owned property: rooms and beds (with who holds each bed),
// the tenants, the rent charges and the payments. Every figure is derived from those records the same
// way the Property, Tenants and Rent Ledger screens derive it, so the numbers agree across screens.
import { occupancyPercent, summarizeRooms } from '@/features/properties/propertyDetailsModel';
import type { PropertyRoom, PropertyTenant } from '@/features/properties/propertyTypes';
import { addMonths, dueDatesBetween, nextDueMs, periodOf } from '@/features/rent/reminderModel';
import { buildLedger, chargeId, startOfDay, type LedgerRow, type RentCharge, type RentPayment } from '@/features/rent/rentModel';
import type { AttentionRow, OccupancySummary, RentAmount, UpcomingRow } from '@/features/dashboard/dashboardTypes';

/** One owned property with whatever has been loaded for it (`null` = not loaded or failed). */
export type PropertyData = {
  id: string;
  name: string;
  rooms: PropertyRoom[] | null;
  tenants: PropertyTenant[] | null;
  charges: RentCharge[] | null;
  payments: RentPayment[] | null;
  /** When the property was registered in HOSTELL. Rent is counted from this date, never before it. */
  trackingStartMs?: number | null;
};

const DAY_MS = 86_400_000;

type BilledTenant = PropertyTenant & { joinedAtMs: number; rentInr: number };

/** An active tenant the owner added, with a move-in date and a bed rent: the ones billed on a monthly cycle. */
const isBilled = (t: PropertyTenant): t is BilledTenant => t.status === 'active' && t.source === 'added' && t.joinedAtMs !== null && t.rentInr !== null;

/**
 * Whether a month of a tenant's cycle already has a record: a charge for it, or, for the first month, the
 * payment collected at move-in (older tenants have it on the next month's charge instead).
 */
function monthIsRecorded(p: PropertyData, t: BilledTenant, period: string): boolean {
  if ((p.charges ?? []).some((c) => c.tenantUid === t.tenantUid && c.period === period)) return true;
  return period === periodOf(t.joinedAtMs) && (p.payments ?? []).some((pay) => pay.id === `${t.tenantUid}_movein`);
}

const placementOf = (t: PropertyTenant) => (t.roomNumber ? `Room ${t.roomNumber} · ${t.bedLabel ?? 'Bed'}` : null);

/**
 * The next month of each billed tenant when it falls due within `days` (today counts) and nothing is
 * recorded for it yet: the bed's full rent, due today or coming up. Rent is paid in advance, so the first
 * month is due on the move-in day and each later one on the same day of its month.
 */
export function scheduledRows(p: PropertyData, nowMs: number, days = 7): { tenant: PropertyTenant; row: LedgerRow }[] {
  const from = startOfDay(nowMs);
  const to = from + days * DAY_MS;
  const out: { tenant: PropertyTenant; row: LedgerRow }[] = [];
  for (const t of p.tenants ?? []) {
    if (!isBilled(t)) continue;
    const dueMs = startOfDay(nextDueMs(t.joinedAtMs, nowMs));
    if (dueMs > to) continue;
    const period = periodOf(dueMs);
    if (monthIsRecorded(p, t, period)) continue;
    out.push({
      tenant: t,
      row: {
        charge: { id: chargeId(t.tenantUid, period), tenantUid: t.tenantUid, period, amountInr: t.rentInr, dueMs },
        tenantName: t.name,
        paidInr: 0,
        remainingInr: t.rentInr,
        status: dueMs === from ? 'due-today' : 'upcoming',
        daysOverdue: 0,
      },
    });
  }
  return out;
}

/** Limit to one property, or all of them when `propertyId` is null. */
export const scopeProperties = (all: readonly PropertyData[], propertyId: string | null): PropertyData[] =>
  propertyId === null ? [...all] : all.filter((p) => p.id === propertyId);

/** Bed totals across the scope, or null while any property's rooms are not loaded. */
export function computeOccupancy(list: readonly PropertyData[]): OccupancySummary | null {
  if (list.some((p) => p.rooms === null)) return null;
  let totalBeds = 0;
  let occupiedBeds = 0;
  let vacantBeds = 0;
  for (const p of list) {
    const t = summarizeRooms(p.rooms ?? []);
    totalBeds += t.totalBeds;
    occupiedBeds += t.occupiedBeds;
    vacantBeds += t.availableBeds;
  }
  return { totalBeds, occupiedBeds, vacantBeds, occupancyPercentage: occupancyPercent(occupiedBeds, totalBeds) ?? 0 };
}

export type DashboardRow = { propertyId: string; propertyName: string; row: LedgerRow; placement: string | null };

/** Rent rows for every charge in the scope, or null while any property's rent data is not loaded. */
export function rentRows(list: readonly PropertyData[], nowMs: number): DashboardRow[] | null {
  if (list.some((p) => p.charges === null || p.payments === null)) return null;
  const out: DashboardRow[] = [];
  for (const p of list) {
    const people = p.tenants ?? [];
    const names = new Map(people.map((t) => [t.tenantUid, t.name]));
    const place = new Map(people.map((t) => [t.tenantUid, t.roomNumber ? `Room ${t.roomNumber} · ${t.bedLabel ?? 'Bed'}` : null]));
    for (const row of buildLedger(p.charges ?? [], p.payments ?? [], names, nowMs)) {
      out.push({ propertyId: p.id, propertyName: p.name, row, placement: place.get(row.charge.tenantUid) ?? null });
    }
  }
  return out;
}

const distinctTenants = (rows: readonly DashboardRow[]) => new Set(rows.map((r) => `${r.propertyId}:${r.row.charge.tenantUid}`)).size;

/** What is still owed across all unpaid charges, and how many distinct tenants owe it. */
export function outstandingRent(rows: readonly DashboardRow[]): RentAmount {
  const owing = rows.filter((r) => r.row.remainingInr > 0);
  return { amountInr: owing.reduce((s, r) => s + r.row.remainingInr, 0), tenantCount: distinctTenants(owing) };
}

/**
 * Who owes rent in the next 7 days, soonest due first: unpaid recorded charges due in the window, plus
 * the coming month of each active tenant the owner added (their bed's rent, due on their billing day)
 * when no charge for that month has been recorded yet. This is the same due date the Remind button uses.
 */
export function dueSoonRows(list: readonly PropertyData[], rows: readonly DashboardRow[], nowMs: number, days = 7): UpcomingRow[] {
  const from = startOfDay(nowMs);
  const to = from + days * DAY_MS;
  const out: UpcomingRow[] = rows
    .filter((r) => {
      const d = startOfDay(r.row.charge.dueMs);
      return r.row.remainingInr > 0 && d >= from && d <= to;
    })
    .map(
      (r): UpcomingRow => ({
        key: `${r.propertyId}:${r.row.charge.id}`,
        propertyId: r.propertyId,
        propertyName: r.propertyName,
        tenantUid: r.row.charge.tenantUid,
        name: r.row.tenantName,
        placement: r.placement,
        remainingInr: r.row.remainingInr,
        dueMs: startOfDay(r.row.charge.dueMs),
        period: r.row.charge.period,
      }),
    );

  for (const p of list) {
    for (const { tenant: t, row } of scheduledRows(p, nowMs, days)) {
      out.push({
        key: `${p.id}:${t.tenantUid}:${row.charge.period}-scheduled`,
        propertyId: p.id,
        propertyName: p.name,
        tenantUid: t.tenantUid,
        name: t.name,
        placement: placementOf(t),
        remainingInr: row.remainingInr,
        dueMs: row.charge.dueMs,
        period: row.charge.period,
      });
    }
  }
  return out.sort((a, b) => a.dueMs - b.dueMs || a.name.localeCompare(b.name));
}

/** The total owed across rows, and how many distinct tenants owe it. */
export const summarizeDueSoon = (rows: readonly Pick<UpcomingRow, 'propertyId' | 'tenantUid' | 'remainingInr'>[]): RentAmount => ({
  amountInr: rows.reduce((s, r) => s + r.remainingInr, 0),
  tenantCount: new Set(rows.map((r) => `${r.propertyId}:${r.tenantUid}`)).size,
});

/** Unpaid balance of charges due from today through the next 7 days (overdue ones are not included). */
export function dueWithinDays(rows: readonly DashboardRow[], nowMs: number, days = 7): RentAmount {
  const from = startOfDay(nowMs);
  const to = from + days * DAY_MS;
  const due = rows.filter((r) => {
    const d = startOfDay(r.row.charge.dueMs);
    return r.row.remainingInr > 0 && d >= from && d <= to;
  });
  return { amountInr: due.reduce((s, r) => s + r.row.remainingInr, 0), tenantCount: distinctTenants(due) };
}

/** Money actually recorded as paid on a date within the calendar month of `nowMs`. */
export function collectedThisMonth(list: readonly PropertyData[], nowMs: number): number | null {
  if (list.some((p) => p.payments === null)) return null;
  const now = new Date(nowMs);
  const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  let sum = 0;
  for (const p of list) for (const pay of p.payments ?? []) if (pay.paidMs >= from && pay.paidMs < to) sum += pay.amountInr;
  return sum;
}

/**
 * Rent that fell due but was never recorded as a charge: one overdue row per missed month for each
 * active tenant the owner added, the move-in month included when rent was not collected at move-in.
 * Months more than a month before the property was registered in HOSTELL are not counted, because the
 * owner was not tracking rent then. The balance is the bed's full rent; recording a payment creates the
 * charge first.
 */
export function missedMonthRows(p: PropertyData, nowMs: number): { tenant: PropertyTenant; row: LedgerRow }[] {
  const tracking = p.trackingStartMs ?? null;
  if (tracking === null) return [];
  // Rent is paid in advance, so the month in progress when the property was registered counts too.
  const from = addMonths(startOfDay(tracking), -1);
  const today = startOfDay(nowMs);
  const out: { tenant: PropertyTenant; row: LedgerRow }[] = [];
  for (const t of p.tenants ?? []) {
    if (!isBilled(t)) continue;
    for (const dueMs of dueDatesBetween(t.joinedAtMs, from, today - 1)) {
      const period = periodOf(dueMs);
      if (monthIsRecorded(p, t, period)) continue;
      out.push({
        tenant: t,
        row: {
          charge: { id: chargeId(t.tenantUid, period), tenantUid: t.tenantUid, period, amountInr: t.rentInr, dueMs },
          tenantName: t.name,
          paidInr: 0,
          remainingInr: t.rentInr,
          status: 'overdue',
          daysOverdue: Math.round((today - dueMs) / DAY_MS),
        },
      });
    }
  }
  return out;
}

/** The date rent is counted from for the properties in scope (the earliest), or null when unknown. */
export function trackingNote(list: readonly PropertyData[]): { sinceMs: number; propertyCount: number } | null {
  const starts = list.map((p) => p.trackingStartMs).filter((v): v is number => typeof v === 'number');
  return starts.length > 0 ? { sinceMs: startOfDay(Math.min(...starts)), propertyCount: list.length } : null;
}

/**
 * What needs the owner's eye: overdue balances (longest first), then due today, then rent coming due in
 * the next 7 days (soonest first). A charge that is due today and part-paid still counts as due today.
 */
export function attentionRows(list: readonly PropertyData[], rows: readonly DashboardRow[], nowMs: number): AttentionRow[] {
  const today = startOfDay(nowMs);
  const dueToday = (r: DashboardRow) => startOfDay(r.row.charge.dueMs) === today;
  const urgent = rows
    .filter((r) => r.row.remainingInr > 0 && (r.row.status === 'overdue' || dueToday(r)))
    .map(
      (r): AttentionRow => ({
        key: `${r.propertyId}:${r.row.charge.id}`,
        propertyId: r.propertyId,
        propertyName: r.propertyName,
        tenantUid: r.row.charge.tenantUid,
        chargeId: r.row.charge.id,
        name: r.row.tenantName,
        placement: r.placement,
        remainingInr: r.row.remainingInr,
        status: r.row.status === 'overdue' ? 'overdue' : 'due-today',
        daysOverdue: r.row.daysOverdue,
        dueMs: startOfDay(r.row.charge.dueMs),
        period: r.row.charge.period,
      }),
    )
    .concat(
      list.flatMap((p) =>
        missedMonthRows(p, nowMs).map(
          ({ tenant, row }): AttentionRow => ({
            key: `${p.id}:${tenant.tenantUid}:${row.charge.period}-scheduled`,
            propertyId: p.id,
            propertyName: p.name,
            tenantUid: tenant.tenantUid,
            chargeId: null,
            name: tenant.name,
            placement: tenant.roomNumber ? `Room ${tenant.roomNumber} · ${tenant.bedLabel ?? 'Bed'}` : null,
            remainingInr: row.remainingInr,
            status: 'overdue',
            daysOverdue: row.daysOverdue,
            dueMs: startOfDay(row.charge.dueMs),
            period: row.charge.period,
          }),
        ),
      ),
    )
    .sort((a, b) => (a.status === b.status ? b.daysOverdue - a.daysOverdue || a.name.localeCompare(b.name) : a.status === 'overdue' ? -1 : 1));

  const seen = new Set(urgent.map((r) => r.key));
  const soon = dueSoonRows(list, rows, nowMs)
    .filter((u) => !seen.has(u.key))
    .map(
      (u): AttentionRow => ({
        key: u.key,
        propertyId: u.propertyId,
        propertyName: u.propertyName,
        tenantUid: u.tenantUid,
        chargeId: u.key.endsWith('-scheduled') ? null : u.key.slice(u.propertyId.length + 1),
        name: u.name,
        placement: u.placement,
        remainingInr: u.remainingInr,
        status: 'due-soon',
        daysOverdue: 0,
        dueMs: u.dueMs,
        period: u.period,
      }),
    );
  return [...urgent, ...soon];
}

export type AttentionFilter = 'all' | 'overdue' | 'due-today' | 'due-soon';

export const filterAttention = (rows: readonly AttentionRow[], filter: AttentionFilter): AttentionRow[] =>
  filter === 'all' ? [...rows] : rows.filter((r) => r.status === filter);

/** Properties with an unpaid balance, with how much each owes (for choosing where to record a payment). */
export function propertiesOwing(rows: readonly DashboardRow[]): { propertyId: string; propertyName: string; amountInr: number }[] {
  const by = new Map<string, { propertyId: string; propertyName: string; amountInr: number }>();
  for (const r of rows) {
    if (r.row.remainingInr <= 0) continue;
    const cur = by.get(r.propertyId) ?? { propertyId: r.propertyId, propertyName: r.propertyName, amountInr: 0 };
    cur.amountInr += r.row.remainingInr;
    by.set(r.propertyId, cur);
  }
  return [...by.values()].sort((a, b) => b.amountInr - a.amountInr);
}

export function greeting(nowMs: number): string {
  const h = new Date(nowMs).getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
