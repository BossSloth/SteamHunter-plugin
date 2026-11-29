import React, { JSX, PropsWithChildren, useEffect, useImperativeHandle, useRef } from 'react';
import { SteamTooltip } from '../SteamComponents';

export interface TooltipProps extends PropsWithChildren {
  readonly showTooltipOnControllerFocus?: boolean;
  readonly toolTipContent: React.ReactNode;
  readonly variant?: 'text' | 'card';
}

export interface TooltipRef {
  hide(): void;
  show(): void;
}

export function Tooltip({
  ref,
  toolTipContent,
  showTooltipOnControllerFocus = true,
  variant = 'text',
  children,
}: TooltipProps & { ref?: React.Ref<TooltipRef> }): JSX.Element {
  const isCard = variant === 'card';
  const containerRef = useRef<HTMLDivElement>(null);

  const showEventRef = useRef(new MouseEvent('mouseover', { bubbles: true }));
  const hideEventRef = useRef(new MouseEvent('mouseout', { bubbles: true }));

  useImperativeHandle(ref, () => ({
    show(): void {
      containerRef.current?.dispatchEvent(showEventRef.current);
    },
    hide(): void {
      containerRef.current?.dispatchEvent(hideEventRef.current);
    },
  }));

  useEffect(() => {
    if (!showTooltipOnControllerFocus) return undefined;

    const element = containerRef.current;
    if (element === null) return undefined;

    function handleFocus(): void {
      element?.dispatchEvent(showEventRef.current);
    }

    function handleBlur(): void {
      element?.dispatchEvent(hideEventRef.current);
    }

    element.addEventListener('vgp_onfocus', handleFocus);
    element.addEventListener('vgp_onblur', handleBlur);

    return (): void => {
      element.removeEventListener('vgp_onfocus', handleFocus);
      element.removeEventListener('vgp_onblur', handleBlur);
    };
  }, [showTooltipOnControllerFocus]);

  return (
    <SteamTooltip
      ref={containerRef}
      style={showTooltipOnControllerFocus ? undefined : { display: 'inline-flex' }}
      toolTipContent={toolTipContent}
      direction={isCard ? 'bottom' : 'top'}
      nDelayShowMS={isCard ? 300 : 100}
      strTooltipClassname={isCard ? 'steam-hunters-tooltip steam-hunters-tooltip-card' : 'steam-hunters-tooltip'}
    >
      {children}
    </SteamTooltip>
  );
}

Tooltip.displayName = 'Tooltip';
