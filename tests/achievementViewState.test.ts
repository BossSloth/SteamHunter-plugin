import { expect, test } from 'bun:test';
import { getAchievementView } from '../frontend/achievementViewState';
import { GroupBy, SortBy } from '../frontend/components/types';

test('reopening a game keeps the working view rather than reapplying saved defaults', () => {
  const defaults = { groupBy: GroupBy.DLC, reverse: false, showUnlocked: true, sortBy: SortBy.Steam };
  const initial = getAchievementView('reopened-game', defaults).getState();
  initial.setViewSettings({ groupBy: GroupBy.Nothing, reverse: true, showUnlocked: false, sortBy: SortBy.Name });
  initial.setSearchQuery('missable');
  initial.setExpansionOverrides((previous) => new Map(previous).set('base-group', false));
  initial.scrollPosition.top = 450;

  const reopened = getAchievementView('reopened-game', defaults).getState();
  expect(reopened).toMatchObject({
    groupBy: GroupBy.Nothing,
    reverse: true,
    showUnlocked: false,
    sortBy: SortBy.Name,
    searchQuery: 'missable',
    scrollPosition: { top: 450 },
  });
  expect(reopened.expansionOverrides.get('base-group')).toBe(false);
});

test('first visit to a different game starts from saved defaults with no working state', () => {
  const previous = getAchievementView('previous-game', null).getState();
  previous.setViewSettings({ sortBy: SortBy.Date });
  previous.setSearchQuery('hidden');
  previous.scrollPosition.top = 750;

  const defaults = { groupBy: GroupBy.Unlocked, reverse: true, showUnlocked: false, sortBy: SortBy.Steam };
  const next = getAchievementView('new-game', defaults).getState();
  expect(next).toMatchObject({ ...defaults, searchQuery: '', scrollPosition: { top: 0 } });
  expect(next.expansionOverrides.size).toBe(0);
});
