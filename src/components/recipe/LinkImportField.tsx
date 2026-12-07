import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text, TextField, useCompact, type TextFieldRef } from '@/components/ui';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { atlasScene } from '@/lib/atlas/frame';
import { importPhoto } from '@/lib/importPhoto';
import { importedRecipe, requestImport, setPendingImport, withScheme, type LinkImportError } from '@/lib/linkImport';
import { queueLink, setQueuedToast } from '@/lib/linkQueue';
import { allTags } from '@/lib/tags';
import { spacing } from '@/theme';

// Problems with the link itself show beside its label; the others, which no input is to blame for, under the button
type FieldProblem = 'invalid_url' | 'not_html' | 'no_recipe' | 'no_caption' | 'no_recipe_in_post';
type Problem = 'unreachable' | 'unavailable' | 'offline' | 'limit';
const fieldProblems: readonly LinkImportError[] = ['invalid_url', 'not_html', 'no_recipe', 'no_caption', 'no_recipe_in_post'];

/**
 * The link import on the Add page: paste a link, press Import, and the recipe opens in the form as a draft
 * (`/recipe/new?from=import`). On a phone the button sits under the field; with more room, beside it.
 */
export function LinkImportField() {
  const { t } = useLanguage();
  const compact = useCompact();
  const signedIn = useAccount().status === 'signedIn';
  const repository = useRecipeRepository();
  // The screen atlas can open it busy or with a problem (see src/lib/atlas/frame.web.ts)
  const [url, setUrl] = useState(() =>
    atlasScene('linkBusy') || atlasScene('linkNoRecipe') || atlasScene('linkOffline') ? 'https://www.example.com/recipes/lemon-pasta' : '',
  );
  const [busy, setBusy] = useState(() => atlasScene('linkBusy'));
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(() => (atlasScene('linkNoRecipe') ? 'no_recipe' : null));
  const [problem, setProblem] = useState<Problem | null>(() => (atlasScene('linkOffline') ? 'offline' : null));
  const input = useRef<TextFieldRef>(null);

  const fieldError: Record<FieldProblem, string> = {
    invalid_url: t('importLink.errorInvalid'),
    not_html: t('importLink.errorNotHtml'),
    no_recipe: t('importLink.errorNoRecipe'),
    no_caption: t('importLink.errorNoCaption'),
    no_recipe_in_post: t('importLink.errorNoRecipeInPost'),
  };
  // What to do about it, in place of the usual note under the field
  const fieldHint: Partial<Record<FieldProblem, string>> = {
    no_recipe: t('importLink.errorNoRecipeHint'),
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
    setBusy(true);
    setFieldProblem(null);
    setProblem(null);

    const address = withScheme(url);
    const result = await requestImport(address, allTags(await repository.list()));
    if ('error' in result && result.error === 'offline') {
      // Without a connection the link waits on the overview, and is read once there is one
      queueLink(address, Crypto.randomUUID());
      setQueuedToast();
      if (router.canGoBack()) router.dismissTo('/');
      else router.replace('/');
      return;
    }
    if ('error' in result) {
      setBusy(false);
      if (fieldProblems.includes(result.error)) {
        setFieldProblem(result.error as FieldProblem);
        input.current?.focus();
      } else {
        setProblem(result.error as Problem);
      }
      return;
    }

    const photo = result.draft.imageUrl ? await importPhoto(result.draft.imageUrl) : null;
    const { recipe, fills } = importedRecipe(result.draft, result.sourceUrl);
    setPendingImport({ recipe, fills, photo });
    // In place of the Add page, like "Write it yourself", so the saved recipe's back button leads to the list
    router.replace('/recipe/new?from=import');
  }

  const note = busy ? t('importLink.readingHint') : ((fieldProblem && fieldHint[fieldProblem]) ?? t('add.linkHint'));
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
        beside={compact ? undefined : button}
      />
      {compact ? button : null}
      {problem ? (
        <Text variant="error" accessibilityLiveRegion="polite">
          {problemText[problem]}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.l },
});
