(function () {
  'use strict';
  const E = window.Engine, P = window.PUZZLES;
  const $ = (id) => document.getElementById(id);
  const LEVELS = [
    { id: 'easy', name: 'やさしい', note: 'はじめての人に' },
    { id: 'normal', name: 'ふつう', note: '7×7' },
    { id: 'hard', name: '難しい', note: '9×9' },
    { id: 'oni', name: 'おに', note: '10×10 から 12×12' },
  ];
  // 赤 水色 黄 緑 むらさき 白 オレンジ 青緑 灰色 ピンク 青 黄緑。どの2色も、はっきりちがって見えるように選んだ
  const ROOMS = ['#ff5f5c', '#74d2ff', '#ffe03d', '#3fae4c', '#b76bf2', '#ffffff', '#ef8a17', '#149a96', '#a0969a', '#ffb3e2', '#4880ff', '#c2f56e'];
  // 色と色のちがい(目で見た感じに近い計算)
  const LAB = ROOMS.map((h) => {
    const [R, G, B] = [1, 3, 5].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const l = Math.cbrt(.4122 * R + .5363 * G + .0515 * B), m = Math.cbrt(.2119 * R + .6807 * G + .1074 * B), s = Math.cbrt(.0883 * R + .2817 * G + .63 * B);
    return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
  });
  const near = LAB.map((a) => LAB.map((b) => 1 / (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + .01) ** 4));
  /** となり合う部屋が似た色にならないように、部屋の色を決める。同じ問題なら、いつも同じ色になる。 */
  function paintRooms(n, reg) {
    const touch = new Set();
    reg.forEach((g, i) => { for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const x = i % n + dx, y = Math.floor(i / n) + dy; if (x >= 0 && x < n && y < n && reg[y * n + x] !== g) touch.add(Math.min(g, reg[y * n + x]) * 16 + Math.max(g, reg[y * n + x])); } });
    const pairs = [...touch].map((k) => [k >> 4, k & 15]), pick = ROOMS.map((_, i) => i), bad = () => pairs.reduce((t, [a, b]) => t + near[pick[a]][pick[b]], 0);
    for (let now = bad(), moved = true; moved;) {
      moved = false;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < ROOMS.length; b++) {
        [pick[a], pick[b]] = [pick[b], pick[a]]; const t = bad();
        if (t < now - 1e-9) { now = t; moved = true; } else [pick[a], pick[b]] = [pick[b], pick[a]];
      }
    }
    return pick.map((i) => ROOMS[i]);
  }
  const EMPTY = 0, CROSS = 1, GHOST = 2, AUTO = 3;

  // ---------- 絵 ----------
  const ghost = (kind) => House.svg('0 0 100 100', House.ghost(kind));

  // ---------- 保存 ----------
  const KEY = 'obake-puzzle-1';
  const store = { clear: {}, set: { sound: true, auto: true, gentle: false, hold: false }, game: null, seenRules: false };
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.assign(store, old, { set: Object.assign(store.set, old.set) });
  } catch (e) { /* こわれていたら最初から */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* 保存できなくても遊べる */ } };

  // ---------- 音 ----------
  let audio;
  function beep(notes) {
    if (!store.set.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      notes.forEach(([f, at, len]) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
      });
    } catch (e) { /* 音が出なくても続ける */ }
  }
  const SE = {
    mark: () => beep([[420, 0, 0.05]]),
    ghost: () => beep([[520, 0, 0.12], [780, 0.08, 0.2]]),
    miss: () => beep([[200, 0, 0.18], [150, 0.12, 0.25]]),
    win: () => beep([[523, 0, 0.18], [659, 0.12, 0.18], [784, 0.24, 0.18], [1046, 0.36, 0.45]]),
  };

  // ---------- 画面の切りかえ ----------
  const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const levelOf = (id) => LEVELS.find((l) => l.id === id);
  let screen = 'home', shownLevel = 'easy';
  function go(name) {
    keep();
    screen = name;
    for (const s of ['home', 'stages', 'play']) $(s).hidden = s !== name;
    $('toast').hidden = true;
    if (name === 'home') drawHome();
    if (name === 'stages') drawStages();
    if (name === 'stages') showRoom(); else window.scrollTo(0, 0);
  }

  function drawHome() {
    $('levels').innerHTML = '';
    for (const l of LEVELS) {
      const b = document.createElement('button'), done = P[l.id].filter((_, i) => store.clear[l.id + i]).length;
      b.className = l.id;
      b.innerHTML = House.mini(l.id) + '<b>' + l.name + '</b><small>' + l.note + '<br>' + done + ' / ' + P[l.id].length + ' クリア</small>';
      b.onclick = () => { shownLevel = l.id; focus = -1; go('stages'); };
      $('levels').append(b);
    }
    const g = store.game;
    $('resume').hidden = !g;
    if (g) $('resume').textContent = '続きから(' + levelOf(g.level).name + ' ' + (g.index + 1) + ')';
  }

  // ステージの家。下の階が1番で、クリアするたびに上へのぼる
  const PER = 4; // 1階あたりの部屋の数
  // おには1問ずつ。前の問題をクリアすると開く(クリア済みと、遊びかけの問題はいつでも遊べる)
  const canPlay = (level, i) => level !== 'oni' || i === 0 || !!store.clear[level + i] || !!store.clear[level + (i - 1)] || !!(store.game && store.game.level === level && store.game.index === i);
  let toastT;
  function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 2200); }
  let focus = -1; // 直前に遊んだ部屋。もどった時にそこを見せる
  function drawStages() {
    const list = P[shownLevel], t = House.THEMES[shownLevel], rows = Math.ceil(list.length / PER), grid = $('stageGrid');
    const done = list.filter((_, i) => store.clear[shownLevel + i]).length, next = list.findIndex((_, i) => !store.clear[shownLevel + i]);
    $('stagesTitle').innerHTML = t.house + '<small>' + levelOf(shownLevel).name + '　住んでいるおばけ ' + done + '/' + list.length + '</small>';
    $('stages').className = 'screen house-' + shownLevel;
    for (const k of ['wall', 'slab', 'trim']) $('stages').style.setProperty('--h' + k, t[k]);
    $('roof').innerHTML = House.roof(shownLevel); $('garden').innerHTML = House.garden(shownLevel);
    grid.innerHTML = '';
    list.forEach((p, i) => {
      const c = store.clear[shownLevel + i], b = document.createElement('button'), on = store.game && store.game.level === shownLevel && store.game.index === i;
      const state = c ? (c.perfect ? 'perfect' : 'done') : i === next ? 'next' : canPlay(shownLevel, i) ? 'dark' : 'locked';
      b.className = state; b.style.gridRow = rows - Math.floor(i / PER); b.style.gridColumn = i % PER + 1;
      b.innerHTML = House.room(i, state, t.trim) + (on || state === 'next' ? '<em>' + (on ? '続き' : '次') + '</em>' : '') +
        (state === 'next' ? '<i>' + ghost(i) + '</i>' : '') + '<span><b>' + (i + 1) + '</b> ' + (c ? (c.best ? clock(c.best) : 'クリア') : p.n + '×' + p.n) + '</span>';
      b.setAttribute('aria-label', (i + 1) + '番 ' + p.n + '×' + p.n + (c ? ' クリア済み' : state === 'locked' ? ' まだ開いていない' : ''));
      b.onclick = () => { if (state === 'locked') { SE.mark(); toast('前の問題をクリアすると開くよ'); return; } focus = i; start(shownLevel, i); };
      grid.append(b);
    });
  }
  function showRoom() {
    const at = focus >= 0 ? focus : Math.max(0, P[shownLevel].findIndex((_, i) => !store.clear[shownLevel + i])), b = $('stageGrid').children[at];
    b.scrollIntoView({ block: 'center' });
  }

  // ---------- パズル ----------
  let G = null, cells = [], tool = CROSS, hint = null, tick = null;
  let memoOn = false; // 「もしも」モード中か
  let fresh = -1; // いま見つけたばかりのマス(現れる演出を1回だけ出す)

  function start(level, index, saved) {
    const p = P[level][index], n = p.n, reg = [...p.r].map((ch) => parseInt(ch, 36));
    const ans = E.solutions(n, reg, 1)[0];
    G = {
      level, index, n, reg, ans: new Set(ans.map((c, r) => r * n + c)), units: E.makeUnits(n, reg),
      marks: saved ? saved.marks.slice() : new Array(n * n).fill(EMPTY),
      hearts: saved ? saved.hearts : 3, misses: saved ? saved.misses : 0, hints: saved ? saved.hints : 0,
      time: saved ? saved.time : 0, undo: [], over: false,
      memo: saved && saved.memo ? saved.memo.slice() : new Array(n * n).fill(EMPTY), // 仮置きの層
      missed: saved && saved.missed ? saved.missed.slice() : [], // まちがいと分かったマス
    };
    shownLevel = level; focus = index; fresh = -1;
    memoOn = G.memo.some((q) => q === CROSS || q === GHOST); // 仮置きの途中なら、もしもモードで再開
    build();
    go('play');
    clearHint();
    draw();
    clearInterval(tick);
    tick = setInterval(() => {
      if (G.over || screen !== 'play' || document.hidden || document.querySelector('dialog[open]')) return;
      G.time++; $('clock').textContent = clock(G.time);
      if (G.time % 5 === 0) keep();
    }, 1000);
  }

  function keep() {
    if (G && !G.over) {
      store.game = { level: G.level, index: G.index, marks: G.marks, hearts: G.hearts, misses: G.misses, hints: G.hints, time: G.time, memo: G.memo, missed: G.missed };
    }
    save();
  }

  function build() {
    const { n, reg } = G, board = $('board'), colors = paintRooms(n, reg);
    board.innerHTML = '';
    board.style.gridTemplate = 'repeat(' + n + ', 1fr) / repeat(' + n + ', 1fr)';
    cells = reg.map((g, i) => {
      const b = document.createElement('button');
      b.className = 'cell'; b.dataset.i = i; b.tabIndex = i ? -1 : 0;
      b.style.setProperty('--room', colors[g]);
      // となりが同じ部屋なら細いすき間、ちがう部屋なら太いすき間
      const edge = (on, j) => (on && reg[j] === g ? '.7px' : '2px');
      b.style.borderWidth = [edge(i >= n, i - n), edge(i % n < n - 1, i + 1), edge(i < n * (n - 1), i + n), edge(i % n > 0, i - 1)].join(' ');
      board.append(b);
      return b;
    });
  }

  /** 盤面を、あいている場所いっぱいに広げる。マスはいつも正方形。 */
  function fit() {
    const f = $('field'), w = Math.min(f.clientWidth, f.clientHeight), b = $('board');
    b.style.width = w + 'px';
    b.style.height = w + 'px';
    b.style.setProperty('--size', w / G.n + 'px');
  }

  function draw() {
    memoAuto();
    const { n, marks, memo } = G;
    $('playTitle').textContent = levelOf(G.level).name + ' ' + (G.index + 1);
    fit();
    marks.forEach((m, i) => {
      const b = cells[i], q = m === EMPTY ? memo[i] : EMPTY;
      b.classList.toggle('x', m === CROSS);
      b.classList.toggle('auto', m === AUTO);
      b.classList.toggle('memo-x', q === CROSS || q === AUTO);
      const look = m === GHOST ? (G.won ? 'won' : 'found') : q === GHOST ? 'memo' : '';
      if ((b.dataset.look || '') !== look) {
        b.dataset.look = look;
        b.innerHTML = look ? ghost(G.reg[i]) : '';
        b.classList.toggle('appear', look === 'found' && i === fresh);
      }
      const num = hint && hint.steps ? hint.steps.indexOf(i) + 1 : 0;
      if (num) b.dataset.num = num; else delete b.dataset.num;
      b.classList.toggle('lit', !!hint && (hint.lit.includes(i) || num > 0));
      b.classList.toggle('goal', !!hint && hint.goal.includes(i));
      b.setAttribute('aria-label', (Math.floor(i / n) + 1) + '行 ' + (i % n + 1) + '列 部屋' + (G.reg[i] + 1) + ' ' +
        (q ? 'もしも ' + ['', 'ばつ', 'おばけ', 'ばつ'][q] : ['空', 'ばつ', 'おばけ', 'ばつ'][m]));
    });
    fresh = -1;
    $('board').classList.toggle('hinting', !!hint);
    $('board').classList.toggle('memo-on', memoOn);
    $('count').textContent = 'おばけ ' + marks.filter((m) => m === GHOST).length + '/' + n;
    $('hearts').textContent = store.set.gentle ? '' : '♥'.repeat(G.hearts) + '♡'.repeat(3 - G.hearts);
    $('hearts').setAttribute('aria-label', '残り ' + G.hearts);
    $('clock').textContent = clock(G.time);
    const anyMemo = memo.some((q) => q === CROSS || q === GHOST);
    $('hintBox').hidden = !hint;
    $('wipe').hidden = $('hint').hidden = memoOn;
    $('memoClear').hidden = $('memoFix').hidden = !memoOn;
    $('memoClear').disabled = $('memoFix').disabled = !anyMemo;
    $('undo').disabled = !G.undo.length;
    $('wipe').disabled = !marks.some(wipable);
    $('toolX').setAttribute('aria-pressed', tool === CROSS);
    $('toolG').setAttribute('aria-pressed', tool === GHOST);
    $('memo').setAttribute('aria-pressed', memoOn);
  }

  const wipable = (m, i) => m === CROSS && !G.missed.includes(i);
  const remember = () => { G.undo.push({ marks: G.marks.slice(), memo: G.memo.slice() }); if (G.undo.length > 100) G.undo.shift(); };
  const back = () => { const u = G.undo.pop(); G.marks = u.marks; G.memo = u.memo; };

  // ---------- もしも(仮置き) ----------
  // 仮の × は、残っている仮のお化けから毎回つけ直す
  function memoAuto() {
    const { memo, marks, n, reg } = G;
    memo.forEach((q, j) => { if (q === AUTO || marks[j] !== EMPTY) memo[j] = EMPTY; });
    if (!store.set.auto) return;
    memo.forEach((q, i) => { if (q === GHOST) memo.forEach((r, j) => { if (r === EMPTY && marks[j] === EMPTY && E.clash(n, reg, i, j)) memo[j] = AUTO; }); });
  }
  function placeMemo(i) {
    if (G.over || G.marks[i] !== EMPTY) return;
    remember();
    G.memo[i] = G.memo[i] === GHOST ? EMPTY : GHOST;
    SE.mark(); draw(); keep();
  }
  function clearMemo() { remember(); G.memo.fill(EMPTY); memoOn = false; draw(); keep(); }
  function fixMemo() {
    const memo = G.memo.slice();
    remember();
    G.memo.fill(EMPTY); memoOn = false;
    // まちがいが出たら、そこで止める。仮の × も、まちがった前提かもしれないので残さない
    const ok = memo.every((q, i) => q !== GHOST || place(i));
    if (ok && !G.over) memo.forEach((q, i) => { if (q === CROSS && G.marks[i] === EMPTY) G.marks[i] = CROSS; });
    draw(); keep();
  }

  /** 本当に置く。合っていれば true。 */
  function place(i) {
    if (G.over || G.marks[i] === GHOST) return false;
    if (!G.ans.has(i)) { miss(i); return false; }
    G.marks[i] = GHOST; fresh = i;
    if (store.set.auto) G.marks.forEach((m, j) => { if (m === EMPTY && E.clash(G.n, G.reg, i, j)) G.marks[j] = AUTO; });
    // まちがいのない配置は取り消す必要がないので、「もどす」は × だけに効かせる
    G.undo = [];
    draw();
    if (G.marks.filter((m) => m === GHOST).length === G.n) win(); else { SE.ghost(); keep(); }
    return true;
  }

  function miss(i) {
    G.misses++;
    if (!store.set.gentle) G.hearts--;
    G.marks[i] = CROSS; G.missed.push(i);
    // 取り消しても、まちがいと分かった × は残す
    G.undo.forEach((u) => { u.marks[i] = CROSS; });
    SE.miss();
    draw();
    const b = cells[i];
    b.classList.add('miss'); setTimeout(() => b.classList.remove('miss'), 450);
    if (G.hearts <= 0 && !store.set.gentle) lose(); else keep();
  }

  function win() {
    G.over = true;
    const key = G.level + G.index, old = store.clear[key] || {}, perfect = !G.misses && !G.hints;
    const record = !G.hints && (!old.best || G.time < old.best);
    store.clear[key] = { best: record ? Math.max(1, G.time) : old.best || 0, perfect: perfect || !!old.perfect };
    store.game = null; save(); SE.win();
    // さいごの1ぴきが現れたら、みんなで はねる
    const now = G; setTimeout(() => { if (G === now) { G.won = true; draw(); } }, reduced ? 0 : 1000);
    const last = G.index + 1 >= P[G.level].length;
    finish(perfect ? 'かんぺき！' : 'クリア！',
      'タイム ' + clock(G.time) + (record && old.best ? '(自己ベスト！)' : '') + (G.hints ? '　ヒント ' + G.hints + '回' : ''),
      last ? 'ホームへ' : '次の問題', () => (last ? go('home') : start(G.level, G.index + 1)), 1, reduced ? 550 : 1900);
  }

  function lose() {
    G.over = true; store.game = null; save();
    finish('おばけがにげちゃった', 'まちがいが3回になりました。', 'もう一度', () => start(G.level, G.index), 0, 550);
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function finish(title, text, label, next, face, wait) {
    const now = G;
    $('resultGhost').innerHTML = ghost(face);
    $('resultTitle').textContent = title; $('resultText').textContent = text; $('resultMain').textContent = label;
    $('resultMain').onclick = () => { $('result').close(); next(); };
    // 待っている間にほかの画面へ移っていたら出さない
    setTimeout(() => { if (G === now && screen === 'play') $('result').showModal(); }, wait);
  }

  // ---------- ヒント ----------
  const UNIT = { room: 'お部屋', row: '横の列', col: '縦の列' };
  function clearHint() { hint = null; }

  function showHint() {
    if (G.over) return;
    if (hint) { clearHint(); draw(); return; }
    const { n, reg, marks, units } = G;
    const wrong = marks.findIndex((m, i) => m === CROSS && G.ans.has(i));
    let text, lit = [], goal, act, steps = null;
    if (wrong >= 0) {
      text = 'この×はちがうみたい。消してみよう。';
      goal = [wrong]; act = () => { remember(); G.marks[wrong] = EMPTY; };
    } else {
      const cand = new Uint8Array(n * n).fill(1), placed = new Set();
      marks.forEach((m, i) => { if (m === GHOST) E.put(n, reg, cand, placed, i); });
      marks.forEach((m, i) => { if (m === CROSS || m === AUTO) cand[i] = 0; });
      const s = E.nextStep(n, reg, units, cand, placed);
      if (!s) return;
      if (s.kind === 'single') {
        text = 'この' + UNIT[s.unit.type] + 'は、置ける所がここだけ。';
        lit = s.unit.cells; goal = [s.place]; act = () => place(s.place);
      } else {
        goal = s.remove; act = () => { remember(); s.remove.forEach((i) => { G.marks[i] = CROSS; }); SE.mark(); };
        if (s.kind === 'blocks') {
          text = '白いわくに置くと、光っている' + UNIT[s.unit.type] + 'に置けなくなる。だから×。';
          lit = s.because;
        } else if (s.kind === 'group') {
          const line = s.axis === 'row' ? '横' : '縦';
          text = s.inside
            ? line + s.k + '列分のおばけは、光っている' + s.k + 'つのお部屋に入る。だから白いわくは×。'
            : '光っている' + s.k + 'つのお部屋だけで、' + line + s.k + '列を使い切る。だから白いわくは×。';
          lit = s.because;
        } else {
          steps = s.because; lit = s.unit.cells;
          const rest = steps.slice(1).map((_, k) => k + 2);
          text = 'もし1に置くと、' +
            (rest.length ? rest.join('→') + 'の順におばけの場所が決まって、' : '') +
            '光っている' + UNIT[s.unit.type] + 'に置けなくなる。だから1は×。';
        }
      }
    }
    G.hints++;
    hint = { lit, goal, act, steps };
    $('hintText').textContent = text;
    draw(); keep();
  }

  // ---------- そうさ ----------
  let paint = null, held = null, last = { i: -1, at: 0, changed: false };
  const cellAt = (e) => {
    // すき間や角丸の外を押しても、いちばん近いマスになるよう座標から求める
    const r = $('board').getBoundingClientRect(), n = G ? G.n : 0;
    const x = Math.floor((e.clientX - r.left) / r.width * n), y = Math.floor((e.clientY - r.top) / r.height * n);
    return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
  };
  /** × をつける・消す。何か変わったら true。 */
  function cross(i) {
    if (G.marks[i] === GHOST || (memoOn && G.marks[i] !== EMPTY)) return false;
    remember();
    if (memoOn) {
      G.memo[i] = G.memo[i] === EMPTY ? CROSS : EMPTY;
    } else { G.marks[i] = G.marks[i] === EMPTY ? CROSS : EMPTY; G.memo[i] = EMPTY; }
    SE.mark(); draw(); keep();
    return true;
  }
  const put = (i) => (memoOn ? placeMemo(i) : place(i));
  const layer = () => (memoOn ? G.memo : G.marks);
  const startPaint = (i) => { if (cross(i)) paint = { to: layer()[i], from: i }; };
  function dropHold() { if (held) { clearTimeout(held.timer); cells[held.i].classList.remove('holding'); held = null; } }

  $('board').addEventListener('pointerdown', (e) => {
    const i = cellAt(e);
    if (i < 0 || !G || G.over || e.isPrimary === false || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault();
    if (hint) { clearHint(); draw(); }
    if (tool === GHOST) { put(i); return; }
    if (store.set.hold) {
      // 長押し: 指を離すか動かすまで × はつけない
      dropHold();
      held = { i, timer: setTimeout(() => { dropHold(); put(i); }, 450) };
      if (G.marks[i] !== GHOST) cells[i].classList.add('holding');
      return;
    }
    if (last.i === i && e.timeStamp - last.at < 300) {
      // 1回目のタップで変わった印を元に戻してから置く
      if (last.changed && G.undo.length) back();
      last.i = -1;
      put(i);
      return;
    }
    const before = G.undo.length;
    startPaint(i);
    last = { i, at: e.timeStamp, changed: !!paint || G.undo.length > before };
  });
  window.addEventListener('pointermove', (e) => {
    if (held) {
      const i = cellAt(e);
      if (i === held.i) return;
      const from = held.i;
      dropHold(); startPaint(from);
    }
    if (!paint) return;
    const i = cellAt(e);
    if (i < 0 || i === paint.from) return;
    paint.from = i; last.i = -1;
    if (memoOn && G.marks[i] !== EMPTY) return;
    const L = layer(), m = L[i];
    if (paint.to === CROSS ? m === EMPTY : m === CROSS || m === AUTO) { L[i] = paint.to; SE.mark(); draw(); }
  });
  window.addEventListener('pointerup', () => {
    if (held) { const i = held.i; dropHold(); cross(i); }
    if (paint) { paint = null; keep(); }
  });
  window.addEventListener('pointercancel', () => { dropHold(); if (paint) { paint = null; keep(); } });
  $('board').addEventListener('keydown', (e) => {
    const i = +e.target.dataset.i, n = G.n;
    const to = { ArrowUp: i - n, ArrowDown: i + n, ArrowLeft: i % n ? i - 1 : -1, ArrowRight: i % n < n - 1 ? i + 1 : -1 }[e.key];
    if (to !== undefined) { e.preventDefault(); if (cells[to]) cells[to].focus(); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (G.over || e.repeat) return;
      if (hint) clearHint();
      if (tool === GHOST) put(i); else cross(i);
    }
  });

  $('toolX').onclick = () => { tool = CROSS; draw(); };
  $('toolG').onclick = () => { tool = GHOST; draw(); };
  $('undo').onclick = () => { if (G.undo.length && !G.over) { clearHint(); back(); draw(); keep(); } };
  $('memo').onclick = () => { if (G.over) return; clearHint(); memoOn = !memoOn; draw(); };
  $('memoClear').onclick = () => { if (!G.over) clearMemo(); };
  $('memoFix').onclick = () => { if (!G.over) fixMemo(); };
  $('wipe').onclick = () => {
    if (G.over) return;
    clearHint(); remember();
    G.marks.forEach((m, i) => { if (wipable(m, i)) G.marks[i] = EMPTY; });
    // お化けから決まる × は、消しても付け直す
    if (store.set.auto) G.marks.forEach((m, i) => { if (m === GHOST) G.marks.forEach((k, j) => { if (k === EMPTY && E.clash(G.n, G.reg, i, j)) G.marks[j] = AUTO; }); });
    draw(); keep();
  };
  $('hint').onclick = showHint;
  $('hintClose').onclick = () => { clearHint(); draw(); };
  $('hintDo').onclick = () => { const h = hint; clearHint(); if (h) h.act(); draw(); keep(); };
  $('toStages').onclick = () => go('stages');
  $('resume').onclick = () => { const g = store.game; start(g.level, g.index, g); };
  $('resultSub').onclick = () => { $('result').close(); go('stages'); };
  $('result').addEventListener('cancel', (e) => e.preventDefault());
  document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  document.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => $(b.dataset.open).showModal(); });
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
  document.querySelectorAll('[data-set]').forEach((b) => {
    b.checked = store.set[b.dataset.set];
    b.onchange = () => { store.set[b.dataset.set] = b.checked; save(); if (G && screen === 'play') draw(); };
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
  window.addEventListener('resize', () => { if (screen === 'play') draw(); });

  $('heroGhost').innerHTML = ghost(1);
  $('board').addEventListener('contextmenu', (e) => e.preventDefault());
  $('toolGhost').innerHTML = ghost(0);
  go('home');
  if (!store.seenRules) { store.seenRules = true; save(); $('rules').showModal(); }
})();
