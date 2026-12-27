import { router, useFocusEffect, useIsFocused, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, useWindowDimensions, View } from 'react-native';

import { DishStep } from '@/components/justCook/DishStep';
import { FlavourStep } from '@/components/justCook/FlavourStep';
import { HomeLine } from '@/components/justCook/HomeLine';
import { IdeasStep } from '@/components/justCook/IdeasStep';
import { HomeStep } from '@/components/justCook/HomeStep';
import { StepHead } from '@/components/justCook/StepHead';
import { AnswerDock, Appear, dockedChipsRoom, Menu, Screen, Toast, useCompact, useSubmitKey, useWindowWidth } from '@/components/ui';
import { RestartIcon } from '@/components/ui/icons';
import { KeyboardAvoidingView } from '@/components/ui/keyboard';
import { useFloatingChipsShown, useKeyboardShown } from '@/components/ui/floating';
import { usePageScroll } from '@/components/ui/scrollContext';
import { useLanguage } from '@/i18n';
import { justCookSample, type JustCookSample } from '@/lib/atlas/justCook';
import { isJustCookOn, useJustCookOn } from '@/lib/beta';
import { showDevTools } from '@/lib/devTools';
import { listed } from '@/lib/diet/diet';
import { useFoodPreferences } from '@/lib/foodPreferences';
import { parseIngredientLine } from '@/lib/ingredient';
import { boughtThings, flavour, flavoursFor, jarsOf, thingFor, thingName, unplaced } from '@/lib/justCook/dish';
import { longestName, mostThings, type IdeasRequest } from '@/lib/justCook/ideas';
import { atHome, changeSession, freshenSession, hasAtHome, startAfterSaved, startedOver, steps, toggledAtHome, toggledInDish, toggleJar, useMissingJars, useSession, type Session, type Step } from '@/lib/justCook/session';
import { useSavedIdeas } from '@/lib/justCook/useIdeaRecipe';
import { useIdeas, type IdeasState } from '@/lib/justCook/useIdeas';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { useBoughtBefore } from '@/lib/useGroceries';
import { colors, controlHeight, floating, motion } from '@/theme';

/** What a line names. An amount says nothing here: it is about what there is. */
const nameIn = (line: string) => parseIngredientLine(line).name.trim();

/** From this width Next also names its keys. Under it that is room the heading needs. */
const keysFrom = 900;
/** With the system's text larger than this the buttons don't fit beside a heading at any width. */
const largeText = 1.3;

const nothingAsked: IdeasState = { list: [], asking: false, problem: null, more: false };

export default function JustCookPage() {
  // Off, there is no way here but an old address. The developer tools open it either way (the screen atlas)
  const on = useJustCookOn();
  useEffect(() => {
    if (!isJustCookOn() && !showDevTools) router.replace('/');
  }, [on]);
  return on || showDevTools ? <JustCook /> : null;
}

/**
 * Cooking without a recipe: what is at home, a dish built around it part by part, a flavour for it. The title and the
 * buttons stay where they are from step to step; only what is on the sheet changes. What is chosen is kept on this
 * device for a day (`src/lib/justCook/session.ts`).
 */
