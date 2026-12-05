import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, ChoiceChips, DeviceFrame, Field, Notice, PageHeader, Screen, SideNavLayout, sideNavFrom, sideNavWidth, Text, TextField } from '@/components/ui';
import { useLanguage, type Language } from '@/i18n';
import type { AtlasData } from '@/lib/atlas/fixtures';
import type { AtlasMessage } from '@/lib/atlas/frame';
import { atlasGroups, findState } from '@/lib/atlas/screens';
import { showDevTools } from '@/lib/devTools';
import { setTestLoginKey, testLoginKey } from '@/lib/testProfile';
import { compactBelow, pagePadding, spacing } from '@/theme';

type AtlasAccount = 'out' | 'in' | 'shared' | 'twoSets';
type DeviceKey = 'phone' | 'tablet' | 'desktop';
type Choice = { screen: string; state: string; data: AtlasData; account: AtlasAccount; language: Language; device: DeviceKey | 'all' };

const devices: Record<DeviceKey, { width: number; height: number }> = {
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};
const deviceKeys: DeviceKey[] = ['phone', 'tablet', 'desktop'];

// The atlas's own choices, so a reload shows the same screen (the tab's own storage, not a frame's)
const storageKey = 'atlas.choice';

function readChoice(language: Language, narrow: boolean): Choice {
  const start: Choice = { screen: 'overview', state: 'list', data: 'some', account: 'out', language, device: narrow ? 'phone' : 'all' };
  try {
    const stored = localStorage.getItem(storageKey);
    const choice = stored ? { ...start, ...(JSON.parse(stored) as Partial<Choice>) } : start;
    return findState(choice.screen, choice.state) ? choice : start;
  } catch {
    return start;
  }
}

type TestLogin = 'checking' | 'on' | 'needsKey' | 'off';

/**
 * Whether this server signs test profiles in (pull request previews, and `dev` for whoever has its key): an invalid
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

/** Test login is on but asks for its key (the long-lived `dev` deployment): entered once, kept in this browser. */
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

/**
 * The screen atlas (Settings › Development): every screen of the app in the states that change its layout, as a phone,
 * a tablet and a computer show it, side by side. Toggles choose how many recipes there are, the account and the
 * language; each combination is a test profile of its own with made-up recipes, so nothing touches real data.
 */
