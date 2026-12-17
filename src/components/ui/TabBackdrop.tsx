import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

import { useShrinkingTitleSize } from './ShrinkingTitle';

/** Called by the first `Screen` in a tab once it is there, so the stand-in behind it can go. */
const PageShown = createContext<(() => void) | null>(null);

/** A `Screen` tells the tab it is drawn. */
export function useReportPageShown() {
  const shown = useContext(PageShown);
  useEffect(() => {
    shown?.();
  }, [shown]);
}

/**
 * A tab's page as it will look, behind it until it is drawn: the frame with the sheet under the title's band. A tab's
 * page renders a moment after its tab is chosen the first time, and in that moment only the frame showed, with the tab
 * bar's fade in the sheet's color over it. The tab's own page has no background of its own (`tabPage`), so this shows
 * through until the page covers it; then it goes, so nothing of it can show past the page (a bounce at the top).
 */
export function TabBackdrop({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  const report = useCallback(() => setShown(true), []);
  const size = useShrinkingTitleSize();
  return (
    <View style={styles.tab}>
      {shown ? null : (
        <View pointerEvents="none" style={styles.frame}>
          <View style={[styles.sheet, { top: size.top }]} />
        </View>
      )}
      <PageShown.Provider value={report}>{children}</PageShown.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1 },
  frame: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.frame },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.background, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
});
