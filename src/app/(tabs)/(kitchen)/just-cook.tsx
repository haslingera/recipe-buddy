import { Redirect, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, Platform, View } from 'react-native';

import { DishStep } from '@/components/justCook/DishStep';
import { FlavourStep } from '@/components/justCook/FlavourStep';
import { HomeStep } from '@/components/justCook/HomeStep';
import {
  AnswerDock,
  Appear,
  Button,
  dockedChipsRoom,
  DockedLine,
  ListLine,
  type ListLineRef,
  Screen,
  useCompact,
  useKeyboardKind,
  useSubmitKey,
  useWindowWidth,
} from '@/components/ui';
import { ClockIcon, PlusIcon } from '@/components/ui/icons';
import { KeyboardEvents } from '@/components/ui/keyboard';
import { usePageScroll } from '@/components/ui/scrollContext';
import { useLanguage } from '@/i18n';
import { justCookSample, type JustCookSample } from '@/lib/atlas/justCook';
import { useFoodPreferences } from '@/lib/foodPreferences';
import { lineSuggestions } from '@/lib/groceries';
import { foodIn } from '@/lib/groceryDictionary';
import { parseIngredientLine } from '@/lib/ingredient';
import { boughtThings, flavoursFor, maySuggest, thingFor, thingKey, type Thing } from '@/lib/justCook/dish';
import { justCookShown } from '@/lib/justCook/ready';
import { changeSession, freshenSession, steps, toggled, toggleJar, useMissingJars, useSession, type Session, type Step } from '@/lib/justCook/session';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { useBoughtBefore } from '@/lib/useGroceries';
import { controlHeight, floating, motion, spacing } from '@/theme';

/** What a line names. An amount says nothing here: it is about what there is. */
const nameIn = (line: string) => parseIngredientLine(line).name.trim();

/** From this width steps 2 and 3 use two columns. */
const twoColumnsFrom = 900;

export default function JustCookPage() {
  // Being built: nobody lands here where its tab isn't shown
  return justCookShown ? <JustCook /> : <Redirect href="/" />;
}

/**
 * Cooking without a recipe: what is at home, a dish built around it part by part, a flavour for it. The title and the
 * buttons stay where they are from step to step; only what is on the sheet changes. What is chosen is kept on this
 * device for a day (`src/lib/justCook/session.ts`).
 */
