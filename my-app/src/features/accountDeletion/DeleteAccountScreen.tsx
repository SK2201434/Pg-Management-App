import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppButton } from '@/components/app-button';
import { AccountRoles } from '@/constants/account';
import { BrandColors } from '@/constants/theme';
import { getFirebaseAuth } from '@/config/firebase';
import { deleteAccount, getReauthMethod, reauthenticate } from '@/features/accountDeletion/accountDeletionService';
import {
  acknowledgements,
  consequences,
  DELETE_CONFIRM_WORD,
  DELETION_REASONS,
  isDeleteWordTyped,
  type DeletionStep,
} from '@/features/accountDeletion/deletionModel';
import { selectOwner } from '@/features/auth/ownerAuthSelectors';
import { logoutOwnerThunk } from '@/features/auth/ownerAuthSlice';
import { normalizeFirebaseAuthError } from '@/features/auth/firebaseAuthError';
import { useVerifiedRole } from '@/features/auth/useUserProfile';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

const STEP_NUMBER: Record<DeletionStep, number> = { review: 1, acknowledge: 2, confirm: 3 };

// Three deliberate steps: (1) read what happens, (2) tick that you understand and optionally say why,
// (3) type DELETE and prove it is you. Backing out at any point changes nothing.
export function DeleteAccountScreen() {
  const role = useVerifiedRole();
  const uid = useAppSelector(selectOwner)?.uid;
  const dispatch = useAppDispatch();
  const [step, setStep] = useState<DeletionStep>('review');
  const [ticked, setTicked] = useState<readonly boolean[]>([]);
  const [reason, setReason] = useState<string | null>(null);
  const [word, setWord] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (role === null || uid === undefined) return <ActivityIndicator style={styles.loading} color={BrandColors.accent} />;

  const method = getReauthMethod(getFirebaseAuth().currentUser);
  const acks = acknowledgements(role);
  const allTicked = acks.every((_, i) => ticked[i] === true);
  const canDelete = isDeleteWordTyped(word) && (method !== 'password' || password.length > 0) && method !== null && !busy;

  const submit = async () => {
    if (!canDelete || method === null) return;
    setBusy(true);
    setError(null);
    try {
      const proof = await reauthenticate(method, password);
      if (proof.status === 'cancelled') {
        setBusy(false);
        return;
      }
      await deleteAccount(uid, role);
      // Signing out is what ends the session; the next sign-in shows "Account deleted" with Restore.
      await dispatch(logoutOwnerThunk()).unwrap().catch(() => {});
    } catch (e) {
      const code = (e as { code?: unknown } | null)?.code;
      setError(
        typeof code === 'string' && code.startsWith('auth/')
          ? normalizeFirebaseAuthError(e).message
          : 'We couldn’t delete your account. Check your connection and try again. Nothing was changed.',
      );
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Delete account' }} />
      <Text style={styles.stepLabel}>Step {STEP_NUMBER[step]} of 3</Text>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${(STEP_NUMBER[step] / 3) * 100}%` }]} />
      </View>

      {step === 'review' ? (
        <>
          <Text accessibilityRole="header" style={styles.title}>
            {role === AccountRoles.Owner ? 'Delete your owner account?' : 'Delete your account?'}
          </Text>
          {consequences(role).map((c) => (
            <View key={c.title} style={styles.card}>
              <Text style={styles.cardTitle}>{c.title}</Text>
              <Text style={styles.body}>{c.body}</Text>
            </View>
          ))}
          <AppButton label="Continue" onPress={() => setStep('acknowledge')} />
          <AppButton variant="secondary" label="Keep my account" onPress={() => router.back()} />
        </>
      ) : null}

      {step === 'acknowledge' ? (
        <>
          <Text accessibilityRole="header" style={styles.title}>Please confirm you understand</Text>
          {acks.map((text, i) => (
            <Pressable
              key={text}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ticked[i] === true }}
              onPress={() => setTicked(acks.map((_, j) => (j === i ? ticked[j] !== true : ticked[j] === true)))}
              style={styles.check}>
              <MaterialIcons name={ticked[i] ? 'check-box' : 'check-box-outline-blank'} size={24} color={ticked[i] ? BrandColors.accent : BrandColors.textSecondary} />
              <Text style={styles.checkText}>{text}</Text>
            </Pressable>
          ))}
          <Text style={styles.sectionLabel}>Why are you leaving? (optional)</Text>
          <View style={styles.chips}>
            {DELETION_REASONS.map((r) => (
              <Pressable key={r} accessibilityRole="radio" accessibilityState={{ selected: reason === r }} onPress={() => setReason(reason === r ? null : r)} style={[styles.chip, reason === r && styles.chipOn]}>
                <Text style={[styles.chipText, reason === r && styles.chipTextOn]}>{r}</Text>
              </Pressable>
            ))}
          </View>
          <AppButton label="Continue" disabled={!allTicked} onPress={() => setStep('confirm')} />
          <AppButton variant="secondary" label="Back" onPress={() => setStep('review')} />
        </>
      ) : null}

      {step === 'confirm' ? (
        <>
          <Text accessibilityRole="header" style={styles.title}>Confirm it’s you</Text>
          <Text style={styles.body}>
            Type <Text style={styles.strong}>{DELETE_CONFIRM_WORD}</Text> to confirm{method === 'password' ? ', then enter your password.' : method === 'google' ? ', then you will be asked to choose your Google account.' : '.'}
          </Text>
          <TextInput
            accessibilityLabel={`Type ${DELETE_CONFIRM_WORD} to confirm`}
            value={word}
            onChangeText={setWord}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder={DELETE_CONFIRM_WORD}
            placeholderTextColor={BrandColors.textSecondary}
            style={styles.input}
          />
          {method === 'password' ? (
            <TextInput
              accessibilityLabel="Your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              placeholder="Your password"
              placeholderTextColor={BrandColors.textSecondary}
              style={styles.input}
            />
          ) : null}
          {method === null ? <Text style={styles.error}>We can’t verify this sign-in method. Sign out, sign in again and retry.</Text> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <AppButton variant="destructive" icon="delete-outline" label="Delete my account" loading={busy} disabled={!canDelete} onPress={submit} />
          <AppButton variant="secondary" label="Back" disabled={busy} onPress={() => setStep('acknowledge')} />
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1 },
  screen: { flex: 1, backgroundColor: BrandColors.canvas },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  stepLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', color: BrandColors.textSecondary },
  bar: { height: 4, borderRadius: 2, backgroundColor: BrandColors.border, overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: BrandColors.error },
  title: { fontSize: 22, fontWeight: '800', color: BrandColors.textPrimary },
  card: { gap: 6, padding: 16, borderRadius: 16, backgroundColor: BrandColors.surface, borderWidth: 1, borderColor: BrandColors.border },
  cardTitle: { fontSize: 15, fontWeight: '800', color: BrandColors.textPrimary },
  body: { fontSize: 14, lineHeight: 21, color: BrandColors.textSecondary },
  strong: { fontWeight: '800', color: BrandColors.textPrimary },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 12, backgroundColor: BrandColors.surface, borderWidth: 1, borderColor: BrandColors.border },
  checkText: { flex: 1, fontSize: 14, lineHeight: 21, color: BrandColors.textPrimary },
  sectionLabel: { marginTop: 6, fontSize: 13, fontWeight: '700', color: BrandColors.textPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: BrandColors.surface, borderWidth: 1, borderColor: BrandColors.border },
  chipOn: { backgroundColor: BrandColors.accent, borderColor: BrandColors.accent },
  chipText: { fontSize: 13, color: BrandColors.textPrimary },
  chipTextOn: { color: BrandColors.surface, fontWeight: '700' },
  input: { height: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: BrandColors.border, backgroundColor: BrandColors.surface, fontSize: 16, color: BrandColors.textPrimary },
  error: { fontSize: 13, fontWeight: '600', color: BrandColors.error },
});
