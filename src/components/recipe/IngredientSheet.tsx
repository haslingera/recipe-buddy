import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, ListGroup, ListRow, Presence, Sheet, Skeleton, Text, useReduceMotion } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { shownIngredientName } from '@/lib/ingredientName';
import { chosenIn, strongParts, swapOut, swapWith, type SubstituteRequest, type Swap } from '@/lib/substitutes';
import { substituteTexts, swapSentence, type Shown } from '@/lib/swapText';
import type { UnitSystem } from '@/lib/unitConversion';
import { useSubstitutes, type SubstituteState } from '@/lib/useSubstitutes';
import { labelGap, motion, spacing } from '@/theme';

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
 * (docs/mocks/missing-ingredient.html). The button comes with the choice; the list scrolls and the button stays.
 */
export function IngredientSheet({ name, request, swap, factor, unitSystem, onSwap, onUndo, onGroceries, onClose, made }: Props) {
  const { t, language } = useLanguage();
  const reduce = useReduceMotion();
  const [state, retry] = useSubstitutes(request, made?.state);
  const [pressed, setPressed] = useState<Choice | null>(made?.choice ?? null);
  const answer = state !== 'loading' && 'answer' in state ? state.answer : null;
  const problem = state !== 'loading' && 'problem' in state ? state.problem : null;
  const choice = pressed ?? (answer ? chosenIn(answer, swap) : null);
  const shown: Shown = { t, language, factor, system: unitSystem };

  // The button and the choice's extra line take their room at the end of the list: the choice stays in view
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const frame = useRef<ComponentRef<typeof View>>(null);
  const rows = useRef(new Map<Choice, ComponentRef<typeof View>>());
  const offset = useRef(0);
  const hasAnswer = answer !== null;
  useEffect(() => {
    if (choice === null || !hasAnswer) return;
    const timer = setTimeout(
      () => {
        // The last one brings what stands under it along
        if (choice === 'none') return scroll.current?.scrollToEnd({ animated: !reduce });
        frame.current?.measureInWindow((_x, top, _width, height) => {
          rows.current.get(choice)?.measureInWindow((_rowX, rowTop, _rowWidth, rowHeight) => {
            const under = rowTop + rowHeight + spacing.s - (top + height);
            if (under > 0) scroll.current?.scrollTo({ y: offset.current + under, animated: !reduce });
          });
        });
      },
      // Once the rooms are open
      reduce ? 50 : motion.base + 50,
    );
    return () => clearTimeout(timer);
  }, [choice, hasAnswer, reduce]);

  const row = (key: Choice, props: { title: string; description?: string; more?: string }) => (
    <View
      key={key}
      collapsable={false}
      ref={(view) => {
        if (view) rows.current.set(key, view);
        else rows.current.delete(key);
      }}
    >
      <ListRow {...props} accessory="radio" selected={choice === key} onPress={() => setPressed(key)} />
    </View>
  );

  const action = () => {
    if (!answer || choice === null) return null;
    if (choice !== 'none') {
      const substitute = answer.substitutes[choice];
      return substitute ? <Button label={t('swap.use')} onPress={() => onSwap(swapWith(name, substitute))} /> : null;
    }
    if (!answer.without.needed) return <Button label={t('swap.without')} onPress={() => onSwap(swapOut(name, answer.without))} />;
    return onGroceries ? <Button label={t('detail.addToGroceries')} onPress={onGroceries} /> : null;
  };
  const button = action();
  const buttons = [
    ...(button ? [{ key: 'action', node: <View style={styles.button}>{button}</View> }] : []),
    ...(swap ? [{ key: 'undo', node: <View style={styles.undo}><Button variant="text" wide label={t('swap.undo')} onPress={onUndo} /></View> }] : []),
  ];

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')} shrinks steady>
      <View style={styles.shrinks}>
        <View ref={frame} collapsable={false} style={styles.shrinks}>
          <ScrollView
            ref={scroll}
            style={styles.scroll}
            scrollEventThrottle={16}
            onScroll={(event) => {
              offset.current = event.nativeEvent.contentOffset.y;
            }}
          >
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
                                  return row(index, {
                                    title,
                                    description: [amounts, swapSentence(substitute.note, shown)].filter(Boolean).join(' '),
                                    more: advice ? swapSentence(advice, shown) : undefined,
                                  });
                                })}
                                {row('none', {
                                  title: answer.substitutes.length ? t('swap.none') : t('swap.noneOnly'),
                                  more: swapSentence(answer.without.note, shown),
                                })}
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
        </View>
        <Presence items={buttons} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  shrinks: { flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  title: { marginBottom: labelGap },
  answer: { gap: spacing.l },
  choices: { gap: labelGap },
  // Their room is inside them, so it opens with them
  button: { paddingTop: spacing.l },
  undo: { paddingTop: spacing.s },
});