export default function ScreenAtlas() {
  const { t, language: appLanguage } = useLanguage();
  const window = useWindowDimensions();
  const [choice, setChoiceState] = useState<Choice>(() => readChoice(appLanguage, window.width < compactBelow));
  const [reloads, setReloads] = useState(0);
  // Profiles whose first frame is ready (signed in, filled): the other widths of the same profile wait for it
  const [ready, setReady] = useState<string[]>([]);
  const login = useTestLogin();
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

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listen = (event: MessageEvent<AtlasMessage>) => {
      if (event.origin !== globalThis.location.origin || event.data?.atlas !== 'ready' || !event.data.profile) return;
      const profile = event.data.profile;
      setReady((current) => (current.includes(profile) ? current : [...current, profile]));
    };
    globalThis.addEventListener('message', listen);
    return () => globalThis.removeEventListener('message', listen);
  }, []);

  const found = findState(choice.screen, choice.state);
  const screen = found?.screen;
  const state = found?.state;
  // A state about a recipe is shown with some, even with "None" chosen
  const data: AtlasData = state?.needsRecipes && choice.data === 'none' ? 'some' : choice.data;
  const profile =
    choice.account === 'shared' ? 'lena' : choice.account === 'twoSets' ? 'max' : `atlas-${choice.account}-${data}-${choice.language}`;

  const frameUrl = (() => {
    const params = new URLSearchParams({
      testProfile: profile,
      atlasLang: choice.language,
      data,
      screen: choice.screen,
      state: choice.state,
      login: loginOn ? '1' : '0',
      v: String(reloads),
    });
    if (state?.scene) params.set('atlasScene', state.scene);
    return `/dev/frame?${params.toString()}`;
  })();

  if (!showDevTools) return <Redirect href="/" />;

  const shown = choice.device === 'all' ? deviceKeys : [choice.device];
  // The frames use the whole window, not the page's column, so a computer's width can be seen next to a phone's
  const sideWidth = window.width >= sideNavFrom ? sideNavWidth : 0;
  const stageWidth = window.width - sideWidth - 2 * pagePadding - spacing.l;
  const gaps = spacing.l * (shown.length - 1);
  const scale = Math.min(
    1,
    (stageWidth - gaps) / shown.reduce((sum, key) => sum + devices[key].width, 0),
    (window.height - 120) / Math.max(...shown.map((key) => devices[key].height)),
  );

  const notes = [
    state?.needsRecipes && choice.data === 'none' ? t('atlas.noteNeedsRecipes') : null,
    state?.needsAccount && choice.account === 'out' ? t('atlas.noteNeedsAccount') : null,
    state?.needsTestLogin && loginOn === false ? t('atlas.noteNeedsTestLogin') : null,
    choice.account === 'shared' || choice.account === 'twoSets' ? t('atlas.noteTestWorld') : null,
  ].filter((note): note is string => !!note);

  const pick = (key: string | null) => {
    // A group stands for its first screen
    const group = atlasGroups.find((candidate) => candidate.key === key);
    const next = group ? group.screens[0] : atlasGroups.flatMap((candidate) => candidate.screens).find((candidate) => candidate.key === key);
    if (next) setChoice({ screen: next.key, state: next.states[0].key });
  };

  return (
    <SideNavLayout
      browseLabel={t('atlas.browse')}
      closeLabel={t('common.close')}
      nav={{
        groups: atlasGroups.map((group) => ({
          key: group.key,
          label: t(`atlas.groups.${group.key}`),
          items: group.screens.map((item) => ({ key: item.key, label: t(`atlas.screens.${item.key}`) })),
        })),
        selected: choice.screen,
        onSelect: pick,
        query,
        onQuery: setQuery,
        searchLabel: t('atlas.search'),
        clearLabel: t('list.clearSearch'),
        emptyText: t('atlas.noMatch'),
      }}
    >
    <Screen>
      <PageHeader title={t('atlas.title')} />
      <Text>{t('atlas.intro')}</Text>
      {Platform.OS !== 'web' ? <Notice title={t('atlas.webOnlyTitle')} text={t('atlas.webOnlyText')} /> : null}
      {login.state === 'needsKey' ? <TestKeyNotice wrong={!!testLoginKey()} onSaved={login.check} /> : null}
      {login.state === 'off' ? <Notice title={t('atlas.noLoginTitle')} text={t('atlas.noLoginText')} /> : null}

      {screen ? <Text variant="heading">{t(`atlas.screens.${screen.key}`)}</Text> : null}
      {screen && screen.states.length > 1 ? (
        <Field label={t('atlas.state')}>
          <ChoiceChips
            options={screen.states.map((item) => ({ key: item.key, label: t(`atlas.states.${item.label}`) }))}
            selected={choice.state}
            onSelect={(key) => setChoice({ state: key })}
          />
        </Field>
      ) : null}
      <View style={styles.toggles}>
        <Field label={t('atlas.recipes')} style={styles.toggle}>
          <ChoiceChips
            options={(['none', 'some', 'many'] as const).map((key) => ({ key, label: t(`atlas.data.${key}`) }))}
            selected={choice.data}
            onSelect={(key) => setChoice({ data: key as AtlasData })}
          />
        </Field>
        <Field label={t('atlas.account')} style={styles.toggle}>
          <ChoiceChips
            options={(['out', 'in', 'shared', 'twoSets'] as const).map((key) => ({ key, label: t(`atlas.accounts.${key}`) }))}
            selected={choice.account}
            onSelect={(key) => setChoice({ account: key as AtlasAccount })}
          />
        </Field>
        <Field label={t('atlas.language')} style={styles.toggle}>
          <ChoiceChips
            options={[
              { key: 'de', label: 'Deutsch' },
              { key: 'en', label: 'English' },
            ]}
            selected={choice.language}
            onSelect={(key) => setChoice({ language: key as Language })}
          />
        </Field>
        <Field label={t('atlas.width')} style={styles.toggle}>
          <ChoiceChips
            options={(['all', ...deviceKeys] as const).map((key) => ({ key, label: t(`atlas.devices.${key}`) }))}
            selected={choice.device}
            onSelect={(key) => setChoice({ device: key as Choice['device'] })}
          />
        </Field>
      </View>
      {notes.map((note) => (
        <Text key={note} variant="hint">
          {note}
        </Text>
      ))}
      <View style={styles.actions}>
        <Button label={t('atlas.reload')} variant="secondary" size="small" fit onPress={() => setReloads((count) => count + 1)} />
        <Button
          label={t('atlas.openInTab')}
          variant="secondary"
          size="small"
          fit
          onPress={() => globalThis.open?.(frameUrl, '_blank')}
        />
      </View>

      {Platform.OS === 'web' && loginOn !== null ? (
        <View style={[styles.stage, { width: stageWidth }]}>
          {shown.map((key, index) =>
            // The first frame of a profile signs in and fills it; the others start once it is ready
            index === 0 || ready.includes(profile) ? (
              <DeviceFrame
                key={`${key}-${frameUrl}`}
                src={frameUrl}
                label={t(`atlas.devices.${key}Size`, { width: devices[key].width })}
                width={devices[key].width}
                height={devices[key].height}
                scale={scale}
              />
            ) : (
              <View key={key} style={{ width: devices[key].width * scale }}>
                <Text variant="hint">{t('atlas.waiting')}</Text>
              </View>
            ),
          )}
        </View>
      ) : null}
    </Screen>
    </SideNavLayout>
  );
}

const styles = StyleSheet.create({
  key: { gap: spacing.m },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.l },
  // A field wider than the row shrinks to it, so its chips wrap
  toggle: { flexShrink: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  // Wider than the page's column, centered on the window
  stage: { alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.l, marginTop: spacing.l },
});
