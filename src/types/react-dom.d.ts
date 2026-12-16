// react-dom comes with react-native-web but without its types; the web code uses only `createPortal` (`OnTop.web.tsx`)
declare module 'react-dom' {
  import type { ReactNode, ReactPortal } from 'react';

  export function createPortal(children: ReactNode, container: Element | DocumentFragment): ReactPortal;
}
