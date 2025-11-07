/**
 * Minimal POC backend for Isolated Attachment Viewer.
 * - Accepts multipart/form-data 'file'
 * - If .eml -> parses mail and extracts attachments
 * - Optionally converts office documents to PDF via LibreOffice (script hook)
 * - Uses Playwright to render file and capture screenshot (returns data URL)
 *
 * SECURITY: This is a POC. Do NOT run on a host you care about without proper isolation.
 */
const express = require('express');
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { simpleParser } = require('mailparser');
const { chromium } = require('playwright');
const crypto = require('crypto');
const mime = require('mime-types');
const { v4: uuidv4 } = require('uuid');

const TMP_ROOT = process.env.TMP_DIR || '/tmp/viewer';
const PORT = process.env.PORT || 3000;

const upload = multer({ dest: path.join(os.tmpdir(), 'uploads') });
const app = express();

async function ensureDir(d){ await fs.mkdir(d, { recursive: true }); }

function sha256file(buffer){
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function parseEmlAndExtract(filePath, outDir){
  const eml = await fs.readFile(filePath);
  const mail = await simpleParser(eml);
  // write HTML body
  if (mail.html){
    await fs.writeFile(path.join(outDir, 'email.html'), mail.html, 'utf8');
  } else if (mail.textAsHtml){
    await fs.writeFile(path.join(outDir, 'email.html'), mail.textAsHtml, 'utf8');
  }
  // attachments
  const atts = [];
  if (mail.attachments && mail.attachments.length){
    for (const a of mail.attachments){
      const p = path.join(outDir, a.filename || a.cid || ('att-' + uuidv4()));
      await fs.writeFile(p, a.content);
      atts.push({ filename: a.filename, path: p, contentType: a.contentType });
    }
  }
  return { mail, attachments: atts };
}

async function convertToPdfIfOffice(filePath){
  // Hook: provide scripts/convert_to_pdf.sh in repo to perform conversion via libreoffice.
  // For POC we try to call that script if present; if not, return null.
  const convScript = path.join(__dirname, '..', 'scripts', 'convert_to_pdf.sh');
  try {
    await fs.access(convScript);
  } catch (e){
    return null;
  }
  // spawn the script
  const { spawn } = require('child_process');
  return new Promise((resolve, reject) => {
    const cp = spawn(convScript, [filePath], { stdio: 'inherit' });
    cp.on('close', (code) => {
      if (code === 0) {
        const pdfPath = filePath.replace(/\.[^.]+$/, '.pdf');
        resolve(pdfPath);
      } else reject(new Error('conversion failed code=' + code));
    });
  });
}

async function renderAndScreenshot(targetPath){
  const browser = await chromium.launch({ args: ['--no-sandbox'], headless: process.env.PLAYWRIGHT_HEADLESS !== 'false' });
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const page = await context.newPage();
  try {
    // prefer http serve; but try file:// fallback
    let url = 'file://' + targetPath;
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }).catch(()=>{});
    // fallback: if file is pdf, try page.pdf rendering or use pdf2image externally
    const screenshot = await page.screenshot({ fullPage: false });
    await browser.close();
    return screenshot;
  } catch (err) {
    await browser.close();
    throw err;
  }
}

app.post('/submit', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'no file uploaded' });
    await ensureDir(TMP_ROOT);
    const jobId = uuidv4();
    const jobDir = path.join(TMP_ROOT, jobId);
    await ensureDir(jobDir);
    const uploadedPath = path.join(jobDir, req.file.originalname || req.file.filename);
    await fs.rename(req.file.path, uploadedPath);

    const buffer = await fs.readFile(uploadedPath);
    const sha = sha256file(buffer);
    let fileType = mime.lookup(uploadedPath) || 'application/octet-stream';

    let previewBuffer = null;
    // If .eml parse it
    if ((req.file.originalname || '').toLowerCase().endsWith('.eml')) {
      const result = await parseEmlAndExtract(uploadedPath, jobDir);
      fileType = 'message/rfc822';
      // if email produced email.html, render that
      const htmlPath = path.join(jobDir, 'email.html');
      try {
        await fs.access(htmlPath);
        previewBuffer = await renderAndScreenshot(htmlPath);
      } catch (e){}
    } else {
      // try conversion for office docs
      if (['application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword','application/vnd.ms-excel','application/vnd.ms-powerpoint'].includes(fileType)) {
        const pdfPath = await convertToPdfIfOffice(uploadedPath).catch(()=>null);
        if (pdfPath) {
          previewBuffer = await renderAndScreenshot(pdfPath);
        }
      }
      if (!previewBuffer) {
        // last resort: render file directly via Playwright
        previewBuffer = await renderAndScreenshot(uploadedPath).catch(()=>null);
      }
    }

    if (!previewBuffer) {
      // if still nothing, return a placeholder
      return res.json({
        id: jobId,
        meta: { filename: path.basename(uploadedPath), sha256: sha, filetype: fileType },
        error: 'could not render preview'
      });
    }

    const pngPath = path.join(jobDir, 'preview.png');
    await fs.writeFile(pngPath, previewBuffer);

    const dataUrl = 'data:image/png;base64,' + previewBuffer.toString('base64');
    res.json({
      id: jobId,
      meta: { filename: path.basename(uploadedPath), sha256: sha, filetype: fileType },
      dataUrl,
      viewerUrl: `${req.protocol}://${req.get('host')}/preview/${jobId}`
    });
  } catch (err) {
    console.error('submit err', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/preview/:jobid', async (req, res) => {
  const jobDir = path.join(TMP_ROOT, req.params.jobid || '');
  const png = path.join(jobDir, 'preview.png');
  try {
    await fs.access(png);
    res.sendFile(png);
  } catch (e) {
    res.status(404).send('not found');
  }
});

app.listen(PORT, () => console.log('Isolated viewer backend listening on port', PORT));