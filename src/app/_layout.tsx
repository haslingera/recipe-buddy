import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { migrateDb } from '@/db/migrations';
import { colors } from '@/theme';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="recipebuddy.db" onInit={migrateDb}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTransparent: false,
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Meine Rezepte' }} />
        <Stack.Screen name="add" options={{ title: 'Rezept hinzufügen' }} />
        <Stack.Screen name="recipe/new" options={{ title: 'Neues Rezept' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
        <Stack.Screen name="recipe/edit/[id]" options={{ title: 'Rezept bearbeiten' }} />
      </Stack>
    </SQLiteProvider>
  );
}
