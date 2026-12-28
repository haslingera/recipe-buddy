// The timers of cooking mode on the recipe page: the times in a step's text that start one, the timer under its step,
// and bringing a step into view when its chip or notification is tapped. The timers themselves are src/lib/timers.ts.
import { useIsFocused } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { Component, Fragment, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';

import { StepTimer, TimeLink, useReduceMotion } from '@/components/ui';
import { usePageScroll } from '@/components/ui/scrollContext';
import { useLanguage } from '@/i18n';
import { clearStepTarget, setStepTarget, useStepTarget } from '@/lib/stepTarget';
import { stepTimes, withTimes } from '@/lib/stepTimes';
import { formatLeft, isDone, newTimer, progress, remaining, setTimersInView, startTimer, stopRecipeTimers, timerActions, useTimerNow, type CookingTimer } from '@/lib/timers';

/** A step's text with its times as links that start a timer. One timer per step: the first time pressed. */
export function StepTextWithTimes({
  text,
  recipeId,
  recipeTitle,
  step,
  timer,
}: {
  text: string;
  recipeId: string;
  recipeTitle: string;
  step: number;
  timer: CookingTimer | undefined;
}): ReactNode {
  const { t } = useLanguage();
  // Moving while its timer runs, so the time turns the accent again the moment it is up
  const now = useTimerNow(timer);
  const parts = withTimes(text);
  if (!parts.some((part) => 'time' in part)) return text;
  return parts.map((part, index) =>
    'time' in part ? (
      <TimeLink
        key={index}
        label={part.text}
        state={timer?.label === part.text ? (isDone(timer, now) ? 'done' : 'running') : timer ? 'running' : 'idle'}
        accessibilityLabel={t('cook.timeLink', { time: part.text })}
        onPress={() =>
          startTimer(
            newTimer(
              {
                id: Crypto.randomUUID(),
                recipeId,
                recipeTitle,
                step,
                label: part.text,
                seconds: part.time.seconds,
                maxSeconds: part.time.maxSeconds,
                alert: {
                  title: recipeTitle,
                  body: t('cook.alertBody', {
                    number: step + 1,
                    time: part.text,
                  }),
                  channel: t('cook.alertChannel'),
                },
              },
              Date.now(),
            ),
          )
        }
      />
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}

// Which timers' rows can be seen on the page now, so no chip at the bottom stands for them as well
const shown = new Map<string, boolean>();
function report(id: string, visible: boolean | null) {
  if (visible === null) shown.delete(id);
  else shown.set(id, visible);
  setTimersInView(new Set([...shown].filter(([, each]) => each).map(([key]) => key)));
}

/** A timer under its step, counting down; it tells the chips whether it can be seen. */
export function StepTimerRow({ timer }: { timer: CookingTimer }) {
  const { t } = useLanguage();
  const now = useTimerNow(timer);
  const done = isDone(timer, now);
  const paused = timer.endsAt === null;
  const restMinutes = Math.round(timer.rest / 60_000);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const page = usePageScroll();
  // Only while its page is in front: a tab left for another stays mounted, and its timers are then out of view
  const focused = useIsFocused();

  useEffect(() => {
    if (!page || !focused) return;
    // Measuring takes a moment: an answer after the page was left, or the timer stopped, would count the timer as in
    // view for good, and its chip would never show
    let left = false;
    const check = () => {
      const node = ref.current;
      if (!node) return;
      page.frame().then((frame) => {
        if (!frame) return;
        node.measureInWindow((_x, top, _width, height) => {
          if (left) return;
          // In view while most of it shows above the bottom of the page
          report(timer.id, top + height / 2 >= frame.top && top + height / 2 <= frame.top + frame.height);
        });
      });
    };
    check();
    const later = setTimeout(check, 400);
    const stop = page.subscribe(check);
    return () => {
      left = true;
      clearTimeout(later);
      stop();
      report(timer.id, null);
    };
  }, [page, timer.id, focused]);

  return (
    <View ref={ref} collapsable={false}>
      <StepTimer
        title={done ? t('cook.checkNow') : formatLeft(remaining(timer, now))}
        caption={
          done
            ? restMinutes
              ? t('cook.upToMore', { minutes: restMinutes })
              : t('cook.of', { time: timer.label })
            : paused
              ? t('cook.paused', { time: timer.label })
              : t('cook.of', { time: timer.label })
        }
        progress={progress(timer, now)}
        done={done}
        paused={paused}
        labels={{
          pause: t('cook.pause'),
          resume: t('cook.resume'),
          stop: t('cook.stop'),
          addMinute: t('cook.addMinute'),
          rest: restMinutes ? t('cook.addRest', { minutes: restMinutes }) : undefined,
          done: t('cook.done'),
        }}
        onPause={() => timerActions.pause(timer.id)}
        onResume={() => timerActions.resume(timer.id)}
        onAddMinute={() => timerActions.addMinute(timer.id)}
        onRest={() => timerActions.addRest(timer.id)}
        onStop={() => timerActions.stop(timer.id)}
      />
    </View>
  );
}

/** A step that the page scrolls to when its timer's chip or notification asks for it (a little room above it). */
export function StepAnchor({ recipeId, step, children }: { recipeId: string; step: number; children: ReactNode }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const page = usePageScroll();
  const target = useStepTarget(recipeId);
  const reduce = useReduceMotion();
  const wanted = target?.step === step ? target.at : null;
  useEffect(() => {
    if (wanted === null || !page) return;
    // Once the page has laid itself out (it may just have opened)
    const go = setTimeout(() => {
      const node = ref.current;
      if (!node) return;
      page.frame().then((frame) => {
        if (!frame) return;
        node.measureInWindow((_x, top) => {
          // Glides there, so it is clear where the step is on the page
          page.scrollTo(Math.max(0, page.offset() + top - frame.top - 24), !reduce);
          clearStepTarget();
        });
      });
    }, 120);
    return () => clearTimeout(go);
  }, [wanted, page, reduce]);
  return (
    <View ref={ref} collapsable={false}>
      {children}
    </View>
  );
}

/**
 * The recipe page's timer knob (src/lib/knobs.ts): a timer from the first time in the recipe's steps, running and in
 * view (`running`), up (`up`, long enough ago not to ring), running out of view as a chip (`chip`), or several, one of
 * them up (`several`). They go again when the knob is switched back or the page goes, so no made-up timer stays.
 */
export function useKnobTimer(shown: { id: string; title: string; steps: { text: string }[] }, knob: string | undefined) {
  const { t } = useLanguage();
  // The recipe as the page opened, so a translation arriving doesn't start the timer again
  const [recipe] = useState(shown);
  const scene = knob === 'running' ? 'timer' : knob === 'up' ? 'timerUp' : knob === 'chip' ? 'timerChip' : knob === 'several' ? 'timerChips' : null;
  useEffect(() => {
    if (!scene) return;
    const step = recipe.steps.findIndex((each) => stepTimes(each.text).length);
    if (step < 0) return;
    const time = stepTimes(recipe.steps[step].text)[0];
    const label = recipe.steps[step].text.slice(time.start, time.end);
    const now = Date.now();
    const make = (at: number, startedAt: number) =>
      newTimer(
        {
          id: Crypto.randomUUID(),
          recipeId: recipe.id,
          recipeTitle: recipe.title,
          step: at,
          label,
          seconds: time.seconds,
          maxSeconds: time.maxSeconds,
          alert: { title: recipe.title, body: t('cook.alertBody', { number: at + 1, time: label }), channel: t('cook.alertChannel') },
        },
        startedAt,
      );
    stopRecipeTimers(recipe.id);
    // Up for three minutes, so it doesn't ring; running, a little way in
    startTimer(make(step, scene === 'timerUp' ? now - time.seconds * 1000 - 180_000 : now - Math.min(time.seconds * 300, 400_000)));
    // More than fit in one row, one of them up: the row scrolls sideways, in the order of the steps
    if (scene === 'timerChips') {
      const others = recipe.steps.map((_, index) => index).filter((index) => index !== step).slice(0, 4);
      others.forEach((at, index) => startTimer(make(at, index === 0 ? now - time.seconds * 1000 - 180_000 : now - (index + 1) * 90_000)));
    }
    if (scene !== 'timerChip') setStepTarget(recipe.id, step);
    return () => stopRecipeTimers(recipe.id);
  }, [scene, recipe, t]);
  return scene !== null;
}

/** The same knob on a page that has no recipe of its own (the overview): the timers' chips over what is docked there. */
export function KnobTimers({ recipe, knob }: { recipe: { id: string; title: string; steps: { text: string }[] }; knob: string }) {
  useKnobTimer(recipe, knob);
  return null;
}

/**
 * What cooking mode adds to a step (the time links, what it takes, its timer), kept from taking the page down: if it
 * fails to show, the step shows without it (`fallback`, e.g. its plain text) rather than the app closing.
 */
export class CookingGuard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Cooking mode could not show part of a step', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
