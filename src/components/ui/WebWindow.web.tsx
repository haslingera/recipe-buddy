// The web has no browser of its own to log in with (see WebWindow.tsx): for the catalog and the atlas, the window shows
// a made-up page (`preview`) in a sandboxed frame, and hands it on as if it had loaded.
import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { siteOf, WebWindowFrame } from './webWindowFrame';

type Props = {
  url: string;
  onPage: (page: { html: string; url: string }) => void;
  onLoadError?: () => void;
  preview?: string;
  style?: StyleProp<ViewStyle>;
};

export function WebWindow({ url, onPage, preview = '', style }: Props) {
  useEffect(() => {
    if (preview) onPage({ html: preview, url });
  }, [preview, url, onPage]);
  return (
    <WebWindowFrame address={siteOf(url)} style={style}>
      <iframe title={siteOf(url)} srcDoc={preview} sandbox="" style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />
    </WebWindowFrame>
  );
}
