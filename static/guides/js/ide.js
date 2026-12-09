// Full-source viewer: a small editor-style panel with a file tree, tabs, line numbers and highlighting.
// <div class="ide" data-files="js/x.js,js/site.js" data-title="x"></div>
{
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const KW = new Set(('const let var function return if else for while do break continue new class extends of in typeof instanceof ' +
    'true false null undefined this async await try catch finally switch case default throw delete void ' +
    'float int bool vec2 vec3 vec4 ivec2 ivec3 mat2 mat3 mat4 sampler2D uniform varying attribute precision highp mediump lowp out inout struct discard').split(' '));
  const BUILTIN = new Set('Math document window Float32Array Float64Array Uint8Array Uint8ClampedArray Int32Array Array Object performance requestAnimationFrame IntersectionObserver gl_FragColor gl_FragCoord gl_Position'.split(' '));
  // Tokenise JS, GLSL and HTML well enough to colour them; template literals and block comments may span lines.
  function highlight(src, lang) {
    let out = '', i = 0; const n = src.length;
    const span = (c, t) => '<span class="' + c + '">' + esc(t) + '</span>';
    if (lang === 'html') {
      return esc(src).replace(/(&lt;\/?)([a-zA-Z0-9-]+)|([a-z-]+)="([^"]*)"/g, (m, lt, tag, at, v) => lt ? lt + '<span class="k">' + tag + '</span>' : '<span class="f">' + at + '</span>=<span class="s">"' + v + '"</span>');
    }
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; out += span('c', src.slice(i, j)); i = j; continue; }
      if (c === '/' && d === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out += span('c', src.slice(i, j)); i = j; continue; }
      if (c === '"' || c === "'" || c === '`') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } j = Math.min(n, j + 1); out += span(c === '`' && lang === 'js' && j - i > 80 ? 'sl' : 's', src.slice(i, j)); i = j; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(d))) { let j = i; while (j < n && /[0-9.eE+\-xa-fA-F]/.test(src[j]) && !(/[+\-]/.test(src[j]) && !/[eE]/.test(src[j - 1]))) j++; out += span('n', src.slice(i, j)); i = j; continue; }
      if (/[A-Za-z_$#]/.test(c)) {
        let j = i + 1; while (j < n && /[\w$]/.test(src[j])) j++;
        const w = src.slice(i, j); let k = j; while (src[k] === ' ') k++;
        out += KW.has(w) ? span('k', w) : BUILTIN.has(w) ? span('b', w) : w[0] === '#' ? span('k', w) : src[k] === '(' ? span('f', w) : esc(w); i = j; continue;
      }
      out += esc(c); i++;
    }
    return out;
  }
  const langOf = name => name.endsWith('.html') ? 'html' : name.endsWith('.frag') || name.endsWith('.glsl') ? 'glsl' : 'js';
  // Pull GLSL out of glDemo(canvas, `...`) calls and add the header glDemo prepends, so the shader file is complete.
  function shaders(js) {
    const res = []; const re = /glDemo\(([^,]+),\s*`([\s\S]*?)`/g; let m;
    while ((m = re.exec(js))) {
      const body = m[2].replace(/^\n/, '').replace(/^  /gm, '');
      const ext = /fwidth|dFd[xy]/.test(body) ? '#extension GL_OES_standard_derivatives : enable\n' : '';
      res.push(ext + 'precision highp float;\nvarying vec2 v_UV;       // 0..1 across the canvas\nuniform vec2 res;        // canvas size in pixels\nuniform float time;      // seconds\n\n' + body.trimEnd() + '\n');
    }
    return res;
  }
  // Pretty-print the demo markup taken from the page, so index.html shows the canvas and every control.
  function markup(title) {
    const st = document.querySelector('#hook .wrap'); if (!st) return null;
    const clone = st.cloneNode(true); clone.querySelectorAll('.cap, p').forEach(e => e.remove());
    clone.querySelectorAll('output').forEach(o => { o.textContent = ''; });
    let h = clone.innerHTML.replace(/>\s*</g, '>\n<').replace(/\n\s*\n/g, '\n').trim();
    let depth = 0; h = h.split('\n').map(l => { l = l.trim(); if (/^<\//.test(l)) depth = Math.max(0, depth - 1); const s = '  '.repeat(depth + 2) + l; if (/^<(div|section)[^>]*>$/.test(l)) depth++; return s; }).join('\n');
    const scripts = [...document.querySelectorAll('script[src]')].map(s => s.getAttribute('src')).filter(s => !/ide\.js/.test(s));
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>' + title + '</title>\n  <link rel="stylesheet" href="css/site.css">\n</head>\n<body>\n  <div class="stage">\n' + h + '\n  </div>\n' +
      scripts.map(s => '  <script src="' + s + '"></script>').join('\n') + '\n</body>\n</html>\n';
  }
  for (const box of document.querySelectorAll('.ide[data-files]')) {
    const title = box.dataset.title || 'demo', paths = box.dataset.files.split(',');
    box.innerHTML = '<div class="ide-bar"><span class="ide-dots"><i></i><i></i><i></i></span><b>' + esc(title) + '</b><span class="ide-sp"></span><button type="button" class="ide-btn" data-a="copy">Copy file</button><button type="button" class="ide-btn" data-a="dl">Download</button></div>' +
      '<div class="ide-body"><nav class="ide-tree" aria-label="Files"></nav><div class="ide-main"><div class="ide-tabs" role="tablist"></div><div class="ide-code" tabindex="0"><div class="ide-ln" aria-hidden="true"></div><pre class="ide-src"></pre></div></div></div>' +
      '<div class="ide-foot"><span class="ide-info"></span><span>Read only. Every file here is exactly what this page runs.</span></div>';
    const tree = box.querySelector('.ide-tree'), tabs = box.querySelector('.ide-tabs'), ln = box.querySelector('.ide-ln'), pre = box.querySelector('.ide-src'), info = box.querySelector('.ide-info');
    const files = []; let cur = 0;
    function show(i) {
      cur = i; const f = files[i]; const lines = f.text.split('\n'); if (lines[lines.length - 1] === '') lines.pop();
      ln.textContent = lines.map((_, k) => k + 1).join('\n'); pre.innerHTML = highlight(lines.join('\n'), langOf(f.name));
      box.querySelector('.ide-code').scrollTop = 0;
      for (const el of box.querySelectorAll('[data-i]')) el.classList.toggle('on', +el.dataset.i === i);
      info.textContent = f.name + '  ·  ' + lines.length + ' lines  ·  ' + { js: 'JavaScript', glsl: 'GLSL ES 1.0', html: 'HTML' }[langOf(f.name)];
    }
    function render() {
      const dirs = {};
      files.forEach((f, i) => { const p = f.name.split('/'), dir = p.length > 1 ? p[0] : ''; (dirs[dir] = dirs[dir] || []).push([p[p.length - 1], i]); });
      tree.innerHTML = '<div class="ide-root">' + esc(title) + '</div>' + Object.keys(dirs).sort().map(d => (d ? '<div class="ide-dir">' + esc(d) + '</div>' : '') + dirs[d].map(([nm, i]) => '<button type="button" class="ide-file' + (d ? ' in' : '') + '" data-i="' + i + '">' + esc(nm) + '</button>').join('')).join('');
      tabs.innerHTML = files.map((f, i) => '<button type="button" role="tab" class="ide-tab" data-i="' + i + '">' + esc(f.name.split('/').pop()) + '</button>').join('');
      box.querySelectorAll('[data-i]').forEach(el => el.addEventListener('click', () => show(+el.dataset.i)));
      show(0);
    }
    box.querySelector('[data-a=copy]').addEventListener('click', async e => { try { await navigator.clipboard.writeText(files[cur].text); e.target.textContent = 'Copied'; } catch (_) { e.target.textContent = 'Select and copy'; } setTimeout(() => e.target.textContent = 'Copy file', 1500); });
    box.querySelector('[data-a=dl]').addEventListener('click', () => { const f = files[cur], a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([f.text], { type: 'text/plain' })); a.download = f.name.split('/').pop(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
    Promise.all(paths.map(p => fetch(p).then(r => r.ok ? r.text() : Promise.reject(p)))).then(texts => {
      const page = markup(title); if (page) files.push({ name: 'index.html', text: page });
      texts.forEach((t, k) => {
        if (k === 0) shaders(t).forEach((s, j, all) => files.push({ name: 'shaders/' + (all.length > 1 ? 'demo' + (j + 1) : 'demo') + '.frag', text: s }));
        files.push({ name: paths[k], text: t });
      });
      // main script first after index.html
      const mi = files.findIndex(f => f.name === paths[0]); if (mi > 1) files.splice(1, 0, files.splice(mi, 1)[0]);
      render();
    }).catch(p => { pre.textContent = 'Could not load ' + p + '. Open this page through the local server (npm start) to see the source.'; });
  }
}
