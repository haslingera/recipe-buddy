import { router } from 'expo-router';
import { Fragment, useEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';

import { Appear, chatGap, ChatLog, ChatMessage, MediaRow, MediaRowSkeleton, RowList, useReduceMotionNow, useWindowWidth } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { useFloatingLayout, useKeyboardShown } from '@/components/ui/floating';
import { usePageScroll } from '@/components/ui/scrollContext';
import { useShrinkingTitleSize } from '@/components/ui/ShrinkingTitle';
import { useLanguage } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { ideasAtOnce, type KeptIdea, type Message } from '@/lib/justCook/chat';
import type { ChatState } from '@/lib/justCook/useChat';
import { motion, pageSide, spacing } from '@/theme';

import { ChatCard } from './ChatCard';

type Props = {
  messages: Message[];
  state: ChatState;
  /** Room kept at its end for what is docked over the page. */
  endRoom: number;
};

/** What was said in Just cook, from the hello to the last answer or what stands in for it. */
export function Conversation({ messages, state: { asking, ideasNow, problem }, endRoom }: Props) {
  const { t } = useLanguage();
  const start = useRef<ComponentRef<typeof View>>(null);
  const app = t('justCook.chat.app');
  const end = useRef<ComponentRef<typeof View>>(null);
  const mine = useRef<ComponentRef<typeof View>>(null);
  const lastMine = messages.findLast(({ from }) => from === 'me')?.id ?? null;
  const follow = useFollow(start, end, mine, lastMine);
  // An answer and what stands in for it share a place, so the hat stays where it breathed
  const keyOf = (message: Message, index: number) => (message.from === 'me' ? message.id : `to-${messages[index - 1]?.id ?? 'start'}`);
  const pendingKey = `to-${messages[messages.length - 1]?.id ?? 'start'}`;
  const pending = (asking || problem) && messages.length > 0;
  // What was there as the page opened is simply there
  const [there] = useState(() => new Set([...messages.map(keyOf), pendingKey]));
  const shown = messages.some(({ ideas }) => ideas?.length);
  return (
    <ChatLog onLayout={follow} last={messages.findLast(({ from }) => from === 'app')?.text}>
      <View ref={start} collapsable={false}>
        <ChatMessage from="app" speaker={app} text={t('justCook.chat.hello')} />
      </View>
      {messages.map((message, index) => {
        const key = keyOf(message, index);
        return (
          <Fragment key={key}>
            <Arriving still={there.has(key)}>
              {message.from === 'me' ? (
                <View ref={message.id === lastMine ? mine : undefined} collapsable={false}>
                  <ChatMessage from="me" speaker={t('justCook.chat.me')} text={message.text} />
                </View>
              ) : (
                <ChatMessage from="app" speaker={app} text={message.text} />
              )}
            </Arriving>
            {message.card ? (
              <Arriving still={there.has(key)}>
                <ChatCard card={message.card} />
              </Arriving>
            ) : null}
            {message.ideas ? <IdeaRows ideas={message.ideas} still={there.has(key)} /> : null}
          </Fragment>
        );
      })}
      {pending ? (
        <Fragment key={pendingKey}>
          <Arriving still={there.has(pendingKey)}>
            <ChatMessage
              from="app"
              speaker={app}
              waiting={asking}
              waitingLabel={t('justCook.chat.thinking')}
              text={asking ? (ideasNow ? t('justCook.chat.moment') : undefined) : problem ? t(`justCook.chat.${problem === 'limit' && shown ? 'limitIdeas' : problem}`) : undefined}
            />
          </Arriving>
          {asking && ideasNow ? (
            <Appear distance={0} duration={motion.base} style={styles.rows}>
              <MediaRowSkeleton rows={ideasAtOnce} label={t('justCook.ideas.asking')} />
            </Appear>
          ) : null}
        </Fragment>
      ) : null}
      <View ref={end} collapsable={false} style={{ height: endRoom, marginTop: -chatGap }} />
    </ChatLog>
  );
}

function Arriving({ still, children }: { still: boolean; children: ReactNode }) {
  return still ? <View>{children}</View> : <Appear distance={spacing.s}>{children}</Appear>;
}

function IdeaRows({ ideas, still }: { ideas: KeptIdea[]; still: boolean }) {
  const { t } = useLanguage();
  const rows = (
    <RowList
      items={ideas}
      keyOf={(idea) => idea.id}
      renderItem={(idea) => (
        <MediaRow
          wrap
          title={idea.title}
          description={t('justCook.ideas.about', { time: formatMinutes(idea.minutes, t), note: idea.savedId ? t('justCook.ideas.saved') : idea.note })}
          extra={idea.buy.length ? t('justCook.ideas.buy', { names: idea.buy.join(', ') }) : undefined}
          onPress={() => router.push(`/cook/${idea.id}`)}
          media={<DishDrawing kind={idea.kind} size={28} line={1.9} tone="reduced" />}
        />
      )}
    />
  );
  // They come in where the grey rows stood
  return still ? <View style={styles.rows}>{rows}</View> : <Appear distance={0} duration={motion.base} style={styles.rows}>{rows}</Appear>;
}

/** Close enough to the end to be read there: what comes next is followed. */
const near = 80;

/**
 * Keeps the end of the conversation in view as it grows, or as the room for it changes (the keyboard): the page glides
 * there, but not past the person's last message, so a long answer is read from its start. Someone who scrolled up is left
 * where they are, until they say something themselves.
 */
function useFollow(start: Spot, end: Spot, mine: Spot, lastMine: string | null) {
  const page = usePageScroll();
  const reduced = useReduceMotionNow();
  const { safe, bar, top } = useShrinkingTitleSize();
  const width = useWindowWidth();
  // Where the conversation starts in the page, and what the page keeps free after it
  const before = top + pageSide(width);
  const after = useFloatingLayout().room('bar');
  const atEnd = useRef(true);
  const followed = useRef<string | null>(null);
  const opened = useRef(false);

  // Where the page has to be scrolled to for its end, and for the person's last message under the title. Measured from
  // the conversation's start, so it is right while the page still glides
  const measure = async () => {
    const [frame, first, last, said] = await Promise.all([page?.frame(), spotOf(start), spotOf(end), spotOf(mine)]);
    if (!frame?.height || !first || !last) return null;
    return {
      end: before + last.y + last.height - first.y + after - frame.height,
      mine: said ? before + said.y - first.y - safe - bar - spacing.m : null,
    };
  };
  const latest = useRef(measure);
  useEffect(() => {
    latest.current = measure;
  });
  useEffect(() => {
    let resting: ReturnType<typeof setTimeout> | undefined;
    const stop = page?.subscribe(() => {
      // Once it rests, also after a glide of its own: measuring takes its time on a phone
      clearTimeout(resting);
      resting = setTimeout(async () => {
        const to = await latest.current();
        if (to) atEnd.current = to.end - page.offset() < near;
      }, 100);
    });
    return () => {
      clearTimeout(resting);
      stop?.();
    };
  }, [page]);

  const follow = async () => {
    const said = lastMine !== followed.current;
    followed.current = lastMine;
    // Opened again it is at its very end; an answer longer than the room starts with what it answers
    const first = !opened.current;
    opened.current = true;
    if (!page || (!said && !atEnd.current)) return;
    const to = await measure();
    if (!to) return;
    const target = Math.round(first || to.mine === null ? to.end : Math.min(to.end, to.mine));
    if (target <= page.offset()) return;
    atEnd.current = true;
    page.scrollTo(target, !first && !reduced());
  };

  // On iOS and Android the page only has its new height once the keyboard has come up
  const keyboardUp = useKeyboardShown();
  const latestFollow = useRef(follow);
  useEffect(() => {
    latestFollow.current = follow;
  });
  useEffect(() => {
    if (!keyboardUp || !atEnd.current) return;
    const timer = setTimeout(() => {
      atEnd.current = true;
      void latestFollow.current();
    }, motion.slow);
    return () => clearTimeout(timer);
  }, [keyboardUp]);
  return follow;
}

type Spot = RefObject<ComponentRef<typeof View> | null>;
const spotOf = (spot: Spot) =>
  new Promise<{ y: number; height: number } | null>((resolve) => {
    if (!spot.current) return resolve(null);
    spot.current.measureInWindow((_x, y, _width, height) => resolve({ y, height }));
  });

const styles = StyleSheet.create({
  // The rows' own room above the first picture is part of the gap to the line before them
  rows: { marginTop: -spacing.s },
});
