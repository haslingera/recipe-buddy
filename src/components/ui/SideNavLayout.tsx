import { useState, type ComponentProps, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, pagePadding, spacing } from '@/theme';

import { Button } from './Button';
import { Sheet } from './Sheet';
import { SideNav } from './SideNav';

/** From this window width the index stays beside the page; narrower, a button opens it in a sheet. */
export const sideNavFrom = 900;
export const sideNavWidth = 280;

type Props = {
  nav: ComponentProps<typeof SideNav>;
  /** The button that opens the index on a narrow window. */
  browseLabel: string;
  closeLabel: string;
  /** The page, usually a `Screen`. */
  children: ReactNode;
};

/**
 * A page with an index (`SideNav`) beside it, for the developer tools: on a wide window the index has its own column
 * and scrolls on its own, so it is always there; on a narrow one the page starts with a button that opens it.
 */
export function SideNavLayout({ nav, browseLabel, closeLabel, children }: Props) {
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState(false);

  if (width >= sideNavFrom) {
    return (
      <View style={styles.wide}>
        <ScrollView style={styles.side} contentContainerStyle={styles.sideContent} keyboardShouldPersistTaps="handled">
          <SideNav {...nav} />
        </ScrollView>
        <View style={styles.page}>{children}</View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <Button label={browseLabel} variant="secondary" size="small" fit onPress={() => setOpen(true)} />
      </View>
      {children}
      {open ? (
        <Sheet onClose={() => setOpen(false)} closeLabel={closeLabel}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SideNav
              {...nav}
              onSelect={(key) => {
                nav.onSelect(key);
                setOpen(false);
              }}
            />
          </ScrollView>
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wide: { flex: 1, flexDirection: 'row' },
  side: { width: sideNavWidth, flexGrow: 0, borderRightWidth: 1, borderRightColor: colors.border },
  sideContent: { padding: pagePadding, paddingRight: spacing.l },
  page: { flex: 1, minWidth: 0 },
  bar: { paddingHorizontal: pagePadding, paddingTop: spacing.m, flexDirection: 'row' },
});
