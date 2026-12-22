import { useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePageTrail } from '@/components/navigation/pageTrail';
import { AnswerDock, Appear, Button, CheckRow, controlMetrics, EmptyState, haptics, PageHeader, QuestionCard, Screen, Skeleton, Text, useCompact, usePageSubmitRoom, type CardSide, type QuestionCardRef } from '@/components/ui';
import { CardsDoneDrawing, ChefHatDrawing, SpillDrawing } from '@/components/ui/drawings';
import { useLanguage } from '@/i18n';
import { tidyStage } from '@/lib/atlas/tidyTags';
import { namesLine } from '@/lib/collections';
import { useKnobs } from '@/lib/knobs';
import { useTagTidy, type TidyCard } from '@/lib/useTagTidy';
import { contentWidth, spacing } from '@/theme';

// A question names this many of its recipes, then how many more there are
const namedRecipes = 3;
// Tags that are said of a dish rather than being a kind of one: "Are these vegetarian too?"
const diets = new Set(['vegetarian', 'vegan', 'vegetarisch', 'gluten-free', 'glutenfrei', 'dairy-free', 'laktosefrei']);

/**
 * Tidying up the tags (Settings › Tags › Tidy up): the model reads the recipes and suggests what to take off, join and
 * add, and each suggestion is a card with one question. Each answer is written straight away, "Go back" takes the last
 * one back, and "Undo everything" at the end all of them. Approved in docs/mocks/tag-tidy.html.
 */
export default function TidyTagsScreen() {
  const { t, language } = useLanguage();
  const trail = usePageTrail(t('tagTidy.title'));
  const compact = useCompact();
  const room = usePageSubmitRoom();
  // A made-up question or end, switched from the dev panel or the screen atlas
  const { show } = useKnobs('tidyTags');
  const tidy = useTagTidy({ paused: show !== undefined });
  const stage = show !== undefined ? tidyStage(show, language) : tidy.stage;
  const others = show === 'shared' ? ['Lena'] : tidy.others;

  const cardView = useRef<QuestionCardRef>(null);
  const [from, setFrom] = useState<'below' | CardSide>('below');
  // One answer at a time: a second press while a card leaves isn't an answer to the next one
  const working = useRef(false);
  // An answer, or taking one back, couldn't be stored
  const [wentWrong, setFailed] = useState(false);
  const failed = wentWrong || show === 'failed';
  const [undoing, setUndoing] = useState(false);

  async function once(action: () => Promise<void>) {
    if (working.current || show !== undefined) return;
    working.current = true;
    setFailed(false);
    try {
      await action();
    } finally {
      working.current = false;
    }
  }

  const card = stage.name === 'asking' ? stage.card : null;
  // The ticks taken away on this card, kept with the card they belong to
  const [ticks, setTicks] = useState<{ card: TidyCard; leftOut: ReadonlySet<string> } | null>(null);
  const leftOut = useMemo(() => (card ? (ticks?.card === card ? ticks.leftOut : card.leftOut) : new Set<string>()), [card, ticks]);

  const answer = (yes: boolean) =>
    once(async () => {
      const leaving = cardView.current?.leave(yes ? 'right' : 'left');
      let next: Awaited<ReturnType<typeof tidy.answer>>;
      try {
        next = await tidy.answer(yes, leftOut);
      } catch (error) {
        // Not stored: the question stays, and says so
        console.warn('Storing an answer failed', error);
        await leaving;
        setFailed(true);
        return cardView.current?.stay();
      }
      await leaving;
      setFrom('below');
      if (next() === 'done') haptics.success();
    });
  const goBack = () =>
    once(async () => {
      try {
        // The side is set along with the card, which reads it as it comes in
        await tidy.goBack((yes) => {
          cardView.current?.hide();
          setFrom(yes ? 'right' : 'left');
        });
      } catch (error) {
        console.warn('Taking an answer back failed', error);
        setFailed(true);
      }
    });
  const undoAll = () =>
    once(async () => {
      setUndoing(true);
      try {
        await tidy.undoAll();
      } catch (error) {
        console.warn('Undoing the round failed', error);
        setFailed(true);
      }
      setUndoing(false);
    });

  const end = (state: ReactNode) => (
    <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('tagTidy.title')} />}>
      <Appear style={styles.end}>{state}</Appear>
    </Screen>
  );

  if (stage.name === 'done') {
    return end(
      <EmptyState
        drawing={CardsDoneDrawing}
        title={t('tagTidy.doneTitle')}
        text={failed ? t('form.saveFailed') : stage.changed ? t('tagTidy.doneText') : t('tagTidy.keptText')}
        action={stage.changed ? { label: t('tagTidy.undo'), onPress: undoAll, busy: undoing, quiet: true } : undefined}
      />,
    );
  }
  if (stage.name === 'undone') return end(<EmptyState drawing={CardsDoneDrawing} title={t('tagTidy.undoneTitle')} text={t('tagTidy.undoneText')} />);
  if (stage.name === 'nothing') return end(<EmptyState drawing={ChefHatDrawing} title={t('tagTidy.nothingTitle')} text={t('tagTidy.nothingText')} />);
  if (stage.name === 'limit') return end(<EmptyState drawing={SpillDrawing} title={t('tagTidy.limitTitle')} text={t('tagTidy.limitText')} />);
  if (stage.name === 'offline') {
    return end(
      <EmptyState drawing={SpillDrawing} title={t('tagTidy.offlineTitle')} text={t('tagTidy.offlineText')} action={{ label: t('common.tryAgain'), onPress: () => once(tidy.tryAgain) }} />,
    );
  }

  const count = show !== undefined ? 45 : tidy.recipeCount;
  const reading = count === null ? '' : t('tagTidy.readingMany', { count });
  const words = card ? wordsOf(card, t) : null;
  const tickable = card?.question.kind === 'add';
  const named = card ? card.recipes.slice(0, namedRecipes) : [];
  const first = stage.name === 'asking' && stage.first;
  const line = !card
    ? reading
    : [
        card.left === 0 ? t('tagTidy.leftNone') : t('tagTidy.leftMany', { count: card.left }),
        first && others.length ? t(others.length === 1 ? 'tagTidy.shared' : 'tagTidy.sharedMany', { names: namesLine(others, t) }) : null,
      ]
        .filter(Boolean)
        .join(' · ');

  const answers = (
    <AnswerDock
      arrows={card !== null}
      error={failed ? t('form.saveFailed') : null}
      no={{ label: words?.no ?? t('tagTidy.removeNo'), onPress: () => answer(false), disabled: !card }}
      yes={{ label: words?.yes ?? t('tagTidy.removeYes'), onPress: () => answer(true), disabled: !card || (tickable && card.recipes.every((recipe) => leftOut.has(recipe.id))) }}
    />
  );

  return (
    <Screen
      header={{ steps: trail }}
      above={<PageHeader introduced title={t('tagTidy.title')} />}
      contentContainerStyle={compact ? { paddingBottom: room } : null}
      // On a phone the answers are docked under the thumb; from 640px they are part of the page, under the card
      over={compact ? answers : undefined}
    >
      <View style={styles.column}>
        <View style={styles.line}>
          <Text variant="hint" style={styles.lineText}>
            {line}
          </Text>
          {card && !first ? <Button variant="text" size="small" label={t('tagTidy.goBack')} onPress={goBack} style={styles.goBack} /> : null}
        </View>
        <QuestionCard startsPage ref={cardView} cardKey={card ? keyOf(card) : 'reading'} from={from} question={words?.question} reason={words?.reason}>
          {!card ? (
            <View style={styles.reading}>
              <Skeleton lines={3} label={reading} />
            </View>
          ) : tickable ? (
            card.recipes.map((recipe) => (
              <CheckRow
                key={recipe.id}
                size="small"
                done={false}
                label={recipe.title}
                checked={!leftOut.has(recipe.id)}
                onChange={(checked) => {
                  const next = new Set(leftOut);
                  if (checked) next.delete(recipe.id);
                  else next.add(recipe.id);
                  setTicks({ card, leftOut: next });
                }}
              />
            ))
          ) : (
            <>
              {named.map((recipe) => (
                <Text key={recipe.id} numberOfLines={1}>
                  {recipe.title}
                </Text>
              ))}
              {card.recipes.length > named.length ? <Text variant="hint">{t('tagTidy.andMore', { count: card.recipes.length - named.length })}</Text> : null}
            </>
          )}
        </QuestionCard>
        {compact ? null : <View style={styles.answers}>{answers}</View>}
      </View>
    </Screen>
  );
}

