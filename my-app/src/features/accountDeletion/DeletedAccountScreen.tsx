import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AccountRoles, type AccountRole } from '@/constants/account';
import { BrandColors } from '@/constants/theme';
import { restoreAccount } from '@/features/accountDeletion/accountDeletionService';
import { formatDeletedOn } from '@/features/accountDeletion/deletionModel';
import { fetchAccountHistory, type AccountHistory } from '@/features/accountDeletion/historyService';
import { SignOutButton } from '@/features/auth/SignOutButton';

const date = (ms: number | null) => (ms === null ? null : new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }));

// Shown instead of the app when a signed-in account was deleted. The account can be restored, or its
// history looked at (read-only) first.
export function DeletedAccountScreen({ uid, role, deletedMs, onRestored }: { uid: string; role: AccountRole; deletedMs: number | null; onRestored: () => void }) {
  const queryClient = useQueryClient();
  const [showHistory, setShowHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = formatDeletedOn(deletedMs);

  const restore = async () => {
    setBusy(true);
    setError(null);
    try {
      await restoreAccount(uid, role);
      // Anything read while deleted is stale now.
      await queryClient.invalidateQueries();
      onRestored();
    } catch {
      setError('We couldn’t restore your account. Check your connection and try again.');
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Your account was deleted</Text>
      <Text style={styles.body}>
        {on ? `You deleted this account on ${on}. ` : ''}
        Your data is still here. Restore the account to carry on where you left off
        {role === AccountRoles.Owner ? ', and your properties come back online.' : '.'}
      </Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <AppButton label="Restore account" icon="restore" loading={busy} onPress={restore} />
      <AppButton variant="secondary" label={showHistory ? 'Hide my history' : 'View my history'} disabled={busy} onPress={() => setShowHistory((v) => !v)} />
      {showHistory ? <History uid={uid} role={role} /> : null}
      <SignOutButton />
    </ScrollView>
  );
}

function History({ uid, role }: { uid: string; role: AccountRole }) {
  const q = useQuery<AccountHistory>({ queryKey: ['deletedAccountHistory', uid], queryFn: () => fetchAccountHistory(uid, role), retry: false });
  if (q.isPending) return <ActivityIndicator color={BrandColors.accent} />;
  if (q.isError) return <Text style={styles.error}>We couldn’t load your history. Try again later.</Text>;
  const h = q.data;
  if (h.role === 'owner') {
    if (h.properties.length === 0) return <Text style={styles.body}>No properties on this account.</Text>;
    return (
      <View style={styles.list}>
        {h.properties.map((p) => (
          <View key={p.id} style={styles.card}>
            <Text style={styles.cardTitle}>{p.name}</Text>
            {p.location ? <Text style={styles.body}>{p.location}</Text> : null}
            <Text style={styles.meta}>{p.residents.length} {p.residents.length === 1 ? 'resident' : 'residents'} on record</Text>
            {p.residents.map((r, i) => (
              <Text key={`${r.name}-${i}`} style={styles.body}>
                {r.name}{r.room ? ` · ${r.room}` : ''}{date(r.moveInMs) ? ` · since ${date(r.moveInMs)}` : ''}
              </Text>
            ))}
          </View>
        ))}
      </View>
    );
  }
  if (h.stays.length === 0) return <Text style={styles.body}>No stays on this account.</Text>;
  return (
    <View style={styles.list}>
      {h.stays.map((s) => (
        <View key={s.propertyId} style={styles.card}>
          <Text style={styles.cardTitle}>{s.propertyName}</Text>
          {s.location ? <Text style={styles.body}>{s.location}</Text> : null}
          <Text style={styles.meta}>
            {date(s.checkInMs ?? s.joinedMs) ? `From ${date(s.checkInMs ?? s.joinedMs)}` : 'Start date not recorded'}
            {date(s.checkOutMs) ? ` · until ${date(s.checkOutMs)}` : ''}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.canvas },
  content: { padding: 24, gap: 14, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: BrandColors.textPrimary },
  body: { fontSize: 14, lineHeight: 21, color: BrandColors.textSecondary },
  error: { fontSize: 13, fontWeight: '600', color: BrandColors.error },
  list: { gap: 10 },
  card: { gap: 4, padding: 14, borderRadius: 14, backgroundColor: BrandColors.surface, borderWidth: 1, borderColor: BrandColors.border },
  cardTitle: { fontSize: 15, fontWeight: '800', color: BrandColors.textPrimary },
  meta: { fontSize: 12, fontWeight: '600', color: BrandColors.textSecondary },
});
