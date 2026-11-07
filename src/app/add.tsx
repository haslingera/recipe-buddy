import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useLanguage } from '@/i18n';
import { colors, radius } from '@/theme';

type Option = {
  key: 'link' | 'photo' | 'write';
  onPress?: () => void;
};

const options: Option[] = [
  { key: 'link' },
  { key: 'photo' },
  { key: 'write', onPress: () => router.replace('/recipe/new') },
];

export default function AddRecipeScreen() {
  const { t } = useLanguage();

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <Text style={styles.intro}>{t('add.intro')}</Text>
      {options.map((option) => {
        const disabled = !option.onPress;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={option.onPress}
            style={({ pressed }) => [styles.option, disabled && styles.disabled, pressed && styles.pressed]}
          >
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>{t(`add.${option.key}Title`)}</Text>
              <Text style={styles.optionDescription}>{t(`add.${option.key}Description`)}</Text>
            </View>
            {disabled ? <Text style={styles.soon}>{t('add.soon')}</Text> : <Text style={styles.chevron}>›</Text>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  intro: { fontSize: 16, color: colors.muted, marginBottom: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionText: { flex: 1, gap: 2 },
  optionTitle: { fontSize: 18, fontWeight: '600', color: colors.text },
  optionDescription: { fontSize: 14, color: colors.muted },
  soon: { fontSize: 13, fontWeight: '600', color: colors.muted },
  chevron: { fontSize: 28, color: colors.accent },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.7 },
});
