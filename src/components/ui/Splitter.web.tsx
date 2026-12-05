import { createElement, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { colors } from '@/theme';

type Props = {
  label: string;
  onDragStart: () => void;
  onDrag: (distance: number) => void;
  onNudge: (distance: number) => void;
};

const nudge = 16;

/**
 * The line between two panes, as wide to grab as to point at: a hairline in the middle that turns accent while the
 * pointer is over it or it is dragged. The pointer is captured, so a drag over a frame (an iframe takes the events of
 * whatever is over it) keeps following it. The arrow keys move it too.
 */
export function Splitter({ label, onDragStart, onDrag, onNudge }: Props) {
  const [active, setActive] = useState(false);
  const [dragging, setDragging] = useState<{ from: number } | null>(null);

  const marked = active || dragging;
  return createElement(
    'div',
    {
      role: 'separator',
      'aria-orientation': 'vertical',
      'aria-label': label,
      tabIndex: 0,
      onPointerEnter: () => setActive(true),
      onPointerLeave: () => setActive(false),
      onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging({ from: event.clientX });
        onDragStart();
      },
      onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
        if (dragging) onDrag(event.clientX - dragging.from);
      },
      onPointerUp: () => setDragging(null),
      onPointerCancel: () => setDragging(null),
      onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'ArrowLeft') onNudge(-nudge);
        else if (event.key === 'ArrowRight') onNudge(nudge);
        else return;
        event.preventDefault();
      },
      style: {
        width: 9,
        flexShrink: 0,
        alignSelf: 'stretch',
        cursor: 'col-resize',
        // Over the neighbours' edges, so the line is easy to hit without taking room from either pane
        margin: '0 -4px',
        zIndex: 1,
        touchAction: 'none',
        userSelect: 'none',
        display: 'flex',
        justifyContent: 'center',
      },
    },
    createElement('div', {
      style: { width: marked ? 3 : 1, background: marked ? colors.accent : colors.border, transition: 'width 120ms, background 120ms' },
    }),
  );
}
