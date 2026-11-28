/**
 * M7 恐龙学堂引擎测试
 * 题库用真实 data/quiz/g3.json（每年级 schema 一致，结构由 reachability/数据层守护）。
 */
import { describe, it, expect } from 'vitest';
import { initState } from '../js/core/engine.js';
import { mulberry32 } from '../js/core/rng.js';
import { depart } from '../js/core/trip.js';
import {
  initQuiz, ensureDaily, answer, reviewables, reviewAnswer,
  buyGem, accelerateTrip, tradeFossils, makeWish, setGrade,
  schoolLevel, weeklyReport, DAILY_STAR_CAP, GEMS, SUBJECTS,
} from '../js/core/quiz.js';
import g3 from '../data/quiz/g3.json';
import itemsJson from '../data/items.json';
import w1 from '../data/worlds/w1_jurassic.json';

const DB = {};
for (const it of itemsJson.items) DB[it.id] = it;
const QUIZ = g3;

const T0 = Date.UTC(2026, 10, 26, 8, 0, 0); // 上海时区 2026-11-26 16:00
const DAY = 24 * 3600_000;
const HOUR = 3600_000;

function freshState() {
  return initState(T0, mulberry32(7), itemsJson.starterKit);
}

/** 全对答完一组（3 题） */
function perfectSet(s, setIdx, now) {
  for (let i = 0; i < 3; i++) {
    const set = setIdx === 3 ? s.quiz.bonus : s.quiz.sets[setIdx];
    const q = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[set.cur]);
    const r = answer(s, setIdx, q.answer, now, QUIZ);
    expect(r.ok).toBe(true);
  }
}

describe('M7 状态与每日题包', () => {
  it('initState 自带学堂默认值', () => {
    const s = freshState();
    expect(s.quiz.grade).toBe(3);
    expect(s.quiz.stars).toBe(0);
    expect(s.quiz.gems).toEqual({ shard: 0, sand: 0, core: 0 });
    expect(s.quiz.wish).toBe(false);
    expect(s.quiz.wrong).toEqual([]);
    expect(schoolLevel(s.quiz)).toBe(1);
  });

  it('ensureDaily 生成 3 组 × 3 题，科目齐全、组内不重复', () => {
    const s = freshState();
    const r = ensureDaily(s, T0, QUIZ);
    expect(r.changed).toBe(true);
    expect(s.quiz.sets).toHaveLength(3);
    expect(s.quiz.sets.map((x) => x.subject)).toEqual(SUBJECTS);
    for (const set of s.quiz.sets) {
      expect(new Set(set.ids).size).toBe(3);
      for (const id of set.ids) {
        expect(QUIZ.subjects[set.subject].some((q) => q.id === id)).toBe(true);
      }
    }
    expect(ensureDaily(s, T0, QUIZ).changed).toBe(false); // 幂等
  });

  it('同 saveId + 同日 → 题包恒定（种子化确定性）', () => {
    const a = freshState();
    const b = freshState(); // mulberry32(7) → saveId 相同
    ensureDaily(a, T0, QUIZ);
    ensureDaily(b, T0, QUIZ);
    expect(a.quiz.sets).toEqual(b.quiz.sets);
  });

  it('题库未加载时不生成（等加载后同日补生成）', () => {
    const s = freshState();
    ensureDaily(s, T0, null);
    expect(s.quiz.sets).toEqual([]);
    expect(s.quiz.day).toBeNull();
    const r = ensureDaily(s, T0, QUIZ);
    expect(r.changed).toBe(true);
    expect(s.quiz.sets).toHaveLength(3);
  });

  it('跨天重置计数、昨日成绩入 history、新题包排除错题', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    const set = s.quiz.sets[0];
    const q = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[0]);
    answer(s, 0, q.answer, T0, QUIZ); // 答对 1 题拿 1 星
    const set1 = s.quiz.sets[1];
    const q1 = QUIZ.subjects[set1.subject].find((x) => x.id === set1.ids[0]);
    answer(s, 1, (q1.answer + 1) % 4, T0, QUIZ); // 故意答错制造错题
    const wrongId = s.quiz.wrong[0].id;

    const r = ensureDaily(s, T0 + DAY, QUIZ);
    expect(r.changed).toBe(true);
    expect(s.quiz.starsToday).toBe(0);
    expect(s.quiz.answeredToday).toBe(0);
    expect(s.quiz.streak).toBe(0);
    expect(s.quiz.bonus).toBeNull();
    expect(s.quiz.history).toEqual([
      { day: '2026-11-26', answered: 2, correct: 1, stars: 1 },
    ]);
    // 错题不进新题包
    for (const set2 of s.quiz.sets) expect(set2.ids).not.toContain(wrongId);
    // 智慧星余额与总量不重置
    expect(s.quiz.stars).toBe(1);
    expect(s.quiz.totalAnswered).toBe(2);
  });
});

