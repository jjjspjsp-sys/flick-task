import type { Estimate, Task, TaskStatus } from '../types';

export function createTask(title: string, estimate: Estimate, now: number = Date.now()): Task {
  return {
    id: `task-${now}-${Math.random().toString(36).slice(2, 9)}`,
    title: title.trim(),
    status: 'todo',
    priority: estimate.priority,
    category: estimate.category,
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function addTask(tasks: Task[], task: Task): Task[] {
  return [task, ...tasks];
}

export function setStatus(tasks: Task[], id: string, status: TaskStatus, now: number = Date.now()): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, status, updatedAt: now } : t));
}

export function completeTask(tasks: Task[], id: string, now: number = Date.now()): Task[] {
  return setStatus(tasks, id, 'done', now);
}

export function archiveTask(tasks: Task[], id: string, now: number = Date.now()): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, archived: true, updatedAt: now } : t));
}

export function restoreTask(tasks: Task[], id: string, now: number = Date.now()): Task[] {
  return tasks.map((t) => (t.id === id ? { ...t, archived: false, updatedAt: now } : t));
}

export function deleteTask(tasks: Task[], id: string): Task[] {
  return tasks.filter((t) => t.id !== id);
}

export type TaskFilter = 'all' | TaskStatus | 'archived';

export function filterTasks(tasks: Task[], filter: TaskFilter): Task[] {
  if (filter === 'archived') return tasks.filter((t) => t.archived);
  const active = tasks.filter((t) => !t.archived);
  if (filter === 'all') return active;
  return active.filter((t) => t.status === filter);
}

const STORAGE_KEY = 'flick-task:tasks:v1';

export function loadTasks(storage: Pick<Storage, 'getItem'> = localStorage): Task[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Task[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks: Task[], storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // ストレージが使えない環境では何もしない
  }
}
