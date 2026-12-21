// iOS and Android: reads a recipe page in a browser inside the app that no one sees (react-native-webview), for the
// pages that turn away a plain download (src/lib/pageFromPhone.ts). A real browser runs the page's JavaScript and keeps
// its cookies, so a bot blocker's challenge (DataDome on NYT Cooking) can solve itself as it does in Chrome.
// `PageReaderHost` sits once in the root layout; `readPageInBrowser` asks it. The web has neither (pageReader.web.tsx).
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { hardBlocked, isChallenge, readerScript } from './recipeImport/browserPage';
import { maxPageBytes, trimPage } from './recipeImport/trimPage';

type Read = { html: string; finalUrl: string } | null;
type Request = { id: number; url: string; resolve: (read: Read) => void };

/** How long a page may take, its challenge included. */
const timeoutMs = 20_000;
/** After the page sent its recipe data, how long to wait for a fuller version (most pages are complete at once). */
const settleMs = 1_500;

let queue: Request[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** The page as the browser shows it once it has loaded, or null (it couldn't be loaded, or a challenge stayed). */
export function readPageInBrowser(url: string): Promise<Read> {
  return new Promise((resolve) => {
    queue = [...queue, { id: nextId++, url, resolve }];
    notify();
  });
}

function finish(id: number, read: Read) {
  const request = queue.find((each) => each.id === id);
  if (!request) return;
  queue = queue.filter((each) => each.id !== id);
  request.resolve(read);
  notify();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The browser no one sees, while there is a page to read: one at a time, in the order asked. */
export function PageReaderHost() {
  const current = useSyncExternalStore(subscribe, () => queue[0] ?? null);
  if (!current) return null;
  return <Reader key={current.id} request={current} />;
}

function Reader({ request }: { request: Request }) {
  // The latest page the browser sent that is the page, not a challenge; taken a moment after its recipe data came, or
  // at the timeout
  const best = useRef<Read>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const timeout = setTimeout(() => finish(request.id, best.current), timeoutMs);
    return () => {
      clearTimeout(timeout);
      if (settle.current) clearTimeout(settle.current);
    };
  }, [request.id]);
  // Unmounting (once finished) clears the timers above
  const done = (read: Read) => finish(request.id, read);

  function onMessage(event: WebViewMessageEvent) {
    let sent: { url?: unknown; html?: unknown };
    try {
      sent = JSON.parse(event.nativeEvent.data) as { url?: unknown; html?: unknown };
    } catch {
      return;
    }
    if (typeof sent.html !== 'string' || typeof sent.url !== 'string' || isChallenge(sent.html)) {
      // Blocked for good, not a check that solves itself: no use waiting for the timeout
      if (typeof sent.html === 'string' && hardBlocked(sent.html)) done(null);
      return;
    }
    const html = trimPage(sent.html);
    if (!html || html.length > maxPageBytes) return;
    best.current = { html, finalUrl: sent.url };
    if (/application\/ld\+json/i.test(html)) {
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => done(best.current), settleMs);
    }
  }

  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        source={{ uri: request.url }}
        injectedJavaScript={readerScript}
        onMessage={onMessage}
        // Only web pages: no app links, intents or other schemes opened from the page
        originWhitelist={['http://*', 'https://*']}
        onShouldStartLoadWithRequest={(load) => /^https?:/i.test(load.url)}
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        mediaPlaybackRequiresUserAction
        allowsInlineMediaPlayback={false}
        // A page that can't be loaded at all (offline, no such site); an error status may be a challenge, so it waits
        onError={() => done(null)}
        onContentProcessDidTerminate={() => done(best.current)}
        onRenderProcessGone={() => done(best.current)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Laid out, so the page loads and runs as in a browser, but too small to see and under everything
  hidden: { position: 'absolute', left: 0, top: 0, width: 2, height: 2, opacity: 0, zIndex: -1 },
});
