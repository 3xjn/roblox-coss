import type * as React from '@rbxts/react';
import type { Components } from './RendererComponents';
export type { Components, ButtonProps as RendererButtonProps, ToggleProps as RendererToggleProps, InputProps as RendererInputProps, BadgeProps as RendererBadgeProps } from './RendererComponents';
export declare function buttonClasses(variant?: string, size?: string): string;
export declare function createRendererComponents(react: typeof React, options?: { readonly flushSync?: (callback: () => void) => void; readonly mergeClasses?: (base: string, extra: string) => string }): Components;
export declare function createComponents(react: unknown, options?: { readonly flushSync?: (callback: () => void) => void }): unknown;
