import { describe, expect, it } from 'vitest';
import { decideSwipe, SWIPE_THRESHOLD } from '../../src/lib/swipe';

describe('decideSwipe', () => {
  it('右スワイプ（閾値以上）で complete', () => {
    expect(decideSwipe(SWIPE_THRESHOLD)).toBe('complete');
    expect(decideSwipe(200)).toBe('complete');
  });

  it('左スワイプ（閾値以下）で archive', () => {
    expect(decideSwipe(-SWIPE_THRESHOLD)).toBe('archive');
    expect(decideSwipe(-200)).toBe('archive');
  });

  it('閾値未満は null（何もしない）', () => {
    expect(decideSwipe(0)).toBeNull();
    expect(decideSwipe(SWIPE_THRESHOLD - 1)).toBeNull();
    expect(decideSwipe(-SWIPE_THRESHOLD + 1)).toBeNull();
  });
});
