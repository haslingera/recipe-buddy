import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { colors, floating, motion, radius, spacing } from '@/theme';

import { Appear } from './Appear';
import { Breathing } from './Breathing';
import { ChefHatFaceIcon } from './icons';
import { Text } from './Text';

type Props = {
  /** app: RecipeBuddy, the chef hat before plain text. me: the person, on a white card at the page's end. */
  from: 'app' | 'me';
  text?: string;
  /** RecipeBuddy is thinking: the hat breathes, alone or beside `text`. Its answer then takes the same place. */
  waiting?: boolean;
  /** What a screen reader says while it waits without words. */
  waitingLabel?: string;
};

/**
 * One message of a conversation (Just cook). RecipeBuddy's stands on the page itself, like the words of a cookbook; what
 * the person said is a card of its own. Whoever shows it lets it arrive (`Appear`).
 */
export function ChatMessage({ from, text, waiting = false, waitingLabel }: Props) {
  if (from === 'me')
    return (
      <View style={styles.mine}>
        <Text>{text}</Text>
      </View>
    );
  const hat = <ChefHatFaceIcon size={24} color={colors.text} />;
  return (
    <View style={styles.app} accessible={waiting && !text ? true : undefined} accessibilityLabel={waiting && !text ? waitingLabel : undefined}>
      <View style={styles.hat} aria-hidden>
        {waiting ? <Breathing breath="waiting">{hat}</Breathing> : hat}
      </View>
      {text ? (
        // The hat stays as its words come
        <Appear key={text} distance={0} duration={motion.base} style={styles.words}>
          <Text style={balanced}>{text}</Text>
        </Appear>
      ) : null}
    </View>
  );
}

/** A conversation's column: its messages one under the other, from 640px as wide as the docked line, and centred over it. A screen reader reads each one out as it arrives. */
export function ChatLog({ children, onLayout }: { children: ReactNode; onLayout?: (event: LayoutChangeEvent) => void }) {
  return (
    <View role="log" accessibilityLiveRegion="polite" style={styles.log} onLayout={onLayout}>
      {children}
    </View>
  );
}

// No single word left on the last line, where the browser can see to it
const balanced = Platform.OS === 'web' ? ({ textWrap: 'pretty' } as object) : undefined;

const styles = StyleSheet.create({
  log: { width: '100%', maxWidth: floating.lineWidth, alignSelf: 'center', gap: 18 },
  app: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  hat: { width: 24, height: 24 },
  words: { flex: 1, minWidth: 0 },
  mine: {
    alignSelf: 'flex-end',
    maxWidth: '91%',
    paddingHorizontal: 15,
    paddingVertical: spacing.s + 1,
    borderRadius: radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
