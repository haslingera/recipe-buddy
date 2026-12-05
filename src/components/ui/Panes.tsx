import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { pagePadding, spacing } from '@/theme';

import { Splitter } from './Splitter';

type Props = {
  /** A list or an index, in its own column that scrolls on its own. */
  left?: ReactNode;
  /** Controls, likewise. */
  right?: ReactNode;
  /** The page: takes what the two columns leave. */
  children: ReactNode;
  /** Where the widths are kept (this browser), so a reload finds them as they were left. */
  storageKey: string;
  leftLabel?: string;
  rightLabel?: string;
};

const leftRange = { min: 180, start: 260 };
const rightRange = { min: 220, start: 300 };
/** The page is never squeezed below this. */
const middleMin = 280;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function readWidths(storageKey: string): { left: number; right: number } {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { left?: number; right?: number } | null;
    return { left: stored?.left ?? leftRange.start, right: stored?.right ?? rightRange.start };
  } catch {
    return { left: leftRange.start, right: rightRange.start };
  }
}

/**
 * Up to three columns side by side with a line between each that can be dragged (or moved with the arrow keys), for the
 * developer tools: the screen atlas has its list left, the screen in the middle and its controls right. The page in
 * the middle simply gets the width that is left, so resizing the columns is how it is tried at another width.
 */
export function Panes({ left, right, children, storageKey, leftLabel, rightLabel }: Props) {
  const [widths, setWidths] = useState(() => readWidths(storageKey));
  const [total, setTotal] = useState(0);
  const start = useRef(widths);

  // What the other column leaves, so the middle keeps its minimum
  const limit = (side: 'left' | 'right', value: number, other: number) => {
    const range = side === 'left' ? leftRange : rightRange;
    // No maximum of their own: only the page keeps its minimum
    const room = total ? total - other - middleMin : Infinity;
    return clamp(value, range.min, Math.max(range.min, room));
  };
  const set = (next: { left: number; right: number }) => {
    setWidths(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Not kept: they start as they were
    }
  };
  const leftWidth = left ? widths.left : 0;
  const rightWidth = right ? widths.right : 0;

  return (
    <View style={styles.row} onLayout={(event: LayoutChangeEvent) => setTotal(event.nativeEvent.layout.width)}>
      {left ? (
        <>
          <ScrollView style={{ width: limit('left', leftWidth, rightWidth), flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.column} keyboardShouldPersistTaps="handled">
            {left}
          </ScrollView>
          <Splitter
            label={leftLabel ?? ''}
            onDragStart={() => (start.current = widths)}
            onDrag={(distance) => set({ ...widths, left: limit('left', start.current.left + distance, rightWidth) })}
            onNudge={(distance) => set({ ...widths, left: limit('left', widths.left + distance, rightWidth) })}
          />
        </>
      ) : null}
      <View style={styles.middle}>{children}</View>
      {right ? (
        <>
          <Splitter
            label={rightLabel ?? ''}
            onDragStart={() => (start.current = widths)}
            onDrag={(distance) => set({ ...widths, right: limit('right', start.current.right - distance, leftWidth) })}
            onNudge={(distance) => set({ ...widths, right: limit('right', widths.right - distance, leftWidth) })}
          />
          <ScrollView style={{ width: limit('right', rightWidth, leftWidth), flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.column} keyboardShouldPersistTaps="handled">
            {right}
          </ScrollView>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  middle: { flex: 1, minWidth: 0 },
  column: { padding: pagePadding, gap: spacing.l },
});
