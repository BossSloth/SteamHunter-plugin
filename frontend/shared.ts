import { GetIntlSteamLocale } from 'steam-types/Runtime/Services';

export async function getBannerImage(appId: number): Promise<string> {
  // Steam has built-in caching for this, so we don't have to worry about making useless requests or needing to cache it ourselves
  await StoreItemCache.QueueAppRequest(appId, { include_assets: true });

  return (
    StoreItemCache.GetApp(appId)?.m_Assets?.m_strSmallCapsuleURL
    ?? `https://steamcdn-a.akamaihd.net/steam/apps/${appId}/capsule_184x69.jpg`
  );
}

export const SteamLocale = GetIntlSteamLocale();
export const numberFormatter = new Intl.NumberFormat(SteamLocale);
export const percentageFormatter = new Intl.NumberFormat(SteamLocale, {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export const dateFormatter = new Intl.DateTimeFormat(SteamLocale, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});
