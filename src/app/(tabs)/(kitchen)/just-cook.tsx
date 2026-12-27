import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ChatLine } from '@/components/justCook/ChatLine';
import { Conversation } from '@/components/justCook/Conversation';
import { Menu, Screen } from '@/components/ui';
import { dockRise, useFloatingChipsShown, useFloatingLayout, useKeyboardShown } from '@/components/ui/floating';
import { RestartIcon } from '@/components/ui/icons';
import { KeyboardAvoidingView } from '@/components/ui/keyboard';
import { useLanguage } from '@/i18n';
import { justCookSample, type JustCookSample } from '@/lib/atlas/justCook';
import { isJustCookOn, useJustCookOn } from '@/lib/beta';
import { showDevTools } from '@/lib/devTools';
import { useFoodPreferences } from '@/lib/foodPreferences';
import { readyReply, suggestedAnswers, type Suggested } from '@/lib/justCook/answers';
import { addAnswer, addMine, changeSession, freshenSession, sessionNow, startAfterSaved, startedOver, useSession, type Session } from '@/lib/justCook/session';
import { ask, stopAsking, useChatState, useNewDay } from '@/lib/justCook/useChat';
import { useSavedIdeas } from '@/lib/justCook/useIdeaRecipe';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { colors, floating, motion, spacing } from '@/theme';

export default function JustCookPage() {
  // Off, there is no way here but an old address. The developer tools open it either way (the screen atlas)
  const on = useJustCookOn();
  useEffect(() => {
    if (!isJustCookOn() && !showDevTools) router.replace('/');
  }, [on]);
  return on || showDevTools ? <JustCook /> : null;
}

/**
 * Cooking without a recipe, as a conversation: what is at home, where to, whether one can go shopping; then the dish is
 * built part by part, and three ideas for it come. Each question is answered with a tap or in any words. It is kept on
 * this device for a day (`src/lib/justCook/session.ts`).
 */
function JustCook() {
  const { t, language } = useLanguage();
  const knobs = useKnobs('justCook');
  const [sample, setSample] = useState<JustCookSample | null>(null);
  const [text, setText] = useState('');
  // What was there before starting over, for as long as it can be undone
  const [left, setLeft] = useState<Session | null>(null);
  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => setLeft(null), motion.toast);
    return () => clearTimeout(timer);
  }, [left]);
  useOnKnob(knobs.state, (value) => {
    const next = justCookSample(value, language);
    setSample(next);
    setText(next?.text ?? '');
  });

  const preferences = useFoodPreferences();
  const own = useSession();
  const chat = sample?.chat ?? own.chat;
  const { messages } = chat;
  const ownState = useChatState(own.chat.seed, unanswered(own));
  const state = sample?.state ?? ownState;
  const { asking, problem } = state;
  const focused = useIsFocused();
  useNewDay(focused);
  useFocusEffect(
    useCallback(() => {
      freshenSession();
      startAfterSaved();
    }, []),
  );
  useSavedIdeas();

  const send = () => {
    const words = text.trim();
    if (!words || sample || problem === 'limit') return;
    // Something was said since: Undo would take it away again
    setLeft(null);
    setText('');
    addMine(words);
    void ask(language, preferences, false);
  };
  const answer = ({ key, label, known, taken, ideasNow = false }: Suggested) => {
    if (sample) return;
    setLeft(null);
    if (key === 'again') return void ask(language, preferences, state.ideasNow);
    addMine(label, known);
    const now = sessionNow().chat.known;
    const reply = known ? readyReply(now, taken, t) : null;
    if (reply) addAnswer({ ...reply, known: now, answers: [] });
    else void ask(language, preferences, ideasNow);
  };
  const startOver = () => {
    if (sample) return;
    stopAsking();
    changeSession(startedOver(own));
    setText('');
    setLeft(own);
  };
  const undo = () => {
    if (!left) return;
    stopAsking();
    changeSession(left);
    setLeft(null);
    // Starting over broke off its last question
    if (unanswered(left) && problem !== 'limit') void ask(language, preferences, false);
  };

  // The page's end clears what is docked: beyond the room kept for the tabs, the line, the answers and the timers' chips over it, and some air
  const [dock, setDock] = useState({ line: 0, chips: 0 });
  const layout = useFloatingLayout();
  const keyboardUp = useKeyboardShown();
  const timers = useFloatingChipsShown() ? floating.chipHeight + floating.lineGap : 0;
  const under = (keyboardUp ? floating.keyboardGap : layout.bottom + dockRise) + timers;
  const endRoom = Math.max(0, under + dock.line + dock.chips + spacing.l + spacing.xs - layout.room('bar'));

  // Beside the title, once there is something to clear
  const menu = <Menu besideTitle label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('cook.startOver'), icon: RestartIcon, onPress: startOver }]} />;
  return (
    <>
      {/* On iOS and Android the page ends at the keyboard; a browser sees to that itself */}
      <KeyboardAvoidingView style={styles.page} behavior="padding">
        <Screen floating="bar" sideRoomAbove shrinkingTitle={{ title: t('justCook.title'), trailing: messages.length ? menu : undefined }}>
          <Conversation key={chat.seed} messages={messages} state={state} endRoom={endRoom} />
        </Screen>
      </KeyboardAvoidingView>
      <ChatLine
        text={text}
        onChangeText={setText}
        onSend={send}
        answers={asking ? [] : suggestedAnswers(chat, problem, preferences, language, t)}
        onAnswer={answer}
        waiting={asking}
        off={problem === 'limit'}
        toast={{ visible: left !== null, title: t('justCook.startedOver'), action: { label: t('groceries.undo'), onPress: undo } }}
        onHeight={setDock}
      />
    </>
  );
}

const unanswered = ({ chat }: Session) => chat.messages[chat.messages.length - 1]?.from === 'me';

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: colors.background } });
