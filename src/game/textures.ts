import * as THREE from 'three';

export interface TexturePack {
  roadAsphalt: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  bauhausWarm: THREE.CanvasTexture;
  bauhausCool: THREE.CanvasTexture;
  bauhausCream: THREE.CanvasTexture;
  awningOrange: THREE.CanvasTexture;
  awningBlue: THREE.CanvasTexture;
  awningGreen: THREE.CanvasTexture;
  awningGold: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  sandstone: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  marble: THREE.CanvasTexture;
  flagIsrael: THREE.CanvasTexture;
  signAllenby: THREE.CanvasTexture;
  signRothschild: THREE.CanvasTexture;
  shieldEmblem: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  bossRuneTelaviv: THREE.CanvasTexture;
  bossRuneLostcity: THREE.CanvasTexture;
  bossRuneAtlantis: THREE.CanvasTexture;
  squadBanner: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: {
    repeatX?: number;
    repeatY?: number;
    srgb?: boolean;
    anisotropy?: number;
    clamp?: boolean;
  } = {},
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) {
    t.colorSpace = THREE.SRGBColorSpace;
  }
  if (opts.clamp) {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  if (opts.anisotropy) {
    t.anisotropy = opts.anisotropy;
  }
  t.needsUpdate = true;
  return t;
}

function makeNoiseOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, alpha = 0.06) {
  for (let i = 0; i < count; i++) {
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.2})`;
    const sz = 1 + Math.random() * 2.5;
    ctx.fillRect(Math.random() * w, Math.random() * h, sz, sz);
  }
}

function makeAwning(colorA: string, colorB: string, anisotropy: number): THREE.CanvasTexture {
  return makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      const stripes = 8;
      const sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
        ctx.fillRect(i * sw, 0, sw, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, h - 18, w, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(0, 0, w, 10);
    },
    { anisotropy },
  );
}

function makeBauhaus(base: string, trim: string, glassTop: string, glassBot: string, anisotropy: number): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      // Stucco grain
      makeNoiseOverlay(ctx, w, h, 2600, 0.035);
      // Subtle floor cornice bands
      for (let row = 0; row < 4; row++) {
        const y = row * 124 + 8;
        ctx.fillStyle = trim;
        ctx.fillRect(0, y + 96, w, 10);
        ctx.fillStyle = 'rgba(15,23,42,0.12)';
        ctx.fillRect(0, y + 106, w, 6);
        for (let col = 0; col < 3; col++) {
          const x = 32 + col * 158;
          // Recessed frame
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x - 6, y + 12, 114, 72);
          // Glass pane gradient
          const g = ctx.createLinearGradient(x, y + 16, x + 102, y + 80);
          g.addColorStop(0, glassTop);
          g.addColorStop(0.55, glassBot);
          g.addColorStop(1, '#0f172a');
          ctx.fillStyle = g;
          ctx.fillRect(x, y + 16, 102, 64);
          // Specular reflection streak
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.moveTo(x + 10, y + 16);
          ctx.lineTo(x + 36, y + 16);
          ctx.lineTo(x + 14, y + 80);
          ctx.lineTo(x + 4, y + 80);
          ctx.closePath();
          ctx.fill();
          // Window mullions
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(x + 50, y + 16, 3, 64);
          ctx.fillRect(x, y + 48, 102, 3);
          // Window sill
          ctx.fillStyle = trim;
          ctx.fillRect(x - 10, y + 82, 122, 8);
        }
      }
      // Ground shopfront dark band
      ctx.fillStyle = 'rgba(15,23,42,0.18)';
      ctx.fillRect(0, h - 14, w, 14);
    },
    { anisotropy },
  );
}

function makeBossRune(primary: string, glow: string, anisotropy: number): THREE.CanvasTexture {
  return makeCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      const radial = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240);
      radial.addColorStop(0, 'rgba(0,0,0,0)');
      radial.addColorStop(0.68, `${glow}22`);
      radial.addColorStop(0.88, `${glow}55`);
      radial.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = primary;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, 212, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 4;
      ctx.setLineDash([18, 12]);
      ctx.beginPath();
      ctx.arc(cx, cy, 186, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Geometric hexagram rune
      ctx.strokeStyle = glow;
      ctx.lineWidth = 5;
      for (const dir of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * 2 * Math.PI) / 3 + (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          const px = cx + Math.cos(a) * 145;
          const py = cy + Math.sin(a) * 145;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // Tick marks around perimeter
      ctx.strokeStyle = primary;
      ctx.lineWidth = 4;
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 195, cy + Math.sin(a) * 195);
        ctx.lineTo(cx + Math.cos(a) * 226, cy + Math.sin(a) * 226);
        ctx.stroke();
      }
    },
    { clamp: true, anisotropy },
  );
}

export function createTexturePack(maxAnisotropy: number): TexturePack {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  const roadAsphalt = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      makeNoiseOverlay(ctx, w, h, 1400, 0.06);
      // Sidewalks / curbs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 18, h);
      ctx.fillRect(w - 18, 0, 18, h);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(18, 0, 4, h);
      ctx.fillRect(w - 22, 0, 4, h);
      // Crisp lane markings
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(28, 0, 5, h);
      ctx.fillRect(w - 33, 0, 5, h);
      // Center dashed amber
      ctx.fillStyle = '#fbbf24';
      for (let y = 10; y < h; y += 64) {
        ctx.fillRect(w / 2 - 4, y, 8, 34);
      }
    },
    { repeatX: 1, repeatY: 7, anisotropy: aniso },
  );

  const crosswalk = makeCanvasTex(
    256,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      makeNoiseOverlay(ctx, w, h, 400, 0.05);
      ctx.fillStyle = '#f1f5f9';
      for (let x = 22; x < w - 22; x += 34) {
        ctx.fillRect(x, 16, 18, h - 32);
      }
    },
    { clamp: true, anisotropy: aniso },
  );

  const grass = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#3f9b4f';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) {
        const g = 130 + Math.floor(Math.random() * 55);
        ctx.fillStyle = `rgba(${50 + Math.floor(Math.random() * 30)},${g},${55 + Math.floor(Math.random() * 30)},0.45)`;
        const x = Math.random() * w;
        const y = Math.random() * h;
        ctx.fillRect(x, y, 4 + Math.random() * 10, 4 + Math.random() * 10);
      }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(134,239,172,0.22)' : 'rgba(20,83,45,0.22)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 2, 5);
      }
    },
    { repeatX: 6, repeatY: 6, anisotropy: aniso },
  );

  const grassBump = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const v = Math.floor(80 + Math.random() * 100);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
    },
    { repeatX: 6, repeatY: 6, srgb: false },
  );

  const sand = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#e7c477';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 6) {
        ctx.strokeStyle = y % 12 === 0 ? 'rgba(255,247,209,0.28)' : 'rgba(161,98,7,0.18)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const wy = y + Math.sin((x / w) * Math.PI * 2 + y * 0.08) * 3.5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      makeNoiseOverlay(ctx, w, h, 900, 0.05);
    },
    { repeatX: 7, repeatY: 7, anisotropy: aniso },
  );

  const sandBump = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        ctx.strokeStyle = '#c8c8c8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const wy = y + Math.sin((x / w) * Math.PI * 2) * 3;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    },
    { repeatX: 7, repeatY: 7, srgb: false },
  );

  const cobble = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * 20;
        for (let x = -offset; x < w; x += 42) {
          const shade = 205 + Math.floor(Math.random() * 35);
          ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
          ctx.fillRect(x + 2, r * rh + 2, 38, rh - 4);
          ctx.strokeStyle = 'rgba(71,85,105,0.28)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 2, r * rh + 2, 38, rh - 4);
        }
      }
    },
    { repeatX: 5, repeatY: 5, anisotropy: aniso },
  );

  const woodPlank = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#7c4a21';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        const shift = Math.floor(Math.random() * 24) - 12;
        ctx.fillStyle = `rgb(${128 + shift},${78 + Math.floor(shift * 0.6)},${38 + Math.floor(shift * 0.4)})`;
        ctx.fillRect(0, y + 1, w, 30);
        ctx.fillStyle = 'rgba(30,15,5,0.38)';
        ctx.fillRect(0, y, w, 2);
        // Wood grain streaks
        for (let g = 0; g < 6; g++) {
          ctx.fillStyle = 'rgba(255,220,180,0.06)';
          ctx.fillRect(0, y + 4 + g * 4, w, 1.5);
        }
      }
    },
    { repeatX: 2, repeatY: 3, anisotropy: aniso },
  );

  const sandstone = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#c89c56';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * 32;
        for (let x = -off; x < w; x += 64) {
          const d = Math.floor(Math.random() * 24) - 12;
          ctx.fillStyle = `rgb(${202 + d},${158 + d},${92 + Math.floor(d * 0.6)})`;
          ctx.fillRect(x + 2, r * rh + 2, 60, rh - 4);
        }
        // Subtle hieroglyphic frieze on row 2 and 6
        if (r === 2 || r === 6) {
          ctx.fillStyle = 'rgba(120, 53, 15, 0.32)';
          for (let gx = 10; gx < w; gx += 26) {
            ctx.fillRect(gx, r * rh + 8, 12, 3);
            ctx.fillRect(gx + 5, r * rh + 8, 3, 16);
            ctx.beginPath();
            ctx.arc(gx + 6, r * rh + 19, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      makeNoiseOverlay(ctx, w, h, 700, 0.05);
    },
    { repeatX: 2, repeatY: 2, anisotropy: aniso },
  );

  const sandstoneBump = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a0a0a0';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const rh = h / rows;
      ctx.fillStyle = '#383838';
      for (let r = 0; r < rows; r++) {
        ctx.fillRect(0, r * rh, w, 3);
        const off = (r % 2) * 32;
        for (let x = -off; x < w; x += 64) {
          ctx.fillRect(x, r * rh, 3, rh);
        }
      }
    },
    { repeatX: 2, repeatY: 2, srgb: false },
  );

  const marble = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(0, 0, w, h);
      // Veins
      for (let v = 0; v < 18; v++) {
        ctx.strokeStyle = v % 3 === 0 ? 'rgba(14,165,233,0.22)' : 'rgba(100,116,139,0.16)';
        ctx.lineWidth = 1.5 + Math.random() * 2;
        ctx.beginPath();
        let x = Math.random() * w;
        let y = 0;
        ctx.moveTo(x, y);
        while (y < h) {
          x += (Math.random() - 0.5) * 32;
          y += 24;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Subtle tile seams + gold accent trim
      ctx.strokeStyle = 'rgba(20,184,166,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.strokeRect(w / 2, 0, 1, h);
      ctx.strokeRect(0, h / 2, w, 1);
    },
    { repeatX: 4, repeatY: 4, anisotropy: aniso },
  );

  const flagIsrael = makeCanvasTex(
    256,
    160,
    (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 18, w, 24);
      ctx.fillRect(0, h - 42, w, 24);
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 6.5;
      const cx = w / 2;
      const cy = h / 2;
      const r = 30;
      for (const dir of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * 2 * Math.PI) / 3 + (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    },
    { clamp: true, anisotropy: aniso },
  );

  const signAllenby = makeCanvasTex(
    256,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('רחוב אלנבי', w / 2, 43);
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('ALLENBY ST', w / 2, 74);
    },
    { clamp: true, anisotropy: aniso },
  );

  const signRothschild = makeCanvasTex(
    256,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('שד׳ רוטשילד', w / 2, 43);
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('ROTHSCHILD BLVD', w / 2, 74);
    },
    { clamp: true, anisotropy: aniso },
  );

  const shieldEmblem = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1e40af');
      g.addColorStop(1, '#1d4ed8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 18;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 10;
      const cx = w / 2;
      const cy = h / 2;
      const r = 68;
      for (const dir of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i * 2 * Math.PI) / 3 + (dir > 0 ? -Math.PI / 2 : Math.PI / 2);
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    },
    { clamp: true, anisotropy: aniso },
  );

  const contactShadow = makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(8, 12, 24, 0.55)');
      g.addColorStop(0.5, 'rgba(8, 12, 24, 0.25)');
      g.addColorStop(1, 'rgba(8, 12, 24, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { clamp: true },
  );

  const squadBanner = makeCanvasTex(
    128,
    192,
    (ctx, w, h) => {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, 0, w, 16);
      ctx.fillRect(0, h - 22, w, 12);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(w / 2, 42);
      ctx.lineTo(w / 2 + 28, 96);
      ctx.lineTo(w / 2, 134);
      ctx.lineTo(w / 2 - 28, 96);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(w / 2, 92, 12, 0, Math.PI * 2);
      ctx.fill();
    },
    { clamp: true, anisotropy: aniso },
  );

  const crateWood = makeCanvasTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(10, 10);
      ctx.lineTo(w - 10, h - 10);
      ctx.moveTo(w - 10, 10);
      ctx.lineTo(10, h - 10);
      ctx.stroke();
      ctx.fillStyle = '#713f12';
      for (let y = 32; y < h; y += 32) {
        ctx.fillRect(10, y, w - 20, 3);
      }
    },
    { clamp: true, anisotropy: aniso },
  );

  const pack: TexturePack = {
    roadAsphalt,
    crosswalk,
    grass,
    grassBump,
    sand,
    sandBump,
    cobble,
    bauhausWarm: makeBauhaus('#f8f3ea', '#e2d9cb', '#7dd3fc', '#0369a1', aniso),
    bauhausCool: makeBauhaus('#eef2f6', '#cbd5e1', '#bae6fd', '#0284c7', aniso),
    bauhausCream: makeBauhaus('#fefce8', '#e5e0c5', '#93c5fd', '#1d4ed8', aniso),
    awningOrange: makeAwning('#ea580c', '#fff7ed', aniso),
    awningBlue: makeAwning('#1d4ed8', '#eff6ff', aniso),
    awningGreen: makeAwning('#15803d', '#f0fdf4', aniso),
    awningGold: makeAwning('#ca8a04', '#fefce8', aniso),
    woodPlank,
    sandstone,
    sandstoneBump,
    marble,
    flagIsrael,
    signAllenby,
    signRothschild,
    shieldEmblem,
    contactShadow,
    bossRuneTelaviv: makeBossRune('#ef4444', '#f97316', aniso),
    bossRuneLostcity: makeBossRune('#f59e0b', '#fef08a', aniso),
    bossRuneAtlantis: makeBossRune('#2dd4bf', '#38bdf8', aniso),
    squadBanner,
    crateWood,
    dispose: () => {
      Object.values(pack).forEach((v) => {
        if (v instanceof THREE.Texture) v.dispose();
      });
    },
  };
  return pack;
}