describe('M7 答题（计星 / 连对 / 封顶 / 奖励题包）', () => {
  it('答对 +1 星；答错进错题本且连对清零', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    const set = s.quiz.sets[0];
    const right = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[0]);
    const wrong = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[1]);

    const r1 = answer(s, 0, right.answer, T0, QUIZ);
    expect(r1.correct).toBe(true);
    expect(r1.gain).toBe(1);
    expect(s.quiz.streak).toBe(1);

    const r2 = answer(s, 0, (wrong.answer + 1) % 4, T0, QUIZ);
    expect(r2.correct).toBe(false);
    expect(r2.gain).toBe(0);
    expect(s.quiz.streak).toBe(0);
    expect(s.quiz.wrong).toHaveLength(1);
    const snap = s.quiz.wrong[0];
    expect(snap.id).toBe(wrong.id);
    expect(snap.q).toBe(wrong.q);
    expect(snap.options).toEqual(wrong.options);
    expect(snap.explain).toBe(wrong.explain);
    expect(snap.addedDay).toBe('2026-11-26');
  });

  it('连对 3 题额外 +1；答完 3 组全对恰好 12 星封顶并解锁奖励题包', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    for (let i = 0; i < 3; i++) perfectSet(s, i, T0);

    expect(s.quiz.starsToday).toBe(DAILY_STAR_CAP); // 9 题对 + 3 次连对奖励
    expect(s.quiz.stars).toBe(DAILY_STAR_CAP);
    expect(s.quiz.streak).toBe(9);
    expect(s.quiz.bestStreak).toBe(9);
    expect(s.quiz.bonus).not.toBeNull();
    expect(s.quiz.bonus.ids).toHaveLength(3);

    // 奖励题包照常可答，但今日星已满 → 不再入账
    const bset = s.quiz.bonus;
    const q = QUIZ.subjects[bset.subject].find((x) => x.id === bset.ids[0]);
    const r = answer(s, 3, q.answer, T0, QUIZ);
    expect(r.ok).toBe(true);
    expect(r.correct).toBe(true);
    expect(r.gain).toBe(0);
    expect(s.quiz.stars).toBe(DAILY_STAR_CAP);
  });

  it('答完的组不可再答；非法入参拒绝', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    perfectSet(s, 0, T0);
    expect(s.quiz.sets[0].done).toBe(true);
    expect(answer(s, 0, 0, T0, QUIZ).ok).toBe(false);
    expect(answer(s, 3, 0, T0, QUIZ).reason).toBe('no-set'); // 奖励组未解锁
    expect(answer(s, 1, 9, T0, QUIZ).reason).toBe('no-choice'); // 组未答完：先验选项
    expect(answer(s, 99, 0, T0, QUIZ).ok).toBe(false);
  });
});

describe('M7 错题复习', () => {
  function makeWrong(s) {
    ensureDaily(s, T0, QUIZ);
    const set = s.quiz.sets[0];
    const q = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[0]);
    return answer(s, 0, (q.answer + 1) % 4, T0, QUIZ);
  }

  it('当天答错的题当天不可复习，次日可复习且答对 +0.5 星移出', () => {
    const s = freshState();
    makeWrong(s);
    expect(reviewables(s, T0)).toHaveLength(0);

    ensureDaily(s, T0 + DAY, QUIZ);
    const rev = reviewables(s, T0 + DAY);
    expect(rev).toHaveLength(1);
    const { entry, idx } = rev[0];

    const r = reviewAnswer(s, idx, entry.answer, T0 + DAY);
    expect(r.ok).toBe(true);
    expect(r.correct).toBe(true);
    expect(r.gain).toBe(0.5);
    expect(s.quiz.stars).toBe(0.5);
    expect(s.quiz.wrong).toHaveLength(0);
  });

  it('复习答错：再等一天、计数累加', () => {
    const s = freshState();
    makeWrong(s);
    ensureDaily(s, T0 + DAY, QUIZ);
    const { entry, idx } = reviewables(s, T0 + DAY)[0];

    const r = reviewAnswer(s, idx, (entry.answer + 1) % 4, T0 + DAY);
    expect(r.correct).toBe(false);
    expect(s.quiz.wrong).toHaveLength(1);
    expect(s.quiz.wrong[0].wrongCount).toBe(2);
    expect(s.quiz.wrong[0].addedDay).toBe('2026-11-27');
    expect(reviewables(s, T0 + DAY)).toHaveLength(0); // 当天不能再刷
  });
});

