import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { useFileDrop } from './useFileDrop';
import { withTap } from './haptics';
import { IconButton } from './IconButton';
import { FileTextIcon, PlusIcon, XIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { Photo } from './Photo';
import { fillStyle } from './surface';
import { Text } from './Text';
import { useCompact } from './useCompact';

type Props = {
  /**
   * The photos in order; `key` stays the same while a photo is in the list. A `document` (a PDF) shows as a white tile
   * with its name and kind instead of a picture, and doesn't open larger.
   */
  photos: { key: string; source: string | number; document?: { name: string; kind: string } }[];
  /** What photo number `n` (from 1) is, for screen readers, e.g. "Photo 1". */
  photoLabel: (n: number) => string;
  /** What document number `n` is, for screen readers, e.g. "PDF 2: Lentil soup". Defaults to `photoLabel`. */
  documentLabel?: (n: number, name: string) => string;
  /** Accessible name of a photo's remove button, e.g. "Remove photo 1". */
  removeLabel: (n: number) => string;
  /** The add tile's text, e.g. "Add a page". */
  addLabel: string;
  /** Tapping the add tile. Without it (or once `max` photos are there) there is no add tile. */
  onAdd?: () => void;
  /** Tapping photo `index` (not its cross) opens it larger (`PhotoViewer`). */
  onView?: (index: number) => void;
  /** With `onView`: what tapping a photo does, for screen readers. */
  viewHint?: string;
  /** Removing photo `index`. Without it the photos have no remove buttons (e.g. while they are being read). */
  onRemove?: (index: number) => void;
  /** At most this many photos; the add tile goes once they are there. */
  max: number;
  /** Image files dropped on the tiles (web only). Without it, they take no drops. */
  onDropFiles?: (files: File[]) => void;
  /** Which dropped files it takes; images by default. */
  acceptDrop?: (file: File) => boolean;
  /** Shows the tiles as if files were dragged over them (for the component catalog). */
  dragOver?: boolean;
};

const isImage = (file: File) => file.type.startsWith('image/');

const columns = 3;
/** From 640px a tile keeps this width instead of a third of the row. */
const wideTileWidth = 132;
/** A tile narrower than this (a phone of 320px) shows a PDF without its icon, so its name keeps two lines. */
const smallestRoomyTile = 100;
/** Pages and cards are upright, so the tiles are 3:4. */
const tileRatio = 3 / 4;

/**
 * Photos of a recipe's pages in order, as upright tiles with their number and a remove button, then a tile to add
 * another. A third of the row each on a phone, a fixed size with more room. On the web image files can be dropped on them.
 */
export function PhotoTiles({
  photos,
  photoLabel,
  documentLabel,
  removeLabel,
  addLabel,
  onAdd,
  onView,
  viewHint,
  onRemove,
  max,
  onDropFiles,
  acceptDrop = isImage,
  dragOver = false,
}: Props) {
  const compact = useCompact();
  const [rowWidth, setRowWidth] = useState(0);
  const frame = useRef<ComponentRef<typeof View>>(null);
  const dragging = useFileDrop(frame, onDropFiles && ((_first, all) => onDropFiles(all)), acceptDrop) || dragOver;

  const width = compact ? (rowWidth - spacing.m * (columns - 1)) / columns : wideTileWidth;
  const size = { width: Math.max(0, width), height: Math.max(0, width) / tileRatio };
  const canAdd = onAdd !== undefined && photos.length < max;
  // On the narrowest phones a PDF's tile has no room for its icon under the remove button, so it shows its name only
  const roomy = size.width >= smallestRoomyTile;

  return (
    <View ref={frame} style={styles.row} onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}>
      {photos.map((photo, index) => (
        <View key={photo.key} style={[styles.tile, size]}>
          {photo.document ? (
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={documentLabel ? documentLabel(index + 1, photo.document.name) : photoLabel(index + 1)}
              style={styles.document}
            >
              {roomy ? <FileTextIcon size={24} color={colors.muted} /> : null}
              <Text variant="label" numberOfLines={2} style={styles.documentText}>
                {photo.document.name}
              </Text>
              {/* On the number's line, so a name in two lines has its room */}
              <Text variant="hint" style={styles.documentKind}>
                {photo.document.kind}
              </Text>
            </View>
          ) : (
            <Photo
              fill
              source={photo.source}
              label={photoLabel(index + 1)}
              onPress={onView && (() => onView(index))}
              pressHint={viewHint}
            />
          )}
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
  // A PDF: a white page with its icon and name, clear of the remove button above (32 and its inset) and the number below
  document: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xl + spacing.m,
    paddingBottom: spacing.xl + spacing.s,
    paddingHorizontal: spacing.s,
  },
  documentText: { textAlign: 'center' },
  // Opposite the number, on its line
  documentKind: { position: 'absolute', right: spacing.s, bottom: spacing.s, lineHeight: 24 },
  // The same dashed frame as the empty cover photo field
  add: {
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    // The page's own colour inside the dashes, like a place left free on it; hover and pressed darken it
    backgroundColor: 'transparent',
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
