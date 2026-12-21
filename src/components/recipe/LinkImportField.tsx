import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Button, IconButton, PasteButton, Presence, SheetPresence, Text, TextField, TextLink, useCompact, type TextFieldRef } from '@/components/ui';
import { XIcon } from '@/components/ui/icons';
import { OpenPageSheet } from '@/components/recipe/OpenPageSheet';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { atlasScene } from '@/lib/atlas/frame';
import { useExtensionOffer } from '@/lib/browserExtension';
import { setUsedLink, useCopiedLink } from '@/lib/copiedLink';
import { finishExtensionHandoff, pendingExtensionHandoff } from '@/lib/extensionHandoff';
import { firstWebAddress } from '@/lib/copiedLinkRules';
import { importPhoto } from '@/lib/importPhoto';
import { importedRecipe, requestImport, setPendingImport, withScheme, type LinkImportError } from '@/lib/linkImport';
import { queueLink, setQueuedToast } from '@/lib/linkQueue';
import type { ImportedDraft } from '@/lib/recipeImport/jsonLd';
import { takeSharedLink } from '@/lib/sharedLink';
import { allTags } from '@/lib/tags';
import { motion, spacing } from '@/theme';

// Problems with the link itself show beside its label; the others, which no input is to blame for, under the button
type FieldProblem = 'invalid_url' | 'not_html' | 'no_recipe' | 'blocked' | 'no_caption' | 'no_recipe_in_post';
type Problem = 'unreachable' | 'unavailable' | 'offline' | 'limit';
const fieldProblems: readonly LinkImportError[] = ['invalid_url', 'not_html', 'no_recipe', 'blocked', 'no_caption', 'no_recipe_in_post'];

// Stands in for the link in the extension line's sentence, where it is split
const linkMarker = '\u0000';

const atlasLink = 'https://www.example.com/recipes/lemon-pasta';
/** The recipe of an import, with its cover photo, waiting for the form. */
async function prepareImported(result: { draft: ImportedDraft; sourceUrl: string }) {
  const photo = result.draft.imageUrl ? await importPhoto(result.draft.imageUrl) : null;
  const { recipe, fills } = importedRecipe(result.draft, result.sourceUrl);
  setPendingImport({ recipe, fills, photo });
}

const atlasLongLink = 'https://www.thesplendidtableofamericanhomecooking.org/recipes/lemon-pasta';
const openPageScene = () =>
  atlasScene('openPage') ||
  atlasScene('openPageFound') ||
  atlasScene('openPageReading') ||
  atlasScene('openPageNoRecipe') ||
  atlasScene('openPageLong') ||
  atlasScene('openPageBlocked');
// Long, so the atlas shows how a copied address is cut at the cross
const atlasCopiedLink = 'https://www.example.com/recipes/2024/spring/lemon-pasta-with-ricotta-and-peas.html';

type Props = {
  /**
   * Puts a link the person copied into the empty field (Android), or offers iOS's Paste button in it; on the Add page
   * only. Its note then says where the link came from, and a cross clears it for good.
   */
  copied?: boolean;
  /**
   * Opened by a share from another app (the Add page's `shared` parameter, new for every share): what was shared goes
   * into the field and is read at once, as if Import was pressed.
   */
  shared?: string;
  /** "Take photos instead" in the open page of a site that turned RecipeBuddy away: the Add page's photo choice. */
  onTakePhotos?: () => void;
};

/**
 * The link import on the Add page: paste a link, press Import, and the recipe opens in the form as a draft
 * (`/recipe/new?from=import`). On a phone the button sits under the field; with more room, beside it.
 */
