import { useRef, useState } from 'react';
import { Keyboard } from 'react-native';

import { DockedLine, ListLine, Toast, useKeyboardKind, type ListLineRef } from '@/components/ui';
import { useKeyboardShown, type ToastAction } from '@/components/ui/floating';
import { PlusIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import type { FoodPreferences } from '@/lib/diet/diet';
import type { BoughtBefore } from '@/lib/groceries';

import { useThingNames } from './useThingNames';

type Props = {
  /** What is typed and not added yet. */
  text: string;
  onChangeText: (text: string) => void;
  onAdd: (written: string) => void;
  /** All that was ever bought, for finishing what is typed. */
  history: BoughtBefore;
  preferences: FoodPreferences;
  /** Rises over the line: the toast with Undo after starting over. */
  toast: { visible: boolean; title: string; action: ToastAction };
  next: { label: string; onPress: () => void; disabled?: boolean };
  /** Opens being typed in, with the names over it as on a phone's keyboard (the screen atlas). */
  typing?: boolean;
};

/**
 * Step 1's line on a phone: docked over the tabs and riding on the keyboard like the grocery list's, with Next beside it.
 * On the on-screen keyboard the chips over it add what is typed as it is (the first one) or what it could become.
 */
export function HomeLine({ text, onChangeText, onAdd, history, preferences, toast, next, typing = false }: Props) {
  const { t } = useLanguage();
  const line = useRef<ListLineRef>(null);
  const [writing, setWriting] = useState(false);
  const keyboardUp = useKeyboardShown();
  const onScreen = (writing && keyboardUp) || typing;
  const keyboard = useKeyboardKind();
  const { ghost, finished, typed, names } = useThingNames(text, history, preferences);
  const add = (written: string) => {
    onAdd(written);
    line.current?.focus();
  };
  const chips = onScreen ? [...(typed ? [typed] : []), ...names] : [];
  return (
    <DockedLine
      onKeyboard={onScreen && !typing}
      onPressPaper={() => line.current?.focus()}
      action={{ ...next, words: true }}
      above={<Toast {...toast} inBar="row" />}
      aboveShown={toast.visible}
      chips={
        chips.length
          ? {
              options: chips.map((name) => ({ key: name, label: name, icon: PlusIcon })),
              // What is typed goes as typed, amount and all: the page takes the name out of it
              onSelect: (name) => add(name === typed ? text : name),
            }
          : undefined
      }
    >
      <ListLine
        ref={line}
        mark="write"
        noHover
        value={text}
        onChangeText={onChangeText}
        placeholder={t('justCook.home.type')}
        ghost={keyboard === 'physical' && writing ? ghost || undefined : undefined}
        tabLabel={t('groceries.keyTab')}
        onFocus={() => setWriting(true)}
        onBlur={() => setWriting(false)}
        onReturn={() => {
          if (text.trim()) return add(text);
          line.current?.blur();
          Keyboard.dismiss();
        }}
        onTab={() => {
          if (!ghost || finished === null) return false;
          add(finished);
          return true;
        }}
        onFill={() => {
          if (finished !== null) onChangeText(finished);
        }}
        onEscape={() => line.current?.blur()}
      />
    </DockedLine>
  );
}
