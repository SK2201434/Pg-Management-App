import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppButton } from '@/components/app-button';
import { BrandColors } from '@/constants/theme';
import { filterAttention, type AttentionFilter } from '@/features/dashboard/dashboardModel';
import { formatRupees, pluralize } from '@/features/dashboard/dashboardFormat';
import type { OwnerStayRequest } from '@/features/stayRequests/stayRequestsModel';
import type { AttentionRow, Metric, RentAmount } from '@/features/dashboard/dashboardTypes';
import { MetricBoundary } from '@/features/dashboard/MetricBoundary';
import { initials } from '@/features/properties/tenantsModel';
import { formatDate, formatPeriod, startOfDay } from '@/features/rent/rentModel';
import { StatusBadge } from '@/features/rent/rentUi';
import type { PhoneMatch } from '@/features/phoneMatch/phoneMatchModel';

function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type OutstandingProps = {
  metric: Metric<RentAmount>;
  hasCharges: boolean;
  /** The date rent is counted from, so the owner knows earlier dues are not included. */
  trackingNote?: { sinceMs: number; propertyCount: number } | null;
  /** Opens the payment flow; absent when there is nothing to record against. */
  onRecordPayment?: () => void;
};

// The main money card: what is still owed, how many tenants owe it, and the way to record a payment.
export function OutstandingRentCard({ metric, hasCharges, trackingNote, onRecordPayment }: OutstandingProps) {
  return (
    <Card style={styles.hero}>
      <View style={styles.spread}>
        <View style={[styles.titleRow, styles.heroTitle]}>
          <View style={styles.redDot} />
          <Text style={styles.eyebrow}>Total outstanding rent</Text>
          <Text style={styles.eyebrowHint}>(overdue + due within 7 days)</Text>
        </View>
        <View style={styles.walletIcon}>
          <MaterialIcons name="account-balance-wallet" size={20} color={BrandColors.textPrimary} />
        </View>
      </View>
      <MetricBoundary metric={metric} skeletonHeight={40}>
        {(r) => (
          <>
            <Text style={styles.heroValue}>{formatRupees(r.amountInr)}</Text>
            {r.tenantCount > 0 ? (
              <View style={styles.warn}>
                <MaterialIcons name="warning" size={14} color={BrandColors.error} />
                <Text style={styles.warnText}>{pluralize(r.tenantCount, 'tenant')} overdue or due within 7 days</Text>
              </View>
            ) : (
              <Text style={styles.sub}>{hasCharges ? 'Nothing overdue or due in the next 7 days' : 'No rent charges have been added yet'}</Text>
            )}
          </>
        )}
      </MetricBoundary>
      {trackingNote ? (
        <View style={styles.trackingRow}>
          <MaterialIcons name="info-outline" size={14} color={BrandColors.textSecondary} />
          <Text style={styles.trackingText}>
            {trackingNote.propertyCount > 1
              ? `Rent is counted from the day each property was added to HOSTELL (earliest ${formatDate(trackingNote.sinceMs)}). Earlier dues are not included.`
              : `Rent is counted from ${formatDate(trackingNote.sinceMs)}, the day this property was added to HOSTELL. Earlier dues are not included.`}
          </Text>
        </View>
      ) : null}
      <AppButton
        icon="add-circle-outline"
        label="Record Payment"
        onPress={onRecordPayment ?? (() => undefined)}
        disabled={!onRecordPayment}
        accessibilityLabel={onRecordPayment ? 'Record payment' : 'Record payment (nothing to collect)'}
      />
    </Card>
  );
}

export function CollectedCard({ metric, monthLabel, style }: { metric: Metric<{ amountInr: number }>; monthLabel: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={style}>
      <View style={styles.spread}>
        <Text style={styles.eyebrow}>Collected ({monthLabel})</Text>
        <MaterialIcons name="check-circle" size={18} color={BrandColors.accent} />
      </View>
      <MetricBoundary metric={metric} skeletonHeight={30}>
        {(c) => <Text style={styles.value}>{formatRupees(c.amountInr)}</Text>}
      </MetricBoundary>
    </Card>
  );
}

