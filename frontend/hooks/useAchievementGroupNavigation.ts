import { GamepadButton } from '@steambrew/client';
import { RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface AchievementGroupTarget {
  takeFocus(button: GamepadButton): void;
  readonly element: HTMLElement;
}

interface Scrollport {
  readonly element: Element;
  readonly scrollEvents: Document | Element;
  readonly view: Window & typeof globalThis;
}

interface Destination {
  readonly key: string;
  readonly top: number;
}

const positionTolerance = 1;
const jumpTimeout = 1500;
const groupJumpOffsetPx = 40;

function findScrollport(panel: HTMLElement): Scrollport | undefined {
  const document = panel.ownerDocument;
  const view = document.defaultView;
  if (view === null) return undefined;

  for (let element = panel.parentElement; element !== null; element = element.parentElement) {
    if (element === document.scrollingElement) break;
    if (['auto', 'scroll', 'overlay'].includes(view.getComputedStyle(element).overflowY)) {
      return { element, scrollEvents: element, view };
    }
  }

  const element = document.scrollingElement;
  if (element === null || element.scrollHeight <= element.clientHeight) return undefined;
  if (['hidden', 'clip'].includes(view.getComputedStyle(element).overflowY)) return undefined;

  return { element, scrollEvents: document, view };
}

function getAlignmentInset({ element, view }: Scrollport): number {
  const padding = view.getComputedStyle(element).scrollPaddingTop;
  const value = Number.parseFloat(padding);
  if (!Number.isFinite(value)) return 0;

  return padding.endsWith('%') ? (value / 100) * element.clientHeight : value;
}

function getAlignmentLine(port: Scrollport): number {
  const { element, scrollEvents } = port;
  const viewportTop = scrollEvents === element ? element.getBoundingClientRect().top + element.clientTop : 0;

  return viewportTop + Math.max(groupJumpOffsetPx, getAlignmentInset(port));
}

function getMaxScroll({ element }: Scrollport): number {
  return Math.max(0, element.scrollHeight - element.clientHeight);
}

function getDestination(port: Scrollport, target: AchievementGroupTarget, key: string): Destination {
  const top = port.element.scrollTop + target.element.getBoundingClientRect().top - getAlignmentLine(port);

  return { key, top: Math.min(getMaxScroll(port), Math.max(0, top)) };
}

function getVisibleGroup(
  port: Scrollport,
  keys: readonly string[],
  targets: ReadonlyMap<string, AchievementGroupTarget>,
): string | undefined {
  const max = getMaxScroll(port);
  if (max > positionTolerance && port.element.scrollTop >= max - positionTolerance) return keys.at(-1);

  const line = getAlignmentLine(port) + positionTolerance;
  let key = keys[0];
  for (const candidate of keys) {
    const target = targets.get(candidate);
    if (target === undefined) continue;
    if (target.element.getBoundingClientRect().top > line) break;
    key = candidate;
  }

  return key;
}

function isAtDestination(port: Scrollport, destination: Destination): boolean {
  return Math.abs(port.element.scrollTop - destination.top) <= positionTolerance;
}

function getEventElement(event: Event, view: Scrollport['view']): Element | undefined {
  return event.target instanceof view.Element ? event.target : undefined;
}

interface ScrollNavigation {
  cancelPending(): void;
  dispose(): void;
  jumpBy(delta: -1 | 1, button: GamepadButton): void;
  jumpTo(key: string, button?: GamepadButton): void;
}

export interface AchievementGroupNavigation extends Omit<ScrollNavigation, 'dispose'> {
  registerTarget(key: string, target: AchievementGroupTarget | null): void;
  readonly currentKey?: string;
  readonly listRef: RefObject<HTMLDivElement | null>;
  readonly panelRef: RefObject<HTMLDivElement | null>;
}

// The native scrollport owns motion; the pending key makes rapid jumps independent of intermediate scroll positions.
// oxlint-disable-next-line max-lines-per-function
function connectNavigation(
  panel: HTMLElement,
  list: HTMLElement,
  port: Scrollport,
  keys: readonly string[],
  targets: ReadonlyMap<string, AchievementGroupTarget>,
  onCurrentChange: (key: string | undefined) => void,
): ScrollNavigation {
  const { element, scrollEvents, view } = port;
  let pending: Destination | undefined;
  let explicit: Destination | undefined;
  let frame: number | undefined;
  let finishTimer: number | undefined;
  let transferringFocus = false;

  function clearPending(): void {
    pending = undefined;
    view.clearTimeout(finishTimer);
  }

  function finishJump(destination: Destination): void {
    if (pending !== destination) return;
    clearPending();
    const target = targets.get(destination.key);
    if (target === undefined || !isAtDestination(port, destination)) {
      updateCurrent();

      return;
    }

    // A preceding group can change height while the browser is animating.
    explicit = getDestination(port, target, destination.key);
    if (!isAtDestination(port, explicit)) element.scrollTo({ top: explicit.top, behavior: 'instant' });
    onCurrentChange(explicit.key);
  }

  function updateCurrent(): void {
    if (pending !== undefined && isAtDestination(port, pending)) {
      finishJump(pending);

      return;
    }

    if (explicit !== undefined && isAtDestination(port, explicit)) return;
    explicit = undefined;
    onCurrentChange(getVisibleGroup(port, keys, targets));
  }

  function scheduleUpdate(): void {
    frame ??= view.requestAnimationFrame(() => {
      frame = undefined;
      updateCurrent();
    });
  }

  function cancelPending(): void {
    if (pending === undefined) return;
    clearPending();
    element.scrollTo({ top: element.scrollTop, behavior: 'instant' });
    scheduleUpdate();
  }

  function jumpTo(key: string, button?: GamepadButton): void {
    const target = targets.get(key);
    if (target === undefined) return;

    if (button !== undefined) {
      transferringFocus = true;
      try {
        target.takeFocus(button);
      } finally {
        transferringFocus = false;
      }
    }

    clearPending();
    explicit = undefined;
    const destination = getDestination(port, target, key);
    pending = destination;
    const instant = isAtDestination(port, destination) || view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollTo({ top: destination.top, behavior: instant ? 'instant' : 'smooth' });
    if (instant) {
      finishJump(destination);
    } else {
      finishTimer = view.setTimeout(() => {
        finishJump(destination);
      }, jumpTimeout);
    }
  }

  function updateLayout(): void {
    const inset = getAlignmentInset(port);
    const paddingTop = scrollEvents === element ? view.getComputedStyle(element).paddingTop : '0px';
    panel.style.setProperty('--sh-scrollport-inset', `${inset}px`);
    panel.style.setProperty('--sh-scrollport-height', `${element.clientHeight}px`);
    panel.style.setProperty('--sh-scrollport-padding-top', paddingTop);
    if (explicit !== undefined) {
      const target = targets.get(explicit.key);
      if (
        target === undefined
        || Math.abs(getDestination(port, target, explicit.key).top - explicit.top) > positionTolerance
      ) {
        explicit = undefined;
      }
    }

    scheduleUpdate();
  }

  function onPointerScroll(event: Event): void {
    const marker = getEventElement(event, view)?.closest('.achievement-group-rail') ?? undefined;
    if (marker === undefined) cancelPending();
  }

  function onScrollKey(event: Event): void {
    if (
      event instanceof view.KeyboardEvent
      && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)
    ) {
      cancelPending();
    }
  }

  function onFocusChange(): void {
    if (!transferringFocus) cancelPending();
  }

  const observer = new view.ResizeObserver(updateLayout);
  observer.observe(element);
  observer.observe(list);
  updateLayout();
  updateCurrent();
  scrollEvents.addEventListener('scroll', scheduleUpdate, { passive: true });
  scrollEvents.addEventListener('scrollend', scheduleUpdate);
  scrollEvents.addEventListener('pointerdown', onPointerScroll, { passive: true });
  scrollEvents.addEventListener('wheel', onPointerScroll, { passive: true });
  scrollEvents.addEventListener('keydown', onScrollKey);
  panel.addEventListener('focusin', onFocusChange);
  panel.addEventListener('vgp_onfocus', onFocusChange);

  return {
    cancelPending,
    jumpTo,
    jumpBy(delta, button): void {
      const selected = explicit !== undefined && isAtDestination(port, explicit) ? explicit.key : undefined;
      const origin = pending?.key ?? selected ?? getVisibleGroup(port, keys, targets);
      const index = origin === undefined ? -1 : keys.indexOf(origin);
      const next = keys[index + delta];
      if (index >= 0 && next !== undefined) jumpTo(next, button);
    },
    dispose(): void {
      cancelPending();
      if (frame !== undefined) view.cancelAnimationFrame(frame);
      observer.disconnect();
      scrollEvents.removeEventListener('scroll', scheduleUpdate);
      scrollEvents.removeEventListener('scrollend', scheduleUpdate);
      scrollEvents.removeEventListener('pointerdown', onPointerScroll);
      scrollEvents.removeEventListener('wheel', onPointerScroll);
      scrollEvents.removeEventListener('keydown', onScrollKey);
      panel.removeEventListener('focusin', onFocusChange);
      panel.removeEventListener('vgp_onfocus', onFocusChange);
    },
  };
}

