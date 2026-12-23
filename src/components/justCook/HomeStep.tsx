import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

import { Button, ChoiceChips, FittingRoom, Presence, Text, TextField, useKeyboardKind, type TextFieldRef } from '@/components/ui';
import { PlusIcon } from '@/components/ui/icons';
import { useKeyboardShown } from '@/components/ui/floating';
import { KeyboardEvents } from '@/components/ui/keyboard';
import { usePageScroll } from '@/components/ui/scrollContext';
import { controlMetrics } from '@/components/ui/size';
import { useLanguage } from '@/i18n';
import type { FoodPreferences } from '@/lib/diet/diet';
import { lineSuggestions, type BoughtBefore } from '@/lib/groceries';
import { foodIn } from '@/lib/groceryDictionary';
import { parseIngredientLine } from '@/lib/ingredient';
import { maySuggest, thingFor, thingKey, thingName, type Thing } from '@/lib/justCook/dish';
import { controlHeight, floating, motion, spacing } from '@/theme';

import { Halves } from './Halves';

type Props = {
  /** Bought lately, to start from. */
  bought: Thing[];
  /** What is at home, as far as it has been said. */
  things: Thing[];
  /** All that was ever bought, for finishing what is typed. */
  history: BoughtBefore;
  preferences: FoodPreferences;
  /** What is typed and not added yet. */
  text: string;
  onChangeText: (text: string) => void;
  onAdd: (written: string) => void;
  onToggle: (thing: Thing) => void;
  wide: boolean;
  /** Opens with the field being typed in, as on a phone (the screen atlas). */
  typing?: boolean;
};

/** What the field keeps free under it while one types on the screen: the names, and Next on the keyboard. */
const underField = spacing.s + controlMetrics('small').height + spacing.s + controlHeight + floating.keyboardGap;
/** The most names offered under the field on a touch screen. */
const offeredNames = 3;