/** The same question, asked again or not, is the same card. */
function keyOf({ question }: TidyCard): string {
  return question.kind === 'merge' ? `merge:${question.from}:${question.to}` : `${question.kind}:${question.tag}`;
}

function wordsOf(card: TidyCard, t: ReturnType<typeof useLanguage>['t']): { question: string; reason: string; no: string; yes: string } {
  const { question, recipes } = card;
  const count = recipes.length;
  if (question.kind === 'remove') {
    return {
      question: t('tagTidy.removeQuestion', { tag: question.tag }),
      reason: [count === 1 ? t('tagTidy.removeOne') : t('tagTidy.removeMany', { count }), question.why].filter(Boolean).join(' '),
      no: t('tagTidy.removeNo'),
      yes: t('tagTidy.removeYes'),
    };
  }
  if (question.kind === 'merge') {
    const { from, to } = question;
    return {
      question: t('tagTidy.mergeQuestion', { from, to }),
      reason: t(count === 1 ? 'tagTidy.mergeReasonOne' : 'tagTidy.mergeReasonMany', { from, to, fromCount: count, count: card.toCount }),
      no: t('tagTidy.mergeNo'),
      yes: t('tagTidy.mergeYes'),
    };
  }
  const asks = card.fresh ? 'newQuestion' : `add${diets.has(question.tag) ? 'Diet' : 'Question'}${count === 1 ? 'One' : 'Many'}`;
  return { question: t(`tagTidy.${asks}`, { tag: question.tag }), reason: question.why, no: t('tagTidy.addNo'), yes: t('tagTidy.addYes') };
}

// The card and its answers stay together in the middle of a wide page
const columnWidth = 520;

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: Math.min(columnWidth, contentWidth), alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.m, minHeight: controlMetrics('small').height, marginBottom: spacing.m },
  lineText: { flex: 1, minWidth: 0 },
  // Its label ends where the card does
  goBack: { marginEnd: -controlMetrics('small').padding },
  // About as tall as a question with its recipes, so the first one takes its place without a jump
  reading: { paddingBottom: spacing.xl * 5 },
  answers: { marginTop: spacing.xl },
  end: { flexGrow: 1 },
});
