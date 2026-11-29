/* eslint-disable @typescript-eslint/strict-boolean-expressions */
/* eslint-disable @typescript-eslint/no-unsafe-function-type */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { findModuleByExport, findModuleExport } from '@steambrew/client';
import { CSSProperties, FC, PropsWithChildren, ReactNode, Ref } from 'react';

export interface SteamTooltipProps extends PropsWithChildren {
  bDisabled?: boolean;
  direction?: 'top' | 'bottom' | 'left' | 'right'; // Default: 'right'
  nDelayShowMS?: number;
  ref?: Ref<HTMLDivElement>;
  strTooltipClassname?: string;
  style?: CSSProperties;
  toolTipContent: ReactNode;
}

// Steam's "Sort by recent activity" button uses the text tooltip in sp.js.
export const SteamTooltip = findModuleExport((e: unknown) => {
  if (typeof e !== 'function') return false;

  const source = e.toString();

  return source.includes('tooltipProps') && source.includes('tool-tip-source') && source.includes('toolTipContent');
}) as FC<SteamTooltipProps>;

interface ControllerFocusableProps extends PropsWithChildren, React.HTMLAttributes<HTMLDivElement> {
  onActivate?(e: unknown): void;
  onClick?(): void;
  onFocusWithin?(): void;
  onGamepadBlur?(): void;
  onGamepadFocus?(): void;

  noFocusRing?: boolean;
  onOKActionDescription?: string | null;
}

const focusableModule: object | undefined = findModuleByExport(
  (e) =>
    typeof e === 'function'
    && e.toString().includes('forwardRef') === true
    && e.toString().includes('virtualKeyboardProps') === true
    && e.toString().includes('refKeyboardHandle') === true,
);

const createFocusable = Object.values(focusableModule ?? {}).find(
  (e) =>
    typeof e === 'function'
    && e.toString().includes('forwardRef') === true
    && e.toString().includes('virtualKeyboardProps') === false,
) as ((tagName: 'div') => FC<ControllerFocusableProps>) | undefined;

export const ControllerFocusable =
  createFocusable?.('div') ?? ((async (props) => props.children) as FC<ControllerFocusableProps>);
