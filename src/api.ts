import type { Estimate, Task, TaskStatus } from './types';
import { estimateHeuristic } from './lib/estimate';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';

/** API URL が未設定ならローカルモード（localStorage + ヒューリスティクス推定） */
export const isLocalMode = API_URL === '';
/** Google クライアントIDが未設定ならデモモード（認証バイパス） */
export const isDemoAuth = GOOGLE_CLIENT_ID === '';

let idToken: string | null = null;
export function setIdToken(token: string | null) {
  idToken = token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return (await res.json()) as T;
}

/** タスク文から優先度・カテゴリを推定する。本番は Workers AI、ローカルはヒューリスティクス。 */
export async function estimateTask(title: string): Promise<Estimate> {
  if (isLocalMode) {
    // ローカルでも「推定中」の体感を出すため少し待つ
    await new Promise((r) => setTimeout(r, 180));
    return estimateHeuristic(title);
  }
  try {
    return await request<Estimate>('/api/ai/estimate', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  } catch {
    return estimateHeuristic(title);
  }
}

export async function fetchTasks(): Promise<Task[]> {
  const data = await request<{ tasks: Task[] }>('/api/tasks');
  return data.tasks;
}

export async function createTaskRemote(title: string, estimate: Estimate): Promise<Task> {
  const data = await request<{ task: Task }>('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({ title, ...estimate }),
  });
  return data.task;
}

export async function updateTaskRemote(
  id: string,
  patch: Partial<Pick<Task, 'status' | 'archived'>>,
): Promise<void> {
  await request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function deleteTaskRemote(id: string): Promise<void> {
  await request(`/api/tasks/${id}`, { method: 'DELETE' });
}

export type { TaskStatus };
