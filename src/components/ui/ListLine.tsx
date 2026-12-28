import { createContext, useContext, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type TextInputKeyPressEvent } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors, motion, spacing, textStyles } from '@/theme';

import { Appear, useReduceMotion } from './Appear';

import { CheckMark } from './CheckRow';
import { MagnifierIcon, PencilLineIcon } from './icons';
import { hoverGroup, noAutofill, oneLine, oneLineStyle } from './interaction';
import { GhostText } from './GhostText';
import { KeyboardEvents } from './keyboard';
import { usePageScroll } from './scrollContext';
import { controlMetrics, outlineWidth, type ControlSize } from './size';
import { fitTextarea } from './TextField';

/** The line's text field, to focus or blur it. */
export type ListLineRef = ComponentRef<typeof TextInput>;
type FieldRef = ListLineRef;

/** What a key did on the line: `true` when the screen used it, so the field does nothing more with it. */
type Handled = boolean | void;

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** Accessible name and, while empty, the faint text in the line ("Add…", "What do you need?"). */
  placeholder: string;
  /** What a screen reader calls the line, when its placeholder doesn't say (a line being changed has none). */
  label?: string;
  /**
   * add (default): the empty line at the end of a list, its mark a dashed box with a plus. open and ticked: a line on the
   * list being changed in place, looking as the row does: a ticked one keeps its check, and its words stay crossed out
   * and muted while they are written in. search and write: a line docked on its own paper (`DockedLine`), looking
   * like a `TextField` with a muted icon: a magnifier for a line that searches the page (a search field), a pencil for one
   * that adds (the grocery list). message: words to someone, docked too: no mark, whole sentences (the
   * phone corrects them and starts them with a capital), growing with the text up to four lines; Return sends it, and
   * with a real keyboard Shift+Return starts a new line.
   */
  mark?: 'add' | 'open' | 'ticked' | 'search' | 'write' | 'message';
  /** Nothing can be written for now; the placeholder says why (`DockedLine off`). */
  off?: boolean;
  /** The longest text it takes. */
  maxLength?: number;
  /**
   * A small control at the line's end: a cross that clears a search (`IconButton size="row"`), or a word that does what
   * Return does ("Add", a small text button). Given at all (null too), a cross's room is kept, so the text never moves as
   * it comes and goes; it fades in as it comes.
   */
  trailing?: ReactNode;
  /**
   * The rest of a suggested name, after what was typed, in a faint color behind the caret, with a "tab" key after it
   * (only with a real keyboard; web).
   */
  ghost?: string;
  /** The name printed on the key after the ghost, e.g. "tab" (from the translations). */
  tabLabel?: string;
  /** Return (Enter): the keyboard stays up for the next line. */
  onReturn?: () => void;
  /** Tab; return true to keep the focus here. */
  onTab?: () => Handled;
  /** → at the end of the text while a ghost shows: put the ghost into the line (nothing is added). */
  onFill?: () => void;
  /** ↑ or ↓; return true when the screen moved somewhere (or through a list), so the caret stays. */
  onArrow?: (direction: 'up' | 'down') => Handled;
  /** Escape (a real keyboard): leave the line without changing it. */
  onEscape?: () => void;
  /** Backspace on an empty line (pressed, not held down). */
  onBackspaceEmpty?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  autoFocus?: boolean;
  /** small (default): as tall as a small `CheckRow`; default: as a default one, for a list of those rows. */
  size?: ControlSize;
  /** Without the row's hover (a line that has its own paper, `DockedLine`). */
  noHover?: boolean;
  ref?: Ref<FieldRef>;
};

const mark = 24;
// A message grows to this many lines before it scrolls
const mostLines = 4;
const lineHeight = textStyles.body.lineHeight;
// Docked, the line looks like a text field: its icon and the room after it (`TextField icon`)
const dockedMark = { width: 20, height: 20 };
const dockedGap = spacing.s + outlineWidth;

/** Told as the line takes and leaves the focus, by the paper it is on (`DockedLine`), which shows it. */
export const LineFocus = createContext<((focused: boolean) => void) | null>(null);

/**
 * A line of a list being written, like on a note: a mark and the text, no field frame or ring, only the caret
 * (`ListLine` is the exception to the focus frame of other fields: the line itself is where one writes). As tall as a
 * small `CheckRow`, with its mark where the row's is, so the line and the rows above it read as one list. Return adds
 * and keeps the keyboard up; Tab, the arrows and Backspace on an empty line are handed to the screen.
 */
