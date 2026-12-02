import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, PageHeader, Screen, Text, TextField, TextLink, type TextFieldRef } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { importPhoto } from '@/lib/importPhoto';
import { recipeFromDraft, requestImport, setPendingImport, withScheme, type LinkImportError } from '@/lib/linkImport';
import { spacing } from '@/theme';

// Problems with the link itself show beside its label; the others, which no input is to blame for, under the button
type FieldProblem = 'invalid_url' | 'not_html' | 'no_recipe' | 'no_caption' | 'no_recipe_in_post';
const fieldProblems: readonly LinkImportError[] = ['invalid_url', 'not_html', 'no_recipe', 'no_caption', 'no_recipe_in_post'];

export default function ImportFromLinkScreen() {
  const { t } = useLanguage();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldProblem, setFieldProblem] = useState<FieldProblem | null>(null);
  const [problem, setProblem] = useState<'unreachable' | 'unavailable' | 'offline' | null>(null);
  const input = useRef<TextFieldRef>(null);

  const fieldError = {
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
  const problemText = {
    unreachable: t('importLink.errorUnreachable'),
    unavailable: t('importLink.errorUnavailable'),
    offline: t('importLink.errorOffline'),
  };

  async function submit() {
    if (busy) return;
    if (!url.trim()) {
      setFieldProblem('invalid_url');
      input.current?.focus();
      return;
    }
    setBusy(true);
    setFieldProblem(null);
    setProblem(null);

    const result = await requestImport(withScheme(url));
    if ('error' in result) {
      setBusy(false);
      if (fieldProblems.includes(result.error)) {
        setFieldProblem(result.error as FieldProblem);
        input.current?.focus();
      } else {
        setProblem(result.error as 'unreachable' | 'unavailable' | 'offline');
      }
      return;
    }

    const photo = result.draft.imageUrl ? await importPhoto(result.draft.imageUrl) : null;
    setPendingImport({ recipe: recipeFromDraft(result.draft, result.sourceUrl), photo });
    router.replace('/recipe/new?from=import');
  }

  const note = busy ? t('importLink.readingHint') : ((fieldProblem && fieldHint[fieldProblem]) ?? t('importLink.hint'));

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <PageHeader title={t('importLink.title')} />
      <View style={styles.form}>
        <TextField
          ref={input}
          label={t('importLink.link')}
          error={fieldProblem ? fieldError[fieldProblem] : null}
          note={note}
          value={url}
          onChangeText={(text) => {
            setUrl(text);
            setFieldProblem(null);
          }}
          placeholder={t('importLink.placeholder')}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          inputMode="url"
          returnKeyType="go"
          editable={!busy}
          onEnter={submit}
        />
        <View style={styles.action}>
          <Button label={busy ? t('importLink.reading') : t('importLink.submit')} busy={busy} onPress={submit} />
          {problem ? (
            <Text variant="error" accessibilityLiveRegion="polite">
              {problemText[problem]}
            </Text>
          ) : null}
        </View>
        <Text variant="hint" style={styles.center}>
          {t('importLink.noLink')} <TextLink label={t('importLink.writeInstead')} onPress={() => router.replace('/recipe/new')} />
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  action: { gap: spacing.s },
  center: { textAlign: 'center' },
});
