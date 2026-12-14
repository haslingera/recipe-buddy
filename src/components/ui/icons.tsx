// Every icon of the app: Solar (its "linear" style) by 480 Design, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
// Changed: only the icons used are copied here, with a slightly thicker line. The license asks for credit, which the
// settings screen shows. Import icons from here only, so the set and its line width are chosen in one place; copy a new
// one from the same set and style.
import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

export type IconProps = { size?: number; color?: string };
export type Icon = (props: IconProps) => ReactNode;

/** Width of the lines, in units of the 24-unit box (Solar draws them 1.5 wide). */
const line = 1.9;

function icon(shapes: ReactNode): Icon {
  return function SolarIcon({ size = 24, color }: IconProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" color={color} strokeLinecap="round" strokeLinejoin="round">
        {shapes}
      </Svg>
    );
  };
}

export const ArrowLeftIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M20 12H4M10 18L4 12L10 6" />
  </>,
);

export const CameraIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="12" cy="13" r="3" />
      <Path d="M14.2222 21H9.77778C6.65675 21 5.09624 21 3.97524 20.2646C3.48995 19.9462 3.07328 19.5371 2.74902 19.0607C2 17.9601 2 16.4279 2 13.3636C2 10.2994 2 8.76721 2.74902 7.6666C3.07328 7.19014 3.48995 6.78104 3.97524 6.46268C4.69555 5.99013 5.59733 5.82123 6.978 5.76086C7.63685 5.76086 8.20412 5.27068 8.33333 4.63636C8.52715 3.68489 9.37805 3 10.3663 3H13.6337C14.6219 3 15.4728 3.68489 15.6667 4.63636C15.7959 5.27068 16.3631 5.76086 17.022 5.76086C18.4027 5.82123 19.3044 5.99013 20.0248 6.46268C20.51 6.78104 20.9267 7.19014 21.251 7.6666C22 8.76721 22 10.2994 22 13.3636C22 16.4279 22 17.9601 21.251 19.0607C20.9267 19.5371 20.51 19.9462 20.0248 20.2646C18.9038 21 17.3433 21 14.2222 21Z" />
      <Path d="M19 10H18" />
    </G>
  </>,
);

export const CaretDownIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M19 9L12 15L5 9" />
  </>,
);

export const CaretRightIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M9 5L15 12L9 19" />
  </>,
);

export const CheckIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M7 12.9L10.1429 16.5L18 7.5" />
  </>,
);

// The check's length in the 24-unit box, a little over, so none of it is left out at the end
const checkLength = 17;
/** The drawn check's line, for `DrawnCheck` on the web, which draws the same line. */
export const checkLine = { d: 'M7 12.9L10.1429 16.5L18 7.5', length: checkLength, width: line };

/**
 * The check of `CheckIcon` drawn as a line: at `progress` 0 nothing of it shows, at 1 all of it, traced from the short
 * stroke into the long one. For a check that appears when something is ticked.
 */
