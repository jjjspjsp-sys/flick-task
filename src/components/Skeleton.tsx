import { motion } from 'motion/react';

function SkeletonRow({ width }: { width: string }) {
  return (
    <div className="glass flex items-center gap-3 rounded-[24px] px-4 py-4" aria-hidden="true">
      <div className="skeleton-bar h-6 w-6 shrink-0 !rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="skeleton-bar h-3.5" style={{ width }} />
        <div className="skeleton-bar h-3 w-24" />
      </div>
      <div className="skeleton-bar h-6 w-14 shrink-0" />
    </div>
  );
}

/** 初回ロード時の全画面スケルトン */
export default function SkeletonScreen() {
  return (
    <motion.div
      data-testid="skeleton-screen"
      className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-10 pt-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      role="status"
      aria-label="読み込み中"
    >
      <div className="mb-5 flex items-center justify-between">
        <div className="skeleton-bar h-8 w-28" />
        <div className="skeleton-bar h-9 w-24 !rounded-full" />
      </div>
      <div className="glass mb-5 rounded-[28px] p-2">
        <div className="skeleton-bar h-12 w-full !rounded-[20px]" />
      </div>
      <div className="mb-5 flex gap-2">
        {['w-16', 'w-16', 'w-16', 'w-16'].map((w, i) => (
          <div key={i} className={`skeleton-bar h-8 ${w} !rounded-full`} />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <SkeletonRow width="72%" />
        <SkeletonRow width="55%" />
        <SkeletonRow width="80%" />
        <SkeletonRow width="48%" />
        <SkeletonRow width="66%" />
      </div>
    </motion.div>
  );
}
