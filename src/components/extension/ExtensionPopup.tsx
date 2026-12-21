import { StyleSheet, View } from 'react-native';

import { Button, Divider, EmptyState, Photo, Skeleton, Text, TextLink } from '@/components/ui';
import { SearchPlateDrawing, SpillDrawing } from '@/components/ui/drawings';
import { useLanguage } from '@/i18n';
import { colors, popupTitle, radius, spacing, textStyles } from '@/theme';

/**
 * found: the page has a recipe. reading: it is still being read (after `motion.busyDelay`). none: no recipe data on it,
 * but its text can be read. blocked: a page the browser keeps closed to extensions.
 */
export type ExtensionPopupState = 'found' | 'reading' | 'none' | 'blocked';

const sheetWidth = 320;
/** Flatter than the app's 4:3: Chrome gives a popup at most 600px, and the German one has to fit without scrolling. */
const photoHeight = 136;
/** As tall as the title and site that take its place. */
const readingHeight = popupTitle.lineHeight + textStyles.hint.lineHeight;

/**
 * How far an empty state moves up. A drawing leaves about 20 free above itself, and `EmptyState` has its own room for a
 * page: on top of the sheet's padding that was twice as much above the drawing as under the last line.
 */
const emptyLift = 20;

const nothing = () => {};

/**
 * The browser extension's popup (docs/features/browser-extension.md), out of the kit. The app never shows it: the
 * extension's build opens /dev/extension and copies each state's markup into the extension, whose script fills in the
 * recipe through the `popup:` test ids. The recipe here only stands in for it. `marking`: the icon already points out
 * pages with a recipe; that is turned on once, so the popup then no longer offers it.
 */
export function ExtensionPopup({ state, marking = false }: { state: ExtensionPopupState; marking?: boolean }) {
  const { t } = useLanguage();
  const hasRecipe = state === 'found' || state === 'reading';
  return (
    <View style={styles.frame}>
      <View style={styles.popup}>
        {hasRecipe ? (
          <View testID={state === 'found' ? 'popup:photo' : undefined} style={styles.photo}>
            <Photo source={null} label="" fill />
          </View>
        ) : null}
        <View style={styles.body}>
          {state === 'found' ? (
            <View>
              <View testID="popup:title">
                <Text variant="cardTitle" style={popupTitle}>
                  {t('extension.sampleTitle')}
                </Text>
              </View>
              <View testID="popup:site">
                <Text variant="hint">example.com</Text>
              </View>
            </View>
          ) : null}
          {state === 'reading' ? (
            <View style={styles.reading} testID="popup:lines" aria-hidden>
              <Skeleton label={t('extension.reading')} />
            </View>
          ) : null}
          {hasRecipe ? <Divider tight /> : null}
          {hasRecipe ? (
            <View style={styles.action}>
              <View testID="popup:save">
                <Button label={t(state === 'found' ? 'extension.save' : 'extension.reading')} busy={state === 'reading'} onPress={nothing} />
              </View>
              <Text variant="hint" style={styles.center}>
                {t('extension.saveHint')}
              </Text>
            </View>
          ) : null}
          {state === 'none' ? (
            <View testID="popup:save" style={[styles.empty, styles.emptyAction]}>
              <EmptyState
                drawing={SearchPlateDrawing}
                title={t('extension.noneTitle')}
                titleWeight="medium"
                text={t('extension.noneText')}
                action={{ label: t('extension.noneAction'), onPress: nothing }}
              />
            </View>
          ) : null}
          {state === 'blocked' ? (
            <View style={styles.empty}>
              <EmptyState drawing={SpillDrawing} title={t('extension.blockedTitle')} titleWeight="medium" text={t('extension.blockedText')} />
            </View>
          ) : null}
          {state !== 'blocked' && !marking ? (
            <View testID="popup:offer" style={styles.offer}>
              <Divider tight />
              <Text variant="hint">
                {t('extension.offer')} <TextLink label={t('extension.offerAction')} onPress={nothing} />
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The browser draws the popup's window, corners included. So the popup is a rounded sheet on the app's frame, like
  // every page of the app
  frame: { alignSelf: 'flex-start', padding: spacing.s, backgroundColor: colors.frame },
  popup: { width: sheetWidth, overflow: 'hidden', borderRadius: radius.large, backgroundColor: colors.background },
  body: { padding: spacing.l, gap: spacing.m },
  photo: { height: photoHeight },
  reading: { height: readingHeight, justifyContent: 'center' },
  action: { gap: spacing.s },
  empty: { marginTop: -emptyLift },
  // As much room above the divider as under it
  emptyAction: { marginBottom: -spacing.s },
  center: { textAlign: 'center' },
  offer: { gap: spacing.m },
});