function JustCook() {
  const { t, language } = useLanguage();
  const compact = useCompact();
  const wide = !compact;
  const width = useWindowWidth();
  const { fontScale } = useWindowDimensions();
  const navigation = useNavigation();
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
    setSample(justCookSample(value));
    setText(value === 'typing' ? 'sp' : '');
  });

  const ownSession = useSession();
  const ownPreferences = useFoodPreferences();
  const history = useBoughtBefore();
  const missing = useMissingJars();
  const session = sample?.session ?? ownSession;
  const preferences = sample?.preferences ?? ownPreferences;
  const ownBought = useMemo(() => boughtThings(history, ownPreferences, language), [history, ownPreferences, language]);
  const bought = sample?.bought ?? ownBought;
  // Made-up choices are never kept
  const change = (next: Partial<Session>) => {
    // Something else was chosen since: Undo would take it away again
    setLeft(null);
    return sample ? setSample({ ...sample, session: { ...sample.session, ...next } }) : changeSession(next);
  };
  const startOver = () => {
    change(startedOver(session));
    setText('');
    setLeft(session);
  };
  useFocusEffect(
    useCallback(() => {
      freshenSession();
      startAfterSaved();
    }, []),
  );
  useSavedIdeas();

  const { things } = session;
  const step: Step = session.step;
  const offered = flavoursFor(things, preferences);
  const chosen = session.flavour && offered.includes(session.flavour) ? session.flavour : offered[0];
  const home = atHome(session);

  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  const request: IdeasRequest = {
    language,
    things: things.slice(0, mostThings).map((thing) => thingName(thing, language).slice(0, longestName)),
    flavour: t(`justCook.flavours.${chosen}`),
    jars: jarsOf(flavour(chosen), preferences).filter(({ id }) => !missing.includes(id)).map((jar) => jar[language]),
    diet: preferences.diet,
    without: preferences.without,
    dislikes: preferences.dislikes.map((each) => each.slice(0, longestName)),
    seen: [],
  };
  // Never from the background: a food preference changed in Settings would use up the day's ideas
  const focused = useIsFocused();
  const keyboardUp = useKeyboardShown();
  const ideas = useIdeas(request, last && focused, sample ? (sample.ideas?.(language) ?? nothingAsked) : undefined);
  const canGoOn = (at === 0 ? home.length > 0 || nameIn(text) !== '' : things.length > 0) && !last;
  /** The choices with what is written in the field. */
  const withWritten = (written: string): Partial<Session> => {
    const name = nameIn(written);
    return name ? hasAtHome(session, thingFor(name, language)) : {};
  };
  const add = (written: string) => {
    setText('');
    change(withWritten(written));
  };
  const goOn = () => {
    if (!canGoOn) return;
    Keyboard.dismiss();
    // Something typed and not yet added comes along
    change({ ...(at === 0 ? withWritten(text) : {}), step: steps[at + 1] });
    setText('');
  };
  const goBack = () => change({ step: steps[Math.max(0, at - 1)] });
  const submitKey = useSubmitKey(() => (navigation.isFocused() && canGoOn ? goOn() : false));
  // Android's back goes a step back before it leaves the tab
  const back = useRef(goBack);
  useLayoutEffect(() => {
    back.current = goBack;
  });
  useFocusEffect(
    useCallback(() => {
      if (at === 0) return;
      const pressed = BackHandler.addEventListener('hardwareBackPress', () => {
        back.current();
        return true;
      });
      return () => pressed.remove();
    }, [at]),
  );

  const failed = ideas.problem === 'failed' || ideas.problem === 'busy';
  const next = last
    ? {
        label: t(failed ? 'justCook.ideas.again' : 'justCook.ideas.more'),
        onPress: ideas.ask,
        quiet: !failed,
        // The first ones aren't more: the button waits, greyed out
        disabled: ideas.asking ? !ideas.list.length : !failed && (ideas.problem === 'limit' || !ideas.more),
        busy: ideas.asking && ideas.list.length > 0,
      }
    : {
        label: t(steps[at + 1] === 'ideas' ? 'justCook.showIdeas' : 'justCook.next'),
        onPress: goOn,
        disabled: !canGoOn,
        hint: width >= keysFrom ? submitKey : undefined,
      };
  const previous = at === 0 ? undefined : { label: t('justCook.back'), onPress: goBack };
  // On a phone what is at home is written in a line like the grocery list's, with Next beside it
  const timerChips = useFloatingChipsShown();
  const line = compact && step === 'home';
  const toast = { visible: left !== null, title: t('justCook.startedOver'), action: { label: t('groceries.undo'), onPress: () => left && change(left) } };
  const docked = compact || fontScale > largeText;
  const buttons = docked ? undefined : <AnswerDock steps="inHeading" no={previous} yes={next} />;

  // Beside the title on every step, once there is something to clear
  const menu = <Menu besideTitle label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('cook.startOver'), icon: RestartIcon, onPress: startOver }]} />;

  // What the table doesn't know has no part to be shown in
  const others = step === 'dish' ? unplaced(things) : [];
  const also = others.length ? t('justCook.dish.also', { names: listed(others.map((thing) => thingName(thing, language)), t) }) : undefined;

  return (
    <>
      {/* On iOS and Android the page ends at the keyboard; a browser sees to that itself */}
      <KeyboardAvoidingView style={styles.page} behavior="padding">
        <Screen floating="bar" shrinkingTitle={{ title: t('justCook.title'), trailing: things.length || home.length ? menu : undefined }}>
          <ToTop step={step} />
          <View>
            <StepHead step={step} text={last && !ideas.list.length ? (ideas.asking ? t('justCook.ideas.asking') : null) : undefined} also={also} buttons={buttons} />
            <Appear key={step} distance={0} duration={motion.snap}>
              {step === 'home' ? (
                <HomeStep
                  bought={bought}
                  things={home}
                  history={history}
                  preferences={preferences}
                  text={text}
                  onChangeText={setText}
                  onAdd={add}
                  onToggle={(thing) => change(toggledAtHome(session, thing))}
                  wide={wide}
                  field={!line}
                  typing={knobs.state === 'typing'}
                />
              ) : step === 'dish' ? (
                <DishStep
                  things={things}
                  preferences={preferences}
                  wide={wide}
                  closed={knobs.state === 'closed'}
                  onToggle={(thing) => change(toggledInDish(session, thing))}
                />
              ) : step === 'ideas' ? (
                <IdeasStep {...ideas} onStartOver={startOver} />
              ) : (
                <FlavourStep
                  things={things}
                  chosen={chosen}
                  preferences={preferences}
                  missing={sample?.missing ?? missing}
                  wide={wide}
                  onChoose={(key) => change({ flavour: key })}
                  onToggleJar={(id) =>
                    sample ? setSample({ ...sample, missing: sample.missing.includes(id) ? sample.missing.filter((each) => each !== id) : [...sample.missing, id] }) : toggleJar(id)
                  }
                />
              )}
              {/* What is docked over the tabs keeps its room at the end */}
              {docked ? <View style={{ height: controlHeight + (timerChips ? floating.lineGap : floating.inset) + (line && keyboardUp ? dockedChipsRoom : 0) }} /> : null}
            </Appear>
          </View>
        </Screen>
      </KeyboardAvoidingView>
      {line ? (
        <HomeLine text={text} onChangeText={setText} onAdd={add} history={history} preferences={preferences} toast={toast} next={next} typing={knobs.state === 'typing'} />
      ) : docked ? (
        <AnswerDock steps="overTabs" no={previous} yes={next} />
      ) : null}
      {line ? null : <Toast {...toast} floating="bar" />}
    </>
  );
}

/** Each step starts at its top. */
function ToTop({ step }: { step: Step }) {
  const page = usePageScroll();
  const shown = useRef(step);
  useLayoutEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    page?.scrollTo(0);
  }, [step, page]);
  return null;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
});
