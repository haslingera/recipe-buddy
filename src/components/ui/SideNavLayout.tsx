import { useState, type ComponentProps, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { pagePadding, spacing } from '@/theme';

import { Button } from './Button';
import { Panes } from './Panes';
import { Sheet, SheetPresence } from './Sheet';
import { SideNav } from './SideNav';
import { useWindowWidth } from './useCompact';

/** From this window width the index stays beside the page; narrower, a button opens it in a sheet. */
export const sideNavFrom = 900;

type Props = {
  nav: ComponentProps<typeof SideNav>;
  /** The button that opens the index on a narrow window. */
  browseLabel: string;
  closeLabel: string;
  /** The name of the line that resizes the index. */
  resizeLabel: string;
  /** A column of controls on the right, from `sideNavFrom` on (narrower, the page holds them itself). */
  aside?: ReactNode;
  asideResizeLabel?: string;
  /** Where the columns' widths are kept. */
  storageKey: string;
  /** The page, usually a `Screen`. */
  children: ReactNode;
};

/**
 * A page with an index (`SideNav`) beside it, for the developer tools: on a wide window the index has its own column
 * (and optionally controls another on the right), both resizable and scrolling on their own, so they are always
 * there; on a narrow one the page starts with a button that opens the index.
 */
export function SideNavLayout({ nav, browseLabel, closeLabel, resizeLabel, aside, asideResizeLabel, storageKey, children }: Props) {
  const width = useWindowWidth();
  const [open, setOpen] = useState(false);

  if (width >= sideNavFrom) {
    return (
      <Panes left={<SideNav {...nav} />} right={aside} storageKey={storageKey} leftLabel={resizeLabel} rightLabel={asideResizeLabel}>
        {children}
      </Panes>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <Button label={browseLabel} variant="secondary" size="small" fit onPress={() => setOpen(true)} />
      </View>
      {children}
      <SheetPresence>
        {open ? (
          <Sheet untitled onClose={() => setOpen(false)} closeLabel={closeLabel}>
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
      </SheetPresence>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minWidth: 0 },
  bar: { paddingHorizontal: pagePadding, paddingTop: spacing.m, flexDirection: 'row' },
});
