import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';

import { Button, ChoiceChips, FittingRoom, Presence, Text, TextField, useKeyboardKind, type TextFieldRef } from '@/components/ui';
import { PlusIcon } from '@/components/ui/icons';
import { useKeyboardShown } from '@/components/ui/floating';
import { KeyboardEvents } from '@/components/ui/keyboard';
import { usePageScroll } from '@/components/ui/scrollContext';
import { controlMetrics } from '@/components/ui/size';
import { useLanguage } from '@/i18n';
import type { FoodPreferences } from '@/lib/diet/diet';
import type { BoughtBefore } from '@/lib/groceries';
import { thingKey, thingName, type Thing } from '@/lib/justCook/dish';
import { controlHeight, floating, motion, spacing } from '@/theme';

import { Halves } from './Halves';
import { useThingNames } from './useThingNames';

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
  /** The field is on the page. On a phone it is not: there the line is docked over the tabs (`HomeLine`). */
  field: boolean;
  /** Opens with the field being typed in, as on a phone (the screen atlas). */
  typing?: boolean;
};

/** What the field keeps free under it while one types on the screen: the names, and Next on the keyboard. */
const underField = spacing.s + controlMetrics('small').height + spacing.s + controlHeight + floating.keyboardGap;

/** Step 1: what is at home, typed or picked from what was bought lately. What the dish gets later is never shown here. */
export function HomeStep({ bought, things, history, preferences, text, onChangeText, onAdd, onToggle, wide, field, typing = false }: Props) {
  const { t } = useLanguage();
  const input = useRef<TextFieldRef>(null);
  const [writing, setWriting] = useState(false);
  const touch = useKeyboardKind() === 'screen' || (typing && !wide);

  const names = useThingNames(text, history, preferences);
  // Not what is typed itself: the button adds that
  const offered = field && touch && writing ? names.names : [];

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
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => input.current?.blur());
    return () => {
      page?.coverBottom(0);
      hide.remove();
    };
  }, [page, touch, writing, keyboardUp]);

  const add = (written: string) => {
    onAdd(written);
    input.current?.focus();
  };

  const picked = new Set(bought.map(thingKey));
  const typed = things.filter((thing) => !picked.has(thingKey(thing)));
  const removeTyped = (thing: Thing) => {
    // Its chip goes, and with it a keyboard's focus: back to the field
    if (Platform.OS === 'web' && document.activeElement?.matches(':focus-visible')) input.current?.focus();
    onToggle(thing);
  };
  return (
    <View>
      {field ? (
      <View ref={block} style={wide ? styles.wideBlock : styles.block}>
        <Halves
          wide={wide}
          left={
            <View style={styles.group}>
              {/* As the label of what was bought: the two are one way or the other */}
              <Text variant="groupTitle">{t('justCook.home.type')}</Text>
              <TextField
                ref={input}
                accessibilityLabel={t('justCook.home.type')}
                placeholder={t('justCook.home.example')}
                value={text}
                onChangeText={onChangeText}
                autoFocus={typing}
                autoCapitalize="none"
                onFocus={() => setWriting(true)}
                onBlur={() => setWriting(false)}
                ghost={!touch && writing ? names.ghost : ''}
                ghostKey={t('groceries.keyTab')}
                onGhost={(how) => {
                  if (names.finished === null) return;
                  if (how === 'take') add(names.finished);
                  else onChangeText(names.finished);
                }}
                onEnter={() => {
                  if (text.trim()) return add(text);
                  input.current?.blur();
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
      ) : null}
      <Presence
        items={
          offered.length
            ? [
                {
                  key: 'offered',
                  node: (
                    <View style={styles.offered}>
                      <ChoiceChips
                        keepKeyboard
                        // On one line however narrow the phone is, so the page moves once
                        scroll
                        options={offered.map((name) => ({ key: name, label: name, icon: PlusIcon }))}
                        onSelect={add}
                      />
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      <FittingRoom>{typed.length ? <View style={field ? styles.typed : styles.block}><ThingChips list={typed} chosen={things} onPress={removeTyped} /></View> : null}</FittingRoom>
      {bought.length ? (
        <View style={styles.bought}>
          <Text variant="groupTitle">{t(field ? 'justCook.home.bought' : 'justCook.home.boughtOnly')}</Text>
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
