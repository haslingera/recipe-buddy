// Every icon of the app: Gravity UI's (https://github.com/gravity-ui/icons), MIT License, Copyright (c) 2022 YANDEX LLC,
// https://github.com/gravity-ui/icons/blob/main/LICENSE. Only the icons used are copied here, as Gravity draws them (a
// 16-unit box, lines 1.5 wide). The Credits screen names them. Import icons from here only; copy a new one from the
// same set, unchanged.
//
// What the set doesn't have is drawn by us in its style (approved in docs/mocks/icons.html) and says "Ours": round lines
// 1.5 wide in the same box. The selected tabs' filled icons are ours too, filled as Gravity fills its folder: the outer
// shape solid, the lines inside it cut out. `ChefHatFaceIcon` is the app's own hat (the empty overview's drawing).
import type { ReactNode } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

export type IconProps = { size?: number; color?: string };
export type Icon = (props: IconProps) => ReactNode;

/** Width of the lines, in units of the 16-unit box: Gravity's own. */
const line = 1.5;

function icon(shapes: ReactNode, box = 16): Icon {
  return function KitIcon({ size = 24, color }: IconProps) {
    return (
      <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} fill="none" color={color}>
        {shapes}
      </Svg>
    );
  };
}

/** Gravity "bars-descending-align-center": the filters (the sliders stand for Settings). */
export const FilterIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M1 3.25a.75.75 0 0 1 .75-.75h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 3.25M3 8a.75.75 0 0 1 .75-.75h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 3 8m3.75 4a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5z" clipRule="evenodd" />,
);

/** Gravity "arrow-left". */
export const ArrowLeftIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M14.75 8a.75.75 0 0 1-.75.75H3.81l2.72 2.72a.75.75 0 1 1-1.06 1.06l-4-4a.75.75 0 0 1 0-1.06l4-4a.75.75 0 0 1 1.06 1.06L3.81 7.25H14a.75.75 0 0 1 .75.75" clipRule="evenodd" />,
);

/** Gravity "arrow-right-arrow-left": an ingredient swapped for another. */
export const SwapIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M13.78 3.72a.75.75 0 0 1 0 1.06l-3 3a.75.75 0 1 1-1.06-1.06L11.44 5H2.75a.75.75 0 1 1 0-1.5h8.69L9.72 1.78A.75.75 0 0 1 10.78.72zM2 11.75a.75.75 0 0 1 .22-.53l3-3a.75.75 0 1 1 1.06 1.06L4.56 11h8.69a.75.75 0 0 1 0 1.5H4.56l1.72 1.72a.75.75 0 1 1-1.06 1.06l-3-3a.75.75 0 0 1-.22-.53" clipRule="evenodd" />,
);

/** Gravity "camera". */
export const CameraIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M4.273 5h1.05l.36-.987l.248-.684A.5.5 0 0 1 6.401 3h3.198a.5.5 0 0 1 .47.33l.249.683l.359.987H12a1.5 1.5 0 0 1 1.5 1.5V11a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 11V6.5A1.5 1.5 0 0 1 4 5zM6.4 1.5a2 2 0 0 0-1.88 1.317l-.248.683H4a3 3 0 0 0-3 3V11a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V6.5a3 3 0 0 0-3-3h-.273l-.248-.683A2 2 0 0 0 9.599 1.5zm3.099 7a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0m1.5 0a3 3 0 1 1-6 0a3 3 0 0 1 6 0" clipRule="evenodd" />,
);

/** Gravity "chevron-down". */
export const CaretDownIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M2.97 5.47a.75.75 0 0 1 1.06 0L8 9.44l3.97-3.97a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 0 1 0-1.06" clipRule="evenodd" />,
);

/** Gravity "chevron-left". */
export const CaretLeftIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M10.53 2.97a.75.75 0 0 1 0 1.06L6.56 8l3.97 3.97a.75.75 0 1 1-1.06 1.06l-4.5-4.5a.75.75 0 0 1 0-1.06l4.5-4.5a.75.75 0 0 1 1.06 0" clipRule="evenodd" />,
);

/** Gravity "chevron-right". */
export const CaretRightIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M5.47 13.03a.75.75 0 0 1 0-1.06L9.44 8L5.47 4.03a.75.75 0 0 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0" clipRule="evenodd" />,
);

/** Gravity "check". */
export const CheckIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M13.488 3.43a.75.75 0 0 1 .081 1.058l-6 7a.75.75 0 0 1-1.1.042l-3.5-3.5A.75.75 0 0 1 4.03 6.97l2.928 2.927l5.473-6.385a.75.75 0 0 1 1.057-.081" clipRule="evenodd" />,
);

