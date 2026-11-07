import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { migrateDb } from '@/db/migrations';
import { LanguageProvider, useLanguage } from '@/i18n';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <LanguageProvider>
      <SQLiteProvider databaseName="recipebuddy.db" onInit={migrateDb}>
        <StatusBar style="dark" />
        <AppStack />
      </SQLiteProvider>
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
