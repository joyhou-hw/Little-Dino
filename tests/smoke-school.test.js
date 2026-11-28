// @vitest-environment happy-dom
/**
 * M7 学堂 DOM 冒烟（浏览器级交互的自动化回归）：
 * 用 happy-dom 驱动 renderSchool 的真实 DOM 交互流——
 * 骨架渲染 / 答题反馈 / 连对封顶 / 宝石兑换 / 许愿 / 年级切换。
 * actions 直接接 quiz.js 真实实现，等价于 UI + 引擎联合冒烟。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { renderSchool } from '../js/ui/scenes/school.js';
import { renderStatusBar, renderNavBar } from '../js/ui/widgets.js';
import { initState } from '../js/core/engine.js';
import { ensureDaily, answer, buyGem, setGrade, makeWish } from '../js/core/quiz.js';
import g3 from '../data/quiz/g3.json' with { type: 'json' };

const T0 = Date.UTC(2026, 10, 26, 8); // 上海 2026-11-26 16:00

let el, state, now;
beforeEach(() => {
  document.body.innerHTML = '';
  el = document.createElement('main');
  document.body.appendChild(el);
  state = initState(T0, mulberrySeed());
  now = T0 + 60_000;
  ensureDaily(state, now, g3);
});

function mulberrySeed() {
  let a = 123456789;
  const rng = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return rng;
}

/** 真实引擎回调（UI + 引擎联合冒烟） */
const actions = {
  quizAnswer: (setIdx, choice) => answer(state, setIdx, choice, now, g3),
  quizReview: () => ({ ok: false }),
  quizGrade: async (g) => {
    setGrade(state, g);
    renderSchool(el, state, actions, now, { quiz: g3 }); // 生产中由 main.js 的 renderAll 承担
    return { ok: true, changed: true };
  },
  quizBuyGem: (tier) => buyGem(state, tier),
  quizAccelerate: () => ({ ok: false, reason: 'no-trip' }),
  quizFossils: () => ({ ok: false }),
  quizWish: () => makeWish(state),
  refresh: () => renderSchool(el, state, actions, now, { quiz: g3 }),
};

const ctx = () => ({ quiz: g3 });
const $ = (sel) => el.querySelector(sel);
const $$ = (sel) => el.querySelectorAll(sel);

/** 找到第 setIdx 张卡，走完“开始→答对×3→完成”全流程 */
async function playSetPerfect(setIdx) {
  const card = $(`.quiz-card[data-idx="${setIdx}"]`);
  card.querySelector('.quiz-start').click();
  for (let k = 0; k < 3; k++) {
    const q = g3.subjects[state.quiz.sets[setIdx].subject]
      .find((x) => x.id === state.quiz.sets[setIdx].ids[state.quiz.sets[setIdx].cur]);
    const cardNow = $(`.quiz-card[data-idx="${setIdx}"]`) || card;
    cardNow.querySelectorAll('.opt-btn')[q.answer].click();
    const verdict = cardNow.querySelector('.quiz-verdict');
    expect(verdict.classList.contains('good')).toBe(true);
    cardNow.querySelector('.quiz-next').click(); // 第 3 题后卡片整卡重渲染
    await new Promise((r) => setTimeout(r, 0));
  }
}