export function useAchievementGroupNavigation(keys: readonly string[], paused: boolean): AchievementGroupNavigation {
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const targetsRef = useRef(new Map<string, AchievementGroupTarget>());
  const connectionRef = useRef<ScrollNavigation>(null);
  const [currentKey, setCurrentKey] = useState<string>();

  useLayoutEffect(() => {
    if (paused || keys.length < 2) return undefined;
    const panel = panelRef.current;
    const list = listRef.current;
    if (panel === null || list === null) return undefined;

    const port = findScrollport(panel);
    if (port === undefined) return undefined;

    const connection = connectNavigation(panel, list, port, keys, targetsRef.current, setCurrentKey);
    connectionRef.current = connection;

    return (): void => {
      connection.dispose();
      connectionRef.current = null;
    };
  }, [keys, paused]);

  const registerTarget = useCallback((key: string, target: AchievementGroupTarget | null) => {
    if (target === null) targetsRef.current.delete(key);
    else targetsRef.current.set(key, target);
  }, []);

  function jumpTo(key: string, button?: GamepadButton): void {
    connectionRef.current?.jumpTo(key, button);
  }

  function jumpBy(delta: -1 | 1, button: GamepadButton): void {
    connectionRef.current?.jumpBy(delta, button);
  }

  function cancelPending(): void {
    connectionRef.current?.cancelPending();
  }

  return { cancelPending, currentKey, jumpBy, jumpTo, listRef, panelRef, registerTarget };
}
