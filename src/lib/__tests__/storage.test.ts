import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getLocalTodayIso,
  loadSavedNickname,
  loadShoppingChecked,
  loadShoppingPrices,
  removeShoppingDataForMenu,
  saveNickname,
  saveShoppingChecked,
  saveShoppingPrices,
} from '../storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('storage nickname helper', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves and loads trimmed nickname, ignoring blank values', () => {
    expect(loadSavedNickname()).toBe('');

    saveNickname('   ');
    expect(loadSavedNickname()).toBe('');

    saveNickname('  阿綠小廚  ');
    expect(loadSavedNickname()).toBe('阿綠小廚');
  });

  it('formats local today date as YYYY-MM-DD without UTC shift', () => {
    const sample = new Date(2026, 11, 1, 0, 30, 0);
    expect(getLocalTodayIso(sample)).toBe('2026-12-01');
  });

  it('removes shopping checked and price entries for deleted menus only', () => {
    saveShoppingChecked('menu-1', { 'w1:高麗菜': true });
    saveShoppingChecked('menu-2', { 'w1:板豆腐': true });
    saveShoppingPrices('menu-1', { 'w1:高麗菜': '60' });
    saveShoppingPrices('menu-2', { 'w1:板豆腐': '35' });

    removeShoppingDataForMenu('menu-1');

    expect(loadShoppingChecked('menu-1')).toEqual({});
    expect(loadShoppingPrices('menu-1')).toEqual({});
    expect(loadShoppingChecked('menu-2')).toEqual({ 'w1:板豆腐': true });
    expect(loadShoppingPrices('menu-2')).toEqual({ 'w1:板豆腐': '35' });
  });
});
