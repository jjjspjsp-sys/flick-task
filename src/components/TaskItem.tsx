import { motion, useMotionValue, useTransform } from 'motion/react';
import type { Task, TaskStatus } from '../types';
import { PRIORITY_LABEL, STATUS_LABEL } from '../types';
import { decideSwipe } from '../lib/swipe';

interface Props {
  task: Task;
  onComplete: (id: string) => void;
  onArchive: (id: string) => void;
  onRestore: (id: string) => void;
  onDelete: (id: string) => void;
  onSetStatus: (id: string, status: TaskStatus) => void;
}

const STATUSES: TaskStatus[] = ['todo', 'doing', 'done'];

export default function TaskItem({ task, onComplete, onArchive, onRestore, onDelete, onSetStatus }: Props) {
  const x = useMotionValue(0);
  const completeOpacity = useTransform(x, [12, 96], [0, 1]);
  const archiveOpacity = useTransform(x, [-96, -12], [1, 0]);

  const handleDragEnd = () => {
    const action = decideSwipe(x.get());
    if (action === 'complete') onComplete(task.id);
    else if (action === 'archive') onArchive(task.id);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="relative"
      data-testid="task-item"
      data-task-id={task.id}
      data-status={task.status}
      data-archived={task.archived ? 'true' : 'false'}
    >
      {/* スワイプ下地 */}
      <motion.div
        style={{ opacity: completeOpacity }}
        className="swipe-bg-complete absolute inset-0 flex items-center rounded-[24px] pl-5 text-[15px] font-semibold text-white"
        aria-hidden="true"
      >
        完了
      </motion.div>
      <motion.div
        style={{ opacity: archiveOpacity }}
        className="swipe-bg-archive absolute inset-0 flex items-center justify-end rounded-[24px] pr-5 text-[15px] font-semibold text-white"
        aria-hidden="true"
      >
        アーカイブ
      </motion.div>

      <motion.div
        drag={task.archived ? false : 'x'}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.75}
        style={{ x }}
        onDragEnd={handleDragEnd}
        whileTap={{ cursor: 'grabbing' }}
        className="glass relative flex flex-col gap-2 rounded-[24px] px-4 py-3.5"
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            aria-label={task.status === 'done' ? '未完了に戻す' : '完了にする'}
            onClick={() => onSetStatus(task.id, task.status === 'done' ? 'todo' : 'done')}
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[13px] text-white transition-colors ${
              task.status === 'done' ? 'border-transparent bg-[#34c759]' : 'border-[#c7c7cc] bg-transparent'
            }`}
          >
            {task.status === 'done' ? '✓' : ''}
          </button>
          <div className="min-w-0 flex-1">
            <p
              className={`break-words text-[16px] leading-snug ${
                task.status === 'done' ? 'text-[#8e8e93] line-through' : ''
              }`}
            >
              {task.title}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#6e6e73]">
              <span className="rounded-full bg-black/[0.05] px-2 py-0.5">{task.category}</span>
              <span
                className={`rounded-full px-2 py-0.5 ${
                  task.priority === 'high'
                    ? 'bg-[#ff3b30]/10 text-[#d70015]'
                    : task.priority === 'low'
                      ? 'bg-black/[0.04] text-[#6e6e73]'
                      : 'bg-[#0071e3]/10 text-[#0060c9]'
                }`}
              >
                {PRIORITY_LABEL[task.priority]}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pl-9">
          {task.archived ? (
            <>
              <button
                type="button"
                onClick={() => onRestore(task.id)}
                className="rounded-full bg-black/[0.05] px-3 py-1 text-[12px] font-medium text-[#1c1c1e] active:bg-black/10"
              >
                戻す
              </button>
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                className="rounded-full bg-[#ff3b30]/10 px-3 py-1 text-[12px] font-medium text-[#d70015] active:bg-[#ff3b30]/20"
              >
                削除
              </button>
            </>
          ) : (
            STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={task.status === s}
                onClick={() => onSetStatus(task.id, s)}
                className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${
                  task.status === s
                    ? 'bg-[#1c1c1e] text-white'
                    : 'bg-black/[0.05] text-[#3a3a3c] active:bg-black/10'
                }`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
