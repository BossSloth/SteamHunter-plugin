export interface Scrollport {
  readonly element: Element;
  readonly scrollEvents: Document | Element;
  readonly view: Window & typeof globalThis;
}

export function findScrollport(panel: HTMLElement): Scrollport | undefined {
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

function getScrollInset(value: string, viewportSize: number): number {
  const size = Number.parseFloat(value);
  if (!Number.isFinite(size)) return 0;

  return value.endsWith('%') ? (size / 100) * viewportSize : size;
}

export function scrollAchievementWithPreview(target?: HTMLElement): boolean {
  const next = target?.nextElementSibling;
  if (target === undefined || next === null || next === undefined) return false;
  const panel = target.closest<HTMLElement>('.achievement-group-layout');
  if (panel === null || target.closest('.GamepadMode') === null) return false;
  const port = findScrollport(panel);
  if (port === undefined) return false;
  const { element, scrollEvents, view } = port;
  const height = element.clientHeight;
  const viewportTop = scrollEvents === element ? element.getBoundingClientRect().top + element.clientTop : 0;
  const { scrollPaddingTop, scrollPaddingBottom } = view.getComputedStyle(element);
  const top = viewportTop + getScrollInset(scrollPaddingTop, height);
  const bottom = viewportTop + height - getScrollInset(scrollPaddingBottom, height);
  const delta = next.getBoundingClientRect().bottom - bottom;
  if (delta <= 0 || target.getBoundingClientRect().top - delta < top) return false;
  const behavior = view.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  element.scrollTo({ top: element.scrollTop + delta, behavior });

  return true;
}

export interface AchievementScrollPosition {
  top: number;
}

export function connectAchievementScrollRestoration(
  panel: HTMLElement,
  position: AchievementScrollPosition,
): (() => void) | undefined {
  const view = panel.ownerDocument.defaultView;
  if (view === null) return undefined;

  function connect(): (() => void) | undefined {
    if (panel.getClientRects().length === 0) return undefined;
    const port = findScrollport(panel);
    if (port === undefined || port.element.clientHeight === 0) return undefined;

    const { element, scrollEvents } = port;
    if (element.scrollTop !== position.top) element.scrollTo({ top: position.top, behavior: 'instant' });

    function rememberPosition(): void {
      if (panel.getClientRects().length > 0 && element.clientHeight > 0) position.top = element.scrollTop;
    }

    scrollEvents.addEventListener('scroll', rememberPosition, { passive: true });

    return (): void => {
      scrollEvents.removeEventListener('scroll', rememberPosition);
    };
  }

  let disconnect = connect();
  if (disconnect !== undefined) return disconnect;

  // Steam can mount the panel before the overlay gives it a layout.
  const observer = new view.ResizeObserver(() => {
    disconnect = connect();
    if (disconnect !== undefined) observer.disconnect();
  });
  observer.observe(panel);

  return (): void => {
    observer.disconnect();
    disconnect?.();
  };
}