export function DueSoonCard({ metric, style }: { metric: Metric<RentAmount>; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={style}>
      <View style={styles.spread}>
        <Text style={styles.eyebrow}>Due in 7 days</Text>
        <MaterialIcons name="schedule" size={18} color={BrandColors.textSecondary} />
      </View>
      <MetricBoundary metric={metric} skeletonHeight={30}>
        {(r) =>
          r.tenantCount === 0 ? (
            <Text style={styles.sub}>Nothing due</Text>
          ) : (
            <>
              <Text style={styles.value}>{formatRupees(r.amountInr)}</Text>
              <View style={styles.titleRow}>
                <MaterialIcons name="group" size={14} color={BrandColors.textSecondary} />
                <Text style={styles.small}>{pluralize(r.tenantCount, 'upcoming tenant')}</Text>
              </View>
            </>
          )
        }
      </MetricBoundary>
    </Card>
  );
}

type AttentionProps = {
  metric: Metric<AttentionRow[]>;
  nowMs: number;
  onRecord: (row: AttentionRow) => void;
  onRemind: (row: AttentionRow) => void;
  /** Pending requests from people who want to stay; they wait for the owner's decision, so they sit here too. */
  stayRequests: readonly OwnerStayRequest[];
  onOpenStayRequests: () => void;
  onOpenTenant: (row: AttentionRow) => void;
  /** Tenants who said the phone number the owner entered is not theirs. They stay here until the owner resolves them. */
  verifyTenants: readonly PhoneMatch[];
  onOpenVerify: (match: PhoneMatch) => void;
  /** Registered tenants whose phone number matches a resident the owner added; the owner has to confirm them. */
  confirmTenants: readonly PhoneMatch[];
  onOpenConfirm: () => void;
};

const VISIBLE = 6;

const FILTERS: { key: AttentionFilter; label: string }[] = [
  { key: 'all', label: 'All Urgent' },
  { key: 'overdue', label: 'Overdue Only' },
  { key: 'due-today', label: 'Due Today' },
  { key: 'due-soon', label: 'Due in 7 Days' },
];

