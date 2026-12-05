export type SwipeAction = 'complete' | 'archive' | null;

/** スワイプ量(px)からアクションを決める。右=完了、左=アーカイブ。 */
export const SWIPE_THRESHOLD = 96;

export function decideSwipe(offsetX: number, threshold: number = SWIPE_THRESHOLD): SwipeAction {
  if (offsetX >= threshold) return 'complete';
  if (offsetX <= -threshold) return 'archive';
  return null;
}
