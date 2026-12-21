// Orthographic camera. All furniture lives in the same x,y,z coordinate space.
type P = [number, number, number];
type XY = [number, number];
type Paint = string | CanvasGradient;
const tau = 2 * Math.PI,
  cos = Math.cos,
  sin = Math.sin;
const coords: XY[] = [
  [-3.9, -1.85],
  [-0.35, -1.85],
  [3.3, -1.85],
  [-3.9, 1.63],
  [-0.48, 1.63],
  [3.42, 1.63],
];
export function project(angle: number) {
  const a = (angle * Math.PI) / 180,
    u = cos(a),
    v = sin(a);
  const width = 14.1,
    height = 10.05;
  const point = ([x, y, z]: P): XY => [
    width / 2 + x * u - y * v,
    height / 2 + 0.92 + 0.606 * (x * v + y * u) - z * 0.796,
  ];
  return {
    point,
    width,
    height,
    depth: (x: number, y: number) => x * v + y * u,
    marks: coords.map(([x, y]) => {
      const [l, t] = point([x, y, 1.02]);
      return [(100 * l) / width, (100 * t) / height];
    }),
  };
}
export function paint(
  canvas: HTMLCanvasElement,
  angle: number,
  capacity: number[],
  scheme: number,
) {
  const { point, width, height, depth, marks } = project(angle);
  const c = canvas.getContext("2d");
  if (!c) throw Error("Canvas");
  const ctx = c;
  const resolution = Math.max(
    500,
    Math.min(
      1680,
      Math.round(canvas.clientWidth * Math.min(devicePixelRatio * 1.35, 2.4)),
    ),
  );
  if (canvas.width !== resolution) {
    canvas.width = resolution;
    canvas.height = Math.round((resolution * height) / width);
  }
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const poly = (ps: P[], fill: Paint, edge?: string, size = 0.012) => {
    ctx.beginPath();
    ps.forEach((p, i) => {
      const [x, y] = point(p);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = size;
      ctx.stroke();
    }
  };
  const line = (a: P, b: P, col: string, w: number) => poly([a, b], "", col, w);
  function grad(a: P, b: P, ...colors: string[]) {
    const g = ctx.createLinearGradient(...point(a), ...point(b));
    colors.forEach((x, i) => g.addColorStop(i / (colors.length - 1), x));
    return g;
  }
  const circle = (
    x: number,
    y: number,
    z: number,
    r: number,
    count = 36,
  ): P[] =>
    Array.from({ length: count }, (_, i) => [
      x + r * cos((tau * i) / count),
      y + r * sin((tau * i) / count),
      z,
    ]);
  function body(base: P[], h: number, side: Paint, top: Paint, trim?: string) {
    const upper = base.map(([x, y, z]): P => [x, y, z + h]);
    poly(base, side);
    base.forEach(([x, y], i) => {
      const j = (i + 1) % base.length,
        [X, Y] = base[j];
      if (point([X, Y, 0])[0] < point([x, y, 0])[0])
        poly(
          [base[i], base[j], upper[j], upper[i]],
          side,
          typeof side === "string" ? side : undefined,
          0.009,
        );
    });
    poly(upper, top, trim);
  }
  function disc(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    side: Paint,
    top: Paint,
  ) {
    body(circle(x, y, z, r, 24), h, side, top);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    side: Paint,
    top: Paint,
    round = 0,
  ) {
    const p: P[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4,
        dx = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - round),
        dy = (i < 2 ? 1 : -1) * (d / 2 - round);
      for (let j = 0; j <= (round ? 5 : 0); j++)
        p.push([
          x + dx + round * cos(a + (j * tau) / 20),
          y + dy + round * sin(a + (j * tau) / 20),
          z,
        ]);
    }
    body(p, h, side, top, "#ffffff50");
  }
  function shade(
    x: number,
    y: number,
    r: number,
    opacity = 0.24,
    stretch = 0.57,
    z = 0.004,
  ) {
    ctx.save();
    ctx.translate(...point([x, y, z]));
    ctx.scale(1, stretch);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, "rgba(61,43,27," + opacity + ")");
    g.addColorStop(0.55, "rgba(55,40,25," + opacity * 0.55 + ")");
    g.addColorStop(1, "rgba(44,34,25,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
  let seed = 127;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wood = ["#b78356", "#8b6550", "#ba835b"][scheme],
    chairs = [
      ["#315954", "#50887c", "#92b7a3"],
      ["#773f33", "#b7684b", "#df9e74"],
      ["#333e5a", "#536788", "#879abd"],
    ][scheme];
  const [dark, fabric, lite] = chairs;
  // Cutaway foundation with a brushed stone floor.
  ctx.save();
  ctx.shadowColor = "#31467344";
  ctx.shadowBlur = canvas.width * 0.036;
  ctx.shadowOffsetY = canvas.width * 0.025;
  box(0, 0, -0.32, 11.86, 7.88, 0.27, "#c2bbaf", "#eeebe4", 0.16);
  ctx.restore();
  box(
    0,
    0,
    -0.1,
    11.94,
    7.9,
    0.1,
    "#e1dcd5",
    grad([-5, -3, 0], [4, 4, 0], "#dfd5c6", "#fcf7ef", "#ebe3d8"),
    0.16,
  );
  for (let i = -5; i <= 5; i++)
    line([i, -3.93, 0.001], [i, 3.93, 0.001], "#ac97772e", 0.012);
  for (let i = -3; i <= 3; i++)
    line([-5.96, i, 0.001], [5.96, i, 0.001], "#ac97772e", 0.012);
  for (let i = 0; i < 550; i++) {
    let x = rnd() * 11.7 - 5.85,
      y = rnd() * 7.65 - 3.82;
    line([x, y, 0], [x + 0.014, y, 0], "#aa907536", 0.012);
  }
  for (let i = -5; i <= 5; i++) shade(i, -3.69, 1.35, 0.17, 0.35);
  box(0, -3.82, 0, 11.86, 0.24, 2.12, "#dcd3c6", "#fffaf3", 0.04);
  box(0, -3.66, 0, 11.8, 0.1, 0.13, "#c4af97", "#f9efdd");
  for (let j = -2; j <= 2; j++) {
    const x = j * 2.18;
    function arch(w: number, y: number): P[] {
      const p: P[] = [
        [x - w, y, 0.21],
        [x + w, y, 0.21],
      ];
      for (let i = 0; i <= 26; i++)
        p.push([
          x + w * cos((Math.PI * i) / 26),
          y,
          1.1 + w * sin((Math.PI * i) / 26),
        ]);
      return p;
    }
    poly(arch(0.86, -3.686), "#fff9ee");
    poly(arch(0.79, -3.68), "#a49887");
    poly(
      arch(0.73, -3.65),
      grad([x, -3.65, 1.85], [x, -3.65, 0.21], "#99c9e6", "#ecf6fa", "#86c1d3"),
    );
    poly(
      [
        [x - 0.73, -3.64, 0.26],
        [x + 0.73, -3.64, 0.26],
        [x + 0.73, -3.64, 0.62],
        [x + 0.2, -3.64, 0.72],
        [x - 0.2, -3.64, 0.65],
        [x - 0.73, -3.64, 0.59],
      ],
      "#639eaf66",
    );
    line([x, -3.64, 0.22], [x, -3.64, 1.83], "#fdf8ec", 0.042);
    line([x - 0.73, -3.64, 1.09], [x + 0.73, -3.64, 1.09], "#fdf8ec", 0.042);
    box(x, -3.58, 0.2, 1.76, 0.25, 0.07, "#bdb09c", "#fffcf4");
    poly(
      [
        [x - 0.78, -3.5, 0.01],
        [x + 0.68, -3.5, 0.01],
        [x + 1.62, -1.5, 0.01],
        [x + 0.12, -1.5, 0.01],
      ],
      "#ffffff47",
    );
  }
  const queue: { d: number; draw: () => void }[] = [];
  function tree(x: number, y: number, s: number) {
    shade(x, y, s * 0.79, 0.28);
    const leaves = Array.from({ length: 42 }, (_, i) => [
      i * 2.4,
      (0.2 + 0.8 * rnd()) * s,
      (0.2 + 0.6 * rnd()) * s,
    ]);
    queue.push({
      d: depth(x, y),
      draw: () => {
        disc(
          x,
          y,
          0.02,
          s * 0.31,
          s * 0.55,
          grad(
            [x - s * 0.31, y, 0],
            [x + s * 0.31, y, 0],
            "#a85e42",
            "#e6a079",
            "#b86848",
          ),
          "#7d5039",
        );
        disc(x, y, s * 0.48, s * 0.35, s * 0.09, "#c9825a", "#995739");
        poly(circle(x, y, s * 0.58, 0.29 * s), "#593c29");
        leaves.forEach(([a, k, w], i) => {
          const b: P = [x, y, s * 0.56],
            t: P = [x + cos(a) * w * 0.77, y + sin(a) * w * 0.77, s * 0.7 + k],
            mid: P = [
              x + cos(a) * w * 0.43,
              y + sin(a) * w * 0.43,
              s * 0.73 + k * 0.68,
            ];
          const path: P[] = [
            b,
            [mid[0] + sin(a) * 0.11 * s, mid[1] - cos(a) * 0.11 * s, mid[2]],
            t,
            [mid[0] - sin(a) * 0.11 * s, mid[1] + cos(a) * 0.11 * s, mid[2]],
          ];
          poly(
            path,
            ["#416b45", "#759248", "#40684a", "#9aad59", "#5b864a"][i % 5],
          );
          line(b, t, "#cde28c60", 0.013 * s);
        });
      },
    });
  }
  tree(-5.3, -3.04, 1.15);
  tree(5.18, -3.02, 1);
  tree(-5.22, 3.18, 0.88);
  tree(5.22, 3.18, 0.8);
  tree(-2.2, -3.21, 0.66);
  // Low return walls leave the entrance open.
  for (const x of [-5.85, 5.85])
    queue.push({
      d: depth(x, 0),
      draw: () => {
        box(x, 0, 0, 0.2, 7.63, 0.43, "#ded4c5", "#fdf8ee");
        box(x, 0, 0.43, 0.24, 7.63, 0.055, wood, "#e3bf95");
      },
    });
  function chair(x: number, y: number, a: number) {
    shade(x, y, 0.68, 0.23);
    const p = (u: number, v: number, z: number): P => [
      x + cos(a) * u - sin(a) * v,
      y + sin(a) * u + cos(a) * v,
      z,
    ];
    queue.push({
      d: depth(x, y),
      draw: () => {
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            line(
              p(i * 0.246, j * 0.23, 0.03),
              p(i * 0.19, j * 0.17, 0.49),
              "#785136",
              0.047,
            );
            line(
              p(i * 0.225, j * 0.23, 0.03),
              p(i * 0.178, j * 0.17, 0.48),
              "#b98659",
              0.019,
            );
          }
        disc(x, y, 0.46, 0.334, 0.084, dark, lite);
        poly(circle(x, y, 0.55, 0.31), fabric, lite, 0.015);
        const arc = (r: number, z: number) =>
          Array.from({ length: 13 }, (_, i) =>
            p(r * cos((i - 6) * 0.207), r * sin((i - 6) * 0.207), z),
          );
        const lower = arc(0.32, 0.54),
          upper = arc(0.36, 0.94);
        poly(
          [...lower, ...upper.slice().reverse()],
          depth(cos(a), sin(a)) > 0 ? dark : fabric,
          dark,
          0.015,
        );
        poly([...upper, ...arc(0.29, 0.94).reverse()], lite, dark, 0.014);
        poly(upper, "", fabric, 0.026);
      },
    });
  }
  coords.forEach(([x, y], i) => {
    if (!capacity[i]) return;
    const n = capacity[i],
      cols = n <= 2 ? 1 : n <= 6 ? 2 : 3,
      w = cols * 0.76 + 0.15,
      d = 1.07;
    shade(x + 0.05, y + 0.08, w * 0.49 + 0.82, 0.31);
    let settings: P[] = [];
    for (const sign of [-1, 1]) {
      for (let j = 0; j < cols; j++) {
        if (sign === 1 && n <= 4 && j + cols >= n) continue;
        const dx = (j - (cols - 1) / 2) * 0.768;
        chair(x + dx, y + sign * 0.86, (sign * Math.PI) / 2);
        settings.push([x + dx, y + sign * 0.34, 0.93]);
      }
      if (n >= 5 && (sign < 0 || n % 2 === 0)) {
        chair(x + sign * (w / 2 + 0.31), y, sign < 0 ? Math.PI : 0);
        settings.push([x + sign * (w / 2 - 0.2), y, 0.93]);
      }
    }
    queue.push({
      d: depth(x, y),
      draw: () => {
        for (const dx of n > 4 ? [-w * 0.28, w * 0.28] : [0]) {
          disc(x + dx, y, 0.02, 0.32, 0.055, "#503b31", "#966746");
          disc(x + dx, y, 0.07, 0.111, 0.805, "#866144", wood);
        }
        const grain = grad(
          [x - w * 0.5, y - 0.4, 1],
          [x + w * 0.5, y + 0.5, 1],
          "#edc291",
          "#ffdbb0",
          "#dca26c",
        );
        if (n === 2) disc(x, y, 0.82, 0.59, 0.1, wood, grain);
        else box(x, y, 0.82, w, d, 0.1, wood, grain, 0.17);
        for (const [a, b, z] of settings) {
          poly(circle(a + 0.012, b + 0.01, z, 0.157), "#87614362");
          poly(circle(a, b, z, 0.15), "#fffffe", "#e4dfd4");
          poly(circle(a, b, z, 0.108), "#ede9df");
          poly(circle(a, b, z, 0.087), "#fff");
          const dx = a - x,
            dy = b - y;
          const sx = Math.abs(dy) > 0.1 ? 0.2 : 0,
            sy = sx ? 0 : 0.19;
          line(
            [a + sx - dx * 0.09, b + sy - dy * 0.21, z],
            [a + sx + dx * 0.09, b + sy + dy * 0.21, z],
            "#aa8c67",
            0.026,
          );
        }
        disc(x, y, 0.93, 0.071, 0.18, "#fefbf0", "#ab834f");
        for (let j = 0; j < 5; j++)
          line(
            [x, y, 1.1],
            [x + cos(1.3 * j) * 0.1, y + sin(1.3 * j) * 0.1, 1.24],
            "#5f874d",
            0.045,
          );
      },
    });
  });
  queue.sort((a, b) => a.d - b.d).forEach((o) => o.draw());
  return marks;
}
