const http = require('http');
const { createWorker } = require('tesseract.js');

const PORT = Number(process.env.DEV_OCR_PORT || 8787);
const HOST = process.env.DEV_OCR_HOST || '0.0.0.0';
const LANG = process.env.DEV_OCR_LANG || 'tur+eng';

let workerPromise;

async function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker(LANG);
  }
  return workerPromise;
}

process.on('uncaughtException', (error) => {
  console.error('[dev-ocr] uncaughtException', error);
  workerPromise = null;
});

process.on('unhandledRejection', (error) => {
  console.error('[dev-ocr] unhandledRejection', error);
  workerPromise = null;
});

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 15 * 1024 * 1024) {
        reject(new Error('Payload çok büyük.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Geçersiz JSON gövdesi.'));
      }
    });
    req.on('error', reject);
  });
}

function normalizeBase64Image(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/')) return trimmed;
  return `data:image/jpeg;base64,${trimmed}`;
}

function normalizeLineText(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/[|]/g, 'I')
    .trim();
}

function shouldIgnoreLine(text) {
  if (!text) return true;
  if (/^\d{1,2}[:.]\d{2}$/.test(text)) return true;
  if (/^(bugün|dün|today|yesterday)$/i.test(text)) return true;
  if (/uçtan uca şifreli|end-to-end encrypted|typing\.\.\./i.test(text)) return true;
  return false;
}

function formatConversation(result, hints) {
  const lines = Array.isArray(result?.data?.lines) ? result.data.lines : [];
  const userLabel = hints.userName ? String(hints.userName).trim() : 'Ben';
  const otherLabel = hints.otherPartyName ? String(hints.otherPartyName).trim() : 'Karşı Taraf';

  const normalizedLines = lines
    .map((line) => {
      const text = normalizeLineText(line.text);
      const bbox = line.bbox || {};
      return {
        text,
        x0: Number(bbox.x0 || 0),
        x1: Number(bbox.x1 || 0),
        y0: Number(bbox.y0 || 0),
        y1: Number(bbox.y1 || 0),
      };
    })
    .filter((line) => !shouldIgnoreLine(line.text))
    .sort((a, b) => (a.y0 - b.y0) || (a.x0 - b.x0));

  if (normalizedLines.length === 0) {
    return result?.data?.text?.trim() || '';
  }

  const maxX = Math.max(...normalizedLines.map((line) => line.x1), 1);
  const minX = Math.min(...normalizedLines.map((line) => line.x0), 0);
  const imageWidth = Math.max(1, maxX - minX);
  const leftThreshold = minX + imageWidth * 0.45;
  const rightThreshold = minX + imageWidth * 0.55;

  const messages = [];

  for (const line of normalizedLines) {
    const centerX = (line.x0 + line.x1) / 2;
    const side = centerX >= rightThreshold ? 'right' : centerX <= leftThreshold ? 'left' : line.x0 > (minX + imageWidth * 0.5) ? 'right' : 'left';
    const label = side === 'right' ? userLabel : otherLabel;
    const previous = messages[messages.length - 1];
    const lineHeight = Math.max(12, line.y1 - line.y0);
    const canMerge = previous &&
      previous.label === label &&
      Math.abs(line.y0 - previous.y1) <= Math.max(26, lineHeight * 1.8);

    if (canMerge) {
      previous.text = `${previous.text} ${line.text}`.trim();
      previous.y1 = line.y1;
    } else {
      messages.push({ label, text: line.text, y1: line.y1 });
    }
  }

  return messages
    .map((message) => `${message.label}: ${message.text}`)
    .join('\n');
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const path = req.url || '/';
  if (req.method !== 'POST' || (path !== '/' && path !== '/extractTextFromImage')) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const imageBase64 = normalizeBase64Image(body.imageBase64);
    const hints = {
      platform: body.platform,
      userName: body.userName,
      otherPartyName: body.otherPartyName,
    };
    if (!imageBase64) {
      sendJson(res, 400, { error: 'imageBase64 gerekli' });
      return;
    }

    const worker = await getWorker();
    let result;
    try {
      result = await worker.recognize(imageBase64);
    } catch (error) {
      workerPromise = null;
      throw error;
    }
    const text = formatConversation(result, hints);

    if (!text) {
      sendJson(res, 422, { error: 'Görselden metin çıkarılamadı' });
      return;
    }

    sendJson(res, 200, { text });
  } catch (error) {
    console.error('[dev-ocr]', error);
    sendJson(res, 500, { error: error instanceof Error ? error.message : 'OCR sunucusu çöktü' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[dev-ocr] listening on http://${HOST}:${PORT} (${LANG})`);
});
