import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRef } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { BrandColors } from '@/constants/theme';
import { cleanPolicy, NOTICE_CHOICES, policySummary } from '@/features/moveOut/moveOutModel';
import { Card, formStyles } from '@/features/properties/addProperty/formParts';
import type { StepProps } from '@/features/properties/addProperty/stepTypes';
import { MAX_RULES, RULE_MAX } from '@/features/properties/houseRulesModel';

// Rules and regulations, and the move-out options, are set here while the property is created.
// A numbered list: it opens with "1." ready to type; Enter starts the next number. Empty lines are
// dropped when the property is saved. The rows live in the form (`houseRules`), so moving between
// steps never loses them.
export function RulesStep({ form, update }: StepProps) {
  const rules = form.houseRules.length > 0 ? form.houseRules : [''];
  const policy = form.moveOutPolicy;
  // The line to focus after Enter adds one; cleared as soon as it has taken focus.
  const focusIndex = useRef<number | null>(null);

  const setRules = (next: string[]) => update({ houseRules: next });
  const setText = (index: number, text: string) => setRules(rules.map((r, i) => (i === index ? text : r)));
  const addAfter = (index: number) => {
    if (rules[index].trim() === '' || rules.length >= MAX_RULES) return;
    focusIndex.current = index + 1;
    setRules([...rules.slice(0, index + 1), '', ...rules.slice(index + 1)]);
  };
  const remove = (index: number) => setRules(rules.length > 1 ? rules.filter((_, i) => i !== index) : ['']);

  return (
    <View style={{ gap: 16 }}>
      <Text style={formStyles.sectionTitle}>Rules & regulations</Text>
      <Text style={formStyles.note}>
        Write the rules tenants should follow. Press Enter after each rule to add the next one. This is optional, and it can only be set now, while you create the property.
      </Text>
      <Card>
        {rules.map((text, i) => {
          return (
            <View key={i} style={styles.row}>
              <Text style={styles.number}>{i + 1}.</Text>
              <TextInput
                value={text}
                onChangeText={(t) => setText(i, t)}
                onSubmitEditing={() => addAfter(i)}
                autoFocus={focusIndex.current === i}
                onFocus={() => {
                  if (focusIndex.current === i) focusIndex.current = null;
                }}
                submitBehavior="submit"
                returnKeyType="next"
                placeholder={i === 0 ? 'e.g. Gate closes at 10 PM' : 'Next rule'}
                placeholderTextColor={BrandColors.textSecondary}
                maxLength={RULE_MAX}
                accessibilityLabel={`Rule ${i + 1}`}
                style={styles.input}
              />
              {rules.length > 1 || text !== '' ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove rule ${i + 1}`} hitSlop={8} onPress={() => remove(i)}>
                  <MaterialIcons name="close" size={20} color={BrandColors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
        {rules.length >= MAX_RULES ? <Text style={formStyles.note}>You have reached the limit of {MAX_RULES} rules.</Text> : null}
      </Card>

      <Text style={formStyles.sectionTitle}>Move-out options</Text>
      <Text style={formStyles.note}>Choose how tenants may move out. They pick one of these when they request to move out, and you approve it.</Text>
      <Card>
        <View style={styles.policyRow}>
          <Text style={styles.policyLabel}>Allow moving out right away</Text>
          <Switch
            value={policy.instant}
            onValueChange={(instant) => update({ moveOutPolicy: { ...policy, instant } })}
            trackColor={{ true: BrandColors.accent }}
            accessibilityLabel="Allow moving out right away"
          />
        </View>
        <Text style={styles.policyLabel}>Notice periods offered</Text>
        <View style={styles.chips}>
          {NOTICE_CHOICES.map((m) => {
            const on = policy.noticeMonths.includes(m);
            return (
              <Pressable
                key={m}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() =>
                  update({ moveOutPolicy: { ...policy, noticeMonths: on ? policy.noticeMonths.filter((x) => x !== m) : [...policy.noticeMonths, m] } })
                }
                style={[styles.chip, on && styles.chipOn]}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {m} {m === 1 ? 'month' : 'months'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={formStyles.note}>{policySummary(cleanPolicy(policy))}</Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46 },
  number: { width: 28, fontSize: 15, fontWeight: '700', color: BrandColors.accent },
  input: { flex: 1, minHeight: 44, fontSize: 15, color: BrandColors.textPrimary },
  policyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  policyLabel: { fontSize: 14, fontWeight: '700', color: BrandColors.textPrimary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: BrandColors.border, backgroundColor: BrandColors.surface },
  chipOn: { borderColor: BrandColors.accent, backgroundColor: '#E8F0EE' },
  chipText: { fontSize: 13, fontWeight: '600', color: BrandColors.textSecondary },
  chipTextOn: { color: BrandColors.accent },
});
