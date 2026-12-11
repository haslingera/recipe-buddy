// Animated on the web, writing each frame straight to the element instead of rendering the view again.
//
// react-native-web's Animated has no native driver, and since setNativeProps is gone it applies every frame of a
// JS-driven animation by rendering the animated view again through React (`scheduleUpdate` in its useAnimatedProps).
// That is a React render, a style diff and a style write per animated view per frame: on a phone, the frames a tab
// switch, a folding list or the keyboard coming up miss. Here the frame's style is resolved the way react-native-web
// resolves it while rendering (`StyleSheet(style)`, its inline part) and set on the element directly; React only renders
// the view when its props change. What can't be written that way (an animated prop that isn't style, or a component
// that isn't a DOM element) is rendered again as before.
//
// A copy of react-native-web 0.21's createAnimatedComponent and useAnimatedProps
// (node_modules/react-native-web/dist/vendor/react-native/Animated), changed only in `onUpdate`.
import { forwardRef, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, type ComponentType } from 'react';
import { createElement } from 'react';
import { Animated as NativeAnimated, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
// react-native-web's own pieces, untyped (see animated-internals.d.ts)
import { AnimatedEvent } from 'react-native-web/dist/vendor/react-native/Animated/AnimatedEvent';
import NativeAnimatedHelper from 'react-native-web/dist/vendor/react-native/Animated/NativeAnimatedHelper';
import AnimatedProps from 'react-native-web/dist/vendor/react-native/Animated/nodes/AnimatedProps';
import useMergeRefs from 'react-native-web/dist/vendor/react-native/Utilities/useMergeRefs';
import useRefEffect from 'react-native-web/dist/vendor/react-native/Utilities/useRefEffect';

type Props = Record<string, unknown> & { style?: unknown };
type Node = {
  __attach(): void;
  __detach(): void;
  __restoreDefaultValues(): void;
  __getValue(): Props;
  __getAnimatedValue(): Props;
  setNativeView(instance: unknown): void;
};

// react-native-web's StyleSheet is also a function: the styles of an element, as its class names and its inline style
const resolve = StyleSheet as unknown as (styles: unknown) => [string | undefined, Record<string, string | number> | null];

/**
 * Sets the inline part of the current style on the element: what React would have set had it rendered the view again.
 * Only for an element whose animated props are all style; anything else returns false and is rendered again.
 */
function write(element: unknown, node: Node): element is HTMLElement | SVGElement {
  if (typeof HTMLElement === 'undefined' || !(element instanceof HTMLElement || element instanceof SVGElement)) return false;
  const animated = node.__getAnimatedValue();
  for (const key in animated) if (key !== 'style') return false;
  apply(element, currentStyle(node));
  return true;
}

/** The style a node renders with now, merged as createAnimatedComponent merges it. */
function currentStyle(node: Node) {
  const value = node.__getValue();
  return [value.style, (value.passthroughAnimatedPropExplicitValues as Props | undefined)?.style];
}

/** Sets every key of the style's inline part on the element. */
function apply(element: HTMLElement | SVGElement, style: unknown) {
  const [, inline] = resolve(style);
  if (!inline) return;
  for (const key in inline) {
    const value = inline[key];
    const text = value == null ? '' : String(value);
    if (key.startsWith('--')) element.style.setProperty(key, text);
    else (element.style as unknown as Record<string, string>)[key] = text;
  }
}

function useAnimatedProps(props: Props): [Props, (instance: unknown) => void] {
  const [, scheduleUpdate] = useReducer((count: number) => count + 1, 0);
  const onUpdateRef = useRef<(() => void) | null>(null);
  // The element frames were written to since React last rendered the view, if any
  const written = useRef<HTMLElement | SVGElement | null>(null);
  // The ref is read when a frame comes, not while rendering
  // eslint-disable-next-line react-hooks/refs
  const node = useMemo<Node>(() => new AnimatedProps(props, () => onUpdateRef.current?.()), [props]);
  useAnimatedPropsLifecycle(node);

  const refEffect = useCallback(
    (instance: unknown) => {
      node.setNativeView(instance);
      onUpdateRef.current = () => {
        if (write(instance, node)) written.current = instance;
        else scheduleUpdate();
      };
      const target = getEventTarget(instance);
      const events: [string, { __attach(target: unknown, name: string): void; __detach(target: unknown, name: string): void }][] = [];
      for (const propName in props) {
        const propValue = props[propName];
        if (propValue instanceof AnimatedEvent && (propValue as { __isNative?: boolean }).__isNative) {
          (propValue as unknown as (typeof events)[number][1]).__attach(target, propName);
          events.push([propName, propValue as unknown as (typeof events)[number][1]]);
        }
      }
      return () => {
        onUpdateRef.current = null;
        for (const [propName, propValue] of events) propValue.__detach(target, propName);
      };
    },
    [props, node],
  );
  const callbackRef = useRefEffect(refEffect);
  // After React has rendered the view, the element shows what it rendered: React writes only what changed since its
  // own last render, so a value written here in between (a room half closed) would otherwise stay, e.g. when the view
  // swaps its animated style for a plain one that equals what React rendered last
  useLayoutEffect(() => {
    if (!written.current) return;
    apply(written.current, currentStyle(node));
    written.current = null;
  });
  return [{ ...node.__getValue(), collapsable: false }, callbackRef];
}

function useAnimatedPropsLifecycle(node: Node) {
  const prevNodeRef = useRef<Node | null>(null);
  const isUnmountingRef = useRef(false);
  useEffect(() => {
    NativeAnimatedHelper.API.flushQueue();
  });
  useLayoutEffect(() => {
    isUnmountingRef.current = false;
    return () => {
      isUnmountingRef.current = true;
    };
  }, []);
  useLayoutEffect(() => {
    node.__attach();
    if (prevNodeRef.current != null) {
      const prevNode = prevNodeRef.current;
      prevNode.__restoreDefaultValues();
      prevNode.__detach();
      prevNodeRef.current = null;
    }
    return () => {
      if (isUnmountingRef.current) node.__detach();
      else prevNodeRef.current = node;
    };
  }, [node]);
}

function getEventTarget(instance: unknown) {
  const scrollable = instance as { getScrollableNode?: () => unknown } | null;
  return typeof scrollable?.getScrollableNode === 'function' ? scrollable.getScrollableNode() : instance;
}

function createAnimatedComponent<P extends object>(Component: ComponentType<P>) {
  const AnimatedComponent = forwardRef<unknown, P>(function AnimatedComponent(props, forwardedRef) {
    const [reducedProps, callbackRef] = useAnimatedProps(props as Props);
    const ref = useMergeRefs(callbackRef, forwardedRef);
    const { passthroughAnimatedPropExplicitValues, style, ...rest } = reducedProps as Props & {
      passthroughAnimatedPropExplicitValues?: Props | null;
    };
    const { style: passthroughStyle, ...passthroughProps } = passthroughAnimatedPropExplicitValues ?? {};
    return createElement(Component as ComponentType<Props>, { ...rest, ...passthroughProps, style: [style, passthroughStyle], ref });
  });
  AnimatedComponent.displayName = `Animated(${Component.displayName ?? Component.name ?? 'Component'})`;
  return AnimatedComponent;
}

/** React Native's Animated, with views that write their frames to the element (see the top of this file). */
export const Animated = {
  ...NativeAnimated,
  View: createAnimatedComponent(View),
  Text: createAnimatedComponent(Text),
  Image: createAnimatedComponent(Image),
  ScrollView: createAnimatedComponent(ScrollView),
  createAnimatedComponent,
} as unknown as typeof NativeAnimated;
