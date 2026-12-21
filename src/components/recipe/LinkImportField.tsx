import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Button, IconButton, PasteButton, Presence, SheetPresence, Text, TextField, TextLink, useCompact, type TextFieldRef } from '@/components/ui';
import { XIcon } from '@/components/ui/icons';
import { keyOf } from '@/components/ui/interaction';
import { OpenPageSheet } from '@/components/recipe/OpenPageSheet';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { useExtensionOffer } from '@/lib/browserExtension';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { setUsedLink, useCopiedLink } from '@/lib/copiedLink';
import { finishExtensionHandoff, pendingExtensionHandoff } from '@/lib/extensionHandoff';
import { firstWebAddress, linkOrText } from '@/lib/copiedLinkRules';
import { importPhoto } from '@/lib/importPhoto';
import { importedRecipe, requestImport, setPendingImport, withScheme, type LinkImportError } from '@/lib/linkImport';
import { queueLink, setQueuedToast } from '@/lib/linkQueue';
import type { ImportedDraft } from '@/lib/recipeImport/jsonLd';
import { takeSharedLink } from '@/lib/sharedLink';
import { importFromText } from '@/lib/textImport';
import { allTags } from '@/lib/tags';
import { motion, spacing } from '@/theme';

// Problems with the link or text itself show beside its label; the others, which no input is to blame for, under the button
type FieldProblem = 'invalid_url' | 'not_html' | 'no_recipe' | 'blocked' | 'no_caption' | 'no_recipe_in_post' | 'no_recipe_in_text' | 'too_long';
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
 * (`/recipe/new?from=import`). The field takes a recipe's text too (`linkOrText`): then its note says so, its button
 * reads the recipe from the text, and Enter starts a new line. It is one line until it holds more, and grows with its
 * text up to 8 lines. On a phone the button sits under the field; with more room, beside it.
 */
