// The app's four fonts, loaded at runtime (src/app/_layout.tsx). Each from its own file, never from the package's index:
// that would put all 32 weights of both families into the app. The web has smaller files of its own (fontFiles.web.ts).
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';

export const fontFiles = { DMSans_600SemiBold, IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold };

export type FontName = keyof typeof fontFiles;
