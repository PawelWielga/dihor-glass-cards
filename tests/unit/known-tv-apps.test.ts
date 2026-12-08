import { describe, expect, it } from 'vitest';
import { findKnownTvApp } from '../../src/cards/tv-remote/known-tv-apps';

describe('known TV apps', () => {
  it('maps Android TV package IDs to a name and icon', () => {
    expect(findKnownTvApp('com.google.android.youtube.tv')).toEqual({ name: 'YouTube', icon: 'mdi:youtube' });
    expect(findKnownTvApp(' COM.NETFLIX.NINJA ')).toEqual({ name: 'Netflix', icon: 'mdi:netflix' });
  });

  it('matches friendly app names case-insensitively', () => {
    expect(findKnownTvApp('youtube')?.icon).toBe('mdi:youtube');
  });

  it('returns undefined for unknown or empty values', () => {
    expect(findKnownTvApp('com.test.app')).toBeUndefined();
    expect(findKnownTvApp('Home')).toBeUndefined();
    expect(findKnownTvApp(undefined)).toBeUndefined();
  });
});