export function CheckDrawing({ size = 24, color, progress }: IconProps & { progress: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Nothing at all at 0: a round cap on an empty dash would still leave a dot */}
      {progress > 0 ? (
        <Path
          d={checkLine.d}
          stroke={color}
          strokeWidth={line}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${checkLength} ${checkLength}`}
          strokeDashoffset={checkLength * (1 - progress)}
        />
      ) : null}
    </Svg>
  );
}

export const CheckCircleIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="12" cy="12" r="10" />
      <Path strokeLinejoin="round" d="M8.5 12.5L10.5 14.5L15.5 9.5" />
    </G>
  </>,
);

/** Solar "Fire" (linear): calories, as in showing them per ingredient. */
export const FireIcon = icon(
  <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
    <Path d="M10.9333 22C13.9556 22 20 20.2222 20 13.1111C20 8.58427 17.1653 5.35127 14.6023 3.49767C13.4438 2.65985 12 3.58 12 5.00971V5.33334C12 6.7752 11.3938 9.40705 9.70932 10.5017C8.84932 11.0606 7.92052 10.2241 7.816 9.20382L7.73017 8.36598C7.6304 7.39197 6.63841 6.80069 5.85996 7.39454C4.46147 8.46138 3 10.3295 3 13.1111C3 20.2222 8.28889 22 10.9333 22Z" />
    <Path d="M11.7333 22C10.4889 22 8 21.2889 8 18.4445C8 16.6814 9.10649 15.4091 10.1389 14.6589C10.6539 14.2847 11.2941 14.6968 11.2941 15.3333C11.2941 15.7956 11.2941 16.5638 11.5944 17.0759C11.9228 17.6359 12.5675 17.2437 12.7459 16.6195C12.8828 16.1408 13.4424 15.872 13.8404 16.1713C14.4107 16.6002 15 17.3434 15 18.4445C15 21.2889 12.8222 22 11.7333 22Z" />
  </G>,
);

export const ChefHatIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M5 14.584C3.2341 13.8124 2 12.0503 2 10C2 7.23858 4.23858 5 7 5C7.25052 5 7.49673 5.01842 7.73736 5.05399" />
      <Path d="M19 14.584V18C19 19.8856 19 20.8284 18.4142 21.4142C17.8284 22 16.8856 22 15 22H9C7.11438 22 6.17157 22 5.58579 21.4142C5 20.8284 5 19.8856 5 18V14.584" />
      <Path d="M16.2627 5.05399C16.5033 5.01842 16.7495 5 17.0001 5C19.7615 5 22.0001 7.23858 22.0001 10C22.0001 12.0503 20.766 13.8124 19.0001 14.584" />
      <Path d="M16.5 7V6.5C16.5 5.99416 16.4165 5.50782 16.2626 5.05399C15.6604 3.27806 13.9794 2 12 2C10.0206 2 8.33962 3.27806 7.73736 5.05399C7.58346 5.50782 7.5 5.99416 7.5 6.5V7" />
      <Path strokeLinejoin="round" d="M5 18H19" />
    </G>
  </>,
);

/** Width of the face's lines in `ChefHatFaceIcon`: finer than the hat, as in the app icon (there 1.0 to the hat's 1.5). */
const faceLine = 1.3;

/**
 * The chef hat with the app icon's quiet, happy face (closed, curved eyes and a small smile), as drawn by
 * `scripts/icons.mjs`. For the places where the hat stands for the app itself, such as the empty overview.
 */
export const ChefHatFaceIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M5 14.584C3.2341 13.8124 2 12.0503 2 10C2 7.23858 4.23858 5 7 5C7.25052 5 7.49673 5.01842 7.73736 5.05399" />
      <Path d="M19 14.584V18C19 19.8856 19 20.8284 18.4142 21.4142C17.8284 22 16.8856 22 15 22H9C7.11438 22 6.17157 22 5.58579 21.4142C5 20.8284 5 19.8856 5 18V14.584" />
      <Path d="M16.2627 5.05399C16.5033 5.01842 16.7495 5 17.0001 5C19.7615 5 22.0001 7.23858 22.0001 10C22.0001 12.0503 20.766 13.8124 19.0001 14.584" />
      <Path d="M16.5 7V6.5C16.5 5.99416 16.4165 5.50782 16.2626 5.05399C15.6604 3.27806 13.9794 2 12 2C10.0206 2 8.33962 3.27806 7.73736 5.05399C7.58346 5.50782 7.5 5.99416 7.5 6.5V7" />
      <Path strokeLinejoin="round" d="M5 18H19" />
    </G>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={faceLine}>
      <Path d="M8.4 11.4Q9.6 10.2 10.8 11.4" />
      <Path d="M13.2 11.4Q14.4 10.2 15.6 11.4" />
      <Path d="M10.2 13.9Q12 15.3 13.8 13.9" />
    </G>
  </>,
);

export const ForkKnifeIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line}>
      <Path d="M5.5 2.41028V7.58728C5.5 9.50778 7.05 10.5933 7.05 11.9293L6.8 20.1123C6.75 21.2813 7.35 21.9493 8.15 21.9493C8.95 21.9493 9.55 21.2813 9.5 20.1123L9.25 11.9293C9.25 10.5933 10.8 9.50778 10.8 7.58728V2.41028" />
      <Path d="M5.5 7.58728C6.75 8.47798 9.55 8.47798 10.8 7.58728" />
      <Path d="M8.1499 2.41028V8.25528" />
      <Path d="M17.1999 21.9493C16.0999 21.9493 15.8499 21.1143 15.8999 19.9453L15.9999 13.7663C16.0499 13.0148 15.0499 12.7643 14.5499 11.5953C13.9499 9.84181 14.5499 5.75031 16.9499 2.41031C17.4499 1.74231 18.4999 1.99281 18.4999 3.24531V19.9453C18.4999 21.1143 18.1999 21.9493 17.1999 21.9493Z" />
    </G>
  </>,
);

export const ClockIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="12" cy="12" r="10" />
      <Path strokeLinejoin="round" d="M12 8V12L14.5 14.5" />
    </G>
  </>,
);

// Solar "Stopwatch": a time in a step that starts a timer
export const StopwatchIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M21 13C21 17.9706 16.9706 22 12 22C7.02944 22 3 17.9706 3 13C3 8.02944 7.02944 4 12 4C16.9706 4 21 8.02944 21 13Z" />
      <Path strokeLinejoin="round" d="M12 13V9" />
      <Path d="M10 2H14" />
    </G>
  </>,
);

// Solar "Pause": pausing a timer
export const PauseIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M6 22C4.11438 22 3.17157 22 2.58579 21.4142C2 20.8284 2 19.8856 2 18V6C2 4.11438 2 3.17157 2.58579 2.58579C3.17157 2 4.11438 2 6 2C7.88562 2 8.82843 2 9.41421 2.58579C10 3.17157 10 4.11438 10 6V18C10 19.8856 10 20.8284 9.41421 21.4142C8.82843 22 7.88562 22 6 22Z" />
      <Path d="M18 22C16.1144 22 15.1716 22 14.5858 21.4142C14 20.8284 14 19.8856 14 18V6C14 4.11438 14 3.17157 14.5858 2.58579C15.1716 2 16.1144 2 18 2C19.8856 2 20.8284 2 21.4142 2.58579C22 3.17157 22 4.11438 22 6V18C22 19.8856 22 20.8284 21.4142 21.4142C20.8284 22 19.8856 22 18 22Z" />
    </G>
  </>,
);

// Solar "Play": a paused timer goes on
export const PlayIcon = icon(
  <>
    <Path
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth={line}
      d="M3 5.0329L3 18.9671C3 21.2763 5.53435 22.736 7.59662 21.6145L20.4086 14.6474C22.5305 13.4935 22.5305 10.5065 20.4086 9.35258L7.59661 2.38548C5.53435 1.26402 3 2.72368 3 5.0329Z"
    />
  </>,
);

// Solar "Stars Minimalistic": something done for the person (an import's filled-in parts)
export const StarsIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M7.9745 9.78384L7.43361 9.90622C5.34288 10.3793 4.29751 10.6158 4.04881 11.4156C3.8001 12.2153 4.51276 13.0487 5.93808 14.7154L6.30683 15.1466C6.71186 15.6203 6.91438 15.8571 7.00548 16.1501C7.09659 16.443 7.06597 16.759 7.00474 17.3909L6.94899 17.9662C6.7335 20.19 6.62575 21.3019 7.27688 21.7962C7.928 22.2905 8.90677 21.8398 10.8643 20.9385L11.3708 20.7053C11.927 20.4492 12.2052 20.3211 12.5 20.3211C12.7948 20.3211 13.073 20.4492 13.6292 20.7053L14.1357 20.9385C16.0932 21.8398 17.072 22.2905 17.7231 21.7962C18.3742 21.3019 18.2665 20.19 18.051 17.9662L17.9953 17.3909C17.934 16.759 17.9034 16.443 17.9945 16.1501C18.0856 15.8571 18.2881 15.6203 18.6932 15.1466L19.0619 14.7154C20.4872 13.0487 21.1999 12.2153 20.9512 11.4156C20.7025 10.6158 19.6571 10.3793 17.5664 9.90622L17.0255 9.78384C16.4314 9.64942 16.1343 9.5822 15.8958 9.40114C15.6573 9.22007 15.5043 8.94564 15.1984 8.3968L14.9198 7.89712C13.8432 5.96571 13.3048 5 12.5 5C11.6952 5 11.1568 5.96571 10.0802 7.89712L9.80165 8.3968C9.4957 8.94565 9.34272 9.22007 9.1042 9.40114C8.86568 9.5822 8.56862 9.64942 7.9745 9.78384Z" />
      <Path strokeLinejoin="round" d="M4.98987 2C4.98987 2 5.2778 3.45771 5.90909 4.08475C6.54037 4.71179 8 4.98987 8 4.98987C8 4.98987 6.54229 5.2778 5.91525 5.90909C5.28821 6.54037 5.01013 8 5.01013 8C5.01013 8 4.7222 6.54229 4.09091 5.91525C3.45963 5.28821 2 5.01013 2 5.01013C2 5.01013 3.45771 4.7222 4.08475 4.09091C4.71179 3.45963 4.98987 2 4.98987 2Z" />
      <Path d="M18 5H19M19 5H20M19 5V6M19 5L19 4" />
    </G>
  </>,
);

// Solar "Copy"
export const CopyIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeWidth={line}>
      <Path d="M6 11C6 8.17157 6 6.75736 6.87868 5.87868C7.75736 5 9.17157 5 12 5H15C17.8284 5 19.2426 5 20.1213 5.87868C21 6.75736 21 8.17157 21 11V16C21 18.8284 21 20.2426 20.1213 21.1213C19.2426 22 17.8284 22 15 22H12C9.17157 22 7.75736 22 6.87868 21.1213C6 20.2426 6 18.8284 6 16V11Z" />
      <Path d="M6 19C4.34315 19 3 17.6569 3 16V10C3 6.22876 3 4.34315 4.17157 3.17157C5.34315 2 7.22876 2 11 2H15C16.6569 2 18 3.34315 18 5" />
    </G>
  </>,
);

export const CloudUploadIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M6.28571 19C3.91878 19 2 17.1038 2 14.7647C2 12.4256 3.91878 10.5294 6.28571 10.5294C6.56983 10.5294 6.8475 10.5567 7.11616 10.6089M17.5 18.8722C20.0726 18.3221 22 16.0599 22 13.3529C22 10.8811 20.393 8.78024 18.1551 8.01498C17.5693 7.81468 16.9404 7.70588 16.2857 7.70588C15.6178 7.70588 14.9767 7.81911 14.381 8.02721M7.11616 10.6089C6.88706 9.9978 6.7619 9.33687 6.7619 8.64706C6.7619 5.52827 9.32028 3 12.4762 3C15.4159 3 17.8371 5.19371 18.1551 8.01498M7.11616 10.6089C7.68058 10.7184 8.20528 10.9374 8.66667 11.2426" />
      <Path strokeLinejoin="round" d="M12 16V22M10 18L12 16L14 18" />
    </G>
  </>,
);

export const DangerCircleIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="12" cy="12" r="10" />
      <Path d="M12 7V13" />
      <Path strokeLinejoin="round" d="M12 16H12.0001" />
    </G>
  </>,
);

export const DotsThreeIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="5" cy="12" r="2" />
      <Circle cx="12" cy="12" r="2" />
      <Circle cx="19" cy="12" r="2" />
    </G>
  </>,
);

export const DownloadSimpleIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line}>
      <Path d="M3 15C3 17.8284 3 19.2426 3.87868 20.1213C4.75736 21 6.17157 21 9 21H15C17.8284 21 19.2426 21 20.1213 20.1213C21 19.2426 21 17.8284 21 15" />
      <Path d="M12 3V16M8 11.625L12 16L16 11.625" />
    </G>
  </>,
);

export const ImageIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22Z" />
      <Circle cx="16" cy="8" r="2" />
      <Path d="M2 12.5001L3.75159 10.9675C4.66286 10.1702 6.03628 10.2159 6.89249 11.0721L11.1822 15.3618C11.8694 16.0491 12.9512 16.1428 13.7464 15.5839L14.0446 15.3744C15.1888 14.5702 16.7369 14.6634 17.7765 15.599L21 18.5001" />
    </G>
  </>,
);

export const ImageSquareIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2" />
      <Path d="M2 12.4999L3.75159 10.9673C4.66286 10.1699 6.03628 10.2156 6.89249 11.0719L11.1822 15.3616C11.8694 16.0488 12.9512 16.1425 13.7464 15.5837L14.0446 15.3741C15.1888 14.57 16.7369 14.6631 17.7765 15.5987L21 18.4999" />
      <Path d="M15 5.5H18.5M18.5 5.5H22M18.5 5.5V9M18.5 5.5V2" />
    </G>
  </>,
);

export const LinkIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M10.0464 14C8.54044 12.4882 8.67609 9.90087 10.3494 8.22108L15.197 3.35462C16.8703 1.67483 19.4476 1.53865 20.9536 3.05046C22.4596 4.56228 22.3239 7.14956 20.6506 8.82935L18.2268 11.2626" />
      <Path d="M13.9536 10C15.4596 11.5118 15.3239 14.0991 13.6506 15.7789L11.2268 18.2121L8.80299 20.6454C7.12969 22.3252 4.55237 22.4613 3.0464 20.9495C1.54043 19.4377 1.67609 16.8504 3.34939 15.1706L5.77323 12.7373" />
    </G>
  </>,
);

export const MagnifierIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="11.5" cy="11.5" r="9.5" />
      <Path d="M18.2168 18.2178L21.9994 22.0004" />
    </G>
  </>,
);

export const MinusIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line} d="M20 12L4 12" />
  </>,
);

export const MoveToFolderIcon = icon(
  <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
    <Path d="M2 12V6.94975C2 6.06722 2 5.62595 2.06935 5.25839C2.37464 3.64031 3.64031 2.37464 5.25839 2.06935C5.62595 2 6.06722 2 6.94975 2C7.33642 2 7.52976 2 7.71557 2.01738C8.51665 2.09229 9.27652 2.40704 9.89594 2.92051C10.0396 3.03961 10.1763 3.17633 10.4497 3.44975L11 4C11.8158 4.81578 12.2237 5.22367 12.7121 5.49543C12.9804 5.64471 13.2651 5.7626 13.5604 5.84678C14.0979 6 14.6747 6 15.8284 6H16.2021C18.8345 6 20.1506 6 21.0062 6.76946C21.0849 6.84024 21.1598 6.91514 21.2305 6.99383C22 7.84935 22 9.16554 22 11.7979V14C22 17.7712 22 19.6569 20.8284 20.8284C19.6569 22 17.7712 22 14 22H10C6.22876 22 4.34315 22 3.17157 20.8284C2.51839 20.1752 2.22937 19.3001 2.10149 18" />
    <Path strokeLinejoin="round" d="M2 15H13M8.875 18L13 15L8.875 12" />
  </G>,
);

export const PencilLineIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M22 10.5V12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2H13.5" />
      <Path d="M16.652 3.45506L17.3009 2.80624C18.3759 1.73125 20.1188 1.73125 21.1938 2.80624C22.2687 3.88124 22.2687 5.62415 21.1938 6.69914L20.5449 7.34795M16.652 3.45506C16.652 3.45506 16.7331 4.83379 17.9497 6.05032C19.1662 7.26685 20.5449 7.34795 20.5449 7.34795M16.652 3.45506L10.6872 9.41993C10.2832 9.82394 10.0812 10.0259 9.90743 10.2487C9.70249 10.5114 9.52679 10.7957 9.38344 11.0965C9.26191 11.3515 9.17157 11.6225 8.99089 12.1646L8.41242 13.9M8.41242 13.9L8.03811 15.0229C7.9492 15.2897 8.01862 15.5837 8.21744 15.7826C8.41626 15.9814 8.71035 16.0508 8.97709 15.9619L10.1 15.5876L11.8354 15.0091C12.3775 14.8284 12.6485 14.7381 12.9035 14.6166C13.2043 14.4732 13.4886 14.2975 13.7513 14.0926C13.9741 13.9188 14.1761 13.7168 14.5801 13.3128L20.5449 7.34795M10.1 15.5876L8.41242 13.9" />
    </G>
  </>,
);

export const PencilSimpleIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M4 22H20" />
      <Path d="M13.8881 3.66293L14.6296 2.92142C15.8581 1.69286 17.85 1.69286 19.0786 2.92142C20.3071 4.14999 20.3071 6.14188 19.0786 7.37044L18.3371 8.11195M13.8881 3.66293C13.8881 3.66293 13.9807 5.23862 15.3711 6.62894C16.7614 8.01926 18.3371 8.11195 18.3371 8.11195M13.8881 3.66293L7.07106 10.4799C6.60933 10.9416 6.37846 11.1725 6.17992 11.4271C5.94571 11.7273 5.74491 12.0522 5.58107 12.396C5.44219 12.6874 5.33894 12.9972 5.13245 13.6167L4.25745 16.2417M4.25745 16.2417L4.04356 16.8833C3.94194 17.1882 4.02128 17.5243 4.2485 17.7515C4.47573 17.9787 4.81182 18.0581 5.11667 17.9564L5.75834 17.7426L8.38334 16.8675C9.00282 16.6611 9.31256 16.5578 9.60398 16.4189C9.94775 16.2551 10.2727 16.0543 10.5729 15.8201C10.8275 15.6215 11.0584 15.3907 11.5201 14.9289L18.3371 8.11195M5.75834 17.7426L4.25745 16.2417" />
    </G>
  </>,
);

export const PlusIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M4 12L20 12" />
      <Path d="M12.0204 4L12.0205 20.0003" />
    </G>
  </>,
);

// Solar "Upload Minimalistic": the share symbol people know from their phones
export const ShareIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line}>
      <Path d="M3 15C3 17.8284 3 19.2426 3.87868 20.1213C4.75736 21 6.17157 21 9 21H15C17.8284 21 19.2426 21 20.1213 20.1213C21 19.2426 21 17.8284 21 15" />
      <Path d="M12 16V3M8 7.375L12 3L16 7.375" />
    </G>
  </>,
);

export const SlidersHorizontalIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M9.5 14C11.1569 14 12.5 15.3431 12.5 17C12.5 18.6568 11.1569 20 9.5 20C7.84315 20 6.5 18.6568 6.5 17C6.5 15.3431 7.84315 14 9.5 14Z" />
      <Path d="M14.5 3.99998C12.8431 3.99998 11.5 5.34312 11.5 6.99998C11.5 8.65683 12.8431 9.99998 14.5 9.99998C16.1569 9.99998 17.5 8.65683 17.5 6.99998C17.5 5.34312 16.1569 3.99998 14.5 3.99998Z" />
      <Path d="M15 16.9585L22 16.9585" />
      <Path d="M9 6.9585L2 6.9585" />
      <Path d="M2 16.9585L4 16.9585" />
      <Path d="M22 6.9585L20 6.9585" />
    </G>
  </>,
);

export const TrashIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M9.1709 4C9.58273 2.83481 10.694 2 12.0002 2C13.3064 2 14.4177 2.83481 14.8295 4" />
      <Path d="M20.5001 6H3.5" />
      <Path d="M18.8332 8.5L18.3732 15.3991C18.1962 18.054 18.1077 19.3815 17.2427 20.1907C16.3777 21 15.0473 21 12.3865 21H11.6132C8.95235 21 7.62195 21 6.75694 20.1907C5.89194 19.3815 5.80344 18.054 5.62644 15.3991L5.1665 8.5" />
      <Path d="M9.5 11L10 16" />
      <Path d="M14.5 11L14 16" />
    </G>
  </>,
);

export const XIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M19.0068 5L5.00684 19" />
      <Path d="M19 19L5 5" />
    </G>
  </>,
);

export const StarIcon = icon(
  <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M9.15316 5.40838C10.4198 3.13613 11.0531 2 12 2C12.9469 2 13.5802 3.13612 14.8468 5.40837L15.1745 5.99623C15.5345 6.64193 15.7144 6.96479 15.9951 7.17781C16.2757 7.39083 16.6251 7.4699 17.3241 7.62805L17.9605 7.77203C20.4201 8.32856 21.65 8.60682 21.9426 9.54773C22.2352 10.4886 21.3968 11.4691 19.7199 13.4299L19.2861 13.9372C18.8096 14.4944 18.5713 14.773 18.4641 15.1177C18.357 15.4624 18.393 15.8341 18.465 16.5776L18.5306 17.2544C18.7841 19.8706 18.9109 21.1787 18.1449 21.7602C17.3788 22.3417 16.2273 21.8115 13.9243 20.7512L13.3285 20.4768C12.6741 20.1755 12.3469 20.0248 12 20.0248C11.6531 20.0248 11.3259 20.1755 10.6715 20.4768L10.0757 20.7512C7.77268 21.8115 6.62118 22.3417 5.85515 21.7602C5.08912 21.1787 5.21588 19.8706 5.4694 17.2544L5.53498 16.5776C5.60703 15.8341 5.64305 15.4624 5.53586 15.1177C5.42868 14.773 5.19043 14.4944 4.71392 13.9372L4.2801 13.4299C2.60325 11.4691 1.76482 10.4886 2.05742 9.54773C2.35002 8.60682 3.57986 8.32856 6.03954 7.77203L6.67589 7.62805C7.37485 7.4699 7.72433 7.39083 8.00494 7.17781C8.28555 6.96479 8.46553 6.64194 8.82547 5.99623L9.15316 5.40838Z" />,
);

/** The same star filled, for a star that is part of a rating. */
export const StarFilledIcon = icon(
  <Path fill="currentColor" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M9.15316 5.40838C10.4198 3.13613 11.0531 2 12 2C12.9469 2 13.5802 3.13612 14.8468 5.40837L15.1745 5.99623C15.5345 6.64193 15.7144 6.96479 15.9951 7.17781C16.2757 7.39083 16.6251 7.4699 17.3241 7.62805L17.9605 7.77203C20.4201 8.32856 21.65 8.60682 21.9426 9.54773C22.2352 10.4886 21.3968 11.4691 19.7199 13.4299L19.2861 13.9372C18.8096 14.4944 18.5713 14.773 18.4641 15.1177C18.357 15.4624 18.393 15.8341 18.465 16.5776L18.5306 17.2544C18.7841 19.8706 18.9109 21.1787 18.1449 21.7602C17.3788 22.3417 16.2273 21.8115 13.9243 20.7512L13.3285 20.4768C12.6741 20.1755 12.3469 20.0248 12 20.0248C11.6531 20.0248 11.3259 20.1755 10.6715 20.4768L10.0757 20.7512C7.77268 21.8115 6.62118 22.3417 5.85515 21.7602C5.08912 21.1787 5.21588 19.8706 5.4694 17.2544L5.53498 16.5776C5.60703 15.8341 5.64305 15.4624 5.53586 15.1177C5.42868 14.773 5.19043 14.4944 4.71392 13.9372L4.2801 13.4299C2.60325 11.4691 1.76482 10.4886 2.05742 9.54773C2.35002 8.60682 3.57986 8.32856 6.03954 7.77203L6.67589 7.62805C7.37485 7.4699 7.72433 7.39083 8.00494 7.17781C8.28555 6.96479 8.46553 6.64194 8.82547 5.99623L9.15316 5.40838Z" />,
);

export const UsersGroupIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="9" cy="6" r="4" />
      <Path d="M15 9C16.6569 9 18 7.65685 18 6C18 4.34315 16.6569 3 15 3" />
      <Ellipse cx="9" cy="17" rx="7" ry="4" />
      <Path d="M18 14C19.7542 14.3847 21 15.3589 21 16.5C21 17.5293 19.9863 18.4229 18.5 18.8704" />
    </G>
  </>,
);

export const UserPlusIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Circle cx="12" cy="6" r="4" />
      <Path strokeLinejoin="round" d="M17 16.6666V19.3333" />
      <Path strokeLinejoin="round" d="M15.666 18L18.3327 18" />
      <Path d="M21 18C21 20.2091 19.2091 22 17 22C15.8869 22 14.8799 21.5453 14.1548 20.8115C13.4408 20.089 13 19.096 13 18C13 15.8976 14.6221 14.174 16.683 14.0124C16.7876 14.0042 16.8933 14 17 14C19.2091 14 21 15.7909 21 18Z" />
      <Path d="M16.683 14.0124C15.4431 13.3838 13.8093 13.002 12.019 13.002C8.14253 13.002 5 14.7924 5 17.001C5 19.2096 8.14253 21 12.019 21C12.7637 21 13.4813 20.934 14.1548 20.8115" />
    </G>
  </>,
);

export const LogoutIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M9.00195 7C9.01406 4.82497 9.11051 3.64706 9.87889 2.87868C10.7576 2 12.1718 2 15.0002 2L16.0002 2C18.8286 2 20.2429 2 21.1215 2.87868C22.0002 3.75736 22.0002 5.17157 22.0002 8L22.0002 16C22.0002 18.8284 22.0002 20.2426 21.1215 21.1213C20.2429 22 18.8286 22 16.0002 22H15.0002C12.1718 22 10.7576 22 9.87889 21.1213C9.11051 20.3529 9.01406 19.175 9.00195 17" />
      <Path strokeLinejoin="round" d="M15 12L2 12M5.5 15L2 12L5.5 9" />
    </G>
  </>,
);

export const BookIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M10 22H14C16.8284 22 18.2426 22 19.1213 21.1213C20 20.2426 20 18.8284 20 16V8C20 5.17157 20 3.75736 19.1213 2.87868C18.2426 2 16.8284 2 14 2H10C7.17157 2 5.75736 2 4.87868 2.87868C4 3.75736 4 5.17157 4 8V16C4 18.8284 4 20.2426 4.87868 21.1213C5.75736 22 7.17157 22 10 22Z" />
      <Path d="M19.8978 16H7.89778C6.96781 16 6.50282 16 6.12132 16.1022C5.08604 16.3796 4.2774 17.1883 4 18.2235" />
      <Path d="M8 7H16" />
      <Path d="M8 10.5H13" />
    </G>
  </>,
);

export const ArrowUpIcon = icon(
  <>
    <Path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={line} d="M12 20L12 4M6 10L12 4L18 10" />
  </>,
);

/** Solar's "Cart 3", a basket: the grocery list. */
export const BasketIcon = icon(
  <>
    <G fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth={line}>
      <Path d="M9.6851 21H14.3158C16.5656 21 17.6906 21 18.5044 20.3646C19.3181 19.7292 19.591 18.6379 20.1366 16.4552C20.9946 13.0234 21.4236 11.3075 20.5227 10.1538C19.6219 9 17.8532 9 14.3158 9H9.6851C6.14769 9 4.37899 9 3.47816 10.1538C2.57733 11.3075 3.0063 13.0234 3.86425 16.4552C4.40992 18.6379 4.68275 19.7292 5.49654 20.3646C6.31032 21 7.43525 21 9.6851 21Z" />
      <Path d="M19.4601 9.39865L18.7892 6.89465C18.5152 5.89005 18.3783 5.38775 18.0974 5.00946C17.8176 4.63273 17.4374 4.34234 17.0003 4.17152C16.5615 4 16.0408 4 14.9996 4M4.53897 9.39861L5.20996 6.89465C5.48389 5.89005 5.62085 5.38775 5.90178 5.00946C6.18156 4.63273 6.56172 4.34234 6.99879 4.17152C7.43765 4 7.95829 4 8.99957 4" />
      <Path d="M10 5H14C14.5523 5 15 4.55228 15 4C15 3.44772 14.5523 3 14 3H10C9.44772 3 9 3.44772 9 4C9 4.55228 9.44772 5 10 5Z" />
      <Path strokeLinejoin="round" d="M8 13V17" />
      <Path strokeLinejoin="round" d="M16 13V17" />
      <Path strokeLinejoin="round" d="M12 13V17" />
    </G>
  </>,
);

/** Six dots in two columns, the handle for dragging a row. Drawn to match the set (not from Solar). */
export const DragHandleIcon = icon(
  <>
    <G fill="currentColor">
      <Circle cx="9" cy="6" r="1.7" />
      <Circle cx="15" cy="6" r="1.7" />
      <Circle cx="9" cy="12" r="1.7" />
      <Circle cx="15" cy="12" r="1.7" />
      <Circle cx="9" cy="18" r="1.7" />
      <Circle cx="15" cy="18" r="1.7" />
    </G>
  </>,
);

export const RestartIcon = icon(
  <>
    <Path
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={line}
      d="M18.364 8.05026L17.6569 7.34315C14.5327 4.21896 9.46734 4.21896 6.34315 7.34315C3.21895 10.4673 3.21895 15.5327 6.34315 18.6569C9.46734 21.7811 14.5327 21.7811 17.6569 18.6569C19.4737 16.84 20.234 14.3668 19.9377 12.0005M18.364 3.80762V8.05026H14.1213"
    />
  </>,
);
