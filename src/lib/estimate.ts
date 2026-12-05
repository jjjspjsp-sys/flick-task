import type { Estimate, Priority } from '../types';

/**
 * Workers AI が使えない環境（デモモード）向けのヒューリスティクス推定。
 * 本番では Workers の /api/ai/estimate が同じ形の結果を返す。
 */
const CATEGORY_RULES: Array<{ keywords: string[]; category: string }> = [
  { keywords: ['買', '購入', 'スーパー', 'コンビニ', '注文'], category: '買い物' },
  { keywords: ['会議', '資料', 'メール', '提出', '報告書', '打ち合わせ', '仕事'], category: '仕事' },
  { keywords: ['病院', '薬', '予約', '健診', '歯医者'], category: '健康' },
  { keywords: ['掃除', '洗濯', 'ゴミ', '料理', '片付け'], category: '家事' },
  { keywords: ['勉強', '試験', '宿題', '読書', '資格'], category: '学習' },
  { keywords: ['支払', '振込', '請求', '税金', '銀行'], category: 'お金' },
  { keywords: ['電話', '連絡', '返信', 'LINE', 'メッセージ'], category: '連絡' },
];

const HIGH_KEYWORDS = ['至急', '緊急', '今日中', '明日まで', '締切', '期限', '重要', '必須'];
const LOW_KEYWORDS = ['いつか', 'そのうち', '暇なとき', '余裕があれば'];

export function estimateHeuristic(title: string): Estimate {
  const text = title.trim();
  let priority: Priority = 'medium';
  if (HIGH_KEYWORDS.some((k) => text.includes(k))) priority = 'high';
  else if (LOW_KEYWORDS.some((k) => text.includes(k))) priority = 'low';

  let category = 'その他';
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((k) => text.includes(k))) {
      category = rule.category;
      break;
    }
  }
  return { priority, category };
}