export function ListLine({
  value,
  onChangeText,
  placeholder,
  label,
  mark: kind = 'add',
  ghost,
  tabLabel = '',
  onReturn,
  onTab,
  onFill,
  onArrow,
  onBackspaceEmpty,
  onEscape,
  onFocus,
  onBlur,
  autoFocus,
  noHover = false,
  size = 'small',
  trailing,
  off = false,
  maxLength,
  ref,
}: Props) {
  const message = kind === 'message';
  // The last control at the end, kept while it fades out
  const [keptTrailing, setKeptTrailing] = useState<ReactNode>(trailing ?? null);
  if (trailing && trailing !== keptTrailing) setKeptTrailing(trailing);
  const trails = Boolean(trailing);
  // Gone once it has faded, so Tab never lands on a control nobody sees
  useEffect(() => {
    if (trails) return;
    const timer = setTimeout(() => setKeptTrailing(null), motion.fast);
    return () => clearTimeout(timer);
  }, [trails]);
  const search = kind === 'search';
  const docked = search || message || kind === 'write';
  const tellFocus = useContext(LineFocus);
  // The room around the mark of a `CheckRow` of this size, so the line's mark sits where the rows' do
  const room = (controlMetrics(size).height - mark) / 2;
  // Where the caret is: → only takes the faint rest of a name from the end of the text, elsewhere it moves the caret
  const [caretAtEnd, setCaretAtEnd] = useState(true);
  // Landing in a line puts the caret at its end, to go on writing (a text field on its own puts it at the start)
  const [place, setPlace] = useState<{ start: number; end: number } | undefined>(undefined);
  const caretToEnd = (event: { nativeEvent: unknown; target?: unknown }) => {
    const length = value.length;
    if (Platform.OS === 'web') {
      const node = (event.target ?? (event.nativeEvent as { target?: unknown }).target) as { setSelectionRange?: (start: number, end: number) => void } | undefined;
      node?.setSelectionRange?.(length, length);
    } else setPlace({ start: length, end: length });
  };

  // iOS and Android grow it with its text by themselves; a web textarea is measured
  const area = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => area.current as FieldRef);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web' && message && area.current) fitTextarea(area.current as unknown as HTMLTextAreaElement, mostLines * lineHeight);
  }, [message, value, width]);

  // On iOS a page that is at its end goes up with the keyboard (`Screen liftWithKeyboard`), and a list that just fits the
  // window is always at its end: a line near its top would go out of view as it is written in. Once the keyboard is up,
  // the page glides back just far enough
  const line = useRef<ComponentRef<typeof View>>(null);
  const written = useRef(false);
  const page = usePageScroll();
  const reduce = useReduceMotion();
  useEffect(() => {
    if (Platform.OS !== 'ios' || !page) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const shown = KeyboardEvents.addListener('keyboardDidShow', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const frame = written.current ? await page.frame() : null;
        if (!frame) return;
        line.current?.measureInWindow((_x, top) => {
          const above = frame.top + page.coveredTop() + spacing.s - top;
          if (written.current && above > 0) page.scrollTo(Math.max(0, page.offset() - above), !reduce);
        });
      }, 60);
    });
    return () => {
      clearTimeout(timer);
      shown.remove();
    };
  }, [page, reduce]);

  const onKeyPress = (event: TextInputKeyPressEvent) => {
    const native = event.nativeEvent as { key: string } & { repeat?: boolean; shiftKey?: boolean; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean };
    const { key } = native;
    if (native.metaKey || native.ctrlKey || native.altKey) return;
    if (message && key === 'Enter' && Platform.OS === 'web') {
      if (native.shiftKey || (event.nativeEvent as { isComposing?: boolean }).isComposing || (event.nativeEvent as { keyCode?: number }).keyCode === 229) return;
      event.preventDefault();
      onReturn?.();
      return;
    }
    if (key === 'Escape' && onEscape) {
      onEscape();
      event.preventDefault();
      return;
    }
    if (key === 'Backspace') {
      // A held key deletes letters, never the line before it
      if (!value && !native.repeat && onBackspaceEmpty) {
        onBackspaceEmpty();
        // The key is spent: the line it moves to keeps its last letter
        event.preventDefault();
      }
      return;
    }
    const handled =
      key === 'Tab' && !native.shiftKey
        ? onTab?.()
        : key === 'ArrowRight' && ghost && caretAtEnd && onFill
          ? (onFill(), true)
          : key === 'ArrowUp'
            ? onArrow?.('up')
            : key === 'ArrowDown'
              ? onArrow?.('down')
              : false;
    if (handled) event.preventDefault();
  };

  const field = {
    onChangeText,
    onKeyPress,
    onSubmitEditing: message && Platform.OS === 'web' ? undefined : () => onReturn?.(),
    // Return adds the line and the keyboard stays for the next
    blurOnSubmit: false,
    enterKeyHint: message ? ('send' as const) : search ? ('search' as const) : ('enter' as const),
    // A search line is a search field (on the web a textarea, which `oneLine` names a searchbox)
    inputMode: search ? ('search' as const) : undefined,
  };

  return (
    // Hovered like the rows above it, as one more line of the list
    <View ref={line} style={[styles.line, { minHeight: mark + 2 * room, paddingStart: room, marginStart: -room, borderRadius: 9 + room }, docked && styles.docked]} {...(noHover ? {} : hoverGroup.row('pill'))}>
      {message ? null : <View style={docked ? dockedMark : styles.mark}>
        {kind === 'add' ? (
          <AddMark />
        ) : kind === 'search' ? (
          <MagnifierIcon size={dockedMark.width} color={colors.muted} />
        ) : kind === 'write' ? (
          <PencilLineIcon size={dockedMark.width} color={colors.muted} />
        ) : (
          <CheckMark checked={kind === 'ticked'} />
        )}
      </View>}
      <View style={[styles.text, message && styles.message]} onLayout={message ? (event) => setWidth(event.nativeEvent.layout.width) : undefined}>
        {ghost ? (
          <GhostText value={value} ghost={ghost} keyLabel={tabLabel} />
        ) : null}
        <TextInput
          ref={area}
          value={value}
          placeholder={placeholder}
          accessibilityLabel={label ?? placeholder}
          placeholderTextColor={docked ? colors.muted : colors.borderStrongPressed}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          autoFocus={autoFocus}
          autoCorrect={message}
          autoCapitalize={message ? 'sentences' : 'none'}
          editable={!off}
          maxLength={maxLength}
          multiline={message || undefined}
          numberOfLines={message && Platform.OS === 'web' ? 1 : undefined}
          onFocus={(event) => {
            written.current = true;
            caretToEnd(event);
            tellFocus?.(true);
            onFocus?.();
          }}
          onBlur={() => {
            written.current = false;
            tellFocus?.(false);
            onBlur?.();
          }}
          selection={place}
          onSelectionChange={(event) => {
            // Placed once; from then on the caret is the person's
            if (place) setPlace(undefined);
            setCaretAtEnd(event.nativeEvent.selection.start >= value.length);
          }}
          submitBehavior="submit"
          {...field}
          {...noAutofill}
          {...(message ? {} : oneLine(field))}
          // The caret is enough: no frame or ring on the web (WebStyles)
          {...(Platform.OS === 'web' ? ({ dataSet: { listLine: 'true' } } as object) : {})}
          style={[textStyles.body, styles.input, message ? styles.grows : oneLineStyle, !message && Platform.OS === 'ios' && styles.iosLine, kind === 'ticked' && styles.crossed]}
        />
      </View>
      {trailing !== undefined ? (
        // It fades in as it comes and out as it goes (the last one kept for that), its room always there
        <View style={styles.trailing} pointerEvents={trailing ? 'auto' : 'none'} aria-hidden={!trailing}>
          {keptTrailing ? (
            <Appear distance={0} duration={motion.fast} leaving={!trailing}>
              {keptTrailing}
            </Appear>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

// Ten even dashes round the box: its outline (22 square, corners 8) is 4 × 6 straight + 2π × 8 round
const outline = 4 * (22 - 2 * 8) + 2 * Math.PI * 8;
const period = outline / 10;
const dashes = `${period * 0.55} ${period * 0.45}`;
const dashOffset = period * 0.275;

/** The empty line's mark: a dashed box with a plus, as wide and round as a row's box. */
function AddMark() {
  return (
    <Svg width={mark} height={mark} viewBox="0 0 24 24">
      <Rect x={1} y={1} width={22} height={22} rx={8} fill="none" stroke={colors.borderStrong} strokeWidth={2} strokeDasharray={dashes} strokeDashoffset={dashOffset} />
      <Path d="M12 7.5V16.5M7.5 12H16.5" stroke={colors.muted} strokeWidth={2.25} strokeLinecap="round" />
    </Svg>
  );
}


/** Where a SuggestionCard under a line starts, from the line's start: its rows' text lines up with the line's text. */
export const lineCardStart = 30;

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    // Its height, its room before the mark and its corners (a row's: its box's 9 plus the room around it, so the hover
    // has the same shape) follow its size
    paddingEnd: 14,
    marginEnd: -14,
  },
  docked: { gap: dockedGap },
  mark: { width: mark, height: mark },
  // An `IconButton size="row"` (28px)
  trailing: { minWidth: 28, height: 28, justifyContent: 'center' },
  text: { flex: 1, justifyContent: 'center' },
  message: { paddingVertical: spacing.s },
  grows: { maxHeight: mostLines * lineHeight, textAlignVertical: 'center' },
  // A ticked row's words, as `CheckRow` shows them
  crossed: { color: colors.muted, textDecorationLine: 'line-through' },
  input: { includeFontPadding: false, padding: 0, margin: 0, borderWidth: 0, minHeight: 23, backgroundColor: 'transparent' },
  // iOS centers a one-line field's text itself, and sets it too low with a line height: at least as tall as the line it
  // leaves out, and taller with larger system text
  iosLine: { lineHeight: undefined, minHeight: textStyles.body.lineHeight },
});
