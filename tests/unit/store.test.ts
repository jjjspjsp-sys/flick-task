import { describe, expect, it } from 'vitest';
import {
  addTask,
  archiveTask,
  completeTask,
  createTask,
  deleteTask,
  filterTasks,
  loadTasks,
  restoreTask,
  saveTasks,
  setStatus,
} from '../../src/lib/store';

const estimate = { priority: 'medium' as const, category: 'その他' };

describe('store', () => {
  it('createTask は未着手・未アーカイブで作る', () => {
    const t = createTask('  牛乳を買う  ', estimate, 1000);
    expect(t.title).toBe('牛乳を買う');
    expect(t.status).toBe('todo');
    expect(t.archived).toBe(false);
    expect(t.createdAt).toBe(1000);
  });

  it('addTask は先頭に追加する', () => {
    const a = createTask('A', estimate, 1);
    const b = createTask('B', estimate, 2);
    expect(addTask([a], b).map((t) => t.title)).toEqual(['B', 'A']);
  });

  it('setStatus / completeTask でステータスが変わる', () => {
    const a = createTask('A', estimate, 1);
    expect(setStatus([a], a.id, 'doing')[0].status).toBe('doing');
    expect(completeTask([a], a.id)[0].status).toBe('done');
  });

  it('archive → restore が往復できる', () => {
    const a = createTask('A', estimate, 1);
    const archived = archiveTask([a], a.id);
    expect(archived[0].archived).toBe(true);
    expect(restoreTask(archived, a.id)[0].archived).toBe(false);
  });

  it('filterTasks がフィルタごとに絞る', () => {
    const a = createTask('A', estimate, 1);
    const b = { ...createTask('B', estimate, 2), status: 'done' as const };
    const c = { ...createTask('C', estimate, 3), archived: true };
    const all = [a, b, c];
    expect(filterTasks(all, 'all').map((t) => t.title)).toEqual(['A', 'B']);
    expect(filterTasks(all, 'todo').map((t) => t.title)).toEqual(['A']);
    expect(filterTasks(all, 'done').map((t) => t.title)).toEqual(['B']);
    expect(filterTasks(all, 'archived').map((t) => t.title)).toEqual(['C']);
  });

  it('deleteTask で消える', () => {
    const a = createTask('A', estimate, 1);
    expect(deleteTask([a], a.id)).toEqual([]);
  });

  it('localStorage へ保存・復元できる', () => {
    const a = createTask('A', estimate, 1);
    saveTasks([a]);
    expect(loadTasks().map((t) => t.title)).toEqual(['A']);
    localStorage.clear();
    expect(loadTasks()).toEqual([]);
  });
});
