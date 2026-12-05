import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

interface Props {
  onAdd: (title: string) => void;
  autoFocus: boolean;
}

/** 開いた瞬間フォーカスされる入力欄。Enterで追加。 */
export default function TaskInput({ onAdd, autoFocus }: Props) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) {
      // レイアウト確定後にフォーカスして iOS でも確実に当てる
      const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
      return () => clearTimeout(t);
    }
  }, [autoFocus]);

  const submit = () => {
    const title = value.trim();
    if (!title) return;
    onAdd(title);
    setValue('');
    inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
      className="glass-strong rounded-[28px] p-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          data-testid="task-input"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="タスクを入力"
          enterKeyHint="done"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-[20px] bg-transparent px-4 py-3 text-[16px] outline-none"
        />
        <motion.button
          type="submit"
          whileTap={{ scale: 0.9 }}
          disabled={!value.trim()}
          className="shrink-0 rounded-full bg-[#0071e3] px-5 py-2.5 text-[15px] font-semibold text-white shadow-lg shadow-[#0071e3]/25 transition-opacity disabled:opacity-35"
        >
          追加
        </motion.button>
      </div>
    </motion.form>
  );
}
