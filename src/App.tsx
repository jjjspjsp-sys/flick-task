import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Task, TaskStatus } from './types';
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
  type TaskFilter,
} from './lib/store';
import {
  createTaskRemote,
  deleteTaskRemote,
  estimateTask,
  fetchTasks,
  GOOGLE_CLIENT_ID,
  isDemoAuth,
  isLocalMode,
  setIdToken,
  updateTaskRemote,
} from './api';
import TaskInput from './components/TaskInput';
import TaskItem from './components/TaskItem';
import SkeletonScreen from './components/Skeleton';

const FILTERS: Array<{ key: TaskFilter; label: string }> = [
  { key: 'all', label: 'すべて' },
  { key: 'todo', label: '未着手' },
  { key: 'doing', label: '進行中' },
  { key: 'done', label: '完了' },
  { key: 'archived', label: 'アーカイブ' },
];

const SKELETON_MIN_MS = 900;

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [undoId, setUndoId] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(isDemoAuth);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const undoTimer = useRef<number | undefined>(undefined);

  // 初回ロード：スケルトンを最低 SKELETON_MIN_MS 表示してからリストへ
  useEffect(() => {
    let cancelled = false;
    const started = Date.now();
    (async () => {
      let initial: Task[] = [];
      try {
        initial = isLocalMode ? loadTasks() : await fetchTasks();
      } catch {
        initial = loadTasks();
      }
      const wait = Math.max(0, SKELETON_MIN_MS - (Date.now() - started));
      await new Promise((r) => setTimeout(r, wait));
      if (!cancelled) {
        setTasks(initial);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loading && isLocalMode) saveTasks(tasks);
  }, [tasks, loading]);

  // Google 認証（クライアントID設定時のみ）。未設定時はデモモード。
  useEffect(() => {
    if (isDemoAuth || loading) return;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      if (!window.google || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response: { credential?: string }) => {
          if (response.credential) {
            setIdToken(response.credential);
            setSignedIn(true);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'medium',
        shape: 'pill',
        text: 'signin_with',
      });
    };
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [loading]);

  const handleAdd = useCallback(async (title: string) => {
    const estimate = await estimateTask(title);
    if (isLocalMode) {
      setTasks((prev) => addTask(prev, createTask(title, estimate)));
    } else {
      try {
        const task = await createTaskRemote(title, estimate);
        setTasks((prev) => addTask(prev, task));
      } catch {
        setTasks((prev) => addTask(prev, createTask(title, estimate)));
      }
    }
  }, []);

  const handleComplete = useCallback((id: string) => {
    setTasks((prev) => completeTask(prev, id));
    if (!isLocalMode) void updateTaskRemote(id, { status: 'done' }).catch(() => {});
  }, []);

  const handleSetStatus = useCallback((id: string, status: TaskStatus) => {
    setTasks((prev) => setStatus(prev, id, status));
    if (!isLocalMode) void updateTaskRemote(id, { status }).catch(() => {});
  }, []);

  const handleArchive = useCallback((id: string) => {
    setTasks((prev) => archiveTask(prev, id));
    if (!isLocalMode) void updateTaskRemote(id, { archived: true }).catch(() => {});
    setUndoId(id);
    window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndoId(null), 4000);
  }, []);

  const handleRestore = useCallback((id: string) => {
    setTasks((prev) => restoreTask(prev, id));
    if (!isLocalMode) void updateTaskRemote(id, { archived: false }).catch(() => {});
    setUndoId(null);
  }, []);

  const handleDelete = useCallback((id: string) => {
    setTasks((prev) => deleteTask(prev, id));
    if (!isLocalMode) void deleteTaskRemote(id).catch(() => {});
  }, []);

  const visible = filterTasks(tasks, filter);

  return (
    <div className="min-h-dvh">
      <AnimatePresence mode="wait">
        {loading ? (
          <SkeletonScreen key="skeleton" />
        ) : (
          <motion.main
            key="main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-28 pt-6"
          >
            <header className="mb-5 flex items-center justify-between">
              <h1 className="text-[28px] font-bold tracking-tight">タスク</h1>
              {isDemoAuth ? (
                <span className="glass rounded-full px-3 py-1.5 text-[12px] font-medium text-[#6e6e73]">
                  デモモード
                </span>
              ) : signedIn ? (
                <span className="glass rounded-full px-3 py-1.5 text-[12px] font-medium text-[#6e6e73]">
                  ログイン中
                </span>
              ) : (
                <div ref={googleBtnRef} data-testid="google-signin" />
              )}
            </header>

            <TaskInput onAdd={handleAdd} autoFocus />

            <nav className="mt-5 flex gap-2 overflow-x-auto pb-1" aria-label="絞り込み">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  aria-pressed={filter === f.key}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors ${
                    filter === f.key
                      ? 'bg-[#1c1c1e] text-white shadow-lg'
                      : 'glass text-[#3a3a3c]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </nav>

            <section className="mt-4 flex flex-col gap-3" aria-label="タスク一覧">
              <AnimatePresence initial={false}>
                {visible.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    onComplete={handleComplete}
                    onArchive={handleArchive}
                    onRestore={handleRestore}
                    onDelete={handleDelete}
                    onSetStatus={handleSetStatus}
                  />
                ))}
              </AnimatePresence>
              {visible.length === 0 && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-14 text-center text-[14px] text-[#8e8e93]"
                >
                  タスクはありません
                </motion.p>
              )}
            </section>
          </motion.main>
        )}
      </AnimatePresence>

      {/* アーカイブ取り消しトースト */}
      <AnimatePresence>
        {undoId && !loading && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="glass-strong fixed inset-x-0 bottom-6 z-10 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center justify-between rounded-full py-2.5 pl-5 pr-2.5"
            role="status"
          >
            <span className="text-[14px]">アーカイブしました</span>
            <button
              type="button"
              onClick={() => handleRestore(undoId)}
              className="rounded-full bg-[#0071e3] px-4 py-1.5 text-[13px] font-semibold text-white"
            >
              戻す
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
