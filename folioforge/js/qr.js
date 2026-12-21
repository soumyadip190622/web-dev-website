/* =====================================================================
   Minimal Offline ISO/IEC 18004 QR Code Encoder (Byte Mode, v1–v10)
   - Zero external dependencies, works completely offline (even file://)
   - Supports Error Correction Level M (15% recovery) & Q (25%) & H (30%)
   - Full official 8-mask penalty scoring + BCH format & version info
   - Exposes window.QRCodeGen.encode(text, ecLevel) -> matrix (0/1[][])
   - Exposes window.QRCodeGen.toDataURL(text, opts) -> PNG data URL
   ===================================================================== */
(() => {
  "use strict";

  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

  const rsGenPoly = (degree) => {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  };

  const rsRemainder = (data, ecLen) => {
    const gen = rsGenPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return rem;
  };

  // Official ISO/IEC 18004 EC table for Versions 1..10
  // Each entry: [totalDataBytes, ecBytesPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
  const EC_TABLE = {
    M: {
      1:  [16, 10, 1, 16, 0, 0],
      2:  [28, 16, 1, 28, 0, 0],
      3:  [44, 26, 1, 44, 0, 0],
      4:  [64, 18, 2, 32, 0, 0],
      5:  [86, 24, 2, 43, 0, 0],
      6:  [108, 16, 4, 27, 0, 0],
      7:  [124, 18, 4, 31, 0, 0],
      8:  [154, 22, 2, 38, 2, 39],
      9:  [182, 22, 3, 36, 2, 37],
      10: [216, 26, 4, 43, 1, 44]
    },
    Q: {
      1:  [13, 13, 1, 13, 0, 0],
      2:  [22, 22, 1, 22, 0, 0],
      3:  [34, 18, 2, 17, 0, 0],
      4:  [48, 26, 2, 24, 0, 0],
      5:  [62, 18, 2, 15, 2, 16],
      6:  [76, 24, 4, 19, 0, 0],
      7:  [88, 18, 2, 14, 4, 15],
      8:  [110, 22, 4, 18, 2, 19],
      9:  [132, 20, 4, 16, 4, 17],
      10: [154, 24, 6, 19, 2, 20]
    },
    H: {
      1:  [9, 17, 1, 9, 0, 0],
      2:  [16, 28, 1, 16, 0, 0],
      3:  [26, 22, 2, 13, 0, 0],
      4:  [36, 16, 4, 9, 0, 0],
      5:  [46, 22, 2, 11, 2, 12],
      6:  [60, 28, 4, 15, 0, 0],
      7:  [66, 26, 4, 13, 1, 14],
      8:  [86, 26, 4, 14, 2, 15],
      9:  [100, 24, 4, 12, 4, 13],
      10: [122, 28, 6, 15, 2, 16]
    }
  };

  // Alignment pattern center positions for Versions 1..10
  const ALIGN = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50]
  };

  const EC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  const utf8Bytes = (str) => {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  };

  const chooseVersion = (byteLen, ecLevel) => {
    const tbl = EC_TABLE[ecLevel];
    for (let v = 1; v <= 10; v++) {
      const capBytes = tbl[v][0];
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      if (headerBits + byteLen * 8 <= capBytes * 8) return v;
    }
    throw new Error("QR payload too long for versions 1-10");
  };

  const buildCodewords = (bytes, version, ecLevel) => {
    const [totalData, ecPerBlock, g1Count, g1Data, g2Count, g2Data] = EC_TABLE[ecLevel][version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator (0100) + character count
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = totalData * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const pad = [0xec, 0x11];
    let p = 0;
    while (data.length < totalData) {
      data.push(pad[p & 1]);
      p++;
    }

    // Split into blocks and compute RS error correction bytes
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Count; i++) {
      const blk = Uint8Array.from(data.slice(offset, offset + g1Data));
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Count; i++) {
      const blk = Uint8Array.from(data.slice(offset, offset + g2Data));
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecPerBlock));
    }

    // Interleave data codewords, then EC codewords
    const out = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (i < dataBlocks[b].length) out.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        out.push(ecBlocks[b][i]);
      }
    }
    return out;
  };

  const bchFormat = (ecLevel, maskId) => {
    const data = (EC_FORMAT_BITS[ecLevel] << 3) | maskId;
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) {
      if (rem & (1 << i)) rem ^= 0x537 << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  };

  const bchVersion = (version) => {
    let rem = version << 12;
    for (let i = 17; i >= 12; i--) {
      if (rem & (1 << i)) rem ^= 0x1f25 << (i - 12);
    }
    return (version << 12) | rem;
  };

  const maskFn = (m, r, c) => {
    switch (m) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };

  const makeBaseGrid = (version) => {
    const n = 17 + version * 4;
    const grid = Array.from({ length: n }, () => new Uint8Array(n));
    const isFn = Array.from({ length: n }, () => new Uint8Array(n));

    const setFn = (r, c, v) => {
      grid[r][c] = v ? 1 : 0;
      isFn[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inOuter && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setFn(r, c, dark);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment patterns
    const pos = ALIGN[version];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const cr = pos[i], cc = pos[j];
        if ((cr <= 8 && cc <= 8) || (cr <= 8 && cc >= n - 9) || (cr >= n - 9 && cc <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFn(cr + dr, cc + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setFn(6, i, i % 2 === 0);
      setFn(i, 6, i % 2 === 0);
    }

    // Dark module
    setFn(4 * version + 9, 8, 1);

    // Reserve format info cells
    for (let i = 0; i <= 8; i++) {
      if (!isFn[8][i]) setFn(8, i, 0);
      if (!isFn[i][8]) setFn(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      setFn(8, n - 1 - i, 0);
      if (i < 7) setFn(n - 1 - i, 8, 0);
    }

    // Version info for Version >= 7
    if (version >= 7) {
      const vbits = bchVersion(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vbits >>> i) & 1;
        const r = Math.floor(i / 3);
        const c = n - 11 + (i % 3);
        setFn(r, c, bit);
        setFn(c, r, bit);
      }
    }

    return { n, grid, isFn };
  };

  const placeFormatBits = (grid, ecLevel, maskId) => {
    const n = grid.length;
    const fmt = bchFormat(ecLevel, maskId);
    const bit = (idx) => (fmt >>> (14 - idx)) & 1;

    const c1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    const c2 = [
      [n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8],
      [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1]
    ];
    for (let i = 0; i < 15; i++) {
      const b = bit(i);
      grid[c1[i][0]][c1[i][1]] = b;
      grid[c2[i][0]][c2[i][1]] = b;
    }
  };

  const placeDataBits = (grid, isFn, codewords) => {
    const n = grid.length;
    const totalBits = codewords.length * 8;
    let bitIdx = 0;
    let up = true;
    for (let c = n - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (let i = 0; i < n; i++) {
        const r = up ? n - 1 - i : i;
        for (let k = 0; k < 2; k++) {
          const cc = c - k;
          if (!isFn[r][cc]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            grid[r][cc] = bit;
          }
        }
      }
      up = !up;
    }
  };

  const penalty = (grid) => {
    const n = grid.length;
    let score = 0;

    // Rule 1: runs of 5+ same color (row & col)
    const runScore = (get) => {
      for (let i = 0; i < n; i++) {
        let prev = get(i, 0), run = 1;
        for (let j = 1; j < n; j++) {
          const cur = get(i, j);
          if (cur === prev) run++;
          else {
            if (run >= 5) score += 3 + (run - 5);
            prev = cur; run = 1;
          }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
    };
    runScore((r, c) => grid[r][c]);
    runScore((c, r) => grid[r][c]);

    // Rule 2: 2x2 blocks
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
      }
    }

    // Rule 3: finder-like patterns
    const pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    const checkPat = (get) => {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j <= n - 11; j++) {
          let m1 = true, m2 = true;
          for (let k = 0; k < 11; k++) {
            const v = get(i, j + k);
            if (v !== pat1[k]) m1 = false;
            if (v !== pat2[k]) m2 = false;
            if (!m1 && !m2) break;
          }
          if (m1 || m2) score += 40;
        }
      }
    };
    checkPat((r, c) => grid[r][c]);
    checkPat((c, r) => grid[r][c]);

    // Rule 4: dark module ratio
    let dark = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dark += grid[r][c];
    const pct = (dark * 100) / (n * n);
    const prev5 = Math.abs(Math.floor(pct / 5) * 5 - 50) / 5;
    const next5 = Math.abs(Math.ceil(pct / 5) * 5 - 50) / 5;
    score += Math.min(prev5, next5) * 10;

    return score;
  };

  function encode(text, ecLevel = "H") {
    const level = EC_TABLE[ecLevel] ? ecLevel : "M";
    const bytes = utf8Bytes(String(text));
    const version = chooseVersion(bytes.length, level);
    const codewords = buildCodewords(bytes, version, level);
    const { n, grid, isFn } = makeBaseGrid(version);
    placeDataBits(grid, isFn, codewords);

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = grid.map((row) => new Uint8Array(row));
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!isFn[r][c] && maskFn(m, r, c)) candidate[r][c] ^= 1;
        }
      }
      placeFormatBits(candidate, level, m);
      const s = penalty(candidate);
      if (s < bestScore) {
        bestScore = s;
        bestGrid = candidate;
      }
    }
    return bestGrid;
  }

  function toDataURL(text, opts = {}) {
    const {
      ecLevel = "H",
      moduleSize = 10,
      margin = 4,
      darkColor = "#000000",
      lightColor = "#ffffff"
    } = opts;
    const mat = encode(text, ecLevel);
    const n = mat.length;
    const size = (n + margin * 2) * moduleSize;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = darkColor;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect((c + margin) * moduleSize, (r + margin) * moduleSize, moduleSize, moduleSize);
        }
      }
    }
    return canvas.toDataURL("image/png");
  }

  const api = { encode, toDataURL };
  if (typeof window !== "undefined") window.QRCodeGen = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
