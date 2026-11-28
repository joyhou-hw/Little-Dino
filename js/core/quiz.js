/**
 * 恐龙学堂引擎（core/quiz.js）— M7
 * 答题 → 智慧星 → 时间宝石：宝石可加速旅行 / 兑换化石 / 许愿保底明信片。
 *
 * 每日节奏：3 组基础题包（语文/数学/自然常识 各 3 题）自动按自然日刷新；
 *   答对 +1 星、连对每满 3 题额外 +1；9 题全对解锁第 4 组奖励题包；
 *   每日星数封顶 12（基础 9 + 连对奖励 3）。
 * 错题本：答错不惩罚，进错题本；次日复习答对 +0.5 星并移出。
 * 题库（data/quiz/g1~g6.json）由 UI 层 fetch 后作为 quizDb 注入。
 *
 * 约定：本模块为纯函数（不触碰 DOM / localStorage / Date.now），
 *       now 由调用方注入，种子化 rng 用 saveId+日期派生（同日题包恒定）。
 */
import { mulberry32, hashSeed } from './rng.js';

/** 每日智慧星上限（基础 9 + 连对奖励 3，封顶 12） */
export const DAILY_STAR_CAP = 12;
/** 错题复习答对得 0.5 星 */
export const REVIEW_STAR = 0.5;
/** 连对每满 3 题，额外 +1 星 */
export const STREAK_BONUS = 3;
/** 每答对 12 题升 1 级学堂 */
export const LEVEL_PER = 12;
/** 错题本容量上限（防爆档，超出丢最旧） */
export const WRONG_CAP = 50;

/** 时间宝石三档：星价 × 可加速时长 */
export const GEMS = {
  shard: { name: '时之屑', cost: 3, hours: 2, desc: '旅行加速 2 小时' },
  sand: { name: '时之沙', cost: 10, hours: 8, desc: '旅行加速 8 小时，或换 3 枚化石碎片' },
  core: { name: '时之核', cost: 25, hours: 24, desc: '旅行加速 24 小时，或许愿：下次旅行必得未收集的明信片' },
};

/** 1 枚时之沙可换的化石碎片数 */
export const SAND_FOSSILS = 3;

export const SUBJECTS = ['chinese', 'math', 'nature'];
export const SUBJECT_NAMES = { chinese: '语文', math: '数学', nature: '自然常识' };

const HOUR = 3600_000;
const MIN = 60_000;