describe('M7 宝石三档与用途', () => {
  it('buyGem：余额不足拒绝；成功扣星入账', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    expect(buyGem(s, 'shard')).toEqual({ ok: false, reason: 'poor' });
    s.quiz.stars = 4;
    expect(buyGem(s, 'shard')).toEqual({ ok: true, stars: 1, gems: { shard: 1, sand: 0, core: 0 } });
    expect(buyGem(s, 'nope').ok).toBe(false);
  });

  it('accelerateTrip：无旅行/无宝石/临门拒绝，成功时按剩余时间截断', () => {
    const s = freshState();
    const now = T0;
    expect(accelerateTrip(s, 'shard', now)).toEqual({ ok: false, reason: 'no-trip' });

    s.trip = { returnAt: now + 90 * 60000 }; // 剩 90 分钟
    expect(accelerateTrip(s, 'shard', now)).toEqual({ ok: false, reason: 'no-gem' });
    s.quiz.gems.shard = 1;

    const r = accelerateTrip(s, 'shard', now); // 时之屑 2h > 剩余 → 截断为 89 分钟
    expect(r.ok).toBe(true);
    expect(r.savedMs).toBe(89 * 60000);
    expect(s.trip.returnAt).toBe(now + 60000); // 至少保留 1 分钟交唤醒结算
    expect(s.quiz.gems.shard).toBe(0);

    const full = { ...s, trip: { returnAt: now + 10 * HOUR } };
    full.quiz = { ...s.quiz, gems: { shard: 1, sand: 0, core: 0 } };
    const r2 = accelerateTrip(full, 'shard', now); // 剩 10h > 2h → 全额加速
    expect(r2.savedMs).toBe(2 * HOUR);

    const home = { ...s, trip: { returnAt: now + 30000 } };
    home.quiz = { ...s.quiz, gems: { shard: 1, sand: 0, core: 0 } };
    expect(accelerateTrip(home, 'shard', now)).toEqual({ ok: false, reason: 'home-soon' });
  });

  it('tradeFossils：1 时之沙 → 3 化石碎片', () => {
    const s = freshState();
    expect(tradeFossils(s)).toEqual({ ok: false, reason: 'no-gem' });
    s.quiz.gems.sand = 1;
    const r = tradeFossils(s);
    expect(r).toEqual({ ok: true, fossils: 3 });
    expect(s.quiz.gems.sand).toBe(0);
  });

  it('makeWish：消耗时之核；许愿中不可重复许愿', () => {
    const s = freshState();
    expect(makeWish(s)).toEqual({ ok: false, reason: 'no-gem' });
    s.quiz.gems.core = 2;
    expect(makeWish(s)).toEqual({ ok: true });
    expect(s.quiz.wish).toBe(true);
    expect(s.quiz.gems.core).toBe(1);
    expect(makeWish(s)).toEqual({ ok: false, reason: 'wished' });
  });

  it('GEMS 档位定价与时长（3⭐/2h · 10⭐/8h · 25⭐/24h）', () => {
    expect(GEMS.shard).toMatchObject({ cost: 3, hours: 2 });
    expect(GEMS.sand).toMatchObject({ cost: 10, hours: 8 });
    expect(GEMS.core).toMatchObject({ cost: 25, hours: 24 });
  });
});

