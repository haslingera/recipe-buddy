// react-native-web's own modules that animated.web.ts builds on; plain JavaScript without types.
declare module 'react-native-web/dist/vendor/react-native/Animated/AnimatedEvent' {
  export const AnimatedEvent: new (...args: never[]) => object;
}
declare module 'react-native-web/dist/vendor/react-native/Animated/NativeAnimatedHelper' {
  const NativeAnimatedHelper: { API: { flushQueue(): void } };
  export default NativeAnimatedHelper;
}
declare module 'react-native-web/dist/vendor/react-native/Animated/nodes/AnimatedProps' {
  const AnimatedProps: new (props: object, callback: () => void) => {
    __attach(): void;
    __detach(): void;
    __restoreDefaultValues(): void;
    __getValue(): Record<string, unknown>;
    __getAnimatedValue(): Record<string, unknown>;
    setNativeView(instance: unknown): void;
  };
  export default AnimatedProps;
}
declare module 'react-native-web/dist/vendor/react-native/Utilities/useMergeRefs' {
  export default function useMergeRefs<T>(...refs: (import('react').Ref<T> | ((instance: T) => void) | null | undefined)[]): (instance: T) => void;
}
declare module 'react-native-web/dist/vendor/react-native/Utilities/useRefEffect' {
  export default function useRefEffect<T>(effect: (instance: T) => (() => void) | void): (instance: T) => void;
}