export function LinkImportField({ copied: offerCopied = false, shared, onTakePhotos }: Props) {
  const { t } = useLanguage();
  const compact = useCompact();
  const signedIn = useAccount().status === 'signedIn';
  const repository = useRecipeRepository();
  // Taken once: the page gives the field a new key for each share
  const [sharedLink] = useState(() => (shared ? takeSharedLink(shared) : null));
  // Opened by the browser extension (web): the page it read is imported at once, like a shared link
  const [handoff] = useState(() => (offerCopied ? pendingExtensionHandoff() : null));
  const startLink = sharedLink ?? handoff?.url ?? null;
  const [url, setUrl] = useState(() => startLink ?? '');
  // The link the field holds because it was copied, while it still holds just that
  const [fromClipboard, setFromClipboard] = useState<string | null>(null);
  const [busy, setBusy] = useState(() => startLink !== null);
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  // Switched from the dev panel or the screen atlas (src/lib/knobs.ts): a link being read, one with no recipe in
  // it, a site that blocks apps, no connection, or a copied link offered
  const knobs = useKnobs('add');
  useOnKnob(knobs.link, (value) => {
    const text =
      value === 'text' || value === 'textBusy' || value === 'textTooLong' || value === 'textUnavailable'
        ? t('knobs.sample.pastedText')
        : value === 'textNoRecipe'
          ? t('knobs.sample.chatText')
          : null;
    setUrl(text ?? (value === 'copied' ? atlasCopiedLink : value ? atlasLink : ''));
    setFromClipboard(value === 'copied' ? atlasCopiedLink : null);
    setBusy(value === 'busy' || value === 'textBusy');
    setFieldProblem(
      value === 'noRecipe' ? 'no_recipe' : value === 'blocked' ? 'blocked' : value === 'textNoRecipe' ? 'no_recipe_in_text' : value === 'textTooLong' ? 'too_long' : null,
    );
    setProblem(value === 'offline' ? 'offline' : value === 'textUnavailable' ? 'unavailable' : null);
  });
  const input = useRef<TextFieldRef>(null);
  // The link whose page is open in the app (iOS and Android): a site that turned RecipeBuddy away, to log in to
  const [openPage, setOpenPage] = useState<string | null>(null);
  // Switched open, over the link that was turned away; what the page shows is the sheet's own (`OpenPageSheet`)
  useOnKnob(knobs.openPage, (value) => {
    const link = value === 'long' ? atlasLongLink : value ? atlasLink : null;
    setOpenPage(link);
    setUrl(link ? atlasLink : '');
    setFieldProblem(link ? 'blocked' : null);
  });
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
    // A link with a caption around it becomes the link; a recipe's text stays as it is
    const link = linkOrText(text).kind === 'link' ? firstWebAddress(text) : null;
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

  const content = linkOrText(url);
  const isText = content.kind === 'text';

  const fieldError: Record<FieldProblem, string> = {
    invalid_url: t('importLink.errorInvalid'),
    not_html: t('importLink.errorNotHtml'),
    no_recipe: t('importLink.errorNoRecipe'),
    blocked: t('importLink.errorBlocked'),
    no_caption: t('importLink.errorNoCaption'),
    no_recipe_in_post: t('importLink.errorNoRecipeInPost'),
    no_recipe_in_text: t('importText.errorNoRecipe'),
    too_long: t('importText.errorTooLong'),
  };
  // What to do about it, in place of the usual note under the field
  const fieldHint: Partial<Record<FieldProblem, string>> = {
    no_recipe: t('importLink.errorNoRecipeHint'),
    blocked: Platform.OS === 'web' ? t('importLink.errorBlockedHint') : t('importLink.errorBlockedHintApp'),
    no_caption: t('importLink.errorNoCaptionHint'),
    no_recipe_in_post: t('importLink.errorNoRecipeInPostHint'),
    no_recipe_in_text: t('importText.errorNoRecipeHint'),
    too_long: t('importText.errorTooLongHint'),
  };
  const problemText: Record<Problem, string> = {
    unreachable: t('importLink.errorUnreachable'),
    unavailable: isText ? t('importText.errorUnavailable') : t('importLink.errorUnavailable'),
    offline: t('importLink.errorOffline'),
    limit: signedIn ? t('importLink.errorLimitSignedIn') : t('importLink.errorLimit'),
  };

  async function submit() {
    if (busy || content.kind === 'empty') return;
    if (content.kind === 'text') {
      setBusy(true);
      setFieldProblem(null);
      setProblem(null);
      await readText(content.text);
      return;
    }
    // The address alone, without a caption typed or pasted around it
    const address = withScheme(content.url);
    if (blocked.current.has(address)) {
      setOpenPage(address);
      return;
    }
    setBusy(true);
    setFieldProblem(null);
    setProblem(null);
    await read(address);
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

  /** Reads the recipe in a pasted or shared text; the field is already busy. */
  async function readText(text: string) {
    const problem = await importFromText(text, allTags(await repository.list()));
    if (problem === null) {
      // In place of the Add page, like a link's recipe
      router.replace('/recipe/new?from=import');
      return;
    }
    setBusy(false);
    if (problem === 'no_recipe_in_text' || problem === 'too_long') {
      setFieldProblem(problem);
      input.current?.focus();
    } else {
      setProblem(problem === 'offline' || problem === 'limit' ? problem : 'unavailable');
    }
  }

  /** Opens an imported recipe in the form. */
  async function openImported(result: { draft: ImportedDraft; sourceUrl: string }) {
    await prepareImported(result);
    // In place of the Add page, like "Write it yourself", so the saved recipe's back button leads to the list
    router.replace('/recipe/new?from=import');
  }

  const holdsCopied = fromClipboard !== null && url === fromClipboard;
  // A shared link is read straight away, once
  // A shared text without a link in it is read as a recipe's text
  const startShared = useEffectEvent((shared: string) => {
    const kind = linkOrText(shared);
    if (kind.kind === 'text') void readText(kind.text);
    else if (kind.kind === 'link') void read(withScheme(kind.url));
  });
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
    ? isText
      ? t('importText.readingHint')
      : t('importLink.readingHint')
    : ((fieldProblem && fieldHint[fieldProblem]) ?? (holdsCopied ? t('importLink.copiedHint') : isText ? t('importText.note') : t('add.linkHint')));
  // In a desktop browser that can take the browser extension, a second line says where to get it. It stays while a
  // link is read (closing it would move the button under the pointer), and closes its room only if the extension turns
  // out to be installed after the page has shown. The sentence holds the link where each language puts it
  const extension = useExtensionOffer(knobs.extension === 'offered');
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
      label={busy ? t('importLink.reading') : isText ? t('importText.submit') : t('importLink.submit')}
      busy={busy}
      disabled={content.kind === 'empty'}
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
        autoCapitalize={isText ? 'sentences' : 'none'}
        autoCorrect={isText}
        // A recipe's text gets the usual keyboard, and Enter starts a new line in it; ⌘/Ctrl+Enter reads it (web)
        keyboardType={isText ? 'default' : 'url'}
        inputMode={isText ? 'text' : 'url'}
        returnKeyType={isText ? 'default' : 'go'}
        multiline
        minLines={1}
        maxLines={8}
        editable={!busy}
        onEnter={isText ? undefined : submit}
        onKeyPress={(event) => {
          const { key, mod } = keyOf(event);
          if (isText && key === 'Enter' && mod) {
            event.preventDefault();
            void submit();
          }
        }}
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
