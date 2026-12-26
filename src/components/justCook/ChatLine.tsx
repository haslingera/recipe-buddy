import { useRef, useState } from 'react';

import { DockedLine, ListLine, Toast, type ListLineRef } from '@/components/ui';
import { useKeyboardShown, type ToastAction } from '@/components/ui/floating';
import { ArrowUpIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import type { Suggested } from '@/lib/justCook/answers';
import { longestMessage } from '@/lib/justCook/chat';

type Props = {
  text: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  answers: Suggested[];
  onAnswer: (answer: Suggested) => void;
  /** An answer is on its way: the suggested answers are gone for a moment, their room stays. */
  waiting: boolean;
  /** The day's limit is reached. */
  off: boolean;
  /** Rises over the line: the toast with Undo after starting over. */
  toast: { visible: boolean; title: string; action: ToastAction };
  onHeight: (height: { line: number; chips: number }) => void;
};

/** Where one answers in Just cook: the docked line with an arrow to send, the suggested answers over it. */
export function ChatLine({ text, onChangeText, onSend, answers, onAnswer, waiting, off, toast, onHeight }: Props) {
  const { t } = useLanguage();
  const line = useRef<ListLineRef>(null);
  const [writing, setWriting] = useState(false);
  const keyboardUp = useKeyboardShown();
  const send = () => {
    onSend();
    // The arrow took the focus: on to the next message
    line.current?.focus();
  };
  return (
    <DockedLine
      onKeyboard={writing && keyboardUp}
      onPressPaper={() => line.current?.focus()}
      action={{ label: t('justCook.chat.send'), icon: ArrowUpIcon, onPress: send }}
      actionAway={off || !text.trim()}
      off={off}
      above={<Toast {...toast} inBar="row" />}
      aboveShown={toast.visible}
      keepChipsRoom={waiting}
      onHeight={onHeight}
      chips={
        answers.length
          ? {
              all: true,
              options: answers.map(({ key, label }) => ({ key, label })),
              onSelect: (key) => {
                const answer = answers.find((each) => each.key === key);
                if (answer) onAnswer(answer);
              },
            }
          : undefined
      }
    >
      <ListLine
        ref={line}
        mark="message"
        noHover
        off={off}
        maxLength={longestMessage}
        value={text}
        onChangeText={onChangeText}
        placeholder={t(off ? 'justCook.chat.off' : 'justCook.chat.placeholder')}
        onFocus={() => setWriting(true)}
        onBlur={() => setWriting(false)}
        onReturn={onSend}
        onEscape={() => line.current?.blur()}
      />
    </DockedLine>
  );
}
