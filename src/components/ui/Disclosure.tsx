import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { insetFocusRing } from './focusRing';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';

type Props = {
  title: string;
  /** What is inside. Shown open and closed, so the header never changes size. */
  description?: string;
  /** A quiet note on the right, e.g. "optional". */
  hint?: string;
  children: ReactNode;
  defaultExpanded?: boolean;
};

/** A framed row that opens to show more. Keeps rarely needed fields out of the way. */
export function Disclosure({ title, description, hint, children, defaultExpanded = false }: Props) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <View style={styles.frame}>
      <Pressable
        {...insetFocusRing}
        {...instantPress}
        accessibilityRole="button"
        aria-expanded={expanded}
        onPress={() => setExpanded((value) => !value)}
        style={(state) => [styles.header, states[interaction(state) ?? 'idle']]}
      >
        <View style={styles.text}>
          <Text variant="bodyStrong">{title}</Text>
          {description ? <Text variant="hint">{description}</Text> : null}
        </View>
        {hint ? <Text variant="hint">{hint}</Text> : null}
        <Chevron size={22} color={colors.accent} strokeWidth={2.2} />
      </Pressable>
      {expanded ? <View style={styles.content}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: 60, paddingHorizontal: 18, paddingVertical: spacing.m },
  text: { flex: 1, gap: 2 },
  content: {
    gap: spacing.l,
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});

const states = StyleSheet.create({
  idle: {},
  hovered: { backgroundColor: colors.hoverFill },
  pressed: { backgroundColor: colors.pressedFill },
});
