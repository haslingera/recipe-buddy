import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, ChoiceChips, DeviceFrame, Field, FlowChart, Notice, Select, SideNavLayout, sideNavFrom, Text, TextField } from '@/components/ui';
import { useLanguage, type Language } from '@/i18n';
import type { AtlasData } from '@/lib/atlas/fixtures';
import { breakpointOf } from '@/lib/atlas/breakpoints';
import { flowBands, flowEdges, flowNodes, flowSize } from '@/lib/atlas/flow';
import { atlasGroups, findState } from '@/lib/atlas/screens';
import { showDevTools } from '@/lib/devTools';
import { setTestLoginKey, testLoginKey } from '@/lib/testProfile';
import { colors, pagePadding, spacing } from '@/theme';

type AtlasAccount = 'out' | 'in' | 'shared' | 'twoSets';
/** `flow` is the map, which is no screen of the app but the way to find one. */
type Choice = { screen: string; state: string; data: AtlasData; account: AtlasAccount; language: Language };

const flow = 'flow';

// The atlas's own choices, so a reload shows the same screen (the tab's own storage, not a frame's)
const storageKey = 'atlas.choice';

function readChoice(language: Language): Choice {
  const start: Choice = { screen: 'overview', state: 'list', data: 'some', account: 'out', language };
  try {
    const stored = localStorage.getItem(storageKey);
    const choice = stored ? { ...start, ...(JSON.parse(stored) as Partial<Choice>) } : start;
    return choice.screen === flow || findState(choice.screen, choice.state) ? choice : start;
  } catch {
    return start;
  }
}

type TestLogin = 'checking' | 'on' | 'needsKey' | 'off';

/**
 * Whether this server signs test profiles in (pull request previews and `dev`, for whoever has the key): an invalid
 * name answers 400 there, 401 where the key is missing or wrong, 404 where test login is off. `check` asks again,
 * e.g. after the key was entered.
 */
function useTestLogin(): { state: TestLogin; check: () => void } {
  const [state, setState] = useState<TestLogin>('checking');
  const [round, setRound] = useState(0);
  useEffect(() => {
    const key = testLoginKey();
    fetch('/test-login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { 'x-test-login-key': key } : {}) },
      body: JSON.stringify({ name: '!' }),
    })
      .then((response) => setState(response.status === 400 ? 'on' : response.status === 401 ? 'needsKey' : 'off'))
      .catch(() => setState('off'));
  }, [round]);
  return { state, check: () => setRound((count) => count + 1) };
}

/** The page to go back to once the key is in, of this app only (`/…`); the invite route needs the key in its address. */
function pageAfterKey(then: string | undefined): string | null {
  if (!then?.startsWith('/') || new URL(then, globalThis.location.origin).origin !== globalThis.location.origin) return null;
  const key = testLoginKey();
  return then.startsWith('/test-invite') && key ? `${then}&key=${encodeURIComponent(key)}` : then;
}

/** Test login is on but asks for its key: entered once per address (a preview has its own), kept in this browser. */
function TestKeyNotice({ wrong, onSaved }: { wrong: boolean; onSaved: () => void }) {
  const { t } = useLanguage();
  const [key, setKey] = useState('');
  return (
    <View style={styles.key}>
      <Notice title={t('atlas.keyTitle')} text={t('atlas.keyText')} />
      <Field label={t('atlas.keyLabel')} error={wrong ? t('atlas.keyWrong') : null}>
        <TextField
          accessibilityLabel={t('atlas.keyLabel')}
          value={key}
          onChangeText={setKey}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Field>
      <Button
        label={t('atlas.keySave')}
        size="small"
        fit
        disabled={!key.trim()}
        onPress={() => {
          setTestLoginKey(key.trim());
          onSaved();
        }}
      />
    </View>
  );
}

/** The screen in the middle: it has exactly the room its box has, and says how wide that is. */
function FramePane({ src, title }: { src: string; title: string }) {
  const { t } = useLanguage();
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.pane} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
      <View style={styles.size}>
        <Text variant="bodyStrong">{t('atlas.frameWidth', { width })}</Text>
        <Text variant="hint">{t(`atlas.breakpoints.${breakpointOf(width)}`)}</Text>
      </View>
      <DeviceFrame key={src} src={src} title={title} />
    </View>
  );
}

/**
 * The screen atlas (Settings › Development): every screen of the app in the states that change its layout. The list of
 * screens is on the left, the screen itself in the middle and its controls on the right; the lines between them drag,
 * so the screen is tried at another width by resizing a column. The controls choose a state, how many recipes there
 * are, the account and the language; each combination is a test profile of its own with made-up recipes, so nothing
 * touches real data. The map of how the screens lead to each other is the first entry of the list.
 */
