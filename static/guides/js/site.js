{
  // Light syntax colouring for GLSL / C++ snippets, and a Copy button on each block.
  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const kw = /\b(float|vec2|vec3|vec4|mat3|mat4|int|ivec2|bool|void|return|if|else|for|const|uniform|in|out|struct|static|auto|sampler2D|sampler2DShadow|true|false|glm|std)\b/g;
  for (const pre of document.querySelectorAll('pre')) {
    const src = pre.textContent;
    let html = esc(src).split('\n').map(line => {
      const i = line.indexOf('//');
      let a = i >= 0 ? line.slice(0, i) : line, b = i >= 0 ? line.slice(i) : '';
      a = a.replace(/\b(\d+\.?\d*f?)\b/g, '<span class="n">$1</span>').replace(kw, '<span class="k">$1</span>').replace(/\b([A-Za-z_]\w*)(?=\()/g, '<span class="f">$1</span>');
      return a + (b ? '<span class="c">' + b + '</span>' : '');
    }).join('\n');
    pre.innerHTML = html;
    const box = document.createElement('div'); box.className = 'codebox';
    pre.replaceWith(box); box.appendChild(pre);
    const btn = document.createElement('button'); btn.className = 'copy'; btn.type = 'button'; btn.textContent = 'Copy';
    btn.addEventListener('click', async () => { try { await navigator.clipboard.writeText(src); btn.textContent = 'Copied'; } catch (e) { btn.textContent = 'Select and copy'; } setTimeout(() => btn.textContent = 'Copy', 1500); });
    box.appendChild(btn);
  }
}
// Canvas helper: sizes a canvas to its CSS box at device pixel ratio and redraws on resize.
function fitCanvas(cv, draw) {
  const ro = new ResizeObserver(() => {
    const r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); draw(g, r.width, r.height);
  });
  ro.observe(cv); return ro;
}
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Shared helpers for the topic pages ----------
const $id = id => document.getElementById(id);
const ink = () => getComputedStyle(document.body).color;
const val = id => { const e = $id(id); return e.type === 'checkbox' ? e.checked : +e.value; };
// Bind a range input to its <output id="<id>O"> with a formatter, and call fn on change.
function bindRange(id, fmt, fn) {
  const e = $id(id), o = $id(id + 'O'), up = () => { if (o) o.textContent = fmt ? fmt(+e.value) : e.value; fn && fn(); };
  e.addEventListener('input', up); up();
}
function onChange(ids, fn) { for (const id of ids) $id(id).addEventListener(($id(id).type === 'checkbox' || $id(id).type === 'radio') ? 'change' : 'input', fn); }
// Fullscreen fragment-shader demo (WebGL 1). frame(set, t, w, h) sets uniforms each frame.
function glDemo(cv, fs, frame, opts = {}) {
  const gl = cv.getContext('webgl', { antialias: false, preserveDrawingBuffer: false });
  if (!gl) { cv.parentElement.insertAdjacentHTML('beforeend', '<p style="position:absolute;inset:auto 16px 16px;color:#fff">WebGL is not available in this browser, so this demo can not run here.</p>'); return null; }
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 aPos; varying vec2 v_UV; void main(){ v_UV = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }'));
  const deriv = /fwidth|dFd[xy]/.test(fs) && gl.getExtension('OES_standard_derivatives');
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, (deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '') + 'precision highp float;\nvarying vec2 v_UV;\nuniform vec2 res;\nuniform float time;\n' + fs));
  gl.linkProgram(prog); gl.useProgram(prog);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const locs = {};
  const set = (n, v) => { const l = n in locs ? locs[n] : (locs[n] = gl.getUniformLocation(prog, n)); if (l === null) return;
    if (typeof v === 'number' || typeof v === 'boolean') gl.uniform1f(l, +v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); };
  let visible = true; new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);
  const scale = opts.scale || 1;
  function loop(ms) {
    if (visible) {
      const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.25) * scale;
      const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); const t = reduceMotion ? 2 : ms / 1000;
      set('res', [w, h]); set('time', t); frame(set, t, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return { gl, set };
}
// Canvas 2D demo with an animation loop; draw(g, w, h, t) is called every frame while visible.
function animCanvas(cv, draw, animate = true) {
  let g = null, W = 0, H = 0, visible = true;
  fitCanvas(cv, (ctx, w, h) => { g = ctx; W = w; H = h; draw(g, W, H, performance.now() / 1000); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cv);
  const api = { redraw: () => g && draw(g, W, H, performance.now() / 1000) };
  if (animate && !reduceMotion) { const loop = ms => { if (visible && g) draw(g, W, H, ms / 1000); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  return api;
}
// Simple line plot: fns = [{f, color, dash, label}], x from x0 to x1, y from 0 to ymax.
function plot(g, W, H, fns, o = {}) {
  const m = { l: 34, r: 16, t: 16, b: 28 }, pw = W - m.l - m.r, ph = H - m.t - m.b, x0 = o.x0 ?? 0, x1 = o.x1 ?? 1, y0 = o.y0 ?? 0, y1 = o.y1 ?? 1;
  const X = x => m.l + (x - x0) / (x1 - x0) * pw, Y = y => m.t + ph - (y - y0) / (y1 - y0) * ph, k = ink();
  g.clearRect(0, 0, W, H); g.strokeStyle = k; g.globalAlpha = .3; g.lineWidth = 1; g.beginPath(); g.moveTo(m.l, m.t); g.lineTo(m.l, m.t + ph); g.lineTo(m.l + pw, m.t + ph); g.stroke(); g.globalAlpha = 1;
  g.font = '13px Inter, sans-serif';
  for (const s of fns) {
    g.strokeStyle = s.color || k; g.lineWidth = 2.4; g.setLineDash(s.dash || []); g.beginPath();
    for (let i = 0; i <= 240; i++) { const x = x0 + (x1 - x0) * i / 240, y = Math.max(y0, Math.min(y1, s.f(x))); i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); }
    g.stroke(); g.setLineDash([]);
    if (s.label) { const lx = s.lx ?? (x0 + (x1 - x0) * .6); g.fillStyle = s.color || k; g.fillText(s.label, X(lx) + 4, Y(Math.max(y0, Math.min(y1, s.f(lx)))) - 6); }
  }
  g.fillStyle = k; if (o.xl) g.fillText(o.xl, m.l + 4, H - 8); if (o.yl) g.fillText(o.yl, m.l + 6, m.t + 4);
  return { X, Y };
}
