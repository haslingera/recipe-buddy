import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Highlight, Tappable, Text, type ControlSize } from '@/components/ui';
import { hoverGroup } from '@/components/ui/interaction';
import { SurfaceContext } from '@/components/ui/surface';
import { controlMetrics } from '@/components/ui/size';
import { fonts, radius, spacing } from '@/theme';

type Props = {
  /** The quantity, e.g. "400 g". Empty if the ingredient has none. */
  amount: string;
  name: string;
  /** Makes the whole row a button, e.g. to edit the ingredient. */
  onPress?: () => void;
  /** Accessible name of that button. */
  label?: string;
  /** Something at the end of the row, outside the button, e.g. a remove button. In a button row it shows on hover
   * with a mouse, and always on touch. */
  trailing?: ReactNode;
  /** The height of a button row. Use small with a small trailing IconButton for a dense list. */
  size?: ControlSize;
  /** The title of a group of ingredients ("Für den Teig") instead of an ingredient: no amount, in the label style. */
  group?: boolean;
  /** The amount just changed by itself (scaled): it lights up for a moment. */
  amountChanged?: boolean;
};


/** One ingredient: the quantity in bold, then the name. */
export function IngredientRow({ amount, name, onPress, label, trailing, size = 'default', amountChanged = false, group = false }: Props) {
  const metrics = controlMetrics(size);
  // An icon button at the end has empty space around its icon. The row reaches out by that much, so the icon itself
  // ends on the content's right edge, in line with the fields.
  const endHang = onPress && trailing ? (metrics.height - metrics.icon) / 2 : 0;
  // One line of text, so there is just a space between the two and a long name wraps like any sentence
  const content = (
    <View style={styles.content}>
      <Text variant={group ? 'label' : undefined} style={styles.line}>
        {amount ? (
          <Text style={styles.amount}>
            <Highlight tone="text" play={amountChanged}>
              {amount}
            </Highlight>{' '}
          </Text>
        ) : null}
        {name}
      </Text>
    </View>
  );

  return (
    <View
      // Only a row that is a button shows a hover; reading a recipe is not interactive
      {...(onPress ? hoverGroup.row('pill') : {})}
      style={[styles.row, onPress ? [styles.buttonRow, { minHeight: metrics.height, marginEnd: -endHang }] : styles.readRow]}
    >
      {onPress ? (
        <Tappable label={label ?? name} onPress={onPress} size={size} hoverFill={false} style={styles.button}>
          {content}
        </Tappable>
      ) : (
        content
      )}
      {/* The row is filled while it is hovered, so what is at its end needs the darker fill to show its own hover */}
      {trailing ? (
        <View {...(onPress ? hoverGroup.reveal : {})}>
          <SurfaceContext.Provider value="filled">{trailing}</SurfaceContext.Provider>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // A row that is only read is as tall as its text with a little room, so the list reads as one. A button row is as
  // tall as its control
  row: { flexDirection: 'row', alignItems: 'center' },
  readRow: { paddingVertical: spacing.xs },
  // A button row is a pill, pulled back so its text lines up with the content's left edge. The pill shows the hover
  // as a whole, whichever part of the row is pointed at.
  buttonRow: { marginStart: -Tappable.inset, borderRadius: radius.pill },
  button: { flex: 1 },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  amount: { fontFamily: fonts.bodySemiBold },
  line: { flex: 1 },
});
