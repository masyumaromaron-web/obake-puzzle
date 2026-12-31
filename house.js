// ステージを選ぶ画面の絵。1ステージが1部屋で、クリアするとおばけが住む
(function () {
  'use strict';
  const INK = '#14202c';
  // ---------- 色と影(「空飛ぶサンタ」と同じ感じ) ----------
  // ぬる時に、左上からの光・右下の影・同じ色をまぜたふちどりを自動で足す
  const hex = (f) => typeof f === 'string' && f[0] === '#' && f !== INK;
  const rgb = (h) => (h.length === 4 ? [1, 2, 3].map((i) => parseInt(h[i] + h[i], 16)) : [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)));
  const out = (q) => 'rgb(' + q.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join() + ')';
  const mix = (a, b, t) => { const q = rgb(b); return out(rgb(a).map((v, i) => v + (q[i] - v) * t)); };
  const deep = (f, t) => { const q = rgb(f), k = q[0] > q[2] + 30 ? [.36, .66, .56] : [.62, .7, .34]; return out(q.map((v, i) => v * (1 - t * k[i]))); }; // 色をにごらせずに暗くする
  const edge = (f) => { if (!hex(f)) return INK; const q = rgb(f), low = Math.min(...q) * .85; return out(rgb(INK).map((v, i) => v + (q[i] - low) * .3)); };
  // グラデーションは色ごとに1つだけ作り、ページのすみに置いて、みんなで使う
  const made = {}; let defs = null;
  const tone = (f) => {
    if (!hex(f)) return f || 'none';
    if (!made[f]) {
      if (!defs) { document.body.insertAdjacentHTML('afterbegin', '<svg id="tones" aria-hidden="true" style="position:absolute;width:0;height:0"><defs></defs></svg>'); defs = document.querySelector('#tones defs'); }
      made[f] = 'url(#tone' + f.slice(1) + ')';
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient'); el.id = 'tone' + f.slice(1);
      for (const [k, v] of Object.entries({ x1: .25, y1: 0, x2: .75, y2: 1 })) el.setAttribute(k, v);
      for (const [at, col] of [[0, mix(f, '#fff9e2', .3)], [.42, f], [1, deep(f, .34)]]) { const st = document.createElementNS('http://www.w3.org/2000/svg', 'stop'); st.setAttribute('offset', at); st.setAttribute('stop-color', col); el.append(st); }
      defs.append(el);
    }
    return made[f];
  };
  let clips = 0;
  const pen = (d, fill, sw, stroke) => '<path d="' + d + '" fill="' + fill + '"' + (sw ? ' stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linejoin="round" stroke-linecap="round"' : '') + '/>';
  const p = (d, fill, sw, stroke) => {
    if (!(sw >= 5 && hex(fill))) return pen(d, tone(fill), sw, stroke || edge(fill));
    // 大きい形は、ふちの内がわの右下に影、左上に光を入れる
    const id = 'clip' + clips++;
    return pen(d, tone(fill)) + '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath><g clip-path="url(#' + id + ')"><g opacity=".5" transform="translate(-4 -5)">' + pen(d, 'none', 7, deep(fill, .62)) + '</g><g opacity=".45" transform="translate(3 3)">' + pen(d, 'none', 3, '#fff') + '</g></g>' + pen(d, 'none', sw, stroke || edge(fill));
  };
  const o = (x, y, r, fill, sw, ry) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + (ry || r) + '" fill="' + (r < 4 ? fill : tone(fill)) + '"' + (sw ? ' stroke="' + edge(fill) + '" stroke-width="' + sw + '"' : '') + '/>';
  const g = (x, y, s, inner, rot) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')' + (rot ? ' rotate(' + rot + ')' : '') + '">' + inner + '</g>';
  const svg = (box, inner) => '<svg viewBox="' + box + '" aria-hidden="true">' + inner + '</svg>';

  const THEMES = {
    easy: { house: 'きのこのお家', roof: '#e2574f', dark: '#b23c3b', wall: '#a9795a', slab: '#6d4632', trim: '#ffe9c4' },
    normal: { house: '時計の館', roof: '#4a78b8', dark: '#345a92', wall: '#587a99', slab: '#33506b', trim: '#e6f1f8' },
    hard: { house: 'まじょのお城', roof: '#7d52b5', dark: '#5c388f', wall: '#6f6394', slab: '#443a66', trim: '#ecdffb' },
    oni: { house: 'おにの城', roof: '#64689a', dark: '#50537f', wall: '#9a4240', slab: '#5e2329', trim: '#ffd766' },
  };

  // ---------- おばけ(100×100) ----------
  const line = (d) => p(d, '', 4);
  const eye = (x, y) => o(x, y, 5.6, INK, 0, 6.2) + o(x + 1.8, y - 2.2, 2, '#fff') + o(x - 2, y + 2.4, 1, 'rgba(255,255,255,.7)');
  const FACES = [
    eye(38, 44) + eye(62, 44) + o(50, 57, 5, '#7d2f4a', 0, 6) + o(50, 60, 3, '#ff8f9c', 0, 2.4),
    line('M32 45q6-7 12 0M56 45q6-7 12 0M43 55q7 8 14 0'),
    eye(38, 44) + line('M56 45h12M45 57h10'),
  ];
  const ghost = (kind) => o(50, 93, 30, 'rgba(18,16,60,.22)', 0, 4.5) + p('M16 84V46C16 25 31 10 50 10s34 15 34 36v38c0 7-8 8-11 2-3-5-9-5-12 0s-8 5-11 0-8-5-11 0-9 5-12 0c-3 6-11 5-11-2z', '#fffdf6', 4, '#2b3052') +
    p('M60 14Q82 22 82 47v36q-1 5-5 2-4-5-4-13V48q0-24-13-34z', 'rgba(126,134,208,.38)') + p('M24 44Q25 25 41 18', '', 4.5, '#fff') +
    FACES[kind % 3] + o(28, 55, 5.5, '#ff9d94', 0, 3.8) + o(72, 55, 5.5, '#ff9d94', 0, 3.8);
  const CROWN = p('M28 16l-4-26 14 11L50-16l12 15 14-11-4 26q-22-8-44 0z', '#ffd766', 4) + o(50, 2, 4, '#ff7d72', 2);
  // 頭や体につけるもの
  const WEAR = [
    p('M66 16L48 6v22zM66 16l19-9v22z', '#ff8fb5', 4) + o(66, 17, 5, '#ff5f93', 3),
    p('M31 17L50-18 69 17q-19-9-38 0z', '#7fc8f0', 4) + p('M39 4l19 5', '', 4, '#fff') + o(50, -18, 6, '#ffd766', 3),
    '<g fill="none" stroke="' + INK + '" stroke-width="4"><circle cx="37" cy="44" r="12"/><circle cx="63" cy="44" r="12"/><path d="M49 43h2"/></g>',
    [0, 72, 144, 216, 288].map((a) => '<ellipse cx="28" cy="7" rx="6" ry="8" fill="' + tone('#ffb1cf') + '" stroke="' + edge('#ffb1cf') + '" stroke-width="2.5" transform="rotate(' + a + ' 28 16)"/>').join('') + o(28, 16, 5, '#ffd766', 2.5),
    p('M20 28Q28-6 58 0q30 6 34 34-14-12-22-12-20-10-50 6z', '#8f83d8', 4) + p('M19 28q28-14 52-4', '', 9) + p('M19 28q28-14 52-4', '', 4, '#fff') + o(92, 36, 7, '#fff', 3),
    p('M16 66q34 12 68 0v11q-34 12-68 0z', '#e8574f', 3.5) + p('M62 74l12-2 3 20-13 1z', '#e8574f', 3.5),
    p('M50 12q-2-16 12-22 8 16-12 22zM50 12q-4-12-18-12 2 14 18 12z', '#8fcf7b', 3.5),
    p('M22 12h56l-6-6H61L58-16q-8 5-16 0L39 6H28z', '#33405a', 4) + p('M40 0h20', '', 5, '#ff7d72'),
  ];
  // 部屋にあるもの(80×78 の部屋の中に置く)
  const THINGS = [
    p('M12 72V50', '', 2.5) + p('M4 52l4-13h8l4 13z', '#ffe08a', 2) + p('M8 72h8', '', 3),
    p('M56 14h15v13H56z', '#fff6df', 2.2) + p('M58 25l4-6 3 3 2-3 3 6z', '#7fbf8e'),
    p('M59 72l-2-12h14l-2 12z', '#d9774f', 2) + p('M64 60q-9-4-8-13 8 2 8 13zM64 60q9-4 8-13-8 2-8 13z', '#79c27a', 2),
    p('M5 44h17v28H5zM5 54h17M5 63h17', '#b98350', 2) + p('M8 53v-6M12 53v-5M16 53v-7M9 62v-6M14 62v-5', '', 3, '#ffe3b0'),
    o(66, 64, 9, '#ff9b3d', 2, 7.5) + p('M66 57q0-4 4-5', '', 2.5) + p('M61 63l3-3 2 3zM67 63l2-3 3 3zM61 66q5 4 10 0', INK),
    p('M7 60h13v10H7z', '#e98fb0', 2) + p('M6 60h15M13.500 60v10', '', 2) + p('M13 60q-7-8-7-2 3 2 7 2 6 0 8-2-1-6-8 2z', '#ffd766', 1.8),
    p('M66 12v8', '', 2) + p('M59 28q0-9 7-9t7 9z', '#8ec9e8', 2) + o(66, 30, 2.500, '#fff3b0', 1.500),
    p('M54 72V52h19v20M54 62h19', '#a8744e', 2) + o(66, 67, 1.500, '#ffe3b0') + o(60, 47, 4.500, '#d8f0ff', 2, 5) + p('M60 42q0-6 5-8', '', 2, '#79c27a'),
  ];
  const PAPER = ['#f7c4b8', '#bfe0ee', '#f6e2a0', '#c5e4bd', '#dccbf0', '#f3d3e4', '#f4cfa2', '#bde3dc'];
  const ARCH = 'M5 76V34Q5 5 40 5t35 29v42z';

  /** 1部屋。state: dark(まだ) / locked(かぎ) / next(次) / done(クリア) / perfect(ノーミス・ヒントなし) */
  function room(i, state, trim) {
    // となりや上下と同じにならないように、部屋ごとにばらばらに選ぶ
    const mix = (a) => { let h = Math.imul(i + 1, a); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; };
    const k = (i * 3 + (i >> 2) * 2) % 8, k2 = mix(0x9e3779b1) % 8, k3 = (mix(0x85ebca6b) % 2) * 4 + (i + (i >> 2) * 3) % 4;
    let c;
    if (state === 'dark' || state === 'locked') {
      const x = 27 + (i * 11) % 8, eye = (dx, dy) => o(x + dx, 44 + dy, 4.5, '#ffe9a6', 0, 5.5) + o(x + dx + 1, 45 + dy, 2, '#14202c', 0, 2.8);
      c = p(ARCH, '#182b40', 0) + [
        eye(0, 0) + eye(14, 0),
        p('M' + x + ' 46q4 4 8 0M' + (x + 14) + ' 46q4 4 8 0', '', 2.5, '#ffe9a6') + p('M36 27h7l-7 8h7M44 14h5l-5 6h5', '', 2, '#a9c0d4'),
        eye(0, 16) + eye(14, 16) + p('M5 76V66q8-6 14 0t14 0 14 0 14 0 14 0v10z', '#22405c'),
        p('M40 5v26', '', 1.5, '#6d8aa3') + o(40, 36, 6, '#2c4763', 0, 5) + p('M34 36q-6-5-7 1M46 36q6-5 7 1M34 39l-6 4M46 39l6 4', '', 1.8, '#4d6c88') + o(38, 36, 1.4, '#ffe9a6') + o(42, 36, 1.4, '#ffe9a6'),
      ][(i * 3 + (i >> 2)) % 4] +
        p('M5 76V34Q5 5 40 5 30 34 9 50q4 14 2 26zM75 76V34Q75 5 40 5q10 29 31 45-4 14-2 26z', '#2b4a66', 2) +
        (state === 'locked' ? p('M57 58V50a6 6 0 0 1 12 0v8', '', 7) + p('M57 58V50a6 6 0 0 1 12 0v8', '', 3, '#d5dfe8') + p('M52 55h22v17H52z', '#ffd766', 2.5) + o(63, 62, 2.4, INK) + p('M63 62v5', '', 2.5) : '');
    } else if (state === 'next') {
      c = p(ARCH, '#ffe08a', 0) + p('M17 76V38Q17 16 40 16t23 22v38z', '#c27a45', 3) + p('M28 21v55M52 21v55', '', 2, '#8f5330') + o(57, 54, 3, '#ffd766', 2) + p('M40 26l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z', '#ffd766', 2);
    } else {
      const top = state === 'perfect' ? CROWN : WEAR[k2];
      c = p(ARCH, state === 'perfect' ? '#ffe9a0' : PAPER[k], 0) + p('M20 14v50M40 6v58M60 14v50', '', 5, 'rgba(255,255,255,.3)') + p('M5 64h70v12H5z', '#c08a5c') + p('M5 64h70', '', 2, '#7d5234') + o(40, 71, 22, '#e98f8a', 0, 3.5) +
        THINGS[k3] + g(18, 27, .44, ghost(i + (i >> 2)) + top) +
        (state === 'perfect' ? p('M16 22l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500zM63 36l1.200 3 3 1.200-3 1.200-1.200 3-1.200-3-3-1.200 3-1.200z', '#fff') : '');
    }
    c += p('M5 76V34Q5 5 40 5t35 29v42h-3V40Q71 12 41 12T11 40v36z', 'rgba(24,14,60,.2)');
    return svg('0 0 80 80', c + p(ARCH, '', 7) + p(ARCH, '', 3.5, state === 'perfect' || state === 'next' ? '#ffd766' : trim) + p('M2 77h76', '', 6) + p('M3 77h74', '', 3, trim));
  }

  // ---------- 屋根(400×190) ----------
  const bat = (x, y, s) => g(x, y, s, p('M0 0q-8-9-20-6 4 4 3 9 6-3 9 1 4-3 8 3 4-6 8-3 3-4 9-1-1-5 3-9-12-3-20 6z', '#0b1826'));
  const flag = (x, y, c) => p('M' + x + ' ' + y + 'v-26', '', 3) + p('M' + x + ' ' + (y - 26) + 'l20 6-20 7z', c, 2.5);
  function roofArt(id) {
    const t = THEMES[id];
    if (id === 'easy') return p('M284 60V26h28v60z', '#8a5a48', 4) + p('M280 26h36', '', 8) + o(298, 6, 8, 'rgba(220,235,245,.5)') + o(312, -8, 11, 'rgba(220,235,245,.35)') +
      p('M6 176Q0 92 90 48q110-54 220 0 90 44 84 128-30 16-60 2-34 14-67 0-34 14-67 0-34 14-67 0-34 14-67 0-30 14-60-2z', t.roof, 5) +
      o(200, 60, 32, '#fff3dc', 0, 20) + o(104, 92, 24, '#fff3dc', 0, 18) + o(300, 96, 26, '#fff3dc', 0, 19) + o(56, 146, 17, '#fff3dc', 0, 14) + o(348, 148, 15, '#fff3dc', 0, 13) +
      p('M160 176v-34q0-36 40-36t40 36v34z', '#6d4632', 5) + g(168, 112, .64, ghost(1) + WEAR[6]);
    if (id === 'normal') return p('M12 178L66 92h268l54 86z', t.roof, 5) + p('M46 150h308M60 122h280', '', 3, t.dark) + p('M140 100V44h120v78H140z', '#6f93b3', 5) + p('M124 48l76-62 76 62z', t.dark, 5) + flag(200, -12, '#ff7d72') +
      o(200, 82, 29, '#fff6df', 5) + p('M200 82V63M200 82l13 8', '', 5) + p('M200 58v4M200 102v4M176 82h4M220 82h4', '', 3) + g(66, 102, .56, ghost(2) + WEAR[7]) + g(278, 104, .54, ghost(0) + WEAR[0]) + p('M12 178h376', '', 10, INK) + p('M14 178h372', '', 4, t.trim);
    if (id === 'hard') return p('M24 180V96h74v84zM302 180V96h74v84z', '#83769f', 5) + p('M14 100Q46 66 61-6q15 72 47 106zM292 100q32-34 47-106 15 72 47 106z', t.dark, 5) + p('M98 180V120h204v60z', '#7b6e9c', 5) + p('M108 124q74-44 92-138 18 94 92 138z', t.roof, 5) + flag(200, -10, '#ffd766') +
      o(200, 86, 21, '#ffe08a', 5) + p('M208 74a14 14 0 1 0 4 22 12 12 0 0 1-4-22z', '#c79a2c') + p('M48 146v-14q0-13 13-13t13 13v14zM326 146v-14q0-13 13-13t13 13v14z', '#ffe08a', 4) + g(126, 128, .52, ghost(0) + WEAR[7]) + g(224, 128, .52, ghost(1) + WEAR[3]) + p('M14 180h372', '', 10) + p('M16 180h368', '', 4, t.trim);
    return p('M92 176V120h216v56z', '#e9ddc8', 5) + p('M136 84V48h128v36z', '#e9ddc8', 5) + p('M0 182q50-10 74-52h252q24 42 74 52-20 8-50 2H50q-30 6-50-2z', t.roof, 5) + p('M66 96q42-8 60-38h148q18 30 60 38-18 8-40 4H106q-22 4-40-4z', t.roof, 5) +
      p('M106 44q44-10 94-54 50 44 94 54-16 8-34 5H140q-18 3-34-5z', t.dark, 5) + p('M140 27q-30-10-32-52 16 24 50 34zM260 27q30-10 32-52-16 24-50 34z', '#ffd766', 5) + p('M100 146h200M140 72h120', '', 3, '#8b8fc0') +
      p('M164 176v-20q0-22 36-22t36 22v20z', '#5e2329', 5) + g(174, 132, .52, ghost(2) + p('M30 16L24-8l18 14zM70 16L76-8 58 6z', '#ffd766', 4)) + p('M0 182h400', '', 6) + [30, 370].map((x) => p('M' + x + ' 128v8', '', 3) + o(x, 147, 10, '#ff8a4a', 4, 12) + p('M' + (x - 9) + ' 147h18', '', 2)).join('') + p('M30 128L92 134M370 128L308 134', '', 4);
  }
  const stars = [[22, 20], [70, 4], [120, 30], [350, 18], [380, 60], [250, 8], [16, 92]].map(([x, y], i) => o(x, y, i % 2 ? 1.6 : 2.3, '#fff6cf')).join('');
  const roof = (id) => svg('0 -44 400 ' + (id === 'oni' ? 232 : 226), stars + o(58, 14, 27, '#ffe9a6') + o(48, 8, 5, '#f3d37c') + o(66, 24, 4, '#f3d37c') + bat(342, 0, 1) + bat(312, 24, .6) + bat(104, -18, .55) + roofArt(id));

  // ---------- いちばん下: 入口と庭(400×170) ----------
  const pumpkin = (x, y, s) => g(x, y, s, o(-9, 0, 11, '#f08a30', 3, 12) + o(9, 0, 11, '#f08a30', 3, 12) + o(0, 0, 11, '#ff9b3d', 3, 13) + p('M0-13q0-7 7-8', '', 4, '#5d8a4a') + p('M-9-3l4-5 4 5zM2-3l4-5 4 5zM-9 4q9 9 18 0-3 1-5 0l-2 3-3-3-3 3z', INK));
  const grave = (x, y, s) => g(x, y, s, p('M-14 0v-24q0-14 14-14t14 14V0z', '#93a5b5', 3.5) + p('M-6-22q3-4 6 0M3-22q3-4 6 0M-3-13q4 4 8 0', '', 2.5));
  function garden(id) {
    const t = THEMES[id];
    return svg('0 0 400 170', p('M14 0h372v128H14z', t.wall, 5) + p('M14 0h372', '', 5, t.slab) + p('M40 30h50v46H40zM310 30h50v46h-50z', '#ffe08a', 5) + p('M65 30v46M40 53h50M335 30v46M310 53h50', '', 4) + g(46, 40, .38, ghost(0)) + g(316, 40, .38, ghost(1)) +
      p('M152 128V66q0-46 48-46t48 46v62z', t.trim, 5) + p('M162 128V68q0-38 38-38t38 38v60z', '#7d4a30', 4) + p('M200 30v98', '', 3) + o(191, 86, 4, '#ffd766', 2.5) + o(209, 86, 4, '#ffd766', 2.5) + p('M174 60q0-16 18-18v24h-18zM226 60q0-16-18-18v24h18z', '#ffe08a', 3) +
      p('M0 130q100-14 200-4t200-2v46H0z', '#29543f') + p('M0 130q100-14 200-4t200-2', '', 4, '#3d7355') + p('M158 170l16-44h52l16 44z', '#b7a58c') + p('M168 143h64M162 157h76', '', 2.5, '#8f7e67') +
      grave(48, 142, .95) + grave(338, 150, 1) + pumpkin(104, 146, 1) + pumpkin(134, 156, .65) + pumpkin(284, 148, .9) + pumpkin(378, 158, .7) + p('M8 160q3-10 0-16M14 162q0-10 5-14M250 164q2-8-1-14M256 165q1-8 5-12M310 164q2-8-1-13', '', 3, '#5b9a70'));
  }

  /** 最初の画面のボタンに出す、小さな家。 */
  function mini(id) {
    const t = THEMES[id], win = (x, y, on) => p('M' + x + ' ' + (y + 52) + 'v-34q0-20 24-20t24 20v34z', on ? '#ffe08a' : '#182b40', 6);
    return svg('-10 -50 420 400', p('M34 170h332v176H34z', t.wall, 6) + win(66, 206, 1) + win(286, 206, 0) + win(66, 278, 0) + win(286, 278, 1) + p('M158 346v-66q0-44 42-44t42 44v66z', '#7d4a30', 6) + roofArt(id));
  }
  window.House = { THEMES, ghost, room, roof, garden, mini, svg };
})();
