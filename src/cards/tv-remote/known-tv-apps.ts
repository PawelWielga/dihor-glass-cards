export interface KnownTvApp {
  name: string;
  icon: string;
}

// Built-in fallback for common Android TV / Google TV package IDs.
// User config (app_icons, app_image_urls, ...) always takes precedence.
const KNOWN_TV_APPS: Record<string, KnownTvApp> = {
  'com.google.android.youtube.tv': { name: 'YouTube', icon: 'mdi:youtube' },
  'com.google.android.youtube.tvkids': { name: 'YouTube Kids', icon: 'mdi:youtube' },
  'com.google.android.youtube.tvmusic': { name: 'YouTube Music', icon: 'mdi:youtube' },
  'com.netflix.ninja': { name: 'Netflix', icon: 'mdi:netflix' },
  'com.spotify.tv.android': { name: 'Spotify', icon: 'mdi:spotify' },
  'com.plexapp.android': { name: 'Plex', icon: 'mdi:plex' },
  'org.xbmc.kodi': { name: 'Kodi', icon: 'mdi:kodi' },
  'tv.twitch.android.app': { name: 'Twitch', icon: 'mdi:twitch' },
  'com.disney.disneyplus': { name: 'Disney+', icon: 'mdi:movie-open' },
  'com.amazon.amazonvideo.livingroom': { name: 'Prime Video', icon: 'mdi:movie-open' },
  'com.wbd.stream': { name: 'Max', icon: 'mdi:movie-open' },
  'com.android.vending': { name: 'Google Play', icon: 'mdi:google-play' },
  'com.google.android.tvlauncher': { name: 'Home', icon: 'mdi:home' },
  'com.google.android.apps.tv.launcherx': { name: 'Home', icon: 'mdi:home' },
};

export function findKnownTvApp(value: string | undefined): KnownTvApp | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  const byPackage = KNOWN_TV_APPS[normalized];
  if (byPackage) return byPackage;
  return Object.values(KNOWN_TV_APPS).find((app) => app.name.toLowerCase() === normalized && app.name !== 'Home');
}