/** The line `CheckIcon` is the outline of, in its 16-unit box: drawn by `CheckDrawing`, and by `DrawnCheck` on the web. */
export const checkLine = {
  d: 'M3.5 7.5L7 11L13 4',
  /** Its length, a little over, so none of it is left out at the end. */
  length: 14.5,
  width: line,
  /**
   * The 16-unit box moved so the line is in its middle: Gravity draws the check a little high and to the right (its
   * middle at 8.25, 7.5), which shows in a checkbox or a disc.
   */
  viewBox: '0.25 -0.5 16 16',
};

/**
 * The check of `CheckIcon` drawn as a line: at `progress` 0 nothing of it shows, at 1 all of it, traced from the short
 * stroke into the long one. For a check that appears when something is ticked.
 */
export function CheckDrawing({ size = 24, color, progress }: IconProps & { progress: number }) {
  return (
    <Svg width={size} height={size} viewBox={checkLine.viewBox} fill="none">
      {/* Nothing at all at 0: a round cap on an empty dash would still leave a dot */}
      {progress > 0 ? (
        <Path
          d={checkLine.d}
          stroke={color}
          strokeWidth={checkLine.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${checkLine.length} ${checkLine.length}`}
          strokeDashoffset={checkLine.length * (1 - progress)}
        />
      ) : null}
    </Svg>
  );
}

/** Gravity "circle-check". */
export const CheckCircleIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M13.5 8a5.5 5.5 0 1 1-11 0a5.5 5.5 0 0 1 11 0M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0m-3.9-1.55a.75.75 0 1 0-1.2-.9L7.419 8.858L6.03 7.47a.75.75 0 0 0-1.06 1.06l2 2a.75.75 0 0 0 1.13-.08z" clipRule="evenodd" />,
);

/** Calories, as in showing them per ingredient. Gravity "flame". */
export const FireIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="m6.452 6.864l1.13-2.173a32 32 0 0 1 1.872-3.095c.964 1.045 1.906 2.3 2.612 3.622c.748 1.402 1.184 2.789 1.184 4.032c0 1.427-.904 2.83-2.153 3.613q.088-.398.09-.863c0-1.255-.674-2.336-1.143-2.963a9 9 0 0 0-1.01-1.125l-.024-.02l-.008-.008L9 7.88l-.001-.001C8.996 7.88 8.996 7.878 8 9a7 7 0 0 0 .984 1.133c.37.534.704 1.2.704 1.867c0 .77-.313 1.276-.618 1.587c-.159.162-.279.38-.314.6a.8.8 0 0 0 0 .264q.017.095.06.182c.113.225.343.37.594.35c2.836-.235 5.34-2.87 5.34-5.733c0-3.149-2.177-6.538-4.357-8.845A1.3 1.3 0 0 0 9.435 0A1.32 1.32 0 0 0 8.35.556A34 34 0 0 0 6.25 4l-.955-1.337l-.016-.022a.986.986 0 0 0-1.573.004C2.62 4.123 1.25 6.249 1.25 9.25c0 2.863 2.504 5.498 5.34 5.733c.25.02.481-.125.593-.35a.7.7 0 0 0 .06-.182a.8.8 0 0 0 .001-.263a1.15 1.15 0 0 0-.314-.601c-.305-.31-.617-.817-.617-1.587c0-.666.333-1.333.703-1.867l.09-.128C7.544 9.405 8 9 8 9l-.997-1.12H7l-.003.003l-.008.007l-.024.021l-.073.07a9 9 0 0 0-.937 1.056c-.47.626-1.143 1.707-1.143 2.962c0 .31.033.598.09.863C3.654 12.08 2.75 10.677 2.75 9.25c0-2.171.847-3.812 1.745-5.126l.534.748zM8 9l.997-1.121L8 6.993l-.997.886z" clipRule="evenodd" />,
);

/** Ours: Gravity has no chef hat. Not the app's own hat, which is `ChefHatFaceIcon`. */
export const ChefHatIcon = icon(
  <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M4.25 9.9A2.9 2.9 0 0 1 4.3 4.4A3.9 3.9 0 0 1 11.7 4.4A2.9 2.9 0 0 1 11.75 9.9V12.75a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5zM4.25 11.5h7.5" />,
);

/** Width of the face's lines in `ChefHatFaceIcon`: finer than the hat (1.4 to the hat's 2). */
const faceLine = 1.4;
/** Width of the hat's own lines: a little finer than the set's 2.25 (of 24), or its short band would close up. */
const hatLine = 2;

/**
 * The app's own chef hat with its quiet, happy face: not Gravity's, but the empty overview's drawing (`ChefHatDrawing`
 * in `drawings.tsx`: three round puffs and a short band) scaled into the 24-unit box (20 of 24),
 * with lines near the set's weight. The face is the app icon's at icon size, bigger than the drawing's, whose eyes would be dots
 * at 24px. Lines only, never the honey: here it is something to press. For the places where the hat stands for the
 * app itself: the cooking-mode switch. Approved in docs/mocks/app-icon.html, its heavier lines in
 * docs/mocks/icons.html; `scripts/icons.mjs` draws the same hat for the system's icons.
 */
export const ChefHatFaceIcon = icon(
  <>
    <Path
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={hatLine}
      d="M6.146 22V18.098a4.878 4.878 0 0 1-0.976-9.268 6.829 6.829 0 0 1 13.659 0 4.878 4.878 0 0 1-0.976 9.268V22zM6.146 19.073h11.707"
    />
    <Path
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={faceLine}
      d="M8.39 14.195Q9.561 13.024 10.732 14.195M13.268 14.195Q14.439 13.024 15.61 14.195M10.195 16.146Q12 17.561 13.805 16.146"
    />
  </>,
  24,
);

/** Ours: Gravity has no cutlery. The Recipes tab. */
export const ForkKnifeIcon = icon(
  <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M2.25 1.75v3.5a2.75 2.75 0 0 0 5.5 0v-3.5M5 1.75v12.5M13.25 14.25V1.75C11.2 2.6 10.25 4.9 10.25 7.5C10.25 9.1 11.1 9.75 13.25 9.75" />,
);

/** Ours: Gravity has no cooking pot. The Just cook tab. */
export const PotIcon = icon(
  <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M2.75 6.25v5.25a2.75 2.75 0 0 0 2.75 2.75h5a2.75 2.75 0 0 0 2.75-2.75V6.25zM1 8.75h1.75M13.25 8.75h1.75M5.9 3.75c-.6-.7.6-1.4 0-2.1M10.1 3.75c-.6-.7.6-1.4 0-2.1" />,
);

/** Gravity "clock". */
export const ClockIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M13.5 8a5.5 5.5 0 1 1-11 0a5.5 5.5 0 0 1 11 0M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0M8.75 4.5a.75.75 0 0 0-1.5 0V8a.75.75 0 0 0 .3.6l2 1.5a.75.75 0 1 0 .9-1.2l-1.7-1.275z" clipRule="evenodd" />,
);

/** A time in a step that starts a timer. Gravity "stopwatch". */
export const StopwatchIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M6.25 0a.75.75 0 0 0 0 1.5h3.5a.75.75 0 0 0 0-1.5zM13 9A5 5 0 1 1 3 9a5 5 0 0 1 10 0m1.5 0a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0m-2.28-7.28a.75.75 0 0 1 1.06 0l1.5 1.5a.75.75 0 0 1-1.06 1.06l-1.5-1.5a.75.75 0 0 1 0-1.06M8.75 6a.75.75 0 0 0-1.5 0v3a.75.75 0 0 0 .3.6l1.333 1a.75.75 0 1 0 .9-1.2L8.75 8.625z" clipRule="evenodd" />,
);

/** Pausing a timer. Gravity "pause". */
export const PauseIcon = icon(
  <Path fill="currentColor" d="M5.25 1.5C6.216 1.5 7 2.284 7 3.25v9.5a1.75 1.75 0 0 1-1.75 1.75h-2l-.179-.009A1.75 1.75 0 0 1 1.51 12.93l-.01-.18v-9.5a1.75 1.75 0 0 1 1.571-1.741L3.25 1.5zm7.5 0c.966 0 1.75.784 1.75 1.75v9.5a1.75 1.75 0 0 1-1.75 1.75h-2l-.179-.009A1.75 1.75 0 0 1 9.01 12.93L9 12.75v-9.5a1.75 1.75 0 0 1 1.571-1.741l.179-.009zM3.25 3a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.25.25 0 0 0 .25-.25v-9.5A.25.25 0 0 0 5.25 3zm7.5 0a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25z" />,
);

/** A paused timer goes on. Gravity "play". */
export const PlayIcon = icon(
  <Path fill="currentColor" d="M14.642 6.285c1.294.777 1.294 2.653 0 3.43L5.53 15.183c-1.292.775-2.924-.102-3.025-1.571l-.005-.144V2.532l.005-.143C2.605.919 4.238.043 5.53.818zm-.771 2.144a.5.5 0 0 0 0-.857L4.756 2.104A.5.5 0 0 0 4 2.532v10.936a.5.5 0 0 0 .757.429z" />,
);

/** Something done for the person (an import's filled-in parts). Gravity "sparkles". */
export const StarsIcon = icon(
  <Path fill="currentColor" d="M13 10a.75.75 0 0 1 .725.556a2.37 2.37 0 0 0 1.72 1.72a.75.75 0 0 1 0 1.449a2.37 2.37 0 0 0-1.72 1.72a.75.75 0 0 1-1.45 0a2.37 2.37 0 0 0-1.72-1.72a.75.75 0 0 1 0-1.45a2.37 2.37 0 0 0 1.72-1.72l.043-.117A.75.75 0 0 1 13 10M7 0a1.5 1.5 0 0 1 1.48 1.253c.242 1.455.696 2.364 1.3 2.968c.603.603 1.512 1.057 2.967 1.3a1.5 1.5 0 0 1 0 2.958c-1.455.243-2.364.697-2.968 1.3c-.603.604-1.057 1.513-1.3 2.968a1.5 1.5 0 0 1-2.958 0c-.243-1.455-.697-2.364-1.3-2.968c-.604-.603-1.513-1.057-2.968-1.3a1.5 1.5 0 0 1 0-2.958c1.455-.243 2.364-.697 2.968-1.3c.603-.604 1.057-1.513 1.3-2.968l.028-.133A1.5 1.5 0 0 1 7 0m0 1.5C6.45 4.8 4.8 6.45 1.5 7c3.3.55 4.95 2.2 5.5 5.5c.55-3.3 2.2-4.95 5.5-5.5C9.2 6.45 7.55 4.8 7 1.5" />,
);

/** Gravity "copy". */
export const CopyIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M12 2.5H8A1.5 1.5 0 0 0 6.5 4v1H8a3 3 0 0 1 3 3v1.5h1A1.5 1.5 0 0 0 13.5 8V4A1.5 1.5 0 0 0 12 2.5M11 11h1a3 3 0 0 0 3-3V4a3 3 0 0 0-3-3H8a3 3 0 0 0-3 3v1H4a3 3 0 0 0-3 3v4a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3zM4 6.5h4A1.5 1.5 0 0 1 9.5 8v4A1.5 1.5 0 0 1 8 13.5H4A1.5 1.5 0 0 1 2.5 12V8A1.5 1.5 0 0 1 4 6.5" clipRule="evenodd" />,
);

/** Gravity "cloud-arrow-up-in". */
export const CloudUploadIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M4.5 5.25a3.25 3.25 0 0 1 6.398-.811a.75.75 0 0 0 .702.563A3 3 0 0 1 11.5 11h-.75a.75.75 0 0 0 0 1.5h.75a4.5 4.5 0 0 0 .687-8.948a4.751 4.751 0 0 0-9.184 1.522A3.751 3.751 0 0 0 3.75 12.5h1.5a.75.75 0 0 0 0-1.5H3.751a2.25 2.25 0 0 1-.003-4.5h.03a.75.75 0 0 0 .747-.843A3 3 0 0 1 4.5 5.25m4.25 3.31l.72.72a.75.75 0 1 0 1.06-1.06l-2-2a.75.75 0 0 0-1.06 0l-2 2a.75.75 0 0 0 1.06 1.06l.72-.72v6.69a.75.75 0 0 0 1.5 0z" clipRule="evenodd" />,
);

/** Gravity "circle-exclamation". */
export const DangerCircleIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M8 13.5a5.5 5.5 0 1 0 0-11a5.5 5.5 0 0 0 0 11M8 15A7 7 0 1 0 8 1a7 7 0 0 0 0 14m1-4.5a1 1 0 1 1-2 0a1 1 0 0 1 2 0M8.75 5a.75.75 0 0 0-1.5 0v2.5a.75.75 0 0 0 1.5 0z" clipRule="evenodd" />,
);

/** Gravity "ellipsis". */
export const DotsThreeIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M3 9.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3M9.5 8a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0m5 0a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0" clipRule="evenodd" />,
);

/** Gravity "arrow-down-to-line". */
export const DownloadSimpleIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M8.53 11.78a.75.75 0 0 1-1.06 0l-2.5-2.5a.75.75 0 0 1 1.06-1.06l1.22 1.22V1.75a.75.75 0 0 1 1.5 0v7.69l1.22-1.22a.75.75 0 1 1 1.06 1.06zM1.75 13.5a.75.75 0 0 0 0 1.5h12.5a.75.75 0 0 0 0-1.5z" clipRule="evenodd" />,
);

/** Pasting a picture that was copied. Ours: Gravity has no clipboard. */
export const ClipboardTextIcon = icon(
  <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M5.5 2.75H5A2.25 2.25 0 0 0 2.75 5v7A2.25 2.25 0 0 0 5 14.25h6A2.25 2.25 0 0 0 13.25 12V5A2.25 2.25 0 0 0 11 2.75h-.5M6.75 1.75h2.5a1 1 0 0 1 1 1v.5a1 1 0 0 1-1 1h-2.5a1 1 0 0 1-1-1v-.5a1 1 0 0 1 1-1M5.75 8h4.5M5.75 11h2.5" />,
);

/** A recipe read from a text (and, later, a file). Gravity "file-text". */
export const FileTextIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M5 13.5h6a1.5 1.5 0 0 0 1.5-1.5V7.243a1.5 1.5 0 0 0-.44-1.061L8.819 2.939a1.5 1.5 0 0 0-1.06-.439H5A1.5 1.5 0 0 0 3.5 4v8A1.5 1.5 0 0 0 5 13.5m9-6.257a3 3 0 0 0-.879-2.122L9.88 1.88A3 3 0 0 0 7.757 1H5a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3zM5 8.25a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 5 8.25m.75 2.25a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5z" clipRule="evenodd" />,
);

/** Gravity "picture". */
export const ImageIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M11.5 3h-7A1.5 1.5 0 0 0 3 4.5v5.027l.962-.7a1.75 1.75 0 0 1 2.079.016l.928.696l2.368-2.03a1.75 1.75 0 0 1 2.325.043L13 8.787V4.5A1.5 1.5 0 0 0 11.5 3m3 7.498V4.5a3 3 0 0 0-3-3h-7a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h7a3 3 0 0 0 3-3zm-1.5.33l-2.355-2.174a.25.25 0 0 0-.332-.006L7.488 11.07l-.457.392l-.481-.361l-1.41-1.057a.25.25 0 0 0-.296-.002L3 11.381v.119A1.5 1.5 0 0 0 4.5 13h7a1.5 1.5 0 0 0 1.5-1.5zM7.5 6a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0" clipRule="evenodd" />,
);

/** Adding a photo. Ours: Gravity has no picture with a plus. */
export const ImageSquareIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M8 2.75H5A2.25 2.25 0 0 0 2.75 5v6A2.25 2.25 0 0 0 5 13.25h6A2.25 2.25 0 0 0 13.25 11V8M12.25 1.75v4M10.25 3.75h4M2.75 10.75l2-2a1 1 0 0 1 1.4 0l1.35 1.35l1.35-1.35a1 1 0 0 1 1.4 0l2.75 2.75" />
    <Circle cx="5.75" cy="5.75" r="1" fill="currentColor" />
  </>,
);

/** Gravity "link". */
export const LinkIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M3.47 6.53a.75.75 0 0 1 1.06 1.061l-.727.727a2.743 2.743 0 0 0 3.879 3.879l.727-.727a.75.75 0 0 1 1.06 1.06l-.726.727a4.243 4.243 0 0 1-6-6zm8 1.879a.75.75 0 0 0 1.06 1.06l.727-.726a4.243 4.243 0 0 0-6-6l-.727.727a.75.75 0 0 0 1.061 1.06l.727-.727a2.743 2.743 0 0 1 3.879 3.879zm-.94-1.879a.75.75 0 1 0-1.06-1.06l-4 4a.75.75 0 1 0 1.06 1.06z" clipRule="evenodd" />,
);

/** Gravity "magnifier". */
export const MagnifierIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M11.5 7a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0m-.82 4.74a6 6 0 1 1 1.06-1.06l2.79 2.79a.75.75 0 1 1-1.06 1.06z" clipRule="evenodd" />,
);

/** Gravity "minus". */
export const MinusIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M1.75 8a.75.75 0 0 1 .75-.75h11a.75.75 0 0 1 0 1.5h-11A.75.75 0 0 1 1.75 8" clipRule="evenodd" />,
);

/** Gravity "folder-arrow-right". */
export const MoveToFolderIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="m6.44 4.06l.439.44H12.5A1.5 1.5 0 0 1 14 6v5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11V4.5A1.5 1.5 0 0 1 3.5 3h1.257a1.5 1.5 0 0 1 1.061.44zM.5 4.5a3 3 0 0 1 3-3h1.257a3 3 0 0 1 2.122.879L7.5 3h5a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3zm8.03 1.47a.75.75 0 0 0-1.06 1.06l.72.72H6a.75.75 0 1 0 0 1.5h2.19l-.72.72a.75.75 0 1 0 1.06 1.06l2-2a.75.75 0 0 0 0-1.06z" clipRule="evenodd" />,
);

/** Gravity "pencil-to-square". */
export const PencilLineIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M6.169 6.331a3 3 0 0 0-.833 1.6l-.338 1.912a1 1 0 0 0 1.159 1.159l1.912-.338a3 3 0 0 0 1.6-.833l3.07-3.07l2-2A.9.9 0 0 0 15 4.13A3.13 3.13 0 0 0 11.87 1a.9.9 0 0 0-.632.262l-2 2zm3.936-1.814L7.229 7.392a1.5 1.5 0 0 0-.416.8L6.6 9.4l1.208-.213l.057-.01a1.5 1.5 0 0 0 .743-.406l2.875-2.876a1.63 1.63 0 0 0-1.378-1.378m2.558.199a3.14 3.14 0 0 0-1.379-1.38l.82-.82a1.63 1.63 0 0 1 1.38 1.38zM8 2.25a.75.75 0 0 0-.75-.75H4.5a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h7a3 3 0 0 0 3-3V8.75a.75.75 0 0 0-1.5 0v2.75a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3h2.75A.75.75 0 0 0 8 2.25" clipRule="evenodd" />,
);

/** Gravity "pencil". */
export const PencilSimpleIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M11.423 1A3.577 3.577 0 0 1 15 4.577c0 .27-.108.53-.3.722l-.528.529l-1.971 1.971l-5.059 5.059a3 3 0 0 1-1.533.82l-2.638.528a1 1 0 0 1-1.177-1.177l.528-2.638a3 3 0 0 1 .82-1.533l5.059-5.059l2.5-2.5c.191-.191.451-.299.722-.299m-2.31 4.009l-4.91 4.91a1.5 1.5 0 0 0-.41.766l-.38 1.903l1.902-.38a1.5 1.5 0 0 0 .767-.41l4.91-4.91a2.08 2.08 0 0 0-1.88-1.88m3.098.658a3.6 3.6 0 0 0-1.878-1.879l1.28-1.28c.995.09 1.788.884 1.878 1.88z" clipRule="evenodd" />,
);

/** Gravity "plus". */
export const PlusIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M8 1.75a.75.75 0 0 1 .75.75v4.75h4.75a.75.75 0 0 1 0 1.5H8.75v4.75a.75.75 0 0 1-1.5 0V8.75H2.5a.75.75 0 0 1 0-1.5h4.75V2.5A.75.75 0 0 1 8 1.75" clipRule="evenodd" />,
);

/** The share symbol people know from their phones. Gravity "arrow-up-from-square". */
export const ShareIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M7.47 1.22a.75.75 0 0 1 1.06 0l2.5 2.5a.75.75 0 1 1-1.06 1.06L8.75 3.56v7.69a.75.75 0 0 1-1.5 0V3.56L6.03 4.78a.75.75 0 0 1-1.06-1.06zM4.25 6.5a.75.75 0 0 1 0 1.5H4a1.5 1.5 0 0 0-1.5 1.5V12A1.5 1.5 0 0 0 4 13.5h8a1.5 1.5 0 0 0 1.5-1.5V9.5A1.5 1.5 0 0 0 12 8h-.25a.75.75 0 0 1 0-1.5H12a3 3 0 0 1 3 3V12a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V9.5a3 3 0 0 1 3-3z" clipRule="evenodd" />,
);

/** Gravity "sliders". */
export const SlidersHorizontalIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M7.5 5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0m1.405.75a3.001 3.001 0 0 1-5.81 0H1.747a.75.75 0 0 1 0-1.5h1.348a3.001 3.001 0 0 1 5.81 0h5.345a.75.75 0 0 1 0 1.5zm-7.158 4.5h5.345a3.001 3.001 0 0 1 5.811 0h1.347a.75.75 0 1 1 0 1.5h-1.347a3.001 3.001 0 0 1-5.81 0H1.746a.75.75 0 0 1 0-1.5m8.25-.75a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3" clipRule="evenodd" />,
);

/** Gravity "tag". */
export const TagIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="m13.06 8.818l-4.869 4.87a1 1 0 0 1-1.408.006l-4.45-4.37a1 1 0 0 1-.012-1.414l4.868-4.96a1.5 1.5 0 0 1 1.07-.45H12.5a1 1 0 0 1 1 1v4.257a1.5 1.5 0 0 1-.44 1.061m-6.942-6.92A3 3 0 0 1 8.259 1H12.5A2.5 2.5 0 0 1 15 3.5v4.257a3 3 0 0 1-.879 2.122l-4.87 4.87a2.5 2.5 0 0 1-3.519.015l-4.45-4.37a2.5 2.5 0 0 1-.032-3.535zM10.5 6.5a1.25 1.25 0 1 1 0-2.5a1.25 1.25 0 0 1 0 2.5" clipRule="evenodd" />,
);

/** Gravity "trash-bin". */
export const TrashIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M9 2H7a.5.5 0 0 0-.5.5V3h3v-.5A.5.5 0 0 0 9 2m2 1v-.5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2V3H2.251a.75.75 0 0 0 0 1.5h.312l.317 7.625A3 3 0 0 0 5.878 15h4.245a3 3 0 0 0 2.997-2.875l.318-7.625h.312a.75.75 0 0 0 0-1.5zm.936 1.5H4.064l.315 7.562A1.5 1.5 0 0 0 5.878 13.5h4.245a1.5 1.5 0 0 0 1.498-1.438zm-6.186 2v5a.75.75 0 0 0 1.5 0v-5a.75.75 0 0 0-1.5 0m3.75-.75a.75.75 0 0 1 .75.75v5a.75.75 0 0 1-1.5 0v-5a.75.75 0 0 1 .75-.75" clipRule="evenodd" />,
);

/** Gravity "xmark". */
export const XIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M3.47 3.47a.75.75 0 0 1 1.06 0L8 6.94l3.47-3.47a.75.75 0 1 1 1.06 1.06L9.06 8l3.47 3.47a.75.75 0 1 1-1.06 1.06L8 9.06l-3.47 3.47a.75.75 0 0 1-1.06-1.06L6.94 8L3.47 4.53a.75.75 0 0 1 0-1.06" clipRule="evenodd" />,
);

/** A star that is part of a rating. Gravity "star-fill". */
export const StarFilledIcon = icon(
  <Path fill="currentColor" d="M6.886.773C7.29-.231 8.71-.231 9.114.773l1.472 3.667l3.943.268c1.08.073 1.518 1.424.688 2.118L12.185 9.36l.964 3.832c.264 1.05-.886 1.884-1.802 1.31L8 12.4l-3.347 2.101c-.916.575-2.066-.26-1.802-1.309l.964-3.832L.783 6.826c-.83-.694-.391-2.045.688-2.118l3.943-.268z" />,
);

/** Gravity "persons". */
export const UsersGroupIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M5.5 6a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3m0 1.5a3 3 0 1 0 0-6a3 3 0 0 0 0 6m-3.029 2.886c-.777.54-.971 1.063-.971 1.306c0 .446.362.808.808.808h6.384a.81.81 0 0 0 .808-.808c0-.244-.194-.767-.971-1.306C7.792 9.875 6.719 9.5 5.5 9.5s-2.292.375-3.029.886M0 11.692C0 9.846 2.475 8 5.5 8c1.18 0 2.278.281 3.177.734A5.67 5.67 0 0 1 11.5 8c2.475 0 4.5 1.538 4.5 3.077A1.923 1.923 0 0 1 14.077 13h-3.483c-.416.604-1.113 1-1.902 1H2.308A2.31 2.31 0 0 1 0 11.692m10.991-.192h3.086c.234 0 .423-.19.423-.423c0-.103-.096-.472-.688-.89c-.554-.393-1.375-.687-2.312-.687c-.517 0-.999.09-1.42.236c.526.534.854 1.146.911 1.764M12.5 5a1 1 0 1 1-2 0a1 1 0 0 1 2 0M14 5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0" clipRule="evenodd" />,
);

/** Gravity "person-plus". */
export const UserPlusIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M8 6.5a2 2 0 1 0 0-4a2 2 0 0 0 0 4M8 8a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7m1 1.225a.71.71 0 0 0-.679-.72A11 11 0 0 0 8 8.5c-3.85 0-7 2-7 4A2.5 2.5 0 0 0 3.5 15h8.75a.75.75 0 0 0 0-1.5H3.5a1 1 0 0 1-1-1c0-.204.22-.809 1.32-1.459C4.838 10.44 6.32 10 8 10q.088 0 .175.002c.442.008.825-.335.825-.777M13.75 8a.75.75 0 0 0-1.5 0v1.25H11a.75.75 0 0 0 0 1.5h1.25V12a.75.75 0 0 0 1.5 0v-1.25H15a.75.75 0 0 0 0-1.5h-1.25z" clipRule="evenodd" />,
);

/** Gravity "arrow-right-from-square". */
export const LogoutIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M14.78 7.47a.75.75 0 0 1 0 1.06l-2.5 2.5a.75.75 0 1 1-1.06-1.06l1.22-1.22H4.75a.75.75 0 0 1 0-1.5h7.69l-1.22-1.22a.75.75 0 0 1 1.06-1.06zM9.5 4.25a.75.75 0 0 1-1.5 0V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v8A1.5 1.5 0 0 0 4 13.5h2.5A1.5 1.5 0 0 0 8 12v-.25a.75.75 0 0 1 1.5 0V12a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3h2.5a3 3 0 0 1 3 3z" clipRule="evenodd" />,
);

/** Gravity "book". */
export const BookIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M3.5 11.937V13a.5.5 0 0 0 .5.5h7a1.5 1.5 0 0 0 1.5-1.5v-.401A3 3 0 0 1 11 12H4q-.26 0-.5-.063M2 10V3q0-.103.01-.204a2 2 0 0 1 .676-1.304A2 2 0 0 1 4 1h7a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H4a2 2 0 0 1-2-2zm1.5 0a.5.5 0 0 0 .5.5h7A1.5 1.5 0 0 0 12.5 9V4q0-.156-.03-.302A1.5 1.5 0 0 0 11 2.5H4a.5.5 0 0 0-.5.5zm2-4.75a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75" clipRule="evenodd" />,
);

/** Gravity "arrow-up". */
export const ArrowUpIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M8 14.75a.75.75 0 0 1-.75-.75V3.81L4.53 6.53a.75.75 0 0 1-1.06-1.06l4-4a.75.75 0 0 1 1.06 0l4 4a.75.75 0 0 1-1.06 1.06L8.75 3.81V14a.75.75 0 0 1-.75.75" clipRule="evenodd" />,
);

/** The grocery list. Gravity "shopping-basket". */
export const BasketIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M12 4.5h1.307a2.193 2.193 0 0 1 2.109 2.795l-1.294 4.53A3 3 0 0 1 11.237 14H4.763a3 3 0 0 1-2.885-2.176L.584 7.295A2.193 2.193 0 0 1 2.693 4.5H4V3a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2zm-6.5 0V3a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5v1.5zm5.737 8H4.763a1.5 1.5 0 0 1-1.442-1.088L2.027 6.883A.693.693 0 0 1 2.693 6h10.614a.693.693 0 0 1 .666.883l-1.294 4.53a1.5 1.5 0 0 1-1.442 1.087m-4.59-1.265a.75.75 0 0 1-.882-.588l-.5-2.5a.75.75 0 0 1 1.47-.294l.5 2.5a.75.75 0 0 1-.588.882m4.088-3.088a.75.75 0 1 0-1.47-.294l-.5 2.5a.75.75 0 1 0 1.47.294z" clipRule="evenodd" />,
);

/** Six dots in two columns, the handle for dragging a row. Gravity "grip". */
export const DragHandleIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M7 3a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0M5.5 9.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3m5 0a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3m0-5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3M7 13a1.5 1.5 0 1 1-3 0a1.5 1.5 0 0 1 3 0m3.5 1.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3" clipRule="evenodd" />,
);

/** Gravity "arrow-rotate-right". */
export const RestartIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" d="M8 1.5a6.5 6.5 0 1 0 6.445 7.348a.75.75 0 1 0-1.487-.194A5.001 5.001 0 1 1 11.57 4.5h-1.32a.75.75 0 0 0 0 1.5h3a.75.75 0 0 0 .75-.75v-3a.75.75 0 0 0-1.5 0v1.06A6.48 6.48 0 0 0 8 1.5" clipRule="evenodd" />,
);

// The selected tab shows its icon filled. Ours, as Gravity has none of these filled

/** The selected tab of Recipes. */
export const ForkKnifeFilledIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M2.25 1.75v3.5a2.75 2.75 0 0 0 5.5 0v-3.5M5 1.75v12.5" />
    <Path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d="M2.25 4.75h5.5v.5a2.75 2.75 0 0 1-5.5 0z" />
    <Path fill="currentColor" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M13.25 14.25V1.75C11.2 2.6 10.25 4.9 10.25 7.5C10.25 9.1 11.1 9.75 13.25 9.75" />
  </>,
);

/** The selected tab of Just cook: the pot solid, its steam as it was. */
export const PotFilledIcon = icon(
  <>
    <Path fill="currentColor" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M2.75 6.25v5.25a2.75 2.75 0 0 0 2.75 2.75h5a2.75 2.75 0 0 0 2.75-2.75V6.25z" />
    <Path fill="none" stroke="currentColor" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" d="M1 8.75h2M13 8.75h2M5.9 3.75c-.6-.7.6-1.4 0-2.1M10.1 3.75c-.6-.7.6-1.4 0-2.1" />
  </>,
);

/** The selected tab of Cookbooks: Gravity's book, its cover solid and its pages open. */
export const BookFilledIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d="M2 10V3q0-.103.01-.204a2 2 0 0 1 .676-1.304A2 2 0 0 1 4 1h7a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H4a2 2 0 0 1-2-2zM3.5 11.937V13a.5.5 0 0 0 .5.5h7a1.5 1.5 0 0 0 1.5-1.5v-.401A3 3 0 0 1 11 12H4q-.26 0-.5-.063M5.5 5.25a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75" />,
);

/** The selected tab of the grocery list: Gravity's basket, solid. */
export const BasketFilledIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d="M12 4.5h1.307a2.193 2.193 0 0 1 2.109 2.795l-1.294 4.53A3 3 0 0 1 11.237 14H4.763a3 3 0 0 1-2.885-2.176L.584 7.295A2.193 2.193 0 0 1 2.693 4.5H4V3a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2zM5.5 4.5V3a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5v1.5zM6.647 11.235a.75.75 0 0 1-.882-.588l-.5-2.5a.75.75 0 0 1 1.47-.294l.5 2.5a.75.75 0 0 1-.588.882M10.735 8.147a.75.75 0 1 0-1.47-.294l-.5 2.5a.75.75 0 1 0 1.47.294z" />,
);

/** The selected tab of Settings: Gravity's sliders, their knobs solid. */
export const SlidersFilledIcon = icon(
  <Path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d="M8.905 5.75a3.001 3.001 0 0 1-5.81 0H1.747a.75.75 0 0 1 0-1.5h1.348a3.001 3.001 0 0 1 5.81 0h5.345a.75.75 0 0 1 0 1.5zM1.747 10.25h5.345a3.001 3.001 0 0 1 5.811 0h1.347a.75.75 0 1 1 0 1.5h-1.347a3.001 3.001 0 0 1-5.81 0H1.746a.75.75 0 0 1 0-1.5" />,
);