/** 本地日历日 key（与 engine.dayKey 同规则；独立实现避免与 engine 循环依赖） */
function dayKeyOf(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/* ---------------- 状态 ---------------- */

/** M7 学堂状态（挂在 state.quiz，v6 起随存档迁移） */
export function initQuiz() {
  return {
    grade: 3,          // 年级（1~6，题库按此加载）
    day: null,         // 当前题包的日 key
    sets: [],          // 3 组基础题包 [{subject, ids, cur, correct, done}]
    bonus: null,       // 全对解锁的第 4 组（结构同 sets 元素）
    stars: 0,          // 智慧星余额
    starsToday: 0,     // 今日已获星（计入封顶）
    answeredToday: 0,
    correctToday: 0,
    streak: 0,         // 当前连对（跨组累计，跨天重置）
    bestStreak: 0,
    wrong: [],         // 错题本（题目快照，跨年级自包含）
    gems: { shard: 0, sand: 0, core: 0 },
    wish: false,       // 许愿中：下次完整旅行必得未收集明信片
    totalAnswered: 0,
    totalCorrect: 0,
    history: [],       // 最近 14 天每日成绩（家长周报用）
  };
}

/** 学堂等级：每答对 12 题升 1 级（Lv.1 起） */
export function schoolLevel(quiz) {
  return 1 + Math.floor((quiz?.totalCorrect ?? 0) / LEVEL_PER);
}

/* ---------------- 每日题包 ---------------- */

/** 从池中不重复抽 n 题（部分 Fisher-Yates） */
function pickN(rng, pool, n) {
  const arr = pool.slice();
  const out = [];
  const take = Math.min(n, arr.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(rng() * (arr.length - i));
    [arr[i], arr[j]] = [arr[j], arr[i]];
    out.push(arr[i]);
  }
  return out;
}

/** 一组题包：排除错题本中的题，池不足时回落全量 */
function drawSet(rng, subject, quizDb, wrongIds) {
  const all = quizDb?.subjects?.[subject] ?? [];
  let pool = all.filter((q) => !wrongIds.has(q.id));
  if (pool.length < 3) pool = all; // 极端兜底：错题占满该科目池
  const picked = pickN(rng, pool, 3);
  return { subject, ids: picked.map((q) => q.id), cur: 0, correct: 0, done: false };
}

/**
 * 每日题包刷新（幂等）：跨天重置计数并入 history；题库未加载时保持旧态等加载。
 * 由 main.onWake 每次唤醒调用（页面打开 / 切回标签页 / 每分钟）。
 * @returns {{changed: boolean}} 是否发生了状态变化（变化后需 save）
 */
export function ensureDaily(state, now, quizDb) {
  const q = state.quiz ?? (state.quiz = initQuiz());
  const today = dayKeyOf(now);
  if (q.day === today && q.sets.length > 0) return { changed: false };
  if (!quizDb) return { changed: false }; // 题库未加载：等加载完成后同日补生成

  if (q.day != null && q.day !== today) {
    // 跨天：昨日成绩入 history（有活动才记）
    if (q.answeredToday > 0 || q.starsToday > 0) {
      q.history.push({
        day: q.day,
        answered: q.answeredToday,
        correct: q.correctToday,
        stars: q.starsToday,
      });
      q.history = q.history.slice(-14);
    }
    q.day = today;
    q.starsToday = 0;
    q.answeredToday = 0;
    q.correctToday = 0;
    q.streak = 0;
    q.bonus = null;
  } else {
    // 首次生成 / 同日补生成（题库迟到）：只补题包，不动计数
    q.day = today;
  }

  const rng = mulberry32(hashSeed(`${state.saveId}|quiz|${today}`));
  const wrongIds = new Set(q.wrong.map((w) => w.id));
  q.sets = SUBJECTS.map((s) => drawSet(rng, s, quizDb, wrongIds));
  return { changed: true };
}

/** 全对解锁的第 4 组：混合三科随机一科抽 3 题 */
function drawBonus(saveId, day, quizDb) {
  const rng = mulberry32(hashSeed(`${saveId}|quiz-bonus|${day}`));
  const subject = SUBJECTS[Math.floor(rng() * SUBJECTS.length)];
  return drawSet(rng, subject, quizDb, new Set());
}

/* ---------------- 答题 ---------------- */

/** 组内第 cur 题的题面（quizDb 按年级加载） */
function findQuestion(quizDb, set) {
  return quizDb?.subjects?.[set.subject]?.find((q) => q.id === set.ids[set.cur]) ?? null;
}

/** 入账星星（受每日封顶约束），返回实际入账数 */
function addStars(q, n) {
  const room = Math.max(0, DAILY_STAR_CAP - q.starsToday);
  const real = Math.min(n, room);
  q.starsToday += real;
  q.stars += real;
  return real;
}

/** 答错入错题本（快照自包含；同题再错计数 +1） */
function pushWrong(q, question, subject, day) {
  const existing = q.wrong.find((w) => w.id === question.id);
  if (existing) {
    existing.wrongCount += 1;
    existing.addedDay = day;
    return;
  }
  q.wrong.push({
    id: question.id,
    grade: q.grade,
    subject,
    topic: question.topic,
    q: question.q,
    options: [...question.options],
    answer: question.answer,
    explain: question.explain,
    addedDay: day,
    wrongCount: 1,
  });
  if (q.wrong.length > WRONG_CAP) q.wrong = q.wrong.slice(-WRONG_CAP);
}

/**
 * 答基础/奖励题包：setIdx 0~2 为基础组，3 为奖励组。
 * @returns {{ok, reason?, correct?, gain?, bonusUnlocked?, question?, correctIdx?}}
 */
export function answer(state, setIdx, choice, now, quizDb) {
  const q = state.quiz;
  const set = setIdx === 3 ? q?.bonus : q?.sets?.[setIdx];
  if (!q || !set || set.done) return { ok: false, reason: 'no-set' };
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) return { ok: false, reason: 'no-choice' };
  const question = findQuestion(quizDb, set);
  if (!question) return { ok: false, reason: 'no-bank' };

  const correct = choice === question.answer;
  set.cur += 1;
  set.done = set.cur >= set.ids.length;
  q.answeredToday += 1;
  q.totalAnswered += 1;

  let gain = 0;
  let bonusHit = false;
  if (correct) {
    set.correct += 1;
    q.correctToday += 1;
    q.totalCorrect += 1;
    q.streak += 1;
    q.bestStreak = Math.max(q.bestStreak, q.streak);
    gain = addStars(q, 1);
    if (q.streak % STREAK_BONUS === 0) {
      const b = addStars(q, 1);
      gain += b;
      bonusHit = b > 0;
    }
  } else {
    q.streak = 0;
    pushWrong(q, question, set.subject, dayKeyOf(now));
  }

  // 3 组基础题全部满分 → 解锁第 4 组
  let bonusUnlocked = false;
  if (
    !q.bonus && q.sets.length === 3 &&
    q.sets.every((s) => s.done && s.correct === s.ids.length)
  ) {
    q.bonus = drawBonus(state.saveId, q.day, quizDb);
    bonusUnlocked = !!q.bonus;
  }

  return { ok: true, correct, gain, bonusHit, bonusUnlocked, question, correctIdx: question.answer };
}

/** 今日可复习的错题（昨天及更早答错的），带原索引 */
export function reviewables(state, now) {
  const today = dayKeyOf(now);
  const q = state.quiz;
  if (!q) return [];
  return q.wrong
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => entry.addedDay !== today);
}

