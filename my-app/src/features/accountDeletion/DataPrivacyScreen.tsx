import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, Stack, type Href } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AccountRoles } from '@/constants/account';
import { PRIVACY_POLICY_URL } from '@/constants/brand';
import { BrandColors } from '@/constants/theme';
import { useVerifiedRole } from '@/features/auth/useUserProfile';

// Step 1 of reaching account deletion: a "Data & privacy" page. Deletion is deliberately not a
// button on the profile; it sits at the bottom of this page, in a quiet "Danger zone".
export function DataPrivacyScreen() {
  const role = useVerifiedRole();
  const base = role === AccountRoles.Tenant ? '/tenant' : '/owner';
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Data & privacy' }} />

      <View style={styles.card}>
        <Text style={styles.heading}>Your data</Text>
        <Text style={styles.body}>
          HOSTELL keeps the details you give us (name, email, phone, and your stay or property records) to run your account. Read the
          policy to see what we collect and why.
        </Text>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => {})} style={styles.linkRow}>
          <MaterialIcons name="policy" size={20} color={BrandColors.accent} />
          <Text style={styles.link}>Read the Privacy Policy</Text>
        </Pressable>
      </View>

      <View style={styles.danger}>
        <Text style={styles.dangerHeading}>Danger zone</Text>
        <Text style={styles.body}>
          You can delete your account. It is not erased straight away: you can sign in again later to see your history and restore it.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`${base}/delete-account` as Href)}
          style={({ pressed }) => [styles.dangerLink, pressed && { opacity: 0.6 }]}>
          <Text style={styles.dangerLinkText}>I want to delete my account</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BrandColors.canvas },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  card: { gap: 10, padding: 16, borderRadius: 16, backgroundColor: BrandColors.surface, borderWidth: 1, borderColor: BrandColors.border },
  heading: { fontSize: 16, fontWeight: '800', color: BrandColors.textPrimary },
  body: { fontSize: 14, lineHeight: 21, color: BrandColors.textSecondary },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  link: { fontSize: 14, fontWeight: '700', color: BrandColors.accent, textDecorationLine: 'underline' },
  danger: { gap: 10, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: BrandColors.error, backgroundColor: BrandColors.errorTint, marginTop: 24 },
  dangerHeading: { fontSize: 14, fontWeight: '800', color: BrandColors.error, textTransform: 'uppercase', letterSpacing: 0.8 },
  dangerLink: { alignSelf: 'flex-start', paddingVertical: 6 },
  dangerLinkText: { fontSize: 14, fontWeight: '700', color: BrandColors.error, textDecorationLine: 'underline' },
});