function JustCook() {
  const { t, language } = useLanguage();
  const compact = useCompact();
  const wide = useWindowWidth() >= twoColumnsFrom;
  const navigation = useNavigation();
  const keyboard = useKeyboardKind();
  const knobs = useKnobs('justCook');
  const [sample, setSample] = useState<JustCookSample | null>(null);
  const [text, setText] = useState('');
  useOnKnob(knobs.state, (value) => {
    setSample(justCookSample(value));
    setText(value === 'typing' ? 'ha' : '');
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
  const change = (next: Partial<Session>) =>
    sample ? setSample({ ...sample, session: { ...sample.session, ...next } }) : changeSession(next);
  useFocusEffect(useCallback(() => freshenSession(), []));

  const { things } = session;
  const step: Step = session.step;
  const offered = flavoursFor(things, preferences);
  const chosen = session.flavour && offered.includes(session.flavour) ? session.flavour : offered[0];
  const toggle = (thing: Thing) => change({ things: toggled(things, thing) });

  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  // The ideas are the next thing to be built
  const canGoOn = (things.length > 0 || (at === 0 && nameIn(text) !== '')) && !last;
  /** What is there with what is written in the line. */
  const withWritten = (written: string): Thing[] => {
    const name = nameIn(written);
    if (!name) return things;
    const thing = thingFor(name, language);
    return things.some((each) => thingKey(each) === thingKey(thing)) ? things : [...things, thing];
  };
  const goOn = () => {
    if (!canGoOn) return;
    Keyboard.dismiss();
    // Something typed and not yet added comes along
    change({ step: steps[at + 1], things: at === 0 ? withWritten(text) : things });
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

  // ---- The line things are typed in (step 1) ----
  const line = useRef<ListLineRef>(null);
  const [writing, setWriting] = useState(false);
  const writingOnScreen = writing && keyboard === 'screen';
  const dictionary = useMemo(() => foodIn(language).filter(({ name }) => maySuggest(name, preferences)), [language, preferences]);
  // Only food, as in the chips: the list remembers kitchen roll too
  const foodBought = useMemo(() => history.filter(({ name }) => thingFor(name, language).id && maySuggest(name, preferences)), [history, preferences, language]);
  const suggestions = useMemo(() => {
    const parts = parseIngredientLine(text);
    return lineSuggestions(foodBought, dictionary, { text, amount: parts.amount, name: parts.name }, []);
  }, [foodBought, dictionary, text]);
  const add = (written: string) => {
    setText('');
    if (nameIn(written)) change({ things: withWritten(written) });
  };
  const chips = writingOnScreen || knobs.state === 'typing' ? suggestions.rows : [];
  // The keyboard put away without leaving the line (Android's back): the writing ends
  useEffect(() => {
    if (keyboard !== 'screen' || Platform.OS === 'web') return;
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => line.current?.blur());
    return () => hide.remove();
  }, [keyboard]);

  const next = { label: t(last ? 'justCook.showIdeas' : 'justCook.next'), onPress: goOn, disabled: !canGoOn, hint: submitKey };
  const previous = { label: t('justCook.back'), onPress: goBack };
  const besideTitle = compact ? undefined : at === 0 ? (
    <Button fit label={next.label} hint={next.hint} onPress={goOn} disabled={!canGoOn} />
  ) : (
    <AnswerDock steps="title" no={previous} yes={next} />
  );

  return (
    <>
      <Screen
        floating="bar"
        liftWithKeyboard={at === 0}
        docked={at === 0 && writingOnScreen ? dockedChipsRoom + floating.keyboardGap - floating.lineGap + spacing.xs + 2 * spacing.m : 0}
        shrinkingTitle={{ title: t('justCook.title'), trailing: besideTitle, trailingAtEnd: true }}
      >
        <ToTop step={step} />
        <Appear key={step} distance={0} duration={motion.fast}>
          {step === 'home' ? (
            <HomeStep bought={bought} things={things} preferences={preferences} onToggle={toggle} />
          ) : step === 'dish' ? (
            <DishStep things={things} preferences={preferences} wide={wide} onToggle={toggle} />
          ) : (
            <FlavourStep
              things={things}
              chosen={chosen}
              preferences={preferences}
              missing={missing}
              wide={wide}
              onChoose={(key) => change({ flavour: key })}
              onToggleJar={toggleJar}
            />
          )}
          {/* What is docked over the tabs keeps its room at the end */}
          {at === 0 || compact ? <View style={{ height: controlHeight + floating.gap }} /> : null}
        </Appear>
      </Screen>
      {at === 0 ? (
        <DockedLine
          onKeyboard={writingOnScreen}
          chips={
            chips.length
              ? {
                  options: chips.map((entry, index) => ({ key: String(index), label: entry.name, icon: entry.source === 'history' ? ClockIcon : PlusIcon })),
                  onSelect: (key) => add(chips[Number(key)].name),
                }
              : undefined
          }
          action={compact ? { label: next.label, onPress: goOn, labelled: true } : undefined}
          actionAway={!canGoOn || writingOnScreen}
          onPressPaper={() => line.current?.focus()}
        >
          <ListLine
            ref={line}
            autoFocus={knobs.state === 'typing'}
            value={text}
            onChangeText={setText}
            placeholder={t('justCook.home.add')}
            mark="write"
            noHover
            ghost={keyboard === 'physical' && writing ? suggestions.ghost || undefined : undefined}
            tabLabel={t('groceries.keyTab')}
            onFocus={() => setWriting(true)}
            onBlur={() => setWriting(false)}
            onReturn={() => {
              if (text.trim()) return add(text);
              line.current?.blur();
              Keyboard.dismiss();
            }}
            onTab={() => {
              if (suggestions.tab === null || !text) return false;
              add(suggestions.rows[suggestions.tab].name);
              return true;
            }}
            onFill={() => {
              if (suggestions.tab !== null) setText(suggestions.rows[suggestions.tab].name);
            }}
            onEscape={() => {
              setText('');
              line.current?.blur();
            }}
          />
        </DockedLine>
      ) : compact ? (
        <AnswerDock steps="overTabs" no={previous} yes={next} />
      ) : null}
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
