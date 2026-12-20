// The frame of a `WebWindow`, the same on every platform: a rounded window with a hairline and its address on top.
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { LinkIcon } from './icons';
import { Text } from './Text';

export function WebWindowFrame({ address, children, style }: { address: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.window, style]}>
      <View style={styles.address}>
        <LinkIcon size={16} color={colors.muted} />
        <Text variant="hint" numberOfLines={1} style={styles.addressText}>
          {address}
        </Text>
      </View>
      <View style={styles.page}>{children}</View>
    </View>
  );
}

/** The site of an address as the address row shows it: "kitchenjournal.com" for "https://www.kitchenjournal.com/…". */
export function siteOf(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/[/?#:].*$/, '');
}

const styles = StyleSheet.create({
  window: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.medium,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  // A slim bar, like a browser's: the hint's size one step down, so the page below keeps the room
  address: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.m,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  addressText: { flex: 1, fontSize: 13, lineHeight: 18 },
  page: { flex: 1 },
});
