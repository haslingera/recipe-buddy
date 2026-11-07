import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { colors, controlHeight, fonts, radius, spacing } from '@/theme';

import { Text } from './Text';

type Props = TextInputProps & {
  /** Shown above the field. Without it, pass accessibilityLabel instead. */
  label?: string;
  containerStyle?: StyleProp<ViewStyle>;
};

export function TextField({ label, multiline, containerStyle, style, ...props }: Props) {
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text variant="label">{label}</Text> : null}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline, style]}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: {
    minHeight: controlHeight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.text,
  },
  multiline: { minHeight: 80, paddingTop: spacing.m - 1, textAlignVertical: 'top' },
});
