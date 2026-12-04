// The browser's own localStorage is used on the web, so nothing needs installing; a test profile
// (`?testProfile=lena`, see src/lib/testProfile.web.ts) gives the tab its own part of it.
import { installTestProfile } from '@/lib/testProfile';

if (typeof window !== 'undefined') installTestProfile();
