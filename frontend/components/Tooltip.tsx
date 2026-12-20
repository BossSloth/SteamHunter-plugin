import React, { JSX, PropsWithChildren, useEffect, useImperativeHandle, useRef } from 'react';
import { SteamTooltip, SteamTooltipProps } from '../SteamComponents';

export interface TooltipProps extends PropsWithChildren {
  readonly delayMs?: number;
  readonly direction?: SteamTooltipProps['direction'];
  readonly portalToBody?: boolean;
  readonly showTooltipOnControllerFocus?: boolean;
  readonly showTooltipOnKeyboardFocus?: boolean;
  readonly toolTipContent: React.ReactNode;
  readonly variant?: 'text' | 'card';
}

export interface TooltipRef {
  hide(): void;
  show(): void;
}

function setTooltipVisible(element: HTMLDivElement | null, visible: boolean): void {
  if (element === null) return;
  const view = element.ownerDocument.defaultView;
  if (view === null) return;
  element.dispatchEvent(new view.MouseEvent(visible ? 'mouseover' : 'mouseout', { bubbles: true }));
}

export function Tooltip({
  delayMs,
  direction,
  portalToBody,
  ref,
  toolTipContent,
  showTooltipOnControllerFocus = true,
  showTooltipOnKeyboardFocus = false,
  variant = 'text',
  children,
}: TooltipProps & { ref?: React.Ref<TooltipRef> }): JSX.Element {
  const isCard = variant === 'card';
  const containerRef = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    show(): void {
      setTooltipVisible(containerRef.current, true);
    },
    hide(): void {
      setTooltipVisible(containerRef.current, false);
    },
  }));

  useEffect(() => {
    const element = containerRef.current;
    if (element === null || (!showTooltipOnControllerFocus && !showTooltipOnKeyboardFocus)) return undefined;
    let shownForFocus = false;

    function handleFocus(): void {
      if (shownForFocus) return;
      shownForFocus = true;
      setTooltipVisible(element, true);
    }

    function handleBlur(): void {
      if (!shownForFocus) return;
      shownForFocus = false;
      setTooltipVisible(element, false);
    }

    function handleKeyboardFocus(): void {
      if (element?.matches(':has(:focus-visible)') === true) handleFocus();
    }

    if (showTooltipOnControllerFocus) {
      element.addEventListener('vgp_onfocus', handleFocus);
      element.addEventListener('vgp_onblur', handleBlur);
    }
    if (showTooltipOnKeyboardFocus) {
      element.addEventListener('focusin', handleKeyboardFocus);
      element.addEventListener('focusout', handleBlur);
    }

    return (): void => {
      element.removeEventListener('vgp_onfocus', handleFocus);
      element.removeEventListener('vgp_onblur', handleBlur);
      element.removeEventListener('focusin', handleKeyboardFocus);
      element.removeEventListener('focusout', handleBlur);
    };
  }, [showTooltipOnControllerFocus, showTooltipOnKeyboardFocus]);

  return (
    <SteamTooltip
      ref={containerRef}
      bPortalToBody={portalToBody}
      style={showTooltipOnControllerFocus ? undefined : { display: 'inline-flex' }}
      toolTipContent={toolTipContent}
      direction={direction ?? (isCard ? 'bottom' : 'top')}
      nDelayShowMS={delayMs ?? (isCard ? 300 : 100)}
      strTooltipClassname={isCard ? 'steam-hunters-tooltip steam-hunters-tooltip-card' : 'steam-hunters-tooltip'}
    >
      {children}
    </SteamTooltip>
  );
}

Tooltip.displayName = 'Tooltip';
