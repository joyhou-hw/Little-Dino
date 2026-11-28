/**
 * 恐龙学堂（ui/scenes/school.js）— M7
 * 答题赢智慧星 → 时间宝石（加速旅行 / 换化石 / 许愿保底明信片）。
 * 交互约定：答题反馈全部卡片内联（无弹窗），答完点「下一题」继续；
 * 各区块（题包/错题本/工坊/周报）支持局部重渲染，避免整页滚动跳顶。
 */
import {
  GEMS, DAILY_STAR_CAP, SAND_FOSSILS, SUBJECT_NAMES,
  schoolLevel, reviewables, weeklyReport,
} from '../../core/quiz.js';
import { toast } from '../widgets.js';
import { sfx } from '../sfx.js';

const GRADE_LABELS = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
const WEEKDAYS = '日一二三四五六';
const HOUR = 3600_000;

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/** 周报柱条的日期标签：最后一列「今」，其余显示星期 */
function dayLabel(dayKey, isToday) {
  if (isToday) return '今';
  const [y, m, d] = dayKey.split('-').map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

export function renderSchool(el, state, actions, now, ctx) {
  const q = state.quiz;
  const quizDb = ctx?.quiz ?? null;

  el.innerHTML = `
    <div class="page school-page">
      <h2 class="page-title">恐龙学堂</h2>
      <p class="shop-sub">答题赢智慧星 ⭐，攒够换时间宝石 · 答对 12 题升 1 级</p>
      <div class="school-stats">
        <span class="stat-chip" title="累计答对题数每 12 题升 1 级">学堂 Lv.${schoolLevel(q)}</span>
        <span class="stat-chip chip-star">⭐ ${q.stars}</span>
        <span class="stat-chip">今日 ${q.starsToday}/${DAILY_STAR_CAP} ⭐</span>
        <span class="stat-chip">连对 ${q.streak}</span>
        ${q.wish ? '<span class="stat-chip chip-wish">许愿中 · 下次旅行必得新明信片</span>' : ''}
      </div>
      <section class="school-sec" data-sec="grade">
        <h3 class="sec-title">年级 <em>按课本进度出题</em></h3>
        <div class="sec-body"></div>
      </section>
      <section class="school-sec" data-sec="sets">
        <h3 class="sec-title">今日题包 <em>答对 +1⭐ · 连对 3 题 +1⭐</em></h3>
        <div class="sec-body"></div>
      </section>
      <section class="school-sec" data-sec="wrong">
        <h3 class="sec-title">错题本 <em>次日复习答对 +0.5⭐</em></h3>
        <div class="sec-body"></div>
      </section>
      <section class="school-sec" data-sec="gems">
        <h3 class="sec-title">时间宝石工坊 <em>加速 · 化石 · 许愿</em></h3>
        <div class="sec-body"></div>
      </section>
      <section class="school-sec" data-sec="report">
        <h3 class="sec-title">家长周报 <em>最近 7 天 · 只存在本机</em></h3>
        <div class="sec-body"></div>
      </section>
    </div>`;

  const secBody = (key) => el.querySelector(`.school-sec[data-sec="${key}"] .sec-body`);

  const reSets = () => { renderSets(); };
  const reWrong = () => { renderWrong(); };
  const reGems = () => { renderGems(); };
  const reReport = () => { renderReport(); };

  /* ---------- 年级 ---------- */
  function renderGrade() {
    const body = secBody('grade');
    body.innerHTML = `<div class="grade-row">${GRADE_LABELS
      .map((l, i) => `<button class="grade-btn${q.grade === i + 1 ? ' active' : ''}" data-g="${i + 1}">${l}</button>`)
      .join('')}</div>`;
    body.querySelectorAll('.grade-btn').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      const r = await actions.quizGrade(Number(b.dataset.g));
      if (r && r.ok && !r.changed) b.disabled = false; // 同级点击：仅恢复按钮
    }));
  }

  /* ---------- 今日题包 ---------- */
  function renderSets() {
    const body = secBody('sets');
    if (!quizDb) {
      body.innerHTML = '<p class="empty-hint">题库加载失败，刷新页面试试</p>';
      return;
    }
    const sets = q.sets ?? [];
    if (!sets.length) {
      body.innerHTML = '<p class="empty-hint">今天的题包还没生成，等下一分钟自动刷新</p>';
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'quiz-sets';
    sets.forEach((set, i) => wrap.appendChild(setCard(i, set, false)));
    if (q.bonus) wrap.appendChild(setCard(3, q.bonus, true));
    body.innerHTML = '';
    body.appendChild(wrap);
  }

  /** 一组题包卡片（内联答题状态机） */
  function setCard(setIdx, set, isBonus) {
    const card = document.createElement('div');
    card.className = 'quiz-card' + (isBonus ? ' quiz-bonus' : '');
    card.dataset.idx = String(setIdx);
    const subject = SUBJECT_NAMES[set.subject] ?? set.subject;

    const renderState = () => {
      card.innerHTML = `
        <div class="quiz-head">
          <span class="quiz-subj">${isBonus ? '奖励题包 · ' : ''}${subject}</span>
          <span class="quiz-progress">${set.done
    ? `完成 ${set.correct}/${set.ids.length}`
    : `第 ${set.cur + 1} / ${set.ids.length} 题`}</span>
        </div>
        <div class="quiz-body"></div>`;
      const bodyEl = card.querySelector('.quiz-body');
      if (set.done) {
        bodyEl.innerHTML = set.correct === set.ids.length
          ? '<p class="quiz-done perfect">满分通过，你太厉害了！</p>'
          : `<p class="quiz-done">完成！答对 ${set.correct} 题，错题已收进错题本</p>`;
        return;
      }
      if (set.cur === 0 && !card.dataset.started) {
        bodyEl.innerHTML = `
          <p class="quiz-intro">${subject}题包共 3 题，答对就能得智慧星</p>
          <button class="quiz-start">开始答题</button>`;
        bodyEl.querySelector('.quiz-start').addEventListener('click', () => {
          card.dataset.started = '1';
          showQuestion(bodyEl);
        });
      } else {
        showQuestion(bodyEl);
      }
    };

    const showQuestion = (bodyEl) => {
      const question = quizDb?.subjects?.[set.subject]?.find((x) => x.id === set.ids[set.cur]);
      if (!question) {
        bodyEl.innerHTML = '<p class="empty-hint">这道题走丢了…</p>';
        return;
      }
      bodyEl.innerHTML = `
        <p class="quiz-q"><span class="quiz-topic">${esc(question.topic)}</span>${esc(question.q)}</p>
        <div class="quiz-opts">
          ${question.options.map((o, i) => `<button class="opt-btn" data-i="${i}">
            <span class="opt-key">${'ABCD'[i]}</span><span>${esc(o)}</span>
          </button>`).join('')}
        </div>
        <div class="quiz-result-slot"></div>`;
      bodyEl.querySelectorAll('.opt-btn').forEach((btn) => btn.addEventListener('click', () => {
        onPick(bodyEl, Number(btn.dataset.i), btn, question);
      }));
    };

    const onPick = (bodyEl, picked, btn, question) => {
      const res = actions.quizAnswer(setIdx, picked);
      if (!res.ok) return;
      sfx(res.correct ? 'right' : 'wrong');
      bodyEl.querySelectorAll('.opt-btn').forEach((b) => {
        b.disabled = true;
        if (Number(b.dataset.i) === res.correctIdx) b.classList.add('good');
      });
      if (!res.correct) btn.classList.add('bad');
      const slot = bodyEl.querySelector('.quiz-result-slot');
      slot.innerHTML = `
        <p class="quiz-verdict ${res.correct ? 'good' : 'bad'}">${
    res.correct
      ? (res.gain > 0 ? `答对了！+${res.gain} ⭐` : '答对了！今日星已满，当巩固知识啦')
      : '答错了，正确答案已亮出'
  }</p>
        ${res.bonusHit ? '<p class="quiz-streak">连对 3 题，奖励 +1 ⭐</p>' : ''}
        <p class="quiz-explain">${esc(question.explain)}</p>
        <button class="quiz-next">${set.done ? (setIdx === 3 ? '完成奖励题包' : '完成本组') : '下一题'}</button>`;
      slot.querySelector('.quiz-next').addEventListener('click', () => {
        if (res.bonusUnlocked) toast('三组全对！奖励题包已解锁');
        if (set.done) {
          reSets();
          const again = el.querySelector(`.quiz-card[data-idx="${setIdx}"]`);
          if (again) again.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          renderState();
        }
      });
    };

    renderState();
    return card;
  }

  /* ---------- 错题本 ---------- */
  function renderWrong() {
    const body = secBody('wrong');
    const wrongs = q.wrong ?? [];
    if (!wrongs.length) {
      body.innerHTML = '<p class="empty-hint">错题本空空的，继续保持！</p>';
      return;
    }
    const revIdx = new Set(reviewables(state, now).map((r) => r.idx));
    const wrap = document.createElement('div');
    wrap.className = 'wrong-list';
    wrongs.slice(0, 12).forEach((w, i) => wrap.appendChild(wrongRow(w, i, revIdx.has(i))));
    body.innerHTML = '';
    body.appendChild(wrap);
    if (wrongs.length > 12) {
      const more = document.createElement('p');
      more.className = 'empty-hint';
      more.textContent = `还有 ${wrongs.length - 12} 题收在本子里`;
      body.appendChild(more);
    }
  }

  function wrongRow(w, idx, reviewable) {
    const row = document.createElement('div');
    row.className = 'wrong-row' + (reviewable ? '' : ' locked');
    row.innerHTML = `
      <div class="wrong-head">
        <span class="wrong-topic">${esc(w.topic)}</span>
        <span class="wrong-meta">${w.wrongCount > 1 ? `错过 ${w.wrongCount} 次 · ` : ''}${reviewable ? '可复习 +0.5⭐' : '明天可以复习'}</span>
      </div>
      <p class="wrong-q">${esc(w.q)}</p>
      <div class="wrong-body"></div>`;
    if (reviewable) {
      row.addEventListener('click', () => {
        const bd = row.querySelector('.wrong-body');
        if (bd.childElementCount) { bd.innerHTML = ''; return; } // 再点收起
        bd.innerHTML = `
          <div class="quiz-opts">
            ${w.options.map((o, i) => `<button class="opt-btn" data-i="${i}">
              <span class="opt-key">${'ABCD'[i]}</span><span>${esc(o)}</span>
            </button>`).join('')}
          </div>
          <div class="quiz-result-slot"></div>`;
        bd.querySelectorAll('.opt-btn').forEach((btn) => btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const res = actions.quizReview(idx, Number(btn.dataset.i));
          if (!res.ok) return;
          sfx(res.correct ? 'right' : 'wrong');
          bd.querySelectorAll('.opt-btn').forEach((b) => {
            b.disabled = true;
            if (Number(b.dataset.i) === res.correctIdx) b.classList.add('good');
          });
          if (!res.correct) btn.classList.add('bad');
          const slot = bd.querySelector('.quiz-result-slot');
          slot.innerHTML = `
            <p class="quiz-verdict ${res.correct ? 'good' : 'bad'}">${
            res.correct
              ? (res.gain > 0 ? `复习通过！+${res.gain} ⭐，移出错题本` : '复习通过！今日星已满')
              : '又错了，这道题明天再来复习'
          }</p>
            <p class="quiz-explain">${esc(w.explain)}</p>`;
          setTimeout(reWrong, res.correct ? 900 : 2200);
        }));
      });
    }
    return row;
  }

  /* ---------- 时间宝石工坊 ---------- */
  function gemIco(tier) {
    if (tier === 'shard') {
      return `<svg class="gem-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l6 6-6 12L6 9z" fill="#7ec8e3" stroke="#4a9cc4" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    }
    if (tier === 'sand') {
      return `<svg class="gem-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 6 5 7 5 9s-5 3-5 9M17 3c0 6-5 7-5 9s5 3 5 9" fill="none" stroke="#e8a44c" stroke-width="1.8" stroke-linecap="round"/></svg>`;
    }
    return `<svg class="gem-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 7-7 13L5 9z" fill="#b48ce0" stroke="#8a5fc9" stroke-width="1.4" stroke-linejoin="round"/><path d="M5 9h14M12 2l-3 7 3 13 3-13z" fill="none" stroke="#8a5fc9" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
  }

  function renderGems() {
    const body = secBody('gems');
    const canAcc = !!state.trip && state.trip.returnAt - now > 60_000;
    const rows = ['shard', 'sand', 'core'].map((tier) => {
      const t = GEMS[tier];
      const owned = q.gems[tier] ?? 0;
      const has = owned > 0;
      return `<div class="gem-row" data-tier="${tier}">
        <span class="gem-ico">${gemIco(tier)}</span>
        <div class="gem-main">
          <p class="gem-name">${t.name} <em>× ${owned}</em></p>
          <p class="gem-desc">${t.desc}</p>
          <div class="gem-uses">
            <button class="use-btn" data-use="accel" ${has && canAcc ? '' : 'disabled'}>加速 ${t.hours} 小时</button>
            ${tier === 'sand' ? `<button class="use-btn" data-use="fossil" ${has ? '' : 'disabled'}>换 ${SAND_FOSSILS} 化石碎片</button>` : ''}
            ${tier === 'core' ? `<button class="use-btn" data-use="wish" ${has && !q.wish ? '' : 'disabled'}>许愿</button>` : ''}
          </div>
        </div>
        <button class="gem-buy" data-buy="${tier}" ${q.stars >= t.cost ? '' : 'disabled'}>⭐${t.cost} 兑换</button>
      </div>`;
    }).join('');
    body.innerHTML = `<div class="gem-rows">${rows}</div>`;

    body.querySelectorAll('.gem-buy').forEach((b) => b.addEventListener('click', () => {
      const r = actions.quizBuyGem(b.dataset.buy);
      if (!r.ok) { toast('智慧星不够，先去答今天的题包吧'); return; }
      sfx('coin');
      toast(`兑换成功：${GEMS[b.dataset.buy].name} × 1`);
      reGems();
    }));

    body.querySelectorAll('.use-btn').forEach((b) => b.addEventListener('click', () => {
      const tier = b.closest('.gem-row').dataset.tier;
      const use = b.dataset.use;
      if (use === 'accel') {
        const r = actions.quizAccelerate(tier);
        if (!r.ok) {
          toast(r.reason === 'home-soon' ? '小恐龙马上到家啦，别浪费宝石' : '小恐龙在家，没有可加速的旅行');
          return;
        }
        const hrs = Math.round((r.savedMs / HOUR) * 10) / 10;
        sfx('coin');
        toast(`时间宝石生效！旅行快了 ${hrs} 小时`);
        reGems();
      } else if (use === 'fossil') {
        const r = actions.quizFossils();
        if (!r.ok) { toast('时之沙不够'); return; }
        sfx('coin');
        toast(`换到 ${SAND_FOSSILS} 枚化石碎片！`);
        reGems();
      } else {
        const r = actions.quizWish();
        if (!r.ok) { toast(r.reason === 'wished' ? '已经在许愿中啦' : '时之核不够'); return; }
        sfx('wish');
        toast('许愿成功：下次旅行一定带回没集到的明信片');
        actions.refresh();
      }
    }));
  }

  /* ---------- 家长周报 ---------- */
  function renderReport() {
    const body = secBody('report');
    const rep = weeklyReport(state, now);
    const maxAns = Math.max(1, ...rep.days.map((d) => d.answered));
    body.innerHTML = `
      <div class="rep-bars">
        ${rep.days.map((d, i) => `
          <div class="rep-col">
            <div class="rep-track"><div class="rep-bar" style="height:${Math.round((d.answered / maxAns) * 100)}%"></div></div>
            <span class="rep-label">${dayLabel(d.day, i === 6)}</span>
          </div>`).join('')}
      </div>
      <p class="rep-line">本周答题 <b>${rep.answered}</b> 题 · 正确率 <b>${rep.accuracy == null ? '—' : rep.accuracy + '%'}</b> · 学习 <b>${rep.activeDays}</b> 天</p>
      <p class="rep-line">获得 <b>⭐ ${rep.stars}</b> · 学堂 <b>Lv.${rep.level}</b> · 最高连对 <b>${rep.bestStreak}</b></p>
      <p class="rep-line">错题本剩 <b>${rep.wrongLeft}</b> 题待复习</p>`;
  }

  renderGrade();
  renderSets();
  renderWrong();
  renderGems();
  renderReport();
}
