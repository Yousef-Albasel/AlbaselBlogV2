require('dotenv').config();
const express = require('express');
const fs = require('fs-extra');
const path = require('path');
const multer = require('multer');
const crypto = require('crypto');
const OpenAI = require('openai');
const { reviewDocument } = require('./ai-review');
const { localRequestsOnly, imageExtension } = require('./security');

function createEditorApp(projectDir = process.cwd(), options = {}) {
  const app = express();

  // Initialize OpenAI client (will be null if no API key)
  const openai = options.openai ?? (process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null);

  app.disable('x-powered-by');
  app.use(localRequestsOnly);

  // 3. Body parsing
  app.use(express.json({ limit: '2mb' }));

  // Get the project directory (where the server is running from)
  const PROJECT_DIR = path.resolve(projectDir);
  const CONTENT_DIR = path.join(PROJECT_DIR, 'content');
  const IMAGES_DIR = path.join(PROJECT_DIR, 'static', 'images');

  // 4. Static files
  app.use('/images', express.static(IMAGES_DIR));

  // Ensure content directory exists
  async function ensureDirectories() {
    await fs.ensureDir(CONTENT_DIR);
    await fs.ensureDir(IMAGES_DIR);
  }

  app.use(async (req, res, next) => {
    try { await directoriesReady; next(); } catch (error) { next(error); }
  });

  const directoriesReady = ensureDirectories();

  // ========== MULTER SETUP ==========
  const storage = multer.memoryStorage();
  const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 }, // 10MB limit
    fileFilter: (req, file, cb) => {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'];
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Invalid file type. Only JPEG, PNG, GIF, WebP, and BMP are allowed.'));
      }
    }
  });

  // ========== ROUTES (SPECIFIC BEFORE GENERAL!) ==========

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      projectDir: PROJECT_DIR,
      contentDir: CONTENT_DIR,
      imagesDir: IMAGES_DIR,
      aiEnabled: !!openai,
      timestamp: new Date().toISOString()
    });
  });

  // Both review endpoints use the same format/LaTeX repair and image safeguards.
  for (const action of ['suggest', 'rewrite']) {
    app.post(`/api/ai/${action}`, async (req, res) => {
      if (!openai) return res.status(503).json({ error: 'AI not configured. Add OPENAI_API_KEY to your .env file.' });
      try {
        const { content, selection, instructions } = req.body;
        const result = await reviewDocument(openai, { content, selection, instructions });
        res.json({ success: true, original: selection || content, isFullDocument: !selection,
          [action === 'suggest' ? 'suggestion' : 'rewritten']: result });
      } catch (error) {
        res.status(error.status === 400 || error.status === 422 ? error.status : 502)
          .json({ error: error.message });
      }
    });
  }

  // ========== IMAGE ENDPOINTS ==========

  app.post('/api/upload-image', upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No image file provided' });
      }

      const timestamp = Date.now();
      const randomString = crypto.randomBytes(8).toString('hex');
    
      const ext = imageExtension(req.file);

      const filename = `paste-${timestamp}-${randomString}${ext}`;

      const imagePath = path.join(IMAGES_DIR, filename);
      await fs.writeFile(imagePath, req.file.buffer);
      const markdownPath = `/images/${filename}`;

      console.log(`Uploaded image: ${filename} (${(req.file.size / 1024).toFixed(2)} KB)`);

      res.json({
        success: true,
        filename: filename,
        path: markdownPath,
        size: req.file.size
      });

    } catch (error) {
      console.error('Error uploading image:', error);
      res.status(error.status || 500).json({ error: `Failed to upload image: ${error.message}` });
    }
  });

  // List all uploaded images
  app.get('/api/images', async (req, res) => {
    try {
      if (!await fs.pathExists(IMAGES_DIR)) {
        return res.json({ images: [] });
      }

      const files = await fs.readdir(IMAGES_DIR);
      const images = files
        .filter(file => /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(file))
        .map(file => ({
          filename: file,
          path: `/images/${file}`,
          fullPath: path.join(IMAGES_DIR, file)
        }));

      res.json({ images });
    } catch (error) {
      console.error('Error listing images:', error);
      res.status(500).json({ error: 'Failed to list images' });
    }
  });

  app.use('/api', require('./content-router')(PROJECT_DIR));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error instanceof multer.MulterError ? 400 : error.status || 500;
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : error.message });
  });
  return app;
}

if (require.main === module) {
  const port = process.env.PORT || 3001;
  const server = createEditorApp().listen(port, '127.0.0.1', () => {
    console.log(`Vertex Editor API Server running at http://localhost:${port}`);
  });
  const shutdown = () => server.close();
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = createEditorApp;