/**
 * 复习错题：答对 +0.5 星并移出错题本；答错再等一天（addedDay 顺延）。
 * @returns {{ok, reason?, correct?, gain?, question?, correctIdx?}}
 */
export function reviewAnswer(state, idx, choice, now) {
  const q = state.quiz;
  const w = q?.wrong?.[idx];
  if (!w) return { ok: false, reason: 'no-entry' };
  const today = dayKeyOf(now);
  if (w.addedDay === today) return { ok: false, reason: 'not-today' };
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) return { ok: false, reason: 'no-choice' };

  const correct = choice === w.answer;
  q.answeredToday += 1;
  q.totalAnswered += 1;
  let gain = 0;
  if (correct) {
    q.correctToday += 1;
    q.totalCorrect += 1;
    q.streak += 1;
    q.bestStreak = Math.max(q.bestStreak, q.streak);
    gain = addStars(q, REVIEW_STAR);
    q.wrong.splice(idx, 1);
  } else {
    q.streak = 0;
    w.wrongCount += 1;
    w.addedDay = today;
  }
  return { ok: true, correct, gain, question: w, correctIdx: w.answer };
}

/* ---------------- 年级 ---------------- */

/** 切换年级：清题包待重生成；今日计数（星/连对）保留，防止换年级刷星 */
export function setGrade(state, grade) {
  const q = state.quiz;
  if (!Number.isInteger(grade) || grade < 1 || grade > 6) return { ok: false, reason: 'no-grade' };
  if (!q || q.grade === grade) return { ok: true, changed: false };
  q.grade = grade;
  q.day = null;
  q.sets = [];
  q.bonus = null;
  return { ok: true, changed: true };
}

/* ---------------- 宝石三档与用途 ---------------- */

/** 智慧星 → 时间宝石 */
export function buyGem(state, tier) {
  const t = GEMS[tier];
  const q = state.quiz;
  if (!t || !q) return { ok: false, reason: 'no-tier' };
  if ((q.stars ?? 0) < t.cost) return { ok: false, reason: 'poor' };
  q.stars -= t.cost;
  q.gems[tier] = (q.gems[tier] ?? 0) + 1;
  return { ok: true, stars: q.stars, gems: { ...q.gems } };
}

/** 旅行加速：消耗宝石，returnAt 前移（至少保留 1 分钟，由下一次唤醒结算归家） */
export function accelerateTrip(state, tier, now) {
  const t = GEMS[tier];
  const q = state.quiz;
  if (!t || !q) return { ok: false, reason: 'no-tier' };
  if (!state.trip) return { ok: false, reason: 'no-trip' };
  if ((q.gems[tier] ?? 0) <= 0) return { ok: false, reason: 'no-gem' };
  const remain = state.trip.returnAt - now;
  if (remain <= MIN) return { ok: false, reason: 'home-soon' };
  const saved = Math.min(t.hours * HOUR, remain - MIN);
  q.gems[tier] -= 1;
  state.trip.returnAt -= saved;
  return { ok: true, savedMs: saved, newReturnAt: state.trip.returnAt };
}

/** 1 枚时之沙 → 3 枚化石碎片 */
export function tradeFossils(state) {
  const q = state.quiz;
  if (!q || (q.gems.sand ?? 0) <= 0) return { ok: false, reason: 'no-gem' };
  q.gems.sand -= 1;
  state.fossils = (state.fossils ?? 0) + SAND_FOSSILS;
  return { ok: true, fossils: state.fossils };
}

/** 许愿：1 枚时之核 → 下次完整旅行必得 1 张未收集明信片 */
export function makeWish(state) {
  const q = state.quiz;
  if (!q) return { ok: false, reason: 'no-quiz' };
  if (q.wish) return { ok: false, reason: 'wished' };
  if ((q.gems.core ?? 0) <= 0) return { ok: false, reason: 'no-gem' };
  q.gems.core -= 1;
  q.wish = true;
  return { ok: true };
}

/* ---------------- 家长周报 ---------------- */

/** 最近 7 天（含今日）答题统计（本地展示，不上传） */
export function weeklyReport(state, now) {
  const q = state.quiz;
  const today = dayKeyOf(now);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const key = dayKeyOf(now - i * 24 * HOUR);
    let rec = q?.history?.find((h) => h.day === key);
    if (key === today && q?.day === today) {
      rec = { day: key, answered: q.answeredToday, correct: q.correctToday, stars: q.starsToday };
    }
    days.push(rec ?? { day: key, answered: 0, correct: 0, stars: 0 });
  }
  const answered = days.reduce((n, d) => n + d.answered, 0);
  const correct = days.reduce((n, d) => n + d.correct, 0);
  return {
    days,
    activeDays: days.filter((d) => d.answered > 0).length,
    answered,
    correct,
    stars: days.reduce((n, d) => n + d.stars, 0),
    accuracy: answered ? Math.round((correct / answered) * 100) : null,
    level: schoolLevel(q),
    bestStreak: q?.bestStreak ?? 0,
    wrongLeft: q?.wrong?.length ?? 0,
  };
}
