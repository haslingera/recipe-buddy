import { useRef, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, type PressableStateCallbackType, type View } from 'react-native';

import { colors, controlHeight, radius, shadow, spacing } from '@/theme';

import { withTap } from './haptics';
import { ConfirmIcon } from './ConfirmIcon';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { fillStyle, useFills } from './surface';
import { controlMetrics, outlineWidth, type ControlSize } from './size';
import { SqueezeIcon, type Squeeze } from './SqueezeIcon';

type Props = {
  icon: Icon;
  /** Accessible name, since there is no visible text. */
  label: string;
  onPress: () => void;
  /** muted: for secondary actions such as removing a row. */
  tone?: 'default' | 'muted';
  /**
   * small: for dense lists. As tall as a small Button. row: 28px, inside a list row with the same room on every
   * side (4px in a 36px row, 10px in a 48px one, a grocery); its hover is a rounded square whose corners follow the
   * row's (15 less 4, or 21 less 10), not a circle.
   */
  size?: ControlSize | 'row';
  /** A raised round button for sitting on top of a photo, where a frameless one would not show. */
  floating?: boolean;
  /** A solid accent circle, for the main action of a screen (e.g. adding a recipe in the header). The same size as a frameless one. */
  filled?: boolean;
  /** On the accent (a timer that is up): a light wash with a light icon. */
  inverse?: boolean;
  /** With a secondary Button's outline, for one that stands beside such a button. */
  framed?: boolean;
  /** It has just done its thing (copied): the icon is answered by a drawn check, as on a Button. */
  confirmed?: boolean;
  /** A filled one with no margins around it, to put it where it is wanted (the plus beside a docked line). */
  flush?: boolean;
  /** Keeps the hover fill, for the trigger of a menu that is open. */
  held?: boolean;
  /**
   * What it opens is in effect (filters are on): a light blueberry fill with a blueberry icon. Say it in the `label` too
   * ("Change filters").
   */
  on?: boolean;
  /** A small one at the end of a text field: a rounded square whose corners follow the field's, not a circle. */
  inField?: boolean;
  /** The icon shrinks while pressed and comes back, the button staying as it is: the ⋯ of a `Menu`, nothing else. */
  squeeze?: boolean;
  ref?: Ref<ComponentRef<typeof View>>;
};

/** A frameless icon button, e.g. in the header or next to a form row. As tall as a Button of the same size. */
export function IconButton({
  icon: IconComponent,
  label,
  onPress,
  tone = 'default',
  size = 'default',
  floating = false,
  filled = false,
  framed = false,
  confirmed,
  flush = false,
  inverse = false,
  held = false,
  on = false,
  inField = false,
  squeeze = false,
  ref,
}: Props) {
  const inRow = size === 'row';
  const metrics = inRow ? rowMetrics : controlMetrics(size);
  const fills = useFills();
  const squeezing = useRef<Squeeze>(null);
  const shade = (state: PressableStateCallbackType) => interaction(state) ?? (held ? 'hovered' : null);

  return (
    <Pressable
      {...instantPress}
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={withTap(onPress)}
      onPressIn={squeeze ? () => squeezing.current?.squeeze() : undefined}
      onPressOut={squeeze ? () => squeezing.current?.release() : undefined}
      // A row button reaches past its 28px to the row's edges and a little beyond, so a finger finds it
      hitSlop={inRow ? rowInset + 6 : 6}
      style={(state) => [
        styles.button,
        { width: metrics.height, height: metrics.height },
        inRow && styles.inRow,
        inField && styles.inField,
        floating && styles.floating,
        framed && styles.framed,
        framed && shade(state) && styles.framedActive,
        // The circle is wider than its icon, so it gives back the difference to end on the same edge as the content.
        // The room before it keeps it apart from a button beside it
        filled && !flush && { marginStart: spacing.s, marginEnd: (metrics.height - metrics.icon) / 2 },
        filled
          ? [styles.filled, filledState(shade(state))]
          : inverse
            ? [styles.inverse, inverseState(shade(state))]
            : on
              ? [styles.on, onState(shade(state))]
              : fillStyle(shade(state), fills),
      ]}
    >
      {(state) => {
        if (confirmed !== undefined) {
          return <ConfirmIcon icon={IconComponent} size={framed ? metrics.inlineIcon : metrics.icon} color={colors.text} confirmed={confirmed} />;
        }
        const drawn = (
          <IconComponent
            size={framed ? metrics.inlineIcon : metrics.icon}
            color={
              filled || inverse
                ? colors.onAccent
                : on
                  ? colors.greenHover
                : // In a row, a muted button darkens as it is hovered, so the one about to be pressed stands out from its neighbour
                  tone === 'muted' && !(inRow && shade(state))
                  ? colors.muted
                  : colors.text
            }
          />
        );
        return squeeze ? <SqueezeIcon ref={squeezing}>{drawn}</SqueezeIcon> : drawn;
      }}
    </Pressable>
  );
}

/** A filled button darkens in the accent color instead of taking the surface's fill. */
function filledState(current: ReturnType<typeof interaction>) {
  return current === 'pressed' ? styles.filledPressed : current === 'hovered' ? styles.filledHovered : null;
}

function inverseState(current: ReturnType<typeof interaction>) {
  return current === 'pressed' ? styles.inversePressed : current === 'hovered' ? styles.inverseHovered : null;
}

function onState(current: ReturnType<typeof interaction>) {
  return current === 'pressed' ? styles.onPressed : current === 'hovered' ? styles.onHovered : null;
}

// A button in a small list row: the row (as tall as a small control, corners 15: a mark's 9 and the 6 around it) less
// 4px all round
const rowInset = 4;
const smallRow = controlMetrics('small').height;
const rowMetrics = { height: smallRow - 2 * rowInset, icon: controlMetrics('small').icon, inlineIcon: controlMetrics('small').inlineIcon };
const rowButtonRadius = 15 - rowInset;

// A small control in a text field sits as far from the field's end as from its top and bottom
const fieldInset = (controlHeight - smallRow) / 2;

/** The space between row-sized buttons side by side at a row's end. */
export const rowButtonGap = 2;

const styles = StyleSheet.create({
  inverse: { backgroundColor: colors.onAccentWash },
  inverseHovered: { backgroundColor: colors.onAccentWashHover },
  inversePressed: { backgroundColor: colors.onAccentWashPressed },
  // Round even without a frame, so the keyboard focus ring is round too
  button: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  inRow: { borderRadius: rowButtonRadius },
  inField: { borderRadius: radius.small - fieldInset },
  on: { backgroundColor: colors.greenWash },
  onHovered: { backgroundColor: colors.greenWashHover },
  onPressed: { backgroundColor: colors.greenWashPressed },
  framed: { borderWidth: outlineWidth, borderColor: colors.borderStrong },
  framedActive: { borderColor: colors.muted },
  floating: { backgroundColor: colors.surface, ...shadow.raised },
  filled: { backgroundColor: colors.accent },
  filledHovered: { backgroundColor: colors.accentHover },
  filledPressed: { backgroundColor: colors.accentPressed },
});

/** Size of a default button and of the icon in it, so a header can line the icon up with the content. */
IconButton.size = controlHeight;
IconButton.iconSize = controlMetrics('default').icon;
