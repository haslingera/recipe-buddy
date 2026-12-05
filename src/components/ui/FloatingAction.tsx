import { useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';

import { colors, floating, fonts, radius, shadow, spacing } from '@/theme';

import { useFloatingLayout, useRegisterFloatingAction } from './floating';
import { withTap } from './haptics';
import { PlusIcon, type Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { MeasureText } from './MeasureText';
import { Text } from './Text';
import { TooltipBubble } from './TooltipBubble';
import { useToggleValue } from './useToggleValue';

type Props = {
  /** What it adds, e.g. "Add recipe". */
  label: string;
  onPress: () => void;
  icon?: Icon;
  /** Where it sits. A page hands it to the tab bar, which draws it beside itself; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** The phone's look (the button above the bar, always as tall as `floating.actionHeight`) wherever it is shown, as in the catalog. */
  compact?: boolean;
  /** Only the plus, as while the page scrolls down. */
  condensed?: boolean;
};

/**
 * A page's add action, next to the tab bar: a solid accent button as tall as the tab pills inside the bar, right beside
 * the bar from 640px, above it on a phone. It is a pill with the plus and what it adds ("Add recipe", "Add cookbook");
 * while the page scrolls down it condenses to a round plus (the label is its accessible name, and a tooltip on a
 * computer). It is in the same place on every page that has one, so the thumb learns it, and stays put while the page
 * scrolls. Put it anywhere in the page's view: it hands itself to the `TabBar` while the page is in front, and steps
 * aside with it (keyboard, a docked `Composer`). The page's scroll view leaves room for the bar only
 * (`useFloatingLayout().room()`; `Screen floating` does).
 */
export function FloatingAction({ label, onPress, icon = PlusIcon, placement = 'floating', compact, condensed }: Props) {
  if (placement === 'floating') return <Handover label={label} onPress={onPress} icon={icon} />;
  return <FloatingActionButton label={label} onPress={onPress} icon={icon} compact={compact} condensed={condensed} />;
}

function Handover({ label, onPress, icon }: { label: string; onPress: () => void; icon: Icon }) {
  useRegisterFloatingAction({ label, onPress, icon });
  return null;
}

/** The button itself, as the tab bar draws it. */
export function FloatingActionButton({
  label,
  onPress,
  icon: IconComponent = PlusIcon,
  compact: forceCompact,
  condensed = false,
  onWidth,
}: Omit<Props, 'placement'> & {
  /** Its own width, for the tab bar to slide it out of sight by. */
  onWidth?: (width: number) => void;
}) {
  const layout = useFloatingLayout();
  const compact = forceCompact ?? layout.compact;
  const [labelWidth, setLabelWidth] = useState<number | null>(null);
  const folded = useToggleValue(condensed);
  // From 640px the button is as tall as a tab pill; on a phone it keeps its height and only loses its label
  const height = compact
    ? floating.actionHeight
    : folded.interpolate({
        inputRange: [0, 1],
        outputRange: [floating.tabHeightWide, floating.tabHeightCondensed],
      });
  const labelBox =
    labelWidth === null
      ? undefined
      : folded.interpolate({
          inputRange: [0, 1],
          outputRange: [labelWidth + LABEL_END, 0],
        });

  return (
    <Animated.View style={[styles.box, { height }]} onLayout={(event) => onWidth?.(event.nativeEvent.layout.width)}>
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={withTap(onPress)}
        style={(state) => {
          const current = interaction(state);
          return [
            styles.button,
            current && {
              backgroundColor: current === 'pressed' ? colors.accentPressed : colors.accentHover,
            },
          ];
        }}
      >
        {(state) => (
          <>
            <Animated.View style={[styles.icon, { width: height }]}>
              <IconComponent size={compact ? 24 : 22} color={colors.onAccent} />
            </Animated.View>
            <Animated.View
              style={[
                styles.labelBox,
                labelBox ? { width: labelBox } : null,
                {
                  opacity: folded.interpolate({
                    inputRange: [0, 0.6, 1],
                    outputRange: [1, 0.2, 0],
                  }),
                },
              ]}
            >
              <Text
                style={[styles.label, labelWidth === null ? null : { width: labelWidth }]}
                color={colors.onAccent}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Animated.View>
            {/* Only a button that shows just its plus needs naming, and only where there is a hover or a keyboard */}
            {condensed && !compact && shows(state) ? <TooltipBubble label={label} /> : null}
          </>
        )}
      </Pressable>
      <MeasureText text={label} style={styles.label} onWidth={setLabelWidth} />
    </Animated.View>
  );
}

/** Whether a mouse is over the control or the keyboard is on it (React Native Web adds both to the state). */
export function shows(state: unknown): boolean {
  const { hovered, focused } = state as {
    hovered?: boolean;
    focused?: boolean;
  };
  return Boolean(hovered || focused);
}

// Room after the label, inside the pill
const LABEL_END = spacing.l;

const styles = StyleSheet.create({
  box: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    borderRadius: radius.pill,
    ...shadow.floatingAction,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  icon: { alignItems: 'center', justifyContent: 'center' },
  labelBox: { overflow: 'hidden', justifyContent: 'center' },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 22 },
});
