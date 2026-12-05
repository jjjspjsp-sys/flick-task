import { Hono } from 'hono';
import { cors } from 'hono/cors';

/**
 * flick-task API（Cloudflare Workers + Hono + D1 + Workers AI）
 *
 * 認証: Google ID トークンを Authorization: Bearer で受け取り、
 * Google の tokeninfo で検証する。自前パスワードは保持しない。
 * GOOGLE_CLIENT_ID 未設定かつ ALLOW_DEMO=1 の場合のみデモユーザーで動作。
 */

interface Env {
  DB: D1Database;
  AI: Ai;
  GOOGLE_CLIENT_ID?: string;
  ALLOW_DEMO?: string;
}

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  status: string;
  priority: string;
  category: string;
  archived: number;
  created_at: number;
  updated_at: number;
}

type Variables = { userId: string };

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

app.use('*', cors());

async function verifyGoogleToken(token: string, clientId: string): Promise<string | null> {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { aud?: string; sub?: string; email_verified?: string };
  if (data.aud !== clientId || !data.sub) return null;
  return data.sub;
}

app.use('/api/*', async (c, next) => {
  const auth = c.req.header('Authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (token && c.env.GOOGLE_CLIENT_ID) {
    const sub = await verifyGoogleToken(token, c.env.GOOGLE_CLIENT_ID);
    if (!sub) return c.json({ error: 'unauthorized' }, 401);
    c.set('userId', sub);
  } else if (c.env.ALLOW_DEMO === '1') {
    c.set('userId', 'demo-user');
  } else {
    return c.json({ error: 'unauthorized' }, 401);
  }
  await next();
});

function rowToTask(row: TaskRow) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    category: row.category,
    archived: row.archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

app.get('/api/tasks', async (c) => {
  const userId = c.get('userId');
  const { results } = await c.env.DB.prepare(
    'SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC',
  )
    .bind(userId)
    .all<TaskRow>();
  return c.json({ tasks: results.map(rowToTask) });
});

app.post('/api/tasks', async (c) => {
  const userId = c.get('userId');
  const body = await c.req.json<{ title?: string; priority?: string; category?: string }>();
  const title = (body.title ?? '').trim();
  if (!title) return c.json({ error: 'title is required' }, 400);
  const now = Date.now();
  const id = `task-${now}-${Math.random().toString(36).slice(2, 9)}`;
  const priority = body.priority ?? 'medium';
  const category = body.category ?? 'その他';
  await c.env.DB.prepare(
    'INSERT INTO tasks (id, user_id, title, status, priority, category, archived, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)',
  )
    .bind(id, userId, title, 'todo', priority, category, now, now)
    .run();
  return c.json({
    task: { id, title, status: 'todo', priority, category, archived: false, createdAt: now, updatedAt: now },
  }, 201);
});

app.patch('/api/tasks/:id', async (c) => {
  const userId = c.get('userId');
  const id = c.req.param('id');
  const body = await c.req.json<{ status?: string; archived?: boolean }>();
  const sets: string[] = ['updated_at = ?'];
  const binds: unknown[] = [Date.now()];
  if (body.status) {
    sets.push('status = ?');
    binds.push(body.status);
  }
  if (typeof body.archived === 'boolean') {
    sets.push('archived = ?');
    binds.push(body.archived ? 1 : 0);
  }
  binds.push(id, userId);
  await c.env.DB.prepare(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`)
    .bind(...binds)
    .run();
  return c.json({ ok: true });
});

app.delete('/api/tasks/:id', async (c) => {
  const userId = c.get('userId');
  await c.env.DB.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), userId)
    .run();
  return c.json({ ok: true });
});

/** Workers AI でタスク文から優先度・カテゴリを推定する */
app.post('/api/ai/estimate', async (c) => {
  const body = await c.req.json<{ title?: string }>();
  const title = (body.title ?? '').trim();
  if (!title) return c.json({ error: 'title is required' }, 400);
  try {
    const result = (await c.env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [
        {
          role: 'system',
          content:
            'あなたはタスク分類器です。タスク文から優先度とカテゴリを推定し、JSONだけを返してください。形式: {"priority":"high|medium|low","category":"仕事|買い物|家事|健康|学習|お金|連絡|その他"}',
        },
        { role: 'user', content: title },
      ],
    })) as { response?: string };
    const text = result.response ?? '';
    const match = text.match(/\{[^}]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as { priority?: string; category?: string };
      const priority = ['high', 'medium', 'low'].includes(parsed.priority ?? '')
        ? parsed.priority
        : 'medium';
      return c.json({ priority, category: parsed.category || 'その他' });
    }
  } catch {
    // Workers AI が使えない場合はヒューリスティクスにフォールバック
  }
  return c.json(estimateFallback(title));
});

function estimateFallback(title: string): { priority: string; category: string } {
  const high = ['至急', '緊急', '今日中', '明日まで', '締切', '期限', '重要', '必須'];
  const low = ['いつか', 'そのうち', '暇なとき'];
  let priority = 'medium';
  if (high.some((k) => title.includes(k))) priority = 'high';
  else if (low.some((k) => title.includes(k))) priority = 'low';
  const rules: Array<[string[], string]> = [
    [['買', '購入', 'スーパー', 'コンビニ'], '買い物'],
    [['会議', '資料', 'メール', '提出', '仕事'], '仕事'],
    [['病院', '薬', '予約', '健診'], '健康'],
    [['掃除', '洗濯', 'ゴミ', '料理'], '家事'],
    [['勉強', '試験', '宿題', '資格'], '学習'],
    [['支払', '振込', '請求', '銀行'], 'お金'],
    [['電話', '連絡', '返信'], '連絡'],
  ];
  let category = 'その他';
  for (const [keywords, cat] of rules) {
    if (keywords.some((k) => title.includes(k))) {
      category = cat;
      break;
    }
  }
  return { priority, category };
}

app.get('/health', (c) => c.json({ ok: true }));

export default app;
