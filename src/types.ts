export type TaskStatus = 'todo' | 'doing' | 'done';
export type Priority = 'high' | 'medium' | 'low';

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: Priority;
  category: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Estimate {
  priority: Priority;
  category: string;
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: '未着手',
  doing: '進行中',
  done: '完了',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: '優先度: 高',
  medium: '優先度: 中',
  low: '優先度: 低',
};