export default function ScreenAtlas() {
  const { t, language: appLanguage } = useLanguage();
  const window = useWindowDimensions();
  const [choice, setChoiceState] = useState<Choice>(() => readChoice(appLanguage));
  const [reloads, setReloads] = useState(0);
  const login = useTestLogin();
  // Sent here for the key (src/lib/testLogin): back to where the person was going, now that it is known
  const { then } = useLocalSearchParams<{ then?: string }>();
  useEffect(() => {
    const page = login.state === 'on' ? pageAfterKey(then) : null;
    if (page && showDevTools) globalThis.location.assign(page);
  }, [login.state, then]);
  const loginOn = login.state === 'checking' ? null : login.state === 'on';
  const [query, setQuery] = useState('');

  const setChoice = (update: Partial<Choice>) => {
    const next = { ...choice, ...update };
    setChoiceState(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Not kept: fine
    }
  };

  const mapped = choice.screen === flow;
  const found = findState(choice.screen, choice.state);
  const screen = found?.screen;
  const state = found?.state;
  // A state about a recipe is shown with some, even with "None" chosen
  const data: AtlasData = state?.data ?? (state?.needsRecipes && choice.data === 'none' ? 'some' : choice.data);
  const profile =
    choice.account === 'shared' ? 'lena' : choice.account === 'twoSets' ? 'max' : `atlas-${choice.account}-${data}-${choice.language}`;

  const params = new URLSearchParams({
    testProfile: profile,
    atlasLang: choice.language,
    data,
    screen: choice.screen,
    state: choice.state,
    login: loginOn ? '1' : '0',
    v: String(reloads),
  });
  if (state?.scroll) params.set('atlasScroll', state.scroll);
  const frameUrl = `/dev/frame?${params.toString()}`;

  if (!showDevTools) return <Redirect href="/" />;

  const open = (key: string | null) => {
    // A group stands for its first screen
    const group = atlasGroups.find((candidate) => candidate.key === key);
    const next = group ? group.screens[0] : atlasGroups.flatMap((candidate) => candidate.screens).find((candidate) => candidate.key === key);
    if (key === flow) setChoice({ screen: flow });
    else if (next) setChoice({ screen: next.key, state: next.states[0].key });
  };

  const screens = atlasGroups.flatMap((group) => group.screens);
  const nodes = flowNodes(
    Object.fromEntries(screens.map((item) => [item.key, t(`atlas.screens.${item.key}`)])),
    Object.fromEntries(screens.map((item) => [item.key, t('atlas.stateCount', { count: item.states.length })])),
  );

  const notes = [
    state?.needsRecipes && choice.data === 'none' ? t('atlas.noteNeedsRecipes') : null,
    state?.needsAccount && choice.account === 'out' ? t('atlas.noteNeedsAccount') : null,
    state?.needsTestLogin && loginOn === false ? t('atlas.noteNeedsTestLogin') : null,
    choice.account === 'shared' || choice.account === 'twoSets' ? t('atlas.noteTestWorld') : null,
  ].filter((note): note is string => !!note);

  const controls: ReactNode = (
    <>
      {login.state === 'needsKey' ? <TestKeyNotice wrong={!!testLoginKey()} onSaved={login.check} /> : null}
      {login.state === 'off' ? <Notice title={t('atlas.noLoginTitle')} text={t('atlas.noLoginText')} /> : null}
      {mapped ? <Text variant="hint">{t('atlas.flowHint')}</Text> : null}
      {!mapped ? (
        <>
          <Field label={t('atlas.recipes')}>
            <Select
              label={t('atlas.recipes')}
              closeLabel={t('common.close')}
              options={(['none', 'some', 'many'] as const).map((key) => ({ key, label: t(`atlas.data.${key}`) }))}
              selected={choice.data}
              onSelect={(key) => setChoice({ data: key as AtlasData })}
            />
          </Field>
          <Field label={t('atlas.account')}>
            <Select
              label={t('atlas.account')}
              closeLabel={t('common.close')}
              options={(['out', 'in', 'shared', 'twoSets'] as const).map((key) => ({ key, label: t(`atlas.accounts.${key}`) }))}
              selected={choice.account}
              onSelect={(key) => setChoice({ account: key as AtlasAccount })}
            />
          </Field>
          <Field label={t('atlas.language')}>
            <Select
              label={t('atlas.language')}
              closeLabel={t('common.close')}
              options={[
                { key: 'de', label: 'Deutsch' },
                { key: 'en', label: 'English' },
              ]}
              selected={choice.language}
              onSelect={(key) => setChoice({ language: key as Language })}
            />
          </Field>
          <View style={styles.actions}>
            <Button label={t('atlas.reload')} variant="secondary" size="small" fit onPress={() => setReloads((count) => count + 1)} />
            <Button label={t('atlas.openInTab')} variant="secondary" size="small" fit onPress={() => globalThis.open?.(frameUrl, '_blank')} />
          </View>
          {/* Last, so everything above stays where it is from screen to screen: only this changes */}
          {screen && screen.states.length > 1 ? (
            <Field label={t('atlas.state')}>
              <ChoiceChips
                options={screen.states.map((item) => ({ key: item.key, label: t(`atlas.states.${item.label}`) }))}
                selected={choice.state}
                onSelect={(key) => setChoice({ state: key })}
              />
            </Field>
          ) : null}
          {notes.map((note) => (
            <Text key={note} variant="hint">
              {note}
            </Text>
          ))}
        </>
      ) : null}
    </>
  );

  const map = (
    <ScrollView>
      <FlowChart
        nodes={nodes}
        edges={flowEdges({
          add: t('atlas.flow.add'),
          photo: t('atlas.flow.photo'),
          writeLink: t('atlas.flow.writeLink'),
          read: t('atlas.flow.read'),
          save: t('atlas.flow.save'),
          open: t('atlas.flow.open'),
          edit: t('atlas.flow.edit'),
          book: t('atlas.flow.book'),
          recipe: t('atlas.flow.recipe'),
          justCook: t('atlas.flow.justCook'),
          groceries: t('atlas.flow.groceries'),
          settings: t('atlas.flow.settings'),
          join: t('atlas.flow.join'),
          afterJoining: t('atlas.flow.afterJoining'),
          saveThenOpen: t('atlas.flow.saveThenOpen'),
        })}
        bands={flowBands({
          adding: t('atlas.groups.adding'),
          reading: t('atlas.groups.recipe'),
          cookbooks: t('atlas.groups.cookbooks'),
          groceries: t('atlas.groups.groceries'),
          account: t('atlas.groups.account'),
          links: t('atlas.groups.links'),
        })}
        width={flowSize.width}
        height={flowSize.height}
        selected={null}
        onSelect={open}
      />
    </ScrollView>
  );

  const wide = window.width >= sideNavFrom;
  const framed =
    Platform.OS !== 'web' ? (
      <View style={styles.key}>
        <Notice title={t('atlas.webOnlyTitle')} text={t('atlas.webOnlyText')} />
      </View>
    ) : loginOn === null ? null : (
      <FramePane src={frameUrl} title={t(`atlas.screens.${choice.screen}`)} />
    );

  return (
    <SideNavLayout
      storageKey="atlas.panes"
      browseLabel={t('atlas.browse')}
      closeLabel={t('common.close')}
      resizeLabel={t('atlas.resizeList')}
      asideResizeLabel={t('atlas.resizeControls')}
      aside={controls}
      nav={{
        groups: [
          { key: flow, label: t('atlas.flowTitle'), items: [] },
          ...atlasGroups.map((group) => ({
            key: group.key,
            label: t(`atlas.groups.${group.key}`),
            items: group.screens.map((item) => ({ key: item.key, label: t(`atlas.screens.${item.key}`) })),
          })),
        ],
        selected: choice.screen,
        onSelect: open,
        query,
        onQuery: setQuery,
        searchLabel: t('atlas.search'),
        clearLabel: t('list.clearSearch'),
        emptyText: t('atlas.noMatch'),
      }}
    >
      {wide ? (
        mapped ? map : framed
      ) : (
        // Narrow: no columns, so the controls come first and the screen under them
        <ScrollView contentContainerStyle={styles.narrow}>
          {controls}
          {mapped ? map : <View style={{ height: Math.max(480, window.height - 220) }}>{framed}</View>}
        </ScrollView>
      )}
    </SideNavLayout>
  );
}

const styles = StyleSheet.create({
  key: { gap: spacing.m },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  pane: { flex: 1, minHeight: 0 },
  // The line under it is where the page starts
  size: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.m, paddingHorizontal: pagePadding, paddingVertical: spacing.s, borderBottomWidth: 1, borderBottomColor: colors.borderStrong },
  narrow: { padding: pagePadding, gap: spacing.l },
});
