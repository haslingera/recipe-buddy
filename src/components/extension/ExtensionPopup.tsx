import { StyleSheet, View } from 'react-native';

import { Button, Card, Divider, EmptyState, IconFacts, Photo, Skeleton, Text, TextLink, Toggle } from '@/components/ui';
import { SearchPlateDrawing, SpillDrawing } from '@/components/ui/drawings';
import { ClockIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { colors, labelGap, radius, spacing, textStyles } from '@/theme';

/**
 * found: the page has a recipe. reading: it is still being read (after `motion.busyDelay`). none: no recipe data on it,
 * but its text can be read. blocked: a page the browser keeps closed to extensions.
 */
export type ExtensionPopupState = 'found' | 'reading' | 'none' | 'blocked';

const sheetWidth = 320;
/** Flatter than the app's 4:3: Chrome gives a popup at most 600px, and the German one has to fit without scrolling. */
const photoHeight = 136;
/** As tall as the title, site and times that take its place. The times usually take two lines in German. */
const readingHeight = (timeLines: number) =>
  textStyles.cardTitle.lineHeight + textStyles.hint.lineHeight + timeLines * textStyles.body.lineHeight + 2 * spacing.xs;

const nothing = () => {};
// Stands in for the link in the sentence, where it is split
const linkMarker = '\u0000';

/**
 * The browser extension's popup (docs/features/browser-extension.md), out of the kit. The app never shows it: the
 * extension's build opens /dev/extension and copies each state's markup into the extension, whose script fills in the
 * recipe through the `popup:` test ids. The recipe here only stands in for it.
 `marking`: "Mark pages with a
 * recipe" is on; it is set once, so the switch then makes room for one quiet line.
 */
export function ExtensionPopup({ state, marking = false }: { state: ExtensionPopupState; marking?: boolean }) {
  const { t, language } = useLanguage();
  const [beforeLink, afterLink] = t('extension.marked', { link: linkMarker }).split(linkMarker);
  return (
    <View style={styles.frame}>
      <View style={styles.popup}>
        {state === 'found' ? (
          <Card
            media={
              <View testID="popup:photo" style={styles.photo}>
                <Photo source={null} label="" fill />
              </View>
            }
          >
            <View testID="popup:title">
              <Text variant="cardTitle">{t('extension.sampleTitle')}</Text>
            </View>
            <View testID="popup:site">
              <Text variant="hint">example.com</Text>
            </View>
            <View testID="popup:facts">
              <IconFacts
                icon={ClockIcon}
                facts={[
                  { value: formatMinutes(10, t), label: t('detail.prepLabel') },
                  { value: formatMinutes(25, t), label: t('detail.cookLabel') },
                ]}
              />
            </View>
          </Card>
        ) : null}
        {state === 'reading' ? (
          <Card
            media={
              <View style={styles.photo}>
                <Photo source={null} label="" fill />
              </View>
            }
          >
            <View style={{ minHeight: readingHeight(language === 'de' ? 2 : 1) }} testID="popup:lines" aria-hidden>
              <Skeleton lines={3} label={t('extension.reading')} />
            </View>
          </Card>
        ) : null}
        {state === 'found' || state === 'reading' ? (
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
          <View testID="popup:save">
            <EmptyState
              drawing={SearchPlateDrawing}
              title={t('extension.noneTitle')}
              text={t('extension.noneText')}
              action={{ label: t('extension.noneAction'), onPress: nothing }}
            />
          </View>
        ) : null}
        {state === 'blocked' ? <EmptyState drawing={SpillDrawing} title={t('extension.blockedTitle')} text={t('extension.blockedText')} /> : null}
        {state !== 'blocked' ? (
          <>
            <Divider tight />
            {marking ? (
              <View testID="popup:marked">
                <Text variant="hint">
                  {beforeLink}
                  <TextLink label={t('extension.markedOff')} onPress={nothing} />
                  {afterLink}
                </Text>
              </View>
            ) : (
              <View testID="popup:option" style={styles.option}>
                <View testID="popup:toggle">
                  <Toggle size="small" label={t('extension.mark')} value={false} onChange={nothing} />
                </View>
                <Text variant="hint">{t('extension.markHint')}</Text>
              </View>
            )}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The browser draws the popup's window, corners included. So the popup is a rounded sheet on the app's frame, like
  // every page of the app
  frame: { alignSelf: 'flex-start', padding: spacing.s, backgroundColor: colors.frame },
  popup: { width: sheetWidth, padding: spacing.l, gap: spacing.m, borderRadius: radius.large, backgroundColor: colors.background },
  photo: { height: photoHeight },
  action: { gap: spacing.s },
  center: { textAlign: 'center' },
  // Room for the switch's focus ring above the words under it
  option: { gap: labelGap },
});
