import { StyleSheet, View } from 'react-native';

import { Button, Divider, EmptyState, Notice, Photo, Skeleton, Text, TextLink } from '@/components/ui';
import { SearchPlateDrawing, SpillDrawing } from '@/components/ui/drawings';
import { useLanguage } from '@/i18n';
import { colors, popupTitle, spacing, textStyles } from '@/theme';

/**
 * found: the page has a recipe. reading: it is still being read (after `motion.busyDelay`). none: no recipe data on it,
 * but its text can be read. blocked: a page the browser keeps closed to extensions. The others follow Save: saving, then
 * saved (on the account) or local (signed out: in this browser only), or failed, offline or limit (the day's imports).
 */
export type ExtensionPopupState = (typeof extensionPopupStates)[number];
export const extensionPopupStates = ['found', 'reading', 'none', 'blocked', 'saving', 'saved', 'local', 'failed', 'offline', 'limit'] as const;

const sheetWidth = 320;
/** 3:2, a little flatter than the app's 4:3 (chosen by the owner): Chrome gives a popup at most 600px before it scrolls. */
const photoHeight = Math.round((sheetWidth * 2) / 3);
/** As tall as the title and site that take its place. */
const readingHeight = popupTitle.lineHeight + textStyles.hint.lineHeight;

/**
 * How far an empty state moves up. A drawing leaves about 20 free above itself, and `EmptyState` has its own room for a
 * page: on top of the sheet's padding that was twice as much above the drawing as under the last line.
 */
const emptyLift = 20;

/**
 * Between `radius.large` (26), which clashed with the outlined button in the corner, and 40, which would run parallel to
 * its round end but looked too round (chosen by the owner).
 */
const sheetRadius = 32;

const nothing = () => {};

/**
 * The browser extension's popup (docs/features/browser-extension.md), out of the kit. The app never shows it: the
 * extension's build opens /dev/extension and copies each state's markup into the extension, whose script fills in the
 * recipe through the `popup:` test ids. The recipe here only stands in for it. `marking`: the icon already points out
 * pages with a recipe; that is turned on once, so the popup then no longer offers it.
 */
export function ExtensionPopup({ state, marking = false }: { state: ExtensionPopupState; marking?: boolean }) {
  const { t } = useLanguage();
  const hasRecipe = state !== 'none' && state !== 'blocked';
  const offers = state === 'found' || state === 'reading' || state === 'none';
  return (
    <View style={styles.frame}>
      <View style={styles.popup}>
        {hasRecipe ? (
          <View testID={state === 'reading' ? undefined : 'popup:photo'} style={styles.photo}>
            <Photo source={null} label="" fill />
          </View>
        ) : null}
        <View style={styles.body}>
          {hasRecipe && state !== 'reading' ? (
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
          {state === 'found' || state === 'reading' ? (
            <View style={styles.action}>
              <View testID="popup:save">
                <Button label={t(state === 'found' ? 'extension.save' : 'extension.reading')} busy={state === 'reading'} onPress={nothing} />
              </View>
              {/* There while the page is read too, so nothing moves when the recipe is found */}
              <View testID="popup:edit">
                <Button variant="secondary" wide label={t('extension.edit')} disabled={state === 'reading'} onPress={nothing} />
              </View>
            </View>
          ) : null}
          {state === 'saving' ? (
            <View style={styles.action}>
              <Button label={t('extension.saving')} busy onPress={nothing} />
              <Text variant="hint" style={styles.center}>
                {t('extension.savingHint')}
              </Text>
            </View>
          ) : null}
          {state === 'saved' || state === 'local' || state === 'failed' || state === 'offline' || state === 'limit' ? (
            <View testID="popup:outcome">
              <Outcome state={state} />
            </View>
          ) : null}
          {state === 'failed' || state === 'offline' ? (
            <View testID="popup:save">
              <Button label={t('extension.failedAction')} onPress={nothing} />
            </View>
          ) : null}
          {state === 'none' ? (
            <View testID="popup:save" style={[styles.empty, styles.action]}>
              <EmptyState drawing={SearchPlateDrawing} title={t('extension.noneTitle')} titleWeight="medium" text={t('extension.noneText')} />
              {/* As wide as the popup's other buttons, where the empty state's own is only as wide as its words */}
              <Button label={t('extension.noneAction')} onPress={nothing} />
            </View>
          ) : null}
          {state === 'blocked' ? (
            <View style={styles.empty}>
              <EmptyState drawing={SpillDrawing} title={t('extension.blockedTitle')} titleWeight="medium" text={t('extension.blockedText')} />
            </View>
          ) : null}
        </View>
        {/* Over the photo too, so a bright one doesn't run into the frame */}
        <View style={styles.outline} />
      </View>
      {/* On the frame: it isn't about this recipe, and in the sheet its last line ran into the corner */}
      {offers && !marking ? (
        <View testID="popup:offer" style={styles.offer}>
          <Text variant="hint">
            {t('extension.offer')} <TextLink label={t('extension.offerAction')} onPress={nothing} />
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** How the save turned out, in the buttons' place. */
function Outcome({ state }: { state: 'saved' | 'local' | 'failed' | 'offline' | 'limit' }) {
  const { t } = useLanguage();
  if (state === 'saved') return <Notice outcome="done" title={t('extension.savedTitle')} text={<TextLink label={t('extension.savedAction')} onPress={nothing} />} />;
  if (state === 'local')
    return (
      <Notice
        outcome="done"
        title={t('extension.localTitle')}
        text={
          <>
            {t('extension.localText')} <TextLink label={t('extension.localAction')} onPress={nothing} />
          </>
        }
      />
    );
  return (
    <Notice
      outcome="failed"
      title={t('extension.failedTitle')}
      text={
        state === 'limit' ? (
          <>
            {t('extension.limitText')} <TextLink label={t('extension.limitAction')} onPress={nothing} />
          </>
        ) : (
          t(state === 'offline' ? 'extension.offlineText' : 'extension.failedText')
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  // The browser draws the popup's window, corners included. So the popup is a rounded sheet on the app's frame, like
  // every page of the app
  frame: { alignSelf: 'flex-start', padding: spacing.s, backgroundColor: colors.frame },
  popup: { width: sheetWidth, overflow: 'hidden', borderRadius: sheetRadius, backgroundColor: colors.background },
  outline: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: sheetRadius, pointerEvents: 'none' },
  body: { padding: spacing.l, gap: spacing.m },
  photo: { height: photoHeight },
  reading: { height: readingHeight, justifyContent: 'center' },
  action: { gap: spacing.s },
  empty: { marginTop: -emptyLift },
  center: { textAlign: 'center' },
  offer: { width: sheetWidth, paddingTop: spacing.m, paddingHorizontal: spacing.l, paddingBottom: spacing.s },
});
