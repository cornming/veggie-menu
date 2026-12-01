import { describe, expect, it } from 'vitest';
import {
  deleteDishImage,
  deleteDishImages,
  loadDishImage,
  loadDishImages,
  saveDishImage,
} from '../dishImageStore';

describe('dishImageStore (fallback storage in jsdom)', () => {
  it('saves, loads, batch loads, and deletes dish illustration data URLs', async () => {
    await saveDishImage('dish-a', 'data:image/jpeg;base64,AAA');
    await saveDishImage('dish-b', 'data:image/jpeg;base64,BBB');

    expect(await loadDishImage('dish-a')).toBe('data:image/jpeg;base64,AAA');
    expect(await loadDishImage('missing-dish')).toBeNull();

    const batch = await loadDishImages(['dish-a', 'dish-b', 'missing-dish']);
    expect(batch).toEqual({
      'dish-a': 'data:image/jpeg;base64,AAA',
      'dish-b': 'data:image/jpeg;base64,BBB',
    });

    await deleteDishImage('dish-a');
    expect(await loadDishImage('dish-a')).toBeNull();

    await deleteDishImages(['dish-b']);
    expect(await loadDishImages(['dish-a', 'dish-b'])).toEqual({});
  });
});
