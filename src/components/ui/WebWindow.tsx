// iOS and Android: a web page inside the app, in a rounded window with its address on top (react-native-webview).
// For a page the person has to see to get past (a login, a "are you a person" check) before RecipeBuddy can read it.
// The web has no browser of its own: WebWindow.web.tsx shows a made-up page there, for the catalog and the atlas.
import { useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { readerScript } from '@/lib/recipeImport/browserPage';

import { siteOf, WebWindowFrame } from './webWindowFrame';

type Props = {
  /** The page to open. */
  url: string;
  /** The page's HTML as it is shown, each time it loads or changes. */
  onPage: (page: { html: string; url: string }) => void;
  /** The page couldn't be loaded at all (no connection, no such site). */
  onLoadError?: () => void;
  /** Web only (the catalog and the atlas): the made-up page shown in place of the real one. */
  preview?: string;
  style?: StyleProp<ViewStyle>;
};

/** The address row follows the page: after a redirect to a login on another site, it names that site. */
export function WebWindow({ url, onPage, onLoadError, style }: Props) {
  const [at, setAt] = useState(url);
  function onMessage(event: WebViewMessageEvent) {
    try {
      const sent = JSON.parse(event.nativeEvent.data) as { url?: unknown; html?: unknown };
      if (typeof sent.html === 'string' && typeof sent.url === 'string') onPage({ html: sent.html, url: sent.url });
    } catch {
      // Not the reader's message
    }
  }
  return (
    <WebWindowFrame address={siteOf(at)} style={style}>
      <WebView
        source={{ uri: url }}
        injectedJavaScript={readerScript}
        onMessage={onMessage}
        onNavigationStateChange={(state) => {
          if (/^https?:/i.test(state.url)) setAt(state.url);
        }}
        onError={onLoadError}
        // Only web pages: no app links, intents or other schemes opened from the page
        originWhitelist={['http://*', 'https://*']}
        onShouldStartLoadWithRequest={(load) => /^https?:/i.test(load.url)}
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        mediaPlaybackRequiresUserAction
        allowsInlineMediaPlayback={false}
        // The same cookies as the hidden reader (src/lib/pageReader.tsx), so a login here lets it in next time
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
      />
    </WebWindowFrame>
  );
}
