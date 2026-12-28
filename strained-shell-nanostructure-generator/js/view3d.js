// Draws balls and sticks on the GPU. Each ball is a flat square shaded like a sphere (impostor).
// Turning the view only changes a few numbers, the atoms are uploaded once per change.
function View3D(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const COMMON = `#version 300 es
precision highp float;
uniform mat3 cam, turn; uniform vec3 centre, move; uniform vec2 scale; uniform float depth;
vec3 view(vec3 p) { return (p * turn + move - centre) * cam; }
vec4 clip(vec3 v) { return vec4(v.xy * scale, -v.z * depth, 1.); }`;
  const LIGHT = `vec3 shade(vec3 c, vec3 n) { float d = max(dot(n, normalize(vec3(-.4, .5, .8))), 0.), s = pow(max(dot(n, normalize(vec3(-.2, .28, .94))), 0.), 40.);
  return (c * (.5 + .6 * d) + .3 * s) * mix(.35, 1., smoothstep(.12, .4, n.z)); }`;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, src] of [
      [gl.VERTEX_SHADER, COMMON + vs],
      [gl.FRAGMENT_SHADER, COMMON + LIGHT + fs]
    ]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {};
    for (const n of ['cam', 'turn', 'move', 'centre', 'scale', 'depth']) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  };
  const ball = program(
    `
layout(location=0) in vec2 corner; layout(location=1) in vec4 atom; layout(location=2) in vec3 colour;
out vec2 q; out vec3 c; out float z, r;
void main() { vec3 v = view(atom.xyz); q = corner; c = colour; z = v.z; r = atom.w; gl_Position = clip(vec3(v.xy + corner * r, v.z)); }`,
    `
in vec2 q; in vec3 c; in float z, r; out vec4 o;
void main() { float d = dot(q, q); if (d > 1.) discard; vec3 n = vec3(q, sqrt(1. - d)); gl_FragDepth = .5 - .5 * (z + r * n.z) * depth; o = vec4(shade(c, n), 1.); }`
  );
  // Sticks: a twelve-sided tube per bond, coloured by its nearer end.
  const stick = program(
    `
layout(location=0) in vec3 tube; layout(location=1) in vec4 a; layout(location=2) in vec3 b; layout(location=3) in vec3 ca; layout(location=4) in vec3 cb;
out vec3 n, c0, c1; out float t;
void main() { vec3 p = view(a.xyz), e = view(b) - p, d = normalize(e), s = normalize(abs(d.z) < .9 ? cross(d, vec3(0, 0, 1)) : cross(d, vec3(1, 0, 0)));
  n = s * tube.x + cross(d, s) * tube.y; t = tube.z; c0 = ca; c1 = cb; vec3 v = p + e * t + n * a.w; gl_Position = clip(v); }`,
    `
in vec3 n, c0, c1; in float t; out vec4 o;
void main() { gl_FragDepth = gl_FragCoord.z; o = vec4(shade(t < .5 ? c0 : c1, normalize(n)), 1.); }`
  );
  const mesh = (data, parts, stride) => {
    // parts: [location, size, offset] of the per-instance data
    const vao = gl.createVertexArray(),
      inst = gl.createBuffer(),
      base = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, base);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, data.size, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (const [l, n, o] of parts) {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, o * 4);
      gl.vertexAttribDivisor(l, 1);
    }
    return { vao, inst, stride, vertices: data.points.length / data.size, count: 0 };
  };
  const tube = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 6) * Math.PI;
    tube.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1);
  }
  const slots = [0, 1].map(() => ({
    balls: mesh(
      { points: [-1, -1, 1, -1, -1, 1, 1, 1], size: 2 },
      [
        [1, 4, 0],
        [2, 3, 4]
      ],
      7
    ),
    sticks: mesh(
      { points: tube, size: 3 },
      [
        [1, 4, 0],
        [2, 3, 4],
        [3, 3, 7],
        [4, 3, 10]
      ],
      13
    )
  })); // slot 1 holds a second part with other atoms
  const load = (m, data) => {
    m.count = data.length / m.stride;
    gl.bindBuffer(gl.ARRAY_BUFFER, m.inst);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  };
  gl.enable(gl.DEPTH_TEST);
  return {
    set(ballData, stickData, slot = 0) {
      load(slots[slot].balls, ballData);
      load(slots[slot].sticks, stickData);
    },
    draw(cam, centre, zoom, reach, poses) {
      // zoom in CSS pixels per Å. poses: where to draw the same atoms, as rows m of a rotation, an offset o and the slot
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const { m: rows, o, slot = 0 } of poses)
        for (const [prog, m] of [
          [ball, slots[slot].balls],
          [stick, slots[slot].sticks]
        ]) {
          if (!m.count) continue;
          gl.useProgram(prog.p);
          gl.bindVertexArray(m.vao);
          gl.uniformMatrix3fv(prog.u.cam, false, cam.flat());
          gl.uniform3fv(prog.u.centre, centre);
          gl.uniform2f(prog.u.scale, (2 * zoom) / w, (2 * zoom) / h);
          gl.uniform1f(prog.u.depth, 1 / (reach + 2));
          gl.uniformMatrix3fv(prog.u.turn, false, rows.flat());
          gl.uniform3fv(prog.u.move, o);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, m.vertices, m.count);
        }
    }
  };
}
