import { useRoute } from 'expo-router';
import { useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { controlHeight, pagePadding, pageTopPadding, spacing } from '@/theme';

import { Text } from './Text';
import { useCompact } from './useCompact';

/** What the navigation bar of a screen is made of: the part of the stack's options that the bar shows. */
export type PageBarOptions = {
  title?: string;
  headerTitle?: unknown;
  headerLeft?: (props: { canGoBack: boolean; label?: string }) => ReactNode;
  headerRight?: (props: Record<string, never>) => ReactNode;
};

type Published = { options: PageBarOptions; back?: { title?: string } };

// The stack renders the bar outside the page, so the bar's parts are handed over here, keyed by the screen
const published = new Map<string, Published>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * Put this in the stack's `header` option on a phone-sized web window. It draws nothing itself: the bar is drawn by
 * `PageBar` at the top of the page's content, so it scrolls away with the page instead of staying on top.
 */
export function PageBarSource({ routeKey, options, back }: { routeKey: string } & Published) {
  useLayoutEffect(() => {
    published.set(routeKey, { options, back });
    emit();
  }, [routeKey, options, back]);
  useLayoutEffect(
    () => () => {
      published.delete(routeKey);
      emit();
    },
    [routeKey],
  );
  return null;
}

/** True where the page draws its own navigation bar at the top of its content (see `PageBar`). */
export function usePageBarInContent(): boolean {
  const compact = useCompact();
  const key = useRoute().key;
  return useSyncExternalStore(subscribe, () => published.has(key)) && compact && Platform.OS === 'web';
}

/**
 * The navigation bar of a page on a phone-sized web window, as the first thing in the page's content. Unlike the
 * stack's own bar it scrolls away with the page, which leaves the room to the page once you read on. Back and the
 * page's actions are the ones the screen's options give, so a page sets them in one place, as on iOS and Android.
 */
export function PageBar({ titleInContent = false }: { titleInContent?: boolean }) {
  const { width } = useWindowDimensions();
  const key = useRoute().key;
  const bar = useSyncExternalStore(subscribe, () => published.get(key));
  const compact = useCompact();
  if (Platform.OS !== 'web' || !compact || !bar) return null;

  const { options, back } = bar;
  const title =
    typeof options.headerTitle === 'function'
      ? (options.headerTitle as (props: { children: string }) => ReactNode)({ children: options.title ?? '' })
      : options.title;

  return (
    // The row is as wide as the window, as the stack's bar is, so its buttons keep their usual places
    <View style={[styles.bar, { marginBottom: pageTopPadding(width, titleInContent) - spacing.m }]}>
      {options.headerLeft?.({ canGoBack: Boolean(back), label: back?.title })}
      {typeof title === 'string' ? (
        <Text variant="barTitle" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      ) : (
        <View style={styles.title}>{title}</View>
      )}
      {options.headerRight?.({})}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: controlHeight, marginHorizontal: -pagePadding },
  title: { flex: 1, minWidth: 0, marginStart: spacing.xs },
});
