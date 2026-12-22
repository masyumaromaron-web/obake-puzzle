// パズルの頭脳。画面には一切さわらない。ブラウザと Node の両方で動く。
(function (root) {
  'use strict';
  const bits = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

  /** 答えを最大 limit 個まで探す。答えは「行 -> 列」の配列。 */
  function solutions(n, reg, limit) {
    const found = [], pick = new Array(n);
    // 各部屋が最後に登場する行。そこまでに置けなければ行き止まり。
    const due = new Array(n).fill(0);
    for (let i = 0; i < n * n; i++) due[reg[i]] = (i / n) | 0;
    const dueMask = new Array(n).fill(0);
    due.forEach((r, g) => { dueMask[r] |= 1 << g; });
    (function go(r, cols, regs) {
      if (r === n) { found.push(pick.slice()); return found.length >= limit; }
      for (let c = 0; c < n; c++) {
        if (cols >> c & 1) continue;
        if (r && Math.abs(pick[r - 1] - c) < 2) continue;
        const g = reg[r * n + c];
        if (regs >> g & 1) continue;
        const next = regs | 1 << g;
        if ((dueMask[r] & ~next) !== 0) continue;
        pick[r] = c;
        if (go(r + 1, cols | 1 << c, next)) return true;
      }
      return false;
    })(0, 0, 0);
    return found;
  }

  function makeUnits(n, reg) {
    const u = [];
    for (let g = 0; g < n; g++) u.push({ type: 'room', id: g, cells: [] });
    for (let r = 0; r < n; r++) u.push({ type: 'row', id: r, cells: [] });
    for (let c = 0; c < n; c++) u.push({ type: 'col', id: c, cells: [] });
    for (let i = 0; i < n * n; i++) {
      u[reg[i]].cells.push(i); u[n + ((i / n) | 0)].cells.push(i); u[2 * n + i % n].cells.push(i);
    }
    return u;
  }

  /** i に置いたとき j に置けなくなるか */
  function clash(n, reg, i, j) {
    if (i === j) return false;
    const r = (i / n) | 0, c = i % n, s = (j / n) | 0, d = j % n;
    return r === s || c === d || reg[i] === reg[j] || (Math.abs(r - s) < 2 && Math.abs(c - d) < 2);
  }

  /** cand: 1 = まだ置けるかも。placed: 置いた場所の Set。次の一手を理由つきで返す。 */
  function nextStep(n, reg, units, cand, placed) {
    const N = n * n;
    const open = units.filter((u) => !u.cells.some((i) => placed.has(i)))
      .map((u) => ({ u, live: u.cells.filter((i) => cand[i]) }));
    // 1: 置ける場所が1つだけ
    for (const o of open) if (o.live.length === 1) return { level: 1, kind: 'single', place: o.live[0], unit: o.u };
    // 2: そこに置くと、どこかの部屋・行・列が全滅する
    for (const o of open) {
      if (o.live.length > 6) continue;
      const out = [];
      for (let i = 0; i < N; i++) {
        if (cand[i] && !o.live.includes(i) && o.live.every((j) => clash(n, reg, i, j))) out.push(i);
      }
      if (out.length) return { level: 2, kind: 'blocks', remove: out, unit: o.u, because: o.live };
    }
    // 3: k 部屋が k 列(行)に収まる、またはその逆
    const rooms = open.filter((o) => o.u.type === 'room');
    for (const axis of ['row', 'col']) {
      const lines = open.filter((o) => o.u.type === axis);
      const lineOf = (i) => (axis === 'row' ? (i / n) | 0 : i % n);
      for (const [from, key, inside] of [[rooms, lineOf, false], [lines, (i) => reg[i], true]]) {
        const masks = from.map((o) => o.live.reduce((m, i) => m | 1 << key(i), 0));
        for (let k = 2; k <= Math.min(4, from.length - 1); k++) {
          let hit = null;
          (function choose(start, left, mask, set) {
            if (hit || bits(mask) > k) return;
            if (!left) {
              const ids = set.map((x) => from[x].u.id), own = (i) => ids.includes(inside ? lineOf(i) : reg[i]);
              const out = [];
              for (let i = 0; i < N; i++) if (cand[i] && (mask >> key(i) & 1) && !own(i)) out.push(i);
              if (out.length) hit = { level: 3, k, kind: 'group', axis, inside, remove: out, because: set.flatMap((x) => from[x].live) };
              return;
            }
            for (let x = start; x <= from.length - left && !hit; x++) choose(x + 1, left - 1, mask | masks[x], set.concat(x));
          })(0, k, 0, []);
          if (hit) return hit;
        }
      }
    }
    // 4: 仮に置いてみて、順に進めると行き詰まる(いちばん短いものを選ぶ)
    let best = null;
    for (let i = 0; i < N; i++) {
      if (!cand[i]) continue;
      const res = tryCell(n, reg, units, cand, placed, i, best ? best.depth - 1 : 99);
      if (res && (!best || res.depth < best.depth)) best = { level: 4, kind: 'trial', remove: [i], unit: res.unit, because: res.chain, depth: res.depth };
    }
    return best;
  }

  function put(n, reg, cand, placed, i) {
    placed.add(i); cand[i] = 0;
    for (let j = 0; j < n * n; j++) if (cand[j] && clash(n, reg, i, j)) cand[j] = 0;
  }

  function tryCell(n, reg, units, cand0, placed0, start, maxDepth) {
    const cand = cand0.slice(), placed = new Set(placed0), chain = [];
    let i = start;
    for (let depth = 1; depth <= maxDepth; depth++) {
      put(n, reg, cand, placed, i); chain.push(i);
      let single = -1;
      for (const u of units) {
        let live = 0, last = -1, done = false;
        for (const j of u.cells) { if (placed.has(j)) { done = true; break; } if (cand[j]) { live++; last = j; } }
        if (done) continue;
        if (!live) return { depth, unit: u, chain };
        if (live === 1 && single < 0) single = last;
      }
      if (single < 0) return null;
      i = single;
    }
    return null;
  }

  /** 理屈だけで最後まで解き、使った手筋から難しさを出す。解けなければ null。 */
  function rate(n, reg) {
    const units = makeUnits(n, reg), cand = new Uint8Array(n * n).fill(1), placed = new Set();
    const count = [0, 0, 0, 0, 0];
    let score = 0;
    while (placed.size < n) {
      const s = nextStep(n, reg, units, cand, placed);
      if (!s) return null;
      count[s.level]++;
      score += [0, 1, 3, 6 + 2 * (s.k || 0), 14 + 5 * (s.depth || 0)][s.level];
      if (s.place !== undefined) put(n, reg, cand, placed, s.place);
      else for (const i of s.remove) cand[i] = 0;
    }
    return { score, count, max: count[4] ? 4 : count[3] ? 3 : count[2] ? 2 : 1, answer: [...placed].sort((a, b) => a - b).map((i) => i % n) };
  }

  const around = (n, i) => {
    const o = [];
    if (i >= n) o.push(i - n); if (i < n * (n - 1)) o.push(i + n);
    if (i % n) o.push(i - 1); if (i % n < n - 1) o.push(i + 1);
    return o;
  };

  function connected(n, reg, g) {
    const cells = [];
    for (let i = 0; i < n * n; i++) if (reg[i] === g) cells.push(i);
    if (!cells.length) return false;
    const seen = new Set([cells[0]]), st = [cells[0]];
    while (st.length) for (const j of around(n, st.pop())) if (reg[j] === g && !seen.has(j)) { seen.add(j); st.push(j); }
    return seen.size === cells.length;
  }

  /** 答えが1つだけの盤面を作る。だめなら null(呼ぶ側でやり直す)。 */
  function generate(n, rnd) {
    const pickOne = (a) => a[(rnd() * a.length) | 0];
    const ans = [];
    const place = (r, used) => {
      if (r === n) return true;
      const cols = [];
      for (let c = 0; c < n; c++) if (!(used >> c & 1) && (!r || Math.abs(ans[r - 1] - c) > 1)) cols.push(c);
      while (cols.length) {
        ans[r] = cols.splice((rnd() * cols.length) | 0, 1)[0];
        if (place(r + 1, used | 1 << ans[r])) return true;
      }
      return false;
    };
    place(0, 0);
    const reg = new Array(n * n).fill(-1), weight = ans.map(() => 0.15 + rnd());
    ans.forEach((c, r) => { reg[r * n + c] = r; });
    let left = n * n - n;
    while (left) {
      const g = (rnd() * n) | 0;
      if (rnd() > weight[g]) continue;
      const edge = [];
      for (let i = 0; i < n * n; i++) if (reg[i] === g) for (const j of around(n, i)) if (reg[j] < 0) edge.push(j);
      if (edge.length) { reg[pickOne(edge)] = g; left--; }
      else weight[g] = 0;
      if (weight.every((w) => !w)) return null;
    }
    // 別の答えが見つかるたびに、その答えだけを壊すように部屋の境目を動かす
    for (let t = 0; t < 150; t++) {
      const other = solutions(n, reg, 2).find((s) => s.some((c, r) => c !== ans[r]));
      if (!other) return { n, reg, answer: ans };
      const moves = [];
      other.forEach((c, r) => {
        if (c === ans[r]) return;
        const i = r * n + c, old = reg[i];
        for (const g of new Set(around(n, i).map((j) => reg[j]))) {
          if (g === old) continue;
          reg[i] = g; if (connected(n, reg, old)) moves.push([i, g]); reg[i] = old;
        }
      });
      if (!moves.length) return null;
      const [i, g] = pickOne(moves);
      reg[i] = g;
    }
    return null;
  }

  function rng(seed) { // mulberry32
    return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  const api = { solutions, makeUnits, clash, nextStep, put, rate, generate, connected, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