// Overdue, due-today and soon-due (next 7 days) balances. Reminders and payment verification do not exist in the app, so the
// only action is Record (the existing payment flow); tapping a row opens the tenant.
export function NeedsAttention({ metric, nowMs, onRecord, onRemind, stayRequests, onOpenStayRequests, onOpenTenant, verifyTenants, onOpenVerify, confirmTenants, onOpenConfirm }: AttentionProps) {
  const [filter, setFilter] = useState<AttentionFilter>('all');
  const count = metric.status === 'ready' ? metric.value.length + stayRequests.length + verifyTenants.length + confirmTenants.length : null;
  return (
    <View style={styles.section}>
      <View style={styles.titleRow}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Needs Attention
        </Text>
        {count !== null && count > 0 ? (
          <View style={styles.countBadge}>
            <Text style={styles.countText}>{count}</Text>
          </View>
        ) : null}
      </View>
      {verifyTenants.length > 0 ? (
        <View style={styles.list}>
          {verifyTenants.map((m, i) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={`${m.tenantName} says the phone number for ${m.residentName} is not theirs. Verify details`}
              onPress={() => onOpenVerify(m)}
              style={[styles.row, styles.rowTop, i > 0 && styles.rowDivider]}>
              <View style={styles.avatar}>
                <MaterialIcons name="report-problem" size={20} color={BrandColors.error} />
              </View>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.rowName}>
                  {m.residentName}
                </Text>
                <Text numberOfLines={2} style={styles.small}>
                  {m.tenantName} says this phone number is not theirs · {m.propertyName}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.soonLabel}>Verify details</Text>
                <View style={styles.remind}>
                  <Text style={styles.remindText}>Open</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {confirmTenants.length > 0 ? (
        <View style={styles.list}>
          {confirmTenants.map((m, i) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={`${m.residentName} created an account as ${m.tenantName}. Confirm tenant`}
              onPress={onOpenConfirm}
              style={[styles.row, styles.rowTop, i > 0 && styles.rowDivider]}>
              <View style={styles.avatar}>
                <MaterialIcons name="how-to-reg" size={20} color={BrandColors.accent} />
              </View>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.rowName}>
                  {m.residentName}
                </Text>
                <Text numberOfLines={2} style={styles.small}>
                  Joined HOSTELL as {m.tenantName} · {m.propertyName}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.soonLabel}>Confirm tenant</Text>
                <View style={styles.remind}>
                  <Text style={styles.remindText}>Review</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      {stayRequests.length > 0 ? (
        <View style={styles.list}>
          {stayRequests.map((r, i) => (
            <Pressable
              key={`${r.propertyId}_${r.tenantUid}`}
              accessibilityRole="button"
              accessibilityLabel={`${r.tenantName} wants to stay at ${r.propertyName}. Review request`}
              onPress={onOpenStayRequests}
              style={[styles.row, styles.rowTop, i > 0 && styles.rowDivider]}>
              <View style={styles.avatar}>
                <MaterialIcons name="person-add" size={20} color={BrandColors.accent} />
              </View>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.rowName}>
                  {r.tenantName}
                </Text>
                <Text numberOfLines={1} style={styles.small}>
                  Wants to stay at {r.propertyName}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.soonLabel}>Stay request</Text>
                <View style={styles.remind}>
                  <Text style={styles.remindText}>Review</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      <MetricBoundary metric={metric} skeletonHeight={60}>
        {(rows) => {
          if (rows.length === 0 && (stayRequests.length > 0 || verifyTenants.length > 0 || confirmTenants.length > 0)) return null;
          if (rows.length === 0) {
            return (
              <Card>
                <Text style={styles.sub}>No overdue, due-today or upcoming payments.</Text>
              </Card>
            );
          }
          const shown = filterAttention(rows, filter);
          return (
            <>
              <View style={styles.chips} accessibilityRole="tablist">
                {FILTERS.map((f) => {
                  const n = filterAttention(rows, f.key).length;
                  const selected = filter === f.key;
                  return (
                    <Pressable key={f.key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => setFilter(f.key)} style={[styles.chip, selected && styles.chipOn]}>
                      <Text style={[styles.chipText, selected && styles.chipTextOn]}>
                        {f.label} ({n})
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.list}>
                {shown.slice(0, VISIBLE).map((row, i) => (
                  <View key={row.key} style={[styles.row, i > 0 && styles.rowDivider]}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${row.name}, ${formatRupees(row.remainingInr)}. Open tenant`} onPress={() => onOpenTenant(row)} style={styles.rowTop}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{initials(row.name)}</Text>
                      </View>
                      <View style={styles.flex}>
                        <Text numberOfLines={1} style={styles.rowName}>
                          {row.name}
                        </Text>
                        <Text numberOfLines={1} style={styles.small}>
                          {[row.placement, row.propertyName].filter(Boolean).join(' • ')}
                        </Text>
                      </View>
                      <View style={styles.rowRight}>
                        <Text style={styles.rowAmount}>{formatRupees(row.remainingInr)}</Text>
                        {row.status === 'overdue' ? (
                          <StatusBadge status="overdue" daysOverdue={row.daysOverdue} />
                        ) : row.status === 'due-today' ? (
                          <StatusBadge status="due-today" daysOverdue={0} />
                        ) : (
                          <Text style={styles.soonLabel}>{dueLabel(row.dueMs, nowMs)}</Text>
                        )}
                        <Pressable accessibilityRole="button" accessibilityLabel={`Remind ${row.name}`} onPress={() => onRemind(row)} hitSlop={6} style={({ pressed }) => [styles.remind, pressed && styles.remindPressed]}>
                          <MaterialIcons name="notifications-active" size={12} color={BrandColors.accent} />
                          <Text style={styles.remindText}>Remind</Text>
                        </Pressable>
                      </View>
                    </Pressable>
                    <View style={styles.rowFooter}>
                      <Text style={styles.small}>{formatPeriod(row.period)} rent</Text>
                      {row.chargeId !== null ? <AppButton variant="secondary" size="sm" label="Record" onPress={() => onRecord(row)} accessibilityLabel={`Record payment for ${row.name}`} /> : null}
                    </View>
                  </View>
                ))}
                {shown.length === 0 ? <Text style={[styles.sub, styles.pad]}>Nothing in this filter.</Text> : null}
                {shown.length > VISIBLE ? <Text style={[styles.small, styles.pad]}>+{shown.length - VISIBLE} more. See them in each property’s Rent Ledger.</Text> : null}
              </View>
            </>
          );
        }}
      </MetricBoundary>
    </View>
  );
}

const dueLabel = (dueMs: number, nowMs: number): string => {
  const days = Math.round((dueMs - startOfDay(nowMs)) / 86_400_000);
  return days <= 0 ? 'Due today' : days === 1 ? 'Due tomorrow' : `Due in ${days} days`;
};

const styles = StyleSheet.create({
  trackingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  trackingText: { flex: 1, fontSize: 12, lineHeight: 17, color: BrandColors.textSecondary },
  remind: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: BrandColors.accent },
  remindPressed: { opacity: 0.7 },
  remindText: { fontSize: 11, fontWeight: '800', color: BrandColors.accent },
  soonLabel: { fontSize: 11, fontWeight: '700', color: '#9E7231' },
  flex: { flex: 1, minWidth: 0 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 18,
    backgroundColor: BrandColors.surface,
    borderWidth: 1,
    borderColor: BrandColors.border,
    shadowColor: BrandColors.textPrimary,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  hero: { gap: 12 },
  eyebrow: { flexShrink: 1, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: BrandColors.textSecondary },
  heroTitle: { flex: 1, flexWrap: 'wrap', minWidth: 0 },
  eyebrowHint: { flexShrink: 1, fontSize: 10, fontWeight: '600', color: BrandColors.textSecondary },
  redDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BrandColors.error },
  walletIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: BrandColors.canvas },
  heroValue: { fontSize: 34, fontWeight: '800', color: BrandColors.textPrimary },
  warn: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: BrandColors.errorTint },
  warnText: { fontSize: 12, fontWeight: '700', color: BrandColors.error },
  value: { fontSize: 22, fontWeight: '800', color: BrandColors.textPrimary },
  sub: { fontSize: 14, color: BrandColors.textSecondary },
  small: { fontSize: 11, color: BrandColors.textSecondary },
  pad: { padding: 14 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: BrandColors.textPrimary },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: BrandColors.errorTint },
  countText: { fontSize: 11, fontWeight: '800', color: BrandColors.error },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#E8EEEC' },
  chipOn: { backgroundColor: BrandColors.textPrimary },
  chipText: { fontSize: 12, fontWeight: '700', color: BrandColors.textSecondary },
  chipTextOn: { color: BrandColors.surface },
  list: { borderRadius: 18, backgroundColor: BrandColors.surface, borderWidth: 1, borderColor: BrandColors.border, overflow: 'hidden' },
  row: { padding: 14, gap: 10 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: BrandColors.border },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F0EE' },
  avatarText: { fontSize: 14, fontWeight: '800', color: BrandColors.textPrimary },
  rowName: { fontSize: 15, fontWeight: '800', color: BrandColors.textPrimary },
  rowRight: { alignItems: 'flex-end', gap: 4, maxWidth: 130 },
  rowAmount: { fontSize: 15, fontWeight: '800', color: BrandColors.textPrimary },
  rowFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
