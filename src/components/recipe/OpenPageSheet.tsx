import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { KeyboardEvents } from 'react-native-keyboard-controller';

import { Button, FilledMark, Presence, Sheet, Text, useReduceMotion, WebWindow } from '@/components/ui';
import { Animated } from '@/components/ui/animated';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { atlasPage } from '@/lib/atlas/webPages';
import { atlasScene } from '@/lib/atlas/frame';
import { recipeFound } from '@/lib/recipeImport/browserPage';
import { maxPageBytes, trimPage } from '@/lib/recipeImport/trimPage';
import { requestImport, type LinkImportError, type LinkImportResult } from '@/lib/linkImport';
import { shortSource } from '@/lib/source';
import { motion, spacing } from '@/theme';

type Props = {
  /** The link that couldn't be read on its own. */
  url: string;
  /** The collection's tags, for the tags the import suggests. */
  tags: () => Promise<string[]>;
  onClose: () => void;
  /** Closes the sheet and offers photos instead. */
  onTakePhotos: () => void;
  /** The recipe was read from the open page: close the sheet and open it in the form. */
  onImported: (result: Extract<LinkImportResult, { draft: unknown }>) => Promise<void>;
};

/** What went wrong: the page couldn't be loaded, or the last import of it (on that page's HTML). */
type Problem = { kind: 'load' } | { kind: LinkImportError; html: string };

/**
 * The page of a site that turned RecipeBuddy away (a login, an "are you a person" check), opened at once in a tall
 * sheet (spec mock `docs/mocks/open-the-page.html`): the site and a line on why, the page in its own window, and
 * Import recipe, which stays disabled until the page has a recipe on it (`recipeFound`). iOS and Android; the web
 * shows it only in the catalog and the atlas.
 */
export function OpenPageSheet({ url, tags, onClose, onTakePhotos, onImported }: Props) {
  const { t } = useLanguage();
  const signedIn = useAccount().status === 'signedIn';
  const reduce = useReduceMotion();
  const site = shortSource(url) ?? url;
  // The page as it is shown, latest first; the atlas opens it found, reading or with nothing found
  const [page, setPage] = useState<{ html: string; finalUrl: string } | null>(null);
  const [busy, setBusy] = useState(() => atlasScene('openPageReading'));
  const [problem, setProblem] = useState<Problem | null>(() =>
    atlasScene('openPageNoRecipe') ? { kind: 'no_recipe', html: trimPage(atlasPage(false)) } : null,
  );
  const found = page !== null && recipeFound(page.html);
  const [keyboardUp, setKeyboardUp] = useState(false);
  // Closed while the import was reading: its answer opens nothing
  const closed = useRef(false);
  useEffect(
    () => () => {
      closed.current = true;
    },
    [],
  );

  // The buttons wait under the keyboard while the person types on the page (a login), so the page keeps the room; from
  // the keyboard's first moment, so the window grows with it rather than by a jump once it is up
  useEffect(() => {
    const show = KeyboardEvents.addListener('keyboardWillShow', () => setKeyboardUp(true));
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setKeyboardUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const onPage = useCallback(({ html, url: at }: { html: string; url: string }) => {
    const trimmed = trimPage(html);
    if (trimmed && trimmed.length <= maxPageBytes) setPage({ html: trimmed, finalUrl: at });
  }, []);
  const onLoadError = useCallback(() => setProblem({ kind: 'load' }), []);

  // An import's problem belongs to the page it was tried on: once the page changes, it goes and Import can try again
  const current = problem && (problem.kind === 'load' ? page === null : page !== null && problem.html === page.html) ? problem : null;
  const canImport = found && !busy && !current;

  // Asking turns into found as one cross-fade in the same room (out, then in, over motion.fast each), both ways
  const [fade] = useState(() => new Animated.Value(found ? 1 : 0));
  useEffect(() => {
    if (reduce) {
      fade.setValue(found ? 1 : 0);
      return;
    }
    const animation = Animated.timing(fade, { toValue: found ? 1 : 0, duration: motion.fast * 2, useNativeDriver: Platform.OS !== 'web' });
    animation.start();
    return () => animation.stop();
  }, [found, reduce, fade]);

  async function importPage() {
    if (!page || !canImport) return;
    setBusy(true);
    setProblem(null);
    const result = await requestImport(url, await tags(), page);
    if (closed.current) return;
    if ('error' in result) {
      setBusy(false);
      setProblem({ kind: result.error, html: page.html });
      return;
    }
    await onImported(result);
  }

  const problemText = (kind: Problem['kind']) =>
    kind === 'load'
      ? t('importLink.errorUnreachable')
      : kind === 'no_recipe' || kind === 'no_recipe_in_post'
        ? t('openPage.errorNoRecipe')
        : kind === 'offline'
          ? t('importLink.errorOffline')
          : kind === 'limit'
            ? signedIn
              ? t('importLink.errorLimitSignedIn')
              : t('importLink.errorLimit')
            : t('importLink.errorUnavailable');

  return (
    <Sheet tall onClose={onClose} closeLabel={t('openPage.close')}>
      <View style={styles.head}>
        <Text variant="heading">{t('openPage.title', { site })}</Text>
        {/* Found takes the asking line's room, so the window under it never moves */}
        <View>
          <Animated.View
            style={{ opacity: fade.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] }) }}
            accessibilityElementsHidden={found}
            importantForAccessibility={found ? 'no-hide-descendants' : 'auto'}
          >
            <Text variant="hint">{t('openPage.line')}</Text>
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[styles.found, { opacity: fade.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }]}
            accessibilityElementsHidden={!found}
            importantForAccessibility={found ? 'auto' : 'no-hide-descendants'}
          >
            <FilledMark label={t('openPage.found')} />
            <Text variant="hint" accessibilityLiveRegion="polite">
              {found ? t('openPage.foundLine') : ''}
            </Text>
          </Animated.View>
        </View>
      </View>
      <WebWindow
        url={url}
        onPage={onPage}
        onLoadError={onLoadError}
        preview={atlasPage(atlasScene('openPageFound') || atlasScene('openPageReading'))}
        style={styles.window}
      />
      {keyboardUp ? null : (
        <View style={styles.foot}>
          <Presence
            items={
              current
                ? [
                    {
                      key: 'problem',
                      node: (
                        <Text variant="error" accessibilityLiveRegion="polite" style={styles.problem}>
                          {problemText(current.kind)}
                        </Text>
                      ),
                    },
                  ]
                : []
            }
          />
          <Button
            label={busy ? t('importLink.reading') : t('importLink.submit')}
            busy={busy}
            disabled={!canImport && !busy}
            onPress={importPage}
          />
          <Button variant="text" wide label={t('openPage.photos')} onPress={onTakePhotos} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: spacing.xl, gap: spacing.xs },
  // The mark and its line, exactly two of the hint's lines: no gap, so it never overhangs the asking line's room
  found: { position: 'absolute', top: 0, left: 0, right: 0 },
  window: { marginHorizontal: spacing.l },
  foot: { paddingHorizontal: spacing.xl, gap: spacing.xs },
  problem: { paddingBottom: spacing.s },
});
