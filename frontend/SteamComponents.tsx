/* eslint-disable @typescript-eslint/strict-boolean-expressions */
/* eslint-disable @typescript-eslint/no-unsafe-function-type */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { FooterLegendProps, GamepadButton, findModuleByExport, findModuleExport } from '@steambrew/client';
import { CSSProperties, FC, HTMLAttributes, PropsWithChildren, ReactNode, Ref } from 'react';

export interface SteamTooltipProps extends PropsWithChildren {
  bDisabled?: boolean;
  bPortalToBody?: boolean;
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

export interface ControllerNavHandle {
  TakeFocus(button: GamepadButton): boolean;
}

interface ControllerFocusableProps extends PropsWithChildren, React.HTMLAttributes<HTMLDivElement>, FooterLegendProps {
  fnScrollIntoViewHandler?(): boolean;
  onActivate?(e: unknown): void;
  onClick?(): void;
  onFocusWithin?(): void;

  childFocusDisabled?: boolean;
  'flow-children'?: 'column' | 'geometric';
  focusable?: boolean;
  navRef?: Ref<ControllerNavHandle>;
  noFocusRing?: boolean;
  ref?: Ref<HTMLDivElement>;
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

export const SteamLink =
  (findModuleExport(
    (value: unknown) =>
      typeof value === 'function' && value.toString().includes('Link: pass either openInNewWindow or target, not both'),
  ) as FC<React.AnchorHTMLAttributes<HTMLAnchorElement>> | undefined) ?? 'a';

export interface SteamIconCss extends CSSProperties {
  '--icon-size'?: string | number;
}

export interface SteamAchievementIconProps extends HTMLAttributes<HTMLDivElement> {
  alt?: string;
  glow?: boolean;
  hideNativeTooltip?: boolean;
  imgURL?: string;
  pauseAnimation?: boolean;
  size?: number | 'fill';
  style?: SteamIconCss;
}

export const SteamAchievementIcon = findModuleExport((value: unknown) => {
  if (typeof value !== 'function') return false;

  const source = value.toString();

  return (
    source.includes('hideNativeTooltip')
    && source.includes('.RareAchievementIconGlowContainerRoot')
    && source.includes('.RareAchievementNoAnimation')
  );
}) as FC<SteamAchievementIconProps>;

interface SteamAchievementProgressBarProps {
  className?: string;
  dlc?: boolean;
  percent: number;
  small?: boolean;
}

export const SteamAchievementProgressBar = findModuleExport((value: unknown) => {
  if (typeof value !== 'function') return false;

  const source = value.toString();

  return source.includes('.AchievementProgressBar') && source.includes('nPercent') && source.includes('dlc');
}) as FC<SteamAchievementProgressBarProps>;