/** Step 1: what is at home, typed or picked from what was bought lately. What the dish gets later is never shown here. */
export function HomeStep({ bought, things, history, preferences, text, onChangeText, onAdd, onToggle, wide, typing = false }: Props) {
  const { t, language } = useLanguage();
  const field = useRef<TextFieldRef>(null);
  const [writing, setWriting] = useState(false);
  const touch = useKeyboardKind() === 'screen' || (typing && !wide);

  const dictionary = useMemo(() => foodIn(language).filter(({ name }) => maySuggest(name, preferences)), [language, preferences]);
  // Only food, as in the chips: the list remembers kitchen roll too
  const food = useMemo(() => history.filter(({ name }) => thingFor(name, language).id && maySuggest(name, preferences)), [history, preferences, language]);
  const suggestions = useMemo(() => {
    const parts = parseIngredientLine(text);
    return lineSuggestions(food, dictionary, { text, amount: parts.amount, name: parts.name }, []);
  }, [food, dictionary, text]);
  // As the chips write it
  const named = (name: string) => thingName({ name }, language);
  const finished = suggestions.tab === null ? null : named(suggestions.rows[suggestions.tab].name);
  // Not what is typed itself: the button adds that
  // Nor one thing under two names ("lemon" as it was bought, "Lemons" from the dictionary)
  const offered = new Map<string, string>();
  for (const { name, source } of touch && writing ? suggestions.rows : []) {
    const key = thingKey(thingFor(name, language));
    if (source !== 'typed' && !offered.has(key) && offered.size < offeredNames) offered.set(key, named(name));
  }

  // The page keeps the field above Next on the keyboard, and with it the row of names under it
  const page = usePageScroll();
  const keyboardUp = useKeyboardShown();
  const block = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!touch || !writing) return;
    if (Platform.OS === 'web') {
      // A browser only keeps the field itself in sight. Once the window has its new height, and again as the keyboard grows
      if (!keyboardUp) return;
      let timer: ReturnType<typeof setTimeout>;
      const reveal = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          block.current?.measureInWindow((_x, top, _width, height) => {
            const seen = window.visualViewport ? window.visualViewport.height + window.visualViewport.offsetTop : window.innerHeight;
            const below = top + height - (seen - underField);
            if (page && below > 0) page.scrollTo(page.offset() + below);
          });
        }, motion.fast);
      };
      reveal();
      window.addEventListener('resize', reveal);
      window.visualViewport?.addEventListener('resize', reveal);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', reveal);
        window.visualViewport?.removeEventListener('resize', reveal);
      };
    }
    page?.coverBottom(underField);
    // Android's back puts the keyboard away but leaves the cursor in the field: the writing ends
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => field.current?.blur());
    return () => {
      page?.coverBottom(0);
      hide.remove();
    };
  }, [page, touch, writing, keyboardUp]);

  const add = (written: string) => {
    onAdd(written);
    field.current?.focus();
  };

  const picked = new Set(bought.map(thingKey));
  const typed = things.filter((thing) => !picked.has(thingKey(thing)));
  const removeTyped = (thing: Thing) => {
    // Its chip goes, and with it a keyboard's focus: back to the field
    if (Platform.OS === 'web' && document.activeElement?.matches(':focus-visible')) field.current?.focus();
    onToggle(thing);
  };
  return (
    <View>
      <View ref={block} style={wide ? styles.wideBlock : styles.block}>
        <Halves
          wide={wide}
          left={
            <View style={styles.group}>
              {/* As the label of what was bought: the two are one way or the other */}
              <Text variant="groupTitle">{t('justCook.home.type')}</Text>
              <TextField
                ref={field}
                accessibilityLabel={t('justCook.home.type')}
                placeholder={t('justCook.home.example')}
                value={text}
                onChangeText={onChangeText}
                autoFocus={typing}
                autoCapitalize="none"
                onFocus={() => setWriting(true)}
                onBlur={() => setWriting(false)}
                ghost={!touch && writing ? suggestions.ghost : ''}
                ghostKey={t('groceries.keyTab')}
                onGhost={(how) => {
                  if (finished === null) return;
                  if (how === 'take') add(finished);
                  else onChangeText(finished);
                }}
                onEnter={() => {
                  if (text.trim()) return add(text);
                  field.current?.blur();
                  Keyboard.dismiss();
                }}
                trailing={
                  text.trim() ? (
                    <Button variant="text" size="small" keepKeyboard label={t('justCook.home.add')} onPress={() => add(text)} />
                  ) : undefined
                }
              />
            </View>
          }
        />
      </View>
      <Presence
        items={
          offered.size
            ? [
                {
                  key: 'offered',
                  node: (
                    <View style={styles.offered}>
                      <ChoiceChips
                        keepKeyboard
                        // On one line however narrow the phone is, so the page moves once
                        scroll
                        options={[...offered.values()].map((name) => ({ key: name, label: name, icon: PlusIcon }))}
                        onSelect={add}
                      />
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      <FittingRoom>{typed.length ? <View style={styles.typed}><ThingChips list={typed} chosen={things} onPress={removeTyped} /></View> : null}</FittingRoom>
      {bought.length ? (
        <View style={styles.bought}>
          <Text variant="groupTitle">{t('justCook.home.bought')}</Text>
          <ThingChips list={bought} chosen={things} onPress={onToggle} />
        </View>
      ) : null}
    </View>
  );
}

function ThingChips({ list, chosen, onPress }: { list: Thing[]; chosen: Thing[]; onPress: (thing: Thing) => void }) {
  const { language } = useLanguage();
  return (
    <ChoiceChips
      quiet
      options={list.map((thing) => ({ key: thingKey(thing), label: thingName(thing, language) }))}
      selectedKeys={chosen.map(thingKey)}
      onSelect={(key) => onPress(list.find((thing) => thingKey(thing) === key)!)}
    />
  );
}

const styles = StyleSheet.create({
  block: { marginTop: spacing.l },
  wideBlock: { marginTop: spacing.xl },
  offered: { paddingTop: spacing.s },
  typed: { paddingTop: spacing.m },
  group: { gap: spacing.s },
  bought: { marginTop: spacing.xl, gap: spacing.s },
});
