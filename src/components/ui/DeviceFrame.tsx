// The screen atlas's frames exist only on the web (DeviceFrame.web.tsx): iOS and Android can't show the app inside
// itself. The atlas says so there instead.
type Props = {
  src: string;
  label: string;
  width: number;
  height: number;
  scale: number;
};

export function DeviceFrame(_props: Props) {
  return null;
}
