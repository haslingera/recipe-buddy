// The screen atlas's frame exists only on the web (DeviceFrame.web.tsx): iOS and Android can't show the app inside
// itself. The atlas says so there instead.
type Props = {
  src: string;
  title: string;
  /** Called with the page's window each time it has loaded (the developer tools talk to the app inside). */
  onLoad?: (window: Window | null) => void;
};

export function DeviceFrame(_props: Props) {
  return null;
}
