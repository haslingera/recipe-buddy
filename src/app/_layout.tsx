import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from '@/db';
import { LanguageProvider, useLanguage } from '@/i18n';
import { colors } from '@/theme';

// Keeps the recipe list under any screen opened directly via a link, so there is always a way back to it
export const unstable_settings = { anchor: 'index' };

export default function RootLayout() {
  return (
    <LanguageProvider>
      <DatabaseProvider>
        <StatusBar style="dark" />
        <AppStack />
      </DatabaseProvider>
    </LanguageProvider>
  );
}

function AppStack() {
  const { t } = useLanguage();

  return (
    <Stack
      screenOptions={{
        headerTransparent: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: t('list.title') }} />
      <Stack.Screen name="add" options={{ title: t('add.title') }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      <Stack.Screen name="recipe/new" options={{ title: t('form.newTitle') }} />
      <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
      <Stack.Screen name="recipe/edit/[id]" options={{ title: t('form.editTitle') }} />
    </Stack>
  );
}
