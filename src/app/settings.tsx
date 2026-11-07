import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { languageNames, languages, useLanguage, type LanguagePreference } from '@/i18n';
import { colors, radius } from '@/theme';

export default function SettingsScreen() {
  const { t, preference, setPreference } = useLanguage();

  const choices: { value: LanguagePreference; label: string; hint?: string }[] = [
    { value: 'system', label: t('settings.system'), hint: t('settings.systemHint') },
    ...languages.map((language) => ({ value: language, label: languageNames[language] })),
  ];

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <Text style={styles.section}>{t('settings.language')}</Text>
      <View accessibilityRole="radiogroup" style={styles.group}>
        {choices.map((choice, index) => {
          const selected = preference === choice.value;
          return (
            <Pressable
              key={choice.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setPreference(choice.value)}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.pressed]}
            >
              <View style={styles.rowText}>
                <Text style={styles.label}>{choice.label}</Text>
                {choice.hint ? <Text style={styles.hint}>{choice.hint}</Text> : null}
              </View>
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected ? <View style={styles.radioDot} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10 },
  section: { fontSize: 14, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  group: {
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 18, paddingVertical: 12 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  rowText: { flex: 1, gap: 2 },
  label: { fontSize: 17, color: colors.text },
  hint: { fontSize: 13, color: colors.muted },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.green },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.green },
  pressed: { opacity: 0.7 },
});
