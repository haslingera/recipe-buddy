import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { useImageDrop } from './useFileDrop';
import { withTap } from './haptics';
import { IconButton } from './IconButton';
import { PlusIcon, XIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { Photo } from './Photo';
import { fillStyle } from './surface';
import { Text } from './Text';
import { useCompact } from './useCompact';

type Props = {
  /** The photos in order; `key` stays the same while a photo is in the list. */
  photos: { key: string; source: string | number }[];
  /** What photo number `n` (from 1) is, for screen readers, e.g. "Photo 1". */
  photoLabel: (n: number) => string;
  /** Accessible name of a photo's remove button, e.g. "Remove photo 1". */
  removeLabel: (n: number) => string;
  /** The add tile's text, e.g. "Add a page". */
  addLabel: string;
  /** Tapping the add tile. Without it (or once `max` photos are there) there is no add tile. */
  onAdd?: () => void;
  /**
   * Tapping photo `index` (not its cross) opens it larger (`PhotoViewer`). It is given each tile's view by index, for the
   * viewer to grow out of and go back into whichever page it shows by then.
   */
  onView?: (index: number, viewOf: (index: number) => ComponentRef<typeof View> | null) => void;
  /** With `onView`: what tapping a photo does, for screen readers. */
  viewHint?: string;
  /** Removing photo `index`. Without it the photos have no remove buttons (e.g. while they are being read). */
  onRemove?: (index: number) => void;
  /** At most this many photos; the add tile goes once they are there. */
  max: number;
  /** Image files dropped on the tiles (web only). Without it, they take no drops. */
  onDropFiles?: (files: File[]) => void;
  /** Shows the tiles as if files were dragged over them (for the component catalog). */
  dragOver?: boolean;
};

const columns = 3;
/** From 640px a tile keeps this width instead of a third of the row. */
const wideTileWidth = 132;
/** Pages and cards are upright, so the tiles are 3:4. */
const tileRatio = 3 / 4;

/**
 * Photos of a recipe's pages in order, as upright tiles with their number and a remove button, then a tile to add
 * another. A third of the row each on a phone, a fixed size with more room. On the web image files can be dropped on them.
 */
export function PhotoTiles({ photos, photoLabel, removeLabel, addLabel, onAdd, onView, viewHint, onRemove, max, onDropFiles, dragOver = false }: Props) {
  const compact = useCompact();
  const [rowWidth, setRowWidth] = useState(0);
  const frame = useRef<ComponentRef<typeof View>>(null);
  // Each photo's view by its key, for the viewer
  const views = useRef(new Map<string, ComponentRef<typeof View> | null>());
  const viewOf = (index: number) => (photos[index] ? (views.current.get(photos[index].key) ?? null) : null);
  const dragging = useImageDrop(frame, onDropFiles && ((_first, all) => onDropFiles(all))) || dragOver;

  const width = compact ? (rowWidth - spacing.m * (columns - 1)) / columns : wideTileWidth;
  const size = { width: Math.max(0, width), height: Math.max(0, width) / tileRatio };
  const canAdd = onAdd !== undefined && photos.length < max;

  return (
    <View ref={frame} style={styles.row} onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
      {photos.map((photo, index) => (
        <View
          key={photo.key}
          ref={(view) => {
            views.current.set(photo.key, view);
          }}
          style={[styles.tile, size]}
        >
          <Photo
            fill
            source={photo.source}
            label={photoLabel(index + 1)}
            onPress={onView && (() => onView(index, viewOf))}
            pressHint={viewHint}
          />
          <View style={styles.number}>
            <Text variant="label">{index + 1}</Text>
          </View>
          {onRemove ? (
            <View style={styles.remove}>
              <IconButton floating size="small" icon={XIcon} label={removeLabel(index + 1)} onPress={() => onRemove(index)} />
            </View>
          ) : null}
        </View>
      ))}
      {canAdd ? (
        <Pressable
          {...instantPress}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={withTap(onAdd)}
          style={(state) => [styles.tile, styles.add, size, fillStyle(interaction(state)), dragging && styles.addDragging]}
        >
          <View style={[styles.circle, dragging && styles.circleDragging]}>
            <PlusIcon size={22} color={dragging ? colors.onAccent : colors.accent} />
          </View>
          <Text variant="label" style={styles.addLabel} color={dragging ? colors.accent : undefined}>
            {addLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  tile: { borderRadius: radius.small, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.track },
  number: {
    position: 'absolute',
    left: spacing.s,
    bottom: spacing.s,
    minWidth: 24,
    height: 24,
    paddingHorizontal: spacing.s,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: { position: 'absolute', top: spacing.xs, right: spacing.xs },
  // The same dashed frame as the empty cover photo field
  add: {
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    padding: spacing.s,
  },
  addDragging: { borderColor: colors.accent },
  addLabel: { textAlign: 'center' },
  circle: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.accentWash, alignItems: 'center', justifyContent: 'center' },
  circleDragging: { backgroundColor: colors.accent },
});
