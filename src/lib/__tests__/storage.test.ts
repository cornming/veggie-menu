import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSavedNickname, saveNickname } from '../storage';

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
});
