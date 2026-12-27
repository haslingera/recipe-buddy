// The app's side of the iPhone check (.github/workflows/ios-check.yml, scripts/ios/shoot.mjs), only in its own build
// (`iosCheck`). The script can start the app and photograph the simulator, but not see inside it, so they talk through
// two files in the app's documents: the app writes what happened to `check.log` (a JSON object a line: the state is
// open, an error, how far the page scrolled), and the script writes where to scroll to `check-scroll.txt`.
import { File, Paths } from 'expo-file-system';

import { iosCheck } from '@/lib/devTools';

import type { CheckedPage } from './check';

let page: CheckedPage | null = null;

export function setCheckedPage(next: CheckedPage): () => void {
  if (!iosCheck) return () => {};
  page = next;
  return () => {
    if (page === next) page = null;
  };
}

export function reportCheck(event: Record<string, unknown>) {
  if (!iosCheck) return;
  try {
    const log = new File(Paths.document, 'check.log');
    if (!log.exists) log.create();
    log.write(`${JSON.stringify(event)}\n`, { append: true });
  } catch {
    // Nowhere to say so: the script gives up waiting and says that
  }
}

const wordsOf = (value: unknown) => (value instanceof Error ? `${value.name}: ${value.message}` : typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value)));

type Uncaught = (error: unknown, fatal?: boolean) => void;
type Globals = {
  ErrorUtils?: { getGlobalHandler: () => Uncaught; setGlobalHandler: (handler: Uncaught) => void };
  HermesInternal?: { enablePromiseRejectionTracker?: (options: { allRejections: boolean; onUnhandled: (id: number, error: unknown) => void }) => void };
};

if (iosCheck) {
  const { ErrorUtils, HermesInternal } = globalThis as unknown as Globals;
  const before = ErrorUtils?.getGlobalHandler();
  ErrorUtils?.setGlobalHandler((error, fatal) => {
    reportCheck({ event: 'error', text: wordsOf(error), fatal: Boolean(fatal) });
    before?.(error, fatal);
  });
  HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, error) => reportCheck({ event: 'error', text: `Unhandled rejection: ${wordsOf(error)}` }),
  });
  const logged = console.error;
  console.error = (...parts: unknown[]) => {
    reportCheck({ event: 'error', text: parts.map(wordsOf).join(' ') });
    logged(...parts);
  };

  setInterval(() => {
    try {
      const wanted = new File(Paths.document, 'check-scroll.txt');
      if (!wanted.exists) return;
      const y = Number(wanted.textSync());
      wanted.delete();
      if (!page) return reportCheck({ event: 'scrolled', height: 0, full: 0 });
      const { height, full } = page.measure();
      page.scrollTo(Math.max(0, Math.min(y, full - height)));
      reportCheck({ event: 'scrolled', height, full });
    } catch (error) {
      reportCheck({ event: 'error', text: `check-scroll: ${wordsOf(error)}` });
    }
  }, 200);
}
