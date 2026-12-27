import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { reportCheck } from '@/lib/atlas/check';
import { inAtlasFrame } from '@/lib/atlas/frame';

/**
 * On iOS the dev panel doesn't exist, as on Android. In the iPhone check's build (src/lib/atlas/frame.ios.ts) this opens
 * the state the app was started for, through the same page as the atlas's frames on the web, and says when it is there.
 */
export function DevBridge() {
  return inAtlasFrame() ? <OpenState /> : null;
}

function OpenState() {
  const path = usePathname();
  const seen = useRef(false);

  useEffect(() => {
    router.push('/dev/frame');
  }, []);

  useEffect(() => {
    if (path === '/dev/frame') seen.current = true;
    else if (seen.current) reportCheck({ event: 'opened', path });
  }, [path]);

  return null;
}
