import { describe, expect, it } from 'vitest';
import { estimateHeuristic } from '../../src/lib/estimate';

describe('estimateHeuristic', () => {
  it('緊急ワードで優先度が高になる', () => {
    expect(estimateHeuristic('至急レポートを提出する').priority).toBe('high');
    expect(estimateHeuristic('明日までに対応する').priority).toBe('high');
  });

  it('買い物カテゴリを推定する', () => {
    const e = estimateHeuristic('牛乳を買う');
    expect(e.category).toBe('買い物');
    expect(e.priority).toBe('medium');
  });

  it('仕事カテゴリを推定する', () => {
    expect(estimateHeuristic('会議の資料を作る').category).toBe('仕事');
  });

  it('低優先ワードで優先度が低になる', () => {
    expect(estimateHeuristic('いつか部屋を片付ける').priority).toBe('low');
  });

  it('未知の文は中優先・その他になる', () => {
    const e = estimateHeuristic('散歩する');
    expect(e.priority).toBe('medium');
    expect(e.category).toBe('その他');
  });
});
