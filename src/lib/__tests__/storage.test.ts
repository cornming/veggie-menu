import { beforeEach, describe, expect, it } from 'vitest';
import { loadSavedNickname, saveNickname } from '../storage';

describe('storage nickname helper', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('saves and loads trimmed nickname, ignoring blank values', () => {
    expect(loadSavedNickname()).toBe('');

    saveNickname('   ');
    expect(loadSavedNickname()).toBe('');

    saveNickname('  阿綠小廚  ');
    expect(loadSavedNickname()).toBe('阿綠小廚');
  });
});
