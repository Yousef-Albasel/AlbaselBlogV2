const matter = require('gray-matter');

function parseFrontmatter(source) {
  return matter(source, { engines: {
    javascript: () => { throw new Error('Executable JavaScript frontmatter is not supported. Use YAML or JSON.'); },
  } });
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function templateName(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(value)) {
    throw new Error('Theme and layout names may only contain letters, numbers, hyphens and underscores');
  }
  return value;
}

function categorySlug(value) {
  if (typeof value !== 'string') throw new Error('Category must be a string');
  return value.toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'uncategorized';
}

function localRequestsOnly(req, res, next) {
  const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
  try {
    const host = new URL(`http://${req.headers.host}`);
    if (!loopback.has(host.hostname)) return res.status(403).json({ error: 'Local requests only' });
    if (req.headers.origin) {
      const origin = new URL(req.headers.origin);
      if (!loopback.has(origin.hostname) || !['http:', 'https:'].includes(origin.protocol)) {
        return res.status(403).json({ error: 'Untrusted request origin' });
      }
    }
  } catch {
    return res.status(403).json({ error: 'Invalid request origin' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
}

function imageExtension(file) {
  const bytes = file.buffer;
  const signatures = {
    'image/png': ['.png', () => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
    'image/jpeg': ['.jpg', () => bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255],
    'image/gif': ['.gif', () => /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6))],
    'image/webp': ['.webp', () => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'],
    'image/bmp': ['.bmp', () => bytes.toString('ascii', 0, 2) === 'BM'],
  };
  const format = signatures[file.mimetype];
  if (!format || !format[1]()) throw Object.assign(new Error('Image content does not match its file type'), { status: 400 });
  return format[0];
}

module.exports = { parseFrontmatter, escapeHtml, templateName, categorySlug, localRequestsOnly, imageExtension };
