// Minimal zero-dependency ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level L, Versions 1-10)
// Used on Order Confirmation to generate scannable Venmo / Card payment QR codes locally in the browser.
const QR = (() => {
  // Version parameters for ECC Level L: [totalCodewords, ecPerBlock, numBlocksGroup1, dataPerBlockG1, numBlocksG2, dataPerBlockG2]
  const VERSIONS = [
    null,
    [26, 7, 1, 19, 0, 0],
    [44, 10, 1, 34, 0, 0],
    [70, 15, 1, 55, 0, 0],
    [100, 20, 1, 80, 0, 0],
    [134, 26, 1, 108, 0, 0],
    [172, 18, 2, 68, 0, 0],
    [196, 20, 2, 78, 0, 0],
    [242, 24, 2, 97, 0, 0],
    [292, 30, 2, 116, 0, 0],
    [346, 18, 2, 68, 2, 69]
  ];
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

  // GF(256) with primitive polynomial 0x11d
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) {
    EXP[i] = x; LOG[x] = i;
    x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  const mul = (a, b) => (a && b) ? EXP[LOG[a] + LOG[b]] : 0;

  function rsGen(deg) {
    let p = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        next[j] ^= p[j];
        next[j + 1] ^= mul(p[j], EXP[i]);
      }
      p = next;
    }
    return p;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGen(ecLen);
    const rem = new Uint8Array(ecLen);
    for (const b of data) {
      const factor = b ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      for (let i = 0; i < ecLen; i++) rem[i] ^= mul(gen[i + 1], factor);
    }
    return rem;
  }

  function formatBits(mask) {
    // ECC Level L = 01 (2 bits) + 3-bit mask
    const data = (0b01 << 3) | mask;
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function versionBits(v) {
    let rem = v << 12;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
    }
    return (v << 12) | rem;
  }

  function encode(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    let ver = 0;
    for (let v = 1; v < VERSIONS.length; v++) {
      const [, , b1, d1, b2, d2] = VERSIONS[v];
      const cap = b1 * d1 + b2 * d2;
      const overhead = v < 10 ? 2 : 3; // mode(4) + count(8 or 16) + term(<=4) -> bytes
      if (bytes.length + overhead <= cap) { ver = v; break; }
    }
    if (!ver) return null;

    const [, ecLen, b1, d1, b2, d2] = VERSIONS[ver];
    const totalData = b1 * d1 + b2 * d2;
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, ver < 10 ? 8 : 16);
    for (const b of bytes) pushBits(b, 8);
    pushBits(0, Math.min(4, totalData * 8 - bits.length));
    while (bits.length % 8) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }
    for (let pad = 0; codewords.length < totalData; pad++) codewords.push(pad % 2 ? 0x11 : 0xec);

    // Split into blocks and compute ECC
    const blocks = [], ecs = [];
    let offset = 0;
    for (let i = 0; i < b1; i++) { const d = codewords.slice(offset, offset + d1); offset += d1; blocks.push(d); ecs.push(rsRemainder(d, ecLen)); }
    for (let i = 0; i < b2; i++) { const d = codewords.slice(offset, offset + d2); offset += d2; blocks.push(d); ecs.push(rsRemainder(d, ecLen)); }

    const stream = [];
    const maxData = Math.max(d1, d2);
    for (let i = 0; i < maxData; i++) for (const bl of blocks) if (i < bl.length) stream.push(bl[i]);
    for (let i = 0; i < ecLen; i++) for (const ec of ecs) stream.push(ec[i]);

    const size = ver * 4 + 17;
    const grid = Array.from({length: size}, () => new Int8Array(size)); // 0=unset, 1=light, 2=dark
    const func = Array.from({length: size}, () => new Uint8Array(size));
    const setFunc = (r, c, dark) => {
      if (r >= 0 && r < size && c >= 0 && c < size) { grid[r][c] = dark ? 2 : 1; func[r][c] = 1; }
    };

    // Finder patterns + separators
    for (const [fr, fc] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(fr + dr, fc + dc, dark);
        }
      }
    }

    // Alignment patterns
    const pos = ALIGN[ver];
    for (const r of pos) {
      for (const c of pos) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 8) || (r >= size - 8 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(r + dr, c + dc, dark);
          }
        }
      }
    }

    // Timing patterns + dark module
    for (let i = 8; i < size - 8; i++) {
      if (!func[6][i]) setFunc(6, i, i % 2 === 0);
      if (!func[i][6]) setFunc(i, 6, i % 2 === 0);
    }
    setFunc(size - 8, 8, true);

    // Reserve format & version info areas
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { setFunc(8, i, false); setFunc(i, 8, false); }
    }
    for (let i = 0; i < 8; i++) { setFunc(8, size - 1 - i, false); setFunc(size - 1 - i, 8, false); }
    if (ver >= 7) {
      const vb = versionBits(ver);
      for (let i = 0; i < 18; i++) {
        const dark = Boolean((vb >> i) & 1);
        const a = Math.floor(i / 3), b = size - 11 + (i % 3);
        setFunc(a, b, dark);
        setFunc(b, a, dark);
      }
    }

    // Place data bits in zig-zag columns
    let bitIdx = 0;
    const totalBits = stream.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let colOff = 0; colOff < 2; colOff++) {
          const c = right - colOff;
          if (!func[r][c]) {
            const dark = bitIdx < totalBits ? Boolean((stream[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) : false;
            grid[r][c] = dark ? 2 : 1;
            bitIdx++;
          }
        }
      }
    }

    // Evaluate all 8 masks and pick lowest penalty
    const MASKS = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (_, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    let bestGrid = null, bestPenalty = Infinity;
    for (let m = 0; m < 8; m++) {
      const g = grid.map((row, r) => row.map((v, c) => (!func[r][c] && MASKS[m](r, c)) ? (v === 2 ? 1 : 2) : v));
      const fb = formatBits(m);
      for (let i = 0; i <= 5; i++) g[8][i] = ((fb >> (14 - i)) & 1) ? 2 : 1;
      g[8][7] = ((fb >> 8) & 1) ? 2 : 1;
      g[8][8] = ((fb >> 7) & 1) ? 2 : 1;
      g[7][8] = ((fb >> 6) & 1) ? 2 : 1;
      for (let i = 9; i < 15; i++) g[14 - i][8] = ((fb >> (14 - i)) & 1) ? 2 : 1;
      for (let i = 0; i < 8; i++) g[8][size - 1 - i] = ((fb >> i) & 1) ? 2 : 1;
      for (let i = 0; i < 7; i++) g[size - 1 - i][8] = ((fb >> (14 - i)) & 1) ? 2 : 1;
      g[size - 8][8] = 2;

      // Simple balance + run-length penalty
      let pen = 0, darkCount = 0;
      for (let r = 0; r < size; r++) {
        let runR = 1, runC = 1;
        for (let c = 0; c < size; c++) {
          if (g[r][c] === 2) darkCount++;
          if (c > 0) {
            if (g[r][c] === g[r][c - 1]) { runR++; if (runR === 5) pen += 3; else if (runR > 5) pen += 1; }
            else runR = 1;
            if (g[c][r] === g[c - 1][r]) { runC++; if (runC === 5) pen += 3; else if (runC > 5) pen += 1; }
            else runC = 1;
          }
          if (r > 0 && c > 0 && g[r][c] === g[r - 1][c] && g[r][c] === g[r][c - 1] && g[r][c] === g[r - 1][c - 1]) pen += 3;
        }
      }
      pen += Math.abs(Math.round(darkCount * 100 / (size * size)) - 50) * 2;
      if (pen < bestPenalty) { bestPenalty = pen; bestGrid = g; }
    }
    return bestGrid;
  }

  function svg(text, label = 'Payment QR code') {
    const g = encode(text);
    if (!g) return '';
    const n = g.length, pad = 3, full = n + pad * 2;
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (g[r][c] === 2) d += `M${c + pad} ${r + pad}h1v1h-1z`;
      }
    }
    return `<svg class="qr-svg" viewBox="0 0 ${full} ${full}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${full}" height="${full}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
  }

  return {encode, svg};
})();