describe('M7 学堂 DOM 冒烟（happy-dom）', () => {
  it('状态栏：智慧星胶囊 + 导航 5 tabs（含学堂）', () => {
    const bar = document.createElement('div');
    const nav = document.createElement('nav');
    renderStatusBar(bar, state);
    renderNavBar(nav, 'school');
    expect(bar.querySelector('.cap-stars .capsule-num').textContent).toBe('0');
    expect(nav.querySelectorAll('.nav-item').length).toBe(5);
    expect(nav.querySelector('[data-route="school"]').textContent).toContain('学堂');
    expect(nav.querySelector('[data-route="school"]').classList.contains('active')).toBe(true);
  });

  it('学堂页五区块骨架渲染', () => {
    renderSchool(el, state, actions, now, ctx());
    expect($('.page-title').textContent).toBe('恐龙学堂');
    expect($('.stat-chip').textContent).toContain('Lv.1');
    for (const key of ['grade', 'sets', 'wrong', 'gems', 'report']) {
      expect($(`.school-sec[data-sec="${key}"]`), `区块 ${key}`).toBeTruthy();
    }
    expect($$('.grade-btn')).toHaveLength(6);
    expect($$('.quiz-card')).toHaveLength(3); // 三组题包（奖励组未解锁）
    expect($$('.gem-row')).toHaveLength(3); // 三档宝石
    expect($$('.rep-col')).toHaveLength(7); // 周报 7 天柱
    expect($('.empty-hint')?.textContent).toContain('错题本空空的');
  });

  it('答题交互：开始→答对→good 高亮 + 解析 + 下一题→星数增加', () => {
    renderSchool(el, state, actions, now, ctx());
    const card = $('.quiz-card[data-idx="0"]');
    card.querySelector('.quiz-start').click();
    expect($$('.quiz-card .opt-btn').length).toBeGreaterThanOrEqual(4);

    const set = state.quiz.sets[0];
    const q = g3.subjects[set.subject].find((x) => x.id === set.ids[set.cur]);
    card.querySelectorAll('.opt-btn')[q.answer].click();

    expect(card.querySelector('.opt-btn.good')).toBeTruthy(); // 正确项亮出
    expect(card.querySelector('.quiz-verdict.good').textContent).toContain('+1');
    expect(card.querySelector('.quiz-explain').textContent).toBe(q.explain);
    expect(card.querySelector('.quiz-next')).toBeTruthy();
    expect(state.quiz.stars).toBe(1);
    expect(state.quiz.streak).toBe(1);

    card.querySelector('.quiz-next').click();
    expect(card.querySelector('.quiz-progress').textContent).toContain('第 2 / 3 题');
  });

  it('答错交互：bad 高亮 + 错题本出现该题', () => {
    renderSchool(el, state, actions, now, ctx());
    const card = $('.quiz-card[data-idx="0"]');
    card.querySelector('.quiz-start').click();
    const set = state.quiz.sets[0];
    const q = g3.subjects[set.subject].find((x) => x.id === set.ids[set.cur]);
    const wrong = (q.answer + 1) % 4;
    card.querySelectorAll('.opt-btn')[wrong].click();

    expect(card.querySelector('.quiz-verdict.bad').textContent).toContain('答错了');
    expect(card.querySelector('.opt-btn.bad')).toBeTruthy();
    expect(state.quiz.wrong).toHaveLength(1);
    expect(state.quiz.wrong[0].q).toBe(q.q);

    card.querySelector('.quiz-next').click();
    renderSchool(el, state, actions, now, ctx()); // 手动重渲染错题本区
    expect($('.wrong-row .wrong-q').textContent).toBe(q.q);
  });

  it('答完一组：完成文案 + 三组全对解锁奖励题包', async () => {
    renderSchool(el, state, actions, now, ctx());
    for (let i = 0; i < 3; i++) await playSetPerfect(i);
    expect(state.quiz.sets[0].done).toBe(true);
    renderSchool(el, state, actions, now, ctx());
    expect($('.quiz-done').textContent).toContain('满分通过');
    expect($$('.quiz-card')).toHaveLength(4); // 奖励组出现
    expect(state.quiz.stars).toBe(12); // 9 对 + 3 次连对奖励 = 恰好每日封顶 12
    expect(state.quiz.bonus).toBeTruthy();
  });

  it('宝石工坊：星不足 disabled，兑换后按用途启用 + toast', () => {
    renderSchool(el, state, actions, now, ctx());
    const buyBtn = $('.gem-row[data-tier="shard"] .gem-buy');
    expect(buyBtn.disabled).toBe(true); // 0 星 < 3

    state.quiz.stars = 5;
    renderSchool(el, state, actions, now, ctx());
    const buy2 = $('.gem-row[data-tier="shard"] .gem-buy');
    expect(buy2.disabled).toBe(false);
    buy2.click();
    expect(state.quiz.gems.shard).toBe(1);
    expect(state.quiz.stars).toBe(2);
    expect(document.body.querySelector('.toast').textContent).toContain('兑换成功');

    // 加速按钮：无旅行时 disabled；挂上旅行后启用
    const accel0 = $('.gem-row[data-tier="shard"] .use-btn[data-use="accel"]');
    expect(accel0.disabled).toBe(true);
    state.trip = { worldId: 'w1', returnAt: now + 10 * 3600_000 };
    renderSchool(el, state, actions, now, ctx());
    expect($('.gem-row[data-tier="shard"] .use-btn[data-use="accel"]').disabled).toBe(false);
  });

  it('许愿：持有核心 → 许愿按钮亮 → 点击后 wish=true + 状态胶囊出现', () => {
    state.quiz.gems.core = 1;
    renderSchool(el, state, actions, now, ctx());
    const wishBtn = $('.gem-row[data-tier="core"] .use-btn[data-use="wish"]');
    expect(wishBtn.disabled).toBe(false);
    wishBtn.click();
    expect(state.quiz.wish).toBe(true);
    renderSchool(el, state, actions, now, ctx());
    expect($('.chip-wish').textContent).toContain('许愿中');
    expect($('.gem-row[data-tier="core"] .use-btn[data-use="wish"]').disabled).toBe(true);
  });

  it('年级切换：点四年级按钮 → grade=4 + 高亮转移', async () => {
    renderSchool(el, state, actions, now, ctx());
    const btn = $('.grade-btn[data-g="4"]');
    btn.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(state.quiz.grade).toBe(4);
    expect($('.grade-btn[data-g="4"]').classList.contains('active')).toBe(true);
    expect($('.grade-btn[data-g="3"]').classList.contains('active')).toBe(false);
  });
});
