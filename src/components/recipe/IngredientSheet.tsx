import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, ListGroup, ListRow, Presence, Sheet, Skeleton, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { shownIngredientName } from '@/lib/ingredientName';
import { chosenIn, strongParts, swapOut, swapWith, type SubstituteRequest, type Swap } from '@/lib/substitutes';
import { substituteTexts, swapSentence, type Shown } from '@/lib/swapText';
import type { UnitSystem } from '@/lib/unitConversion';
import { useSubstitutes, type SubstituteState } from '@/lib/useSubstitutes';
import { colors, labelGap, spacing } from '@/theme';

type Choice = number | 'none';

type Props = {
  /** The ingredient's short name, as in a sentence ("coconut milk"). */
  name: string;
  request: SubstituteRequest;
  /** What it is swapped for now, chosen when the sheet opens. */
  swap?: Swap;
  /** The amounts are for this many times the recipe's servings, in the units the page shows. */
  factor: number;
  unitSystem: UnitSystem;
  onSwap: (swap: Swap) => void;
  /** Back to the ingredient itself. */
  onUndo: () => void;
  /** Puts it on the grocery list, for a dish that can't do without it; left out where there is no list. */
  onGroceries?: () => void;
  onClose: () => void;
  /** The screen atlas: a made-up answer or problem, and what is chosen in it. */
  made?: { state: SubstituteState; choice?: Choice };
};

/**
 * What an ingredient does in the dish, and what can replace it: two sentences, up to five substitutes with the
 * ingredients first and the amounts under them, and "I have none of these" as the last choice
 * (docs/mocks/missing-ingredient.html). Everything is said from the start and the
 * button is there, so choosing moves nothing; the list scrolls and the button stays.
 */
export function IngredientSheet({ name, request, swap, factor, unitSystem, onSwap, onUndo, onGroceries, onClose, made }: Props) {
  const { t, language } = useLanguage();
  const [state, retry] = useSubstitutes(request, made?.state);
  const [pressed, setPressed] = useState<Choice | null>(made?.choice ?? null);
  const answer = state !== 'loading' && 'answer' in state ? state.answer : null;
  const problem = state !== 'loading' && 'problem' in state ? state.problem : null;
  const choice = pressed ?? (answer ? chosenIn(answer, swap) : null);
  const shown: Shown = { t, language, factor, system: unitSystem };

  const row = (key: Choice, title: string, description: string) => (
    <ListRow key={key} title={title} description={description || undefined} accessory="radio" selected={choice === key} onPress={() => setPressed(key)} />
  );

  // There from the start, so choosing moves nothing; it says what the choice does and waits for one
  const action = () => {
    if (!answer) return null;
    const substitute = typeof choice === 'number' ? answer.substitutes[choice] : undefined;
    if (substitute) return <Button label={t('swap.use')} onPress={() => onSwap(swapWith(name, substitute))} />;
    if (choice === 'none' && !answer.without.needed) return <Button label={t('swap.without')} onPress={() => onSwap(swapOut(name, answer.without))} />;
    if (choice === 'none' && onGroceries) return <Button label={t('detail.addToGroceries')} onPress={onGroceries} />;
    const label = answer.substitutes.length ? 'swap.use' : answer.without.needed && onGroceries ? 'detail.addToGroceries' : 'swap.without';
    return <Button label={t(label)} disabled onPress={() => {}} />;
  };
  const button = action();
  const buttons = [
    ...(button ? [{ key: 'action', node: <View style={styles.button}>{button}</View> }] : []),
    ...(swap ? [{ key: 'undo', node: <View style={styles.undo}><Button variant="text" wide label={t('swap.undo')} onPress={onUndo} /></View> }] : []),
  ];

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')} shrinks steady>
      <View style={styles.edges}>
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, button ? styles.overButton : null]}>
          <Text variant="heading" style={styles.title}>
            {shownIngredientName(name, false)}
          </Text>
          <Presence
            swap
            items={
              answer
                ? [
                    {
                      key: 'answer',
                      node: (
                        <View style={styles.answer}>
                          <Text>
                            {strongParts(answer.does).map((part, index) =>
                              part.strong ? (
                                <Text key={index} mark="strong">
                                  {part.text}
                                </Text>
                              ) : (
                                part.text
                              ),
                            )}
                          </Text>
                          <View style={styles.choices}>
                            <Text variant="label">{answer.substitutes.length ? t('swap.instead') : t('swap.noneFound')}</Text>
                            <ListGroup accessibilityRole="radiogroup">
                              {answer.substitutes.map((substitute, index) => {
                                const { title, amounts } = substituteTexts(substitute, shown);
                                const advice = substitute.changes.flatMap((change) => (change.advice ? [change.advice] : [])).join(' ');
                                return row(index, title, [amounts, swapSentence(substitute.note, shown), swapSentence(advice, shown)].filter(Boolean).join(' '));
                              })}
                              {row('none', answer.substitutes.length ? t('swap.none') : t('swap.noneOnly'), swapSentence(answer.without.note, shown))}
                            </ListGroup>
                          </View>
                          <Text variant="hint">{answer.place ? t('swap.closingPlace', { place: answer.place }) : t('swap.closing')}</Text>
                        </View>
                      ),
                    },
                  ]
                : problem
                  ? [
                      {
                        key: 'problem',
                        node: (
                          <View style={styles.answer}>
                            <Text accessibilityLiveRegion="polite">{t(`swap.${problem}`)}</Text>
                            {problem === 'limit' ? null : <Button variant="secondary" wide label={t('swap.retry')} onPress={retry} />}
                          </View>
                        ),
                      },
                    ]
                  : [{ key: 'loading', node: <Skeleton lines={3} label={t('swap.looking')} /> }]
            }
          />
        </ScrollView>
        <Presence items={buttons} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // To the sheet's edges, so the hairline over the button goes all the way across
  edges: { flexShrink: 1, marginHorizontal: -spacing.xl },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: spacing.xl },
  overButton: { paddingBottom: spacing.l },
  title: { marginBottom: labelGap },
  answer: { gap: spacing.l },
  choices: { gap: labelGap },
  // Their room is inside them, so it opens with them. The list ends at a hairline, and the button has the same room
  // over it as beside and under it
  button: { paddingTop: spacing.xl, paddingHorizontal: spacing.xl, borderTopWidth: 1, borderTopColor: colors.border },
  undo: { paddingTop: spacing.s, paddingHorizontal: spacing.xl },
});
