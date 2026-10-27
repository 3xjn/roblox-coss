import type * as React from '@rbxts/react';

export type ButtonVariant = 'default' | 'destructive' | 'destructive-outline' | 'ghost' | 'link' | 'outline' | 'secondary';
export type ButtonSize = 'default' | 'xs' | 'sm' | 'lg' | 'xl' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg' | 'icon-xl';
export type BadgeVariant = 'default' | 'destructive' | 'error' | 'info' | 'outline' | 'secondary' | 'success' | 'warning';
export type BadgeSize = 'default' | 'sm' | 'lg';
type Content = { readonly text: string; readonly children?: never } | { readonly text?: never; readonly children?: React.ReactNode };
type Styled = { readonly className?: string };

export type BadgeProps = Content & Styled & {
  readonly variant?: BadgeVariant;
  readonly size?: BadgeSize;
};

export type ButtonProps = Content & Styled & {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly disabled?: boolean;
  readonly onActivated?: (input: InputObject, clickCount: number) => void;
};

export type ToggleProps = Content & Styled & {
  readonly variant?: 'default' | 'outline';
  readonly size?: 'default' | 'sm' | 'lg';
  readonly pressed?: boolean;
  readonly defaultPressed?: boolean;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly onPressedChange?: (pressed: boolean, input: InputObject, clickCount: number) => void;
};

export interface InputProps extends Styled {
  readonly type?: 'text' | 'search';
  readonly value?: string;
  readonly defaultValue?: string;
  readonly placeholder?: string;
  readonly size?: 'default' | 'sm' | 'lg';
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly invalid?: boolean;
  readonly unstyled?: boolean;
  readonly onValueChange?: (value: string) => void;
  readonly onFocusLost?: (value: string, enterPressed: boolean, input: InputObject) => void;
}

export interface Components {
  readonly Badge: React.FunctionComponent<BadgeProps>;
  readonly Button: React.FunctionComponent<ButtonProps>;
  readonly Toggle: React.FunctionComponent<ToggleProps>;
  readonly Input: React.FunctionComponent<InputProps>;
  readonly Separator: React.FunctionComponent<Styled & { readonly orientation?: 'horizontal' | 'vertical' }>;
  readonly InputGroup: React.FunctionComponent<Styled & { readonly children?: React.ReactNode }>;
  readonly InputGroupInput: React.FunctionComponent<InputProps>;
  readonly InputGroupAddon: React.FunctionComponent<Styled & { readonly align?: 'inline-start' | 'inline-end' | 'block-start' | 'block-end'; readonly children?: React.ReactNode }>;
  readonly InputGroupText: React.FunctionComponent<Content & Styled>;
}

/** Uses the supplied React instance and the existing shared CSS host. */
export declare function create(react: typeof React, options?: {
  readonly flushSync?: (callback: () => void) => void;
  readonly mergeClasses?: (base: string, extra: string) => string;
}): Components;
