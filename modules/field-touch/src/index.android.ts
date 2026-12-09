import { requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { ViewProps } from 'react-native';

/** Hands a drag that starts on a text field to the page (see FieldTouchView.kt). */
export const FieldTouch: ComponentType<ViewProps> = requireNativeView('FieldTouch');