export function LinkImportField({ copied: offerCopied = false, shared, onTakePhotos }: Props) {
  const { t } = useLanguage();
  const compact = useCompact();
  const signedIn = useAccount().status === 'signedIn';
  const repository = useRecipeRepository();
  // The screen atlas can open it busy or with a problem (see src/lib/atlas/frame.web.ts)
  // Taken once: the page gives the field a new key for each share
  const [sharedLink] = useState(() => (shared ? takeSharedLink(shared) : null));
  // Opened by the browser extension (web): the page it read is imported at once, like a shared link
  const [handoff] = useState(() => (offerCopied ? pendingExtensionHandoff() : null));
  const startLink = sharedLink ?? handoff?.url ?? null;
  const [url, setUrl] = useState(() =>
    startLink !== null
      ? startLink
      : atlasScene('linkBusy') ||
          atlasScene('linkNoRecipe') ||
          atlasScene('linkBlocked') ||
          atlasScene('linkOffline') ||
          atlasScene('extensionHintNoRecipe') ||
          atlasScene('extensionHintBlocked') ||
          openPageScene()
        ? atlasLink
        : atlasScene('copiedLink')
          ? atlasCopiedLink
          : '',
  );
  // The link the field holds because it was copied, while it still holds just that
  const [fromClipboard, setFromClipboard] = useState<string | null>(() => (atlasScene('copiedLink') ? atlasCopiedLink : null));
  const [busy, setBusy] = useState(() => startLink !== null || atlasScene('linkBusy'));
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(() =>
    atlasScene('linkNoRecipe') || atlasScene('extensionHintNoRecipe') 
      ? 'no_recipe'
      : atlasScene('linkBlocked') || atlasScene('extensionHintBlocked') || openPageScene()
        ? 'blocked'
        : null,
  );
  const [problem, setProblem] = useState<Problem | null>(() => (atlasScene('linkOffline') ? 'offline' : null));
  const input = useRef<TextFieldRef>(null);
  // The link whose page is open in the app (iOS and Android): a site that turned RecipeBuddy away, to log in to
  const [openPage, setOpenPage] = useState<string | null>(() => (atlasScene('openPageLong') ? atlasLongLink : openPageScene() ? atlasLink : null));
  // Links turned away during this visit: Import recipe opens their page at once instead of trying again
  const blocked = useRef(new Set<string>());
  // Only into an empty field: what the person typed is never replaced
  const copied = useCopiedLink(
    offerCopied,
    // An empty field, or one that still holds only an earlier copied link (a newer one replaces it)
    () => !busy && (!url.trim() || url === fromClipboard),
    (link) => {
      if (busy || (url.trim() && url !== fromClipboard)) return;
      setUrl(link);
      setFromClipboard(link);
    },
  );
  // iOS can't tell one copied link from the next before it is pasted: once one is cleared, Paste stays away this visit
  const [pasteDeclined, setPasteDeclined] = useState(false);

  function takePasted(text: string) {
    const link = firstWebAddress(text);
    setUrl(link ?? text.trim());
    setFromClipboard(link);
    setFieldProblem(null);
    setProblem(null);
  }

  function clearCopied() {
    if (busy) return;
    if (fromClipboard) setUsedLink(fromClipboard);
    setPasteDeclined(true);
    setUrl('');
    setFromClipboard(null);
    setFieldProblem(null);
    setProblem(null);
  }

  const fieldError: Record<FieldProblem, string> = {
    invalid_url: t('importLink.errorInvalid'),
    not_html: t('importLink.errorNotHtml'),
    no_recipe: t('importLink.errorNoRecipe'),
    blocked: t('importLink.errorBlocked'),
    no_caption: t('importLink.errorNoCaption'),
    no_recipe_in_post: t('importLink.errorNoRecipeInPost'),
  };
  // What to do about it, in place of the usual note under the field
  const fieldHint: Partial<Record<FieldProblem, string>> = {
    no_recipe: t('importLink.errorNoRecipeHint'),
    blocked: Platform.OS === 'web' ? t('importLink.errorBlockedHint') : t('importLink.errorBlockedHintApp'),
    no_caption: t('importLink.errorNoCaptionHint'),
    no_recipe_in_post: t('importLink.errorNoRecipeInPostHint'),
  };
  const problemText: Record<Problem, string> = {
    unreachable: t('importLink.errorUnreachable'),
    unavailable: t('importLink.errorUnavailable'),
    offline: t('importLink.errorOffline'),
    limit: signedIn ? t('importLink.errorLimitSignedIn') : t('importLink.errorLimit'),
  };

  async function submit() {
    if (busy || !url.trim()) return;
    if (blocked.current.has(withScheme(url))) {
      setOpenPage(withScheme(url));
      return;
    }
    setBusy(true);
    setFieldProblem(null);
    setProblem(null);
    await read(withScheme(url));
  }

  /** Imports the link; the field is already busy. `page` is the page as the browser extension handed it over. */
  async function read(address: string, page?: { html: string; finalUrl: string }) {
    const result = await requestImport(address, allTags(await repository.list()), page);
    if ('error' in result && result.error === 'offline') {
      // Without a connection the link waits on the overview, and is read once there is one
      queueLink(address, Crypto.randomUUID());
      // Once queued or imported, a copied link isn't put in the field again
      setUsedLink(address);
      setQueuedToast();
      if (router.canGoBack()) router.dismissTo('/');
      else router.replace('/');
      return;
    }
    if ('error' in result) {
      setBusy(false);
      // A site that turns apps away: on iOS and Android its page opens at once, to log in or show it's a person
      const opening = result.error === 'blocked' && Platform.OS !== 'web';
      if (opening) {
        blocked.current.add(address);
        setOpenPage(address);
      }
      if (fieldProblems.includes(result.error)) {
        // Something about the link itself (no recipe there): trying it again on the next visit wouldn't help
        setUsedLink(address);
        setFieldProblem(result.error as FieldProblem);
        // Not under an opening sheet: its keyboard would squeeze the sheet
        if (!opening) input.current?.focus();
      } else {
        setProblem(result.error as Problem);
      }
      return;
    }

    setUsedLink(address);
    await openImported(result);
  }

  /** Opens an imported recipe in the form. */
  async function openImported(result: { draft: ImportedDraft; sourceUrl: string }) {
    await prepareImported(result);
    // In place of the Add page, like "Write it yourself", so the saved recipe's back button leads to the list
    router.replace('/recipe/new?from=import');
  }

  const holdsCopied = fromClipboard !== null && url === fromClipboard;
  // A shared link is read straight away, once
  const startShared = useEffectEvent((link: string) => void read(withScheme(link)));
  useEffect(() => {
    if (sharedLink) startShared(sharedLink);
  }, [sharedLink]);
  const startHandoff = useEffectEvent((address: string, html: string) => {
    finishExtensionHandoff();
    void read(address, { html, finalUrl: address });
  });
  useEffect(() => {
    if (handoff) startHandoff(handoff.url, handoff.page);
  }, [handoff]);

  const noteText = busy
    ? t('importLink.readingHint')
    : ((fieldProblem && fieldHint[fieldProblem]) ?? (holdsCopied ? t('importLink.copiedHint') : t('add.linkHint')));
  // In a desktop browser that can take the browser extension, a second line says where to get it. It stays while a
  // link is read (closing it would move the button under the pointer), and closes its room only if the extension turns
  // out to be installed after the page has shown. The sentence holds the link where each language puts it
  const extension = useExtensionOffer();
  const [beforeLink, afterLink = ''] = t('add.extensionHint', { link: linkMarker }).split(linkMarker);
  const note = offerCopied ? (
    <>
      <Text variant="hint">{noteText}</Text>
      <Presence
        items={
          extension
            ? [
                {
                  key: 'extension',
                  node: (
                    <Text variant="hint">
                      {beforeLink}
                      <TextLink
                        role="link"
                        label={t('add.extensionLink', { browser: extension.browser })}
                        onPress={() => Linking.openURL(extension.storeUrl)}
                      />
                      {afterLink}
                    </Text>
                  ),
                },
              ]
            : []
        }
      />
    </>
  ) : (
    noteText
  );
  // The cross stays while reading (pressing it does nothing then), so the text keeps its room and doesn't jump
  const trailing = holdsCopied ? (
    <IconButton size="small" tone="muted" icon={XIcon} label={t('importLink.clear')} onPress={clearCopied} />
  ) : !busy && copied.canPaste && !pasteDeclined && !url ? (
    <PasteButton onPaste={takePasted} />
  ) : undefined;
  const button = (
    <Button
      label={busy ? t('importLink.reading') : t('importLink.submit')}
      busy={busy}
      disabled={!url.trim()}
      onPress={submit}
      fit={!compact}
    />
  );

  return (
    <View style={styles.block}>
      <TextField
        ref={input}
        label={t('add.linkLabel')}
        error={fieldProblem ? fieldError[fieldProblem] : null}
        note={note}
        value={url}
        onChangeText={(text) => {
          setUrl(text);
          if (text !== fromClipboard) setFromClipboard(null);
          setFieldProblem(null);
          setProblem(null);
        }}
        placeholder={t('importLink.placeholder')}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        inputMode="url"
        returnKeyType="go"
        editable={!busy}
        onEnter={submit}
        trailing={trailing}
        beside={compact ? undefined : button}
      />
      {compact ? button : null}
      {problem ? (
        <Text variant="error" accessibilityLiveRegion="polite">
          {problemText[problem]}
        </Text>
      ) : null}
      <SheetPresence>
        {openPage ? (
          <OpenPageSheet
            url={openPage}
            tags={async () => allTags(await repository.list())}
            onClose={() => setOpenPage(null)}
            onTakePhotos={() => {
              setOpenPage(null);
              // Once this sheet has gone: two sheets never show at once
              if (onTakePhotos) setTimeout(onTakePhotos, motion.back + 50);
            }}
            onImported={async (result) => {
              setUsedLink(openPage);
              // The sheet plays its way out first, then the form opens, so it never vanishes over the form
              const ready = prepareImported(result);
              setOpenPage(null);
              await Promise.all([ready, new Promise((done) => setTimeout(done, motion.back))]);
              router.replace('/recipe/new?from=import');
            }}
          />
        ) : null}
      </SheetPresence>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.l },
});
