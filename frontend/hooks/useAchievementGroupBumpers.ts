import { ActionDescriptionMap, GamepadButton, GamepadEvent } from '@steambrew/client';
import { FocusEvent, RefObject, useEffect, useState } from 'react';
import { EUIMode } from 'steam-types/Global/managers/PopupManager';
import { AchievementGroupNavigation } from './useAchievementGroupNavigation';

interface GroupBumperActions {
  onBlurCapture(event: FocusEvent<HTMLDivElement>): void;
  onButtonDown(event: GamepadEvent): void;
  onFocusCapture(event: FocusEvent<HTMLDivElement>): void;
  onGamepadBlur(): void;
  onGamepadFocus(event: GamepadEvent): void;
  readonly actionDescriptionMap?: ActionDescriptionMap;
}

const openGroupDropdown = '.achievements-header [role="combobox"][aria-expanded="true"]';

function useGamepadUi(panelRef: RefObject<HTMLElement | null>): boolean {
  const [isGamepadUi, setIsGamepadUi] = useState(false);

  useEffect(() => {
    const ownerWindow: Partial<Window> | null | undefined = panelRef.current?.ownerDocument.defaultView;
    const ui = ownerWindow?.SteamClient?.UI ?? SteamClient.UI;
    let hasChanged = false;
    const subscription = ui.RegisterForUIModeChanged((mode) => {
      hasChanged = true;
      setIsGamepadUi(mode === EUIMode.GamePad);
    });
    ui.GetUIMode()
      .then((mode) => {
        if (!hasChanged) setIsGamepadUi(mode === EUIMode.GamePad);
      })
      .catch((error: unknown) => {
        console.warn('Failed to read Steam UI mode for group shortcuts:', error);
      });

    return (): void => {
      hasChanged = true;
      subscription.unregister();
    };
  }, [panelRef]);

  return isGamepadUi;
}

function isEditingText(panel: HTMLElement | null, target: EventTarget | null): boolean {
  const view = panel?.ownerDocument.defaultView ?? undefined;

  return (
    view !== undefined
    && target instanceof view.Element
    && target.closest(
      'input:not([type="checkbox"], [type="radio"], [type="button"]), textarea, [contenteditable="true"]',
    ) !== null
  );
}

function useOpenGroupDropdown(panelRef: RefObject<HTMLElement | null>, enabled: boolean): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const panel = panelRef.current;
    if (panel === null) return undefined;
    const header = panel.querySelector('.achievements-header');
    const view = panel.ownerDocument.defaultView;
    if (header === null || view === null) return undefined;
    const observer = new view.MutationObserver(() => {
      setOpen(panel.querySelector(openGroupDropdown) !== null);
    });
    observer.observe(header, { attributeFilter: ['aria-expanded'], subtree: true });

    return (): void => {
      observer.disconnect();
    };
  }, [panelRef, enabled]);

  return enabled && open;
}

export function useAchievementGroupBumpers(
  navigation: AchievementGroupNavigation,
  keys: readonly string[],
  modalOpen: boolean,
): GroupBumperActions {
  const { cancelPending, currentKey, panelRef, jumpBy } = navigation;
  const enabled = useGamepadUi(panelRef) && keys.length > 1 && !modalOpen;
  const [editingText, setEditingText] = useState(false);
  const dropdownOpen = useOpenGroupDropdown(panelRef, enabled);
  const currentIndex = currentKey === undefined ? 0 : Math.max(0, keys.indexOf(currentKey));
  const actionDescriptionMap: ActionDescriptionMap | undefined =
    enabled && !editingText && !dropdownOpen
      ? {
          [GamepadButton.BUMPER_LEFT]: currentIndex > 0 ? 'Previous group' : undefined,
          [GamepadButton.BUMPER_RIGHT]: currentIndex < keys.length - 1 ? 'Next group' : undefined,
        }
      : undefined;

  function onButtonDown(event: GamepadEvent): void {
    const button = event.detail.button as GamepadButton;
    if (button >= GamepadButton.DIR_UP && button <= GamepadButton.DIR_RIGHT) cancelPending();
    if (!enabled || (button !== GamepadButton.BUMPER_LEFT && button !== GamepadButton.BUMPER_RIGHT)) return;
    const panel = panelRef.current;
    if (panel === null || isEditingText(panel, event.target) || panel.querySelector(openGroupDropdown) !== null) return;

    event.stopPropagation();
    event.preventDefault();
    if (event.detail.is_repeat !== true) jumpBy(button === GamepadButton.BUMPER_LEFT ? -1 : 1, button);
  }

  function updateTextFocus(event: { readonly target: EventTarget | null }): void {
    setEditingText(isEditingText(panelRef.current, event.target));
  }

  return {
    actionDescriptionMap,
    onButtonDown,
    onBlurCapture(event): void {
      setEditingText(isEditingText(panelRef.current, event.relatedTarget));
    },
    onFocusCapture: updateTextFocus,
    onGamepadBlur(): void {
      setEditingText(false);
    },
    onGamepadFocus: updateTextFocus,
  };
}