describe('M7 年级与周报', () => {
  it('setGrade：合法切换清题包但保留今日计数（防换级刷星）', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    const set = s.quiz.sets[0];
    const q = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[0]);
    answer(s, 0, q.answer, T0, QUIZ);
    const starsBefore = s.quiz.stars;

    expect(setGrade(s, 9).ok).toBe(false);
    expect(setGrade(s, 5)).toEqual({ ok: true, changed: true });
    expect(s.quiz.grade).toBe(5);
    expect(s.quiz.sets).toEqual([]);
    expect(s.quiz.day).toBeNull();
    expect(s.quiz.stars).toBe(starsBefore); // 星不清
    expect(setGrade(s, 5).changed).toBe(false);
  });

  it('weeklyReport：近 7 天汇总（history + 今日实时）', () => {
    const s = freshState();
    ensureDaily(s, T0, QUIZ);
    const set = s.quiz.sets[0];
    const q = QUIZ.subjects[set.subject].find((x) => x.id === set.ids[0]);
    answer(s, 0, q.answer, T0, QUIZ); // 今日 1 对
    s.quiz.history = [{ day: '2026-11-25', answered: 6, correct: 4, stars: 5 }];

    const rep = weeklyReport(s, T0);
    expect(rep.days).toHaveLength(7);
    expect(rep.days[6]).toMatchObject({ day: '2026-11-26', answered: 1, correct: 1, stars: 1 });
    expect(rep.days[5]).toMatchObject({ answered: 6, correct: 4, stars: 5 });
    expect(rep.answered).toBe(7);
    expect(rep.correct).toBe(5);
    expect(rep.accuracy).toBe(71); // 5/7
    expect(rep.activeDays).toBe(2);
    expect(rep.level).toBe(1);
  });

  it('schoolLevel：每 12 对升一级', () => {
    expect(schoolLevel({ totalCorrect: 0 })).toBe(1);
    expect(schoolLevel({ totalCorrect: 11 })).toBe(1);
    expect(schoolLevel({ totalCorrect: 12 })).toBe(2);
    expect(schoolLevel({ totalCorrect: 24 })).toBe(3);
    expect(schoolLevel(undefined)).toBe(1);
  });
});

describe('M7 许愿 × 旅行集成（trip 保底未收集明信片）', () => {
  const DEFAULT_POSES = ['look', 'wave', 'sleep']; // 与 trip.js 一致：节点未定义 poses 时回落
  const posesOf = (n) => (n.poses?.length ? n.poses : DEFAULT_POSES);

  function allCards(w) {
    const ids = [];
    for (const n of w.map.nodes) for (const p of posesOf(n)) ids.push(`${w.id}-${n.id}-${p}`);
    return ids;
  }

  function departWith(album, wish) {
    const s = initState(T0, mulberry32(7), itemsJson.starterKit);
    s.luggage = { bento: 'bento-plain', charm: 'charm-clover' };
    s.album = album;
    s.quiz.wish = wish;
    const r = depart(s, T0, { worlds: [w1], items: DB });
    return { r, s };
  }

  it('图鉴稀疏时：许愿 → 目的地保底未收集卡，愿望消耗', () => {
    // 每个节点只收第 1 个姿势 → 任意目的地都有未收集姿势
    const album = {};
    for (const n of w1.map.nodes) {
      const poses = posesOf(n);
      for (let i = 0; i < poses.length; i++) {
        if (i === 0) album[`${w1.id}-${n.id}-${poses[i]}`] = true;
      }
    }
    const { r, s } = departWith(album, true);
    expect(r.ok).toBe(true);
    expect(s.trip.walk).toBe(false);
    expect(s.trip.wishFulfilled).toBe(true);
    expect(s.trip.postcards.some((cid) => !album[cid])).toBe(true);
    expect(s.quiz.wish).toBe(false); // 兑现即消耗
  });

  it('世界全收集时：愿望不消耗，留待下次', () => {
    const album = {};
    for (const cid of allCards(w1)) album[cid] = true;
    const { r, s } = departWith(album, true);
    expect(r.ok).toBe(true);
    expect(s.trip.wishFulfilled).toBe(false);
    expect(s.quiz.wish).toBe(true); // 未兑现不消耗
  });

  it('未许愿：不干预（wishFulfilled 恒 false）', () => {
    const album = {};
    for (const cid of allCards(w1)) album[cid] = true;
    const { s } = departWith(album, false);
    expect(s.trip.wishFulfilled).toBe(false);
    expect(s.quiz.wish).toBe(false);
  });
});
