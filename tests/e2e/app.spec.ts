import { expect, test, type Page } from '@playwright/test';

async function addTask(page: Page, title: string) {
  const input = page.getByTestId('task-input');
  await input.fill(title);
  await input.press('Enter');
  const item = page.getByTestId('task-item').filter({ hasText: title });
  await expect(item).toBeVisible();
  return item;
}

async function swipe(page: Page, selector: ReturnType<Page['getByTestId']>, deltaX: number) {
  const box = await selector.boundingBox();
  if (!box) throw new Error('bounding box not found');
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(startX + (deltaX * i) / steps, startY);
    // WebKitではポインタ移動が速すぎるとドラッグとして処理されないため間隔を空ける
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(50);
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('起動時にスケルトンが出て、入力欄にフォーカスが当たる', async ({ page }) => {
  await page.goto('about:blank');
  await page.goto('/');
  await expect(page.getByTestId('skeleton-screen')).toBeVisible();
  await expect(page.getByTestId('task-input')).toBeVisible();
  await expect(page.getByTestId('task-input')).toBeFocused();
});

test('タスク追加→右スワイプで完了→左スワイプでアーカイブ', async ({ page }) => {
  await expect(page.getByTestId('task-input')).toBeVisible();

  const item = await addTask(page, '牛乳を買う');
  await expect(item).toHaveAttribute('data-status', 'todo');
  // AI推定（ヒューリスティクス）でカテゴリ「買い物」が付く
  await expect(item.getByText('買い物')).toBeVisible();

  // 右スワイプで完了
  await swipe(page, item, 180);
  await expect(item).toHaveAttribute('data-status', 'done');

  // もう1件追加して左スワイプでアーカイブ
  const item2 = await addTask(page, 'レポートを提出する');
  await swipe(page, item2, -180);
  await expect(page.getByTestId('task-item').filter({ hasText: 'レポートを提出する' })).toHaveCount(0);
  await expect(page.getByText('アーカイブしました')).toBeVisible();

  // アーカイブタブで見える
  await page.getByRole('button', { name: 'アーカイブ', exact: true }).last().click();
  await expect(page.getByTestId('task-item').filter({ hasText: 'レポートを提出する' })).toBeVisible();
});

test('ステータスボタンで進行中にできる', async ({ page }) => {
  await expect(page.getByTestId('task-input')).toBeVisible();
  const item = await addTask(page, '会議の資料を作る');
  await item.getByRole('button', { name: '進行中' }).click();
  await expect(item).toHaveAttribute('data-status', 'doing');
});

test('リロードしてもタスクが残る（ローカル保存）', async ({ page }) => {
  await expect(page.getByTestId('task-input')).toBeVisible();
  await addTask(page, '残るタスク');
  await page.reload();
  await expect(page.getByTestId('task-item').filter({ hasText: '残るタスク' })).toBeVisible();
});
