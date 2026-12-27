import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { colors, motion, radius, spacing } from '@/theme';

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
  /** Who is speaking, for a screen reader: the hat and the bubble say it to everyone else. */
  speaker?: string;
  /** What a screen reader says while it waits without words. */
  waitingLabel?: string;
};

/**
 * One message of a conversation (Just cook). RecipeBuddy's stands on the page itself, like the words of a cookbook; what
 * the person said is a card of its own. Whoever shows it lets it arrive (`Appear`).
 */
export function ChatMessage({ from, text, waiting = false, speaker, waitingLabel }: Props) {
  // One thing to a screen reader, with who says it
  const read = speaker && text ? ({ role: 'group', accessible: true, accessibilityLabel: Platform.OS === 'web' ? speaker : `${speaker}: ${text}` } as const) : null;
  if (from === 'me')
    return (
      <View style={styles.mine} {...read}>
        <Text style={styles.said}>{text}</Text>
      </View>
    );
  const hat = <ChefHatFaceIcon size={24} color={colors.text} />;
  return (
    <View style={styles.app} {...read} {...(waiting && !text ? { accessible: true, accessibilityRole: 'progressbar', accessibilityLabel: waitingLabel } : null)}>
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

/** A conversation's column: its messages one under the other, as wide as the page's content, as the docked line is. A screen reader reads each one out as it arrives. */
export function ChatLog({ children, last, onLayout }: { children: ReactNode; /** The app's last words: iOS has no live region and is told them. */ last?: string; onLayout?: (event: LayoutChangeEvent) => void }) {
  const told = useRef(last);
  useEffect(() => {
    if (last === told.current) return;
    told.current = last;
    if (Platform.OS === 'ios' && last) AccessibilityInfo.announceForAccessibility(last);
  }, [last]);
  return (
    <View role="log" accessibilityLiveRegion="polite" style={styles.log} onLayout={onLayout}>
      {children}
    </View>
  );
}

// No single word left on the last line, where the browser can see to it
const balanced = Platform.OS === 'web' ? ({ textWrap: 'pretty' } as object) : undefined;

/** Words wider than this read badly. */
const longestLine = 520;

/** Between two messages. */
export const chatGap = 18;

const styles = StyleSheet.create({
  log: { width: '100%', gap: chatGap },
  app: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  hat: { width: 24, height: 24 },
  words: { flex: 1, minWidth: 0, maxWidth: longestLine },
  said: { maxWidth: longestLine },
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
