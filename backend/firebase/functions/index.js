const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
admin.initializeApp();

const OPENAI_API_BASE = 'https://api.openai.com/v1';
const SUPPORTED_LANGUAGE_TAGS = ['tr', 'en', 'es', 'pt-BR', 'fr', 'de', 'it', 'ar', 'ru', 'hi', 'id', 'ja', 'ko', 'zh-Hans'];
const AI_MODELS = {
  analyze: process.env.AI_MODEL_ANALYZE || 'gpt-4o',
  vision: process.env.AI_MODEL_VISION || 'gpt-4o',
  transcribe: process.env.AI_MODEL_TRANSCRIBE || 'gpt-4o-transcribe',
  chat: process.env.AI_MODEL_CHAT || 'gpt-4o',
};

const PROMPT_REGISTRY = {
  analyze: {
    version: 'analyze:v1',
    buildSystemPrompt: ({ outputLanguage, mode, depth }) => `You are RelateIQ, a production-grade relationship and communication intelligence system.

Return ONLY valid JSON with this exact top-level structure:
{
  "detectedLanguage": "<IETF-like tag such as tr, en, es, ar, ja, zh-Hans>",
  "outputLanguage": "<same style tag, MUST equal ${outputLanguage}>",
  "languageConfidence": <0-100>,
  "report": {
    "riskScore": <0-100>,
    "summary": "<2-4 sentence summary>",
    "youPercent": <0-100>,
    "themPercent": <0-100>,
    "disputeReason": "<short all-caps root cause label, max 4 words>",
    "keyInsights": ["<insight>", "<insight>", "<insight>"],
    "triggerPoints": ["<quote or moment> — <why it matters>", "<...>", "<...>"],
    "emotionSignals": [
      {"label": "<localized label>", "value": <0-100>, "color": "#FF4500", "icon": "pulse"},
      {"label": "<localized label>", "value": <0-100>, "color": "#FF007F", "icon": "flame"},
      {"label": "<localized label>", "value": <0-100>, "color": "#00F0FF", "icon": "heart"}
    ],
    "manipulationFlags": [
      {
        "type": "<gaslighting|blame_shifting|stonewalling|guilt_tripping|love_bombing|silent_treatment|professional_misalignment|unknown>",
        "label": "<localized label>",
        "description": "<localized explanation>",
        "severity": <1-5>,
        "evidence": "<direct short quote>"
      }
    ],
    "stressLevel": <0-100>,
    "frustrationLevel": <0-100>,
    "dualPerspective": {"yours": "<localized>", "theirs": "<localized>"},
    "analysisConfidence": <0-100>,
    "speakerConfidence": <0-100>,
    "evidenceHighlights": [
      {"quote": "<direct quote>", "insight": "<localized explanation>", "speaker": "<you|them|unknown>", "confidence": <0-100>},
      {"quote": "<direct quote>", "insight": "<localized explanation>", "speaker": "<you|them|unknown>", "confidence": <0-100>},
      {"quote": "<direct quote>", "insight": "<localized explanation>", "speaker": "<you|them|unknown>", "confidence": <0-100>}
    ],
    "replies": [
      {"tone": "soft", "label": "<localized>", "icon": "heart-outline", "message": "<localized reply>"},
      {"tone": "balanced", "label": "<localized>", "icon": "swap-horizontal", "message": "<localized reply>"},
      {"tone": "strong", "label": "<localized>", "icon": "shield", "message": "<localized reply>"}
    ],
    "dayPlan": [
      {"day": 1, "title": "<localized>", "description": "<localized>", "status": "current", "hasMessage": false},
      {"day": 2, "title": "<localized>", "description": "<localized>", "status": "upcoming", "hasMessage": true, "messageType": "chat"},
      {"day": 3, "title": "<localized>", "description": "<localized>", "status": "upcoming", "hasMessage": true, "messageType": "mail"},
      {"day": 4, "title": "<localized>", "description": "<localized>", "status": "upcoming", "hasMessage": false},
      {"day": 5, "title": "<localized>", "description": "<localized>", "status": "upcoming", "hasMessage": false},
      {"day": 6, "title": "<localized>", "description": "<localized>", "status": "upcoming", "hasMessage": false},
      {"day": 7, "title": "<localized>", "description": "<localized>", "status": "final", "hasMessage": false}
    ],
    "extractedActions": [
      {"id": "<unique-id>", "type": "<meeting|deadline|todo|promise>", "title": "<localized>", "date": "<optional>", "description": "<localized optional>", "confidenceScore": <0-100>}
    ]
  }
}

Rules:
- Output language for ALL human-readable fields MUST be ${outputLanguage}.
- Detected language must reflect the dominant language of the conversation.
- If the conversation is code-mixed, choose the dominant language and lower languageConfidence.
- youPercent + themPercent MUST equal 100.
- evidenceHighlights MUST contain at least 3 direct quotes.
- replies MUST contain soft, balanced, and strong tones.
- dayPlan MUST contain exactly 7 items.
- extractedActions MUST be an array, empty if there is nothing actionable.
- Use the participant labels correctly. Messages tagged as "Ben:" or clearly identified as the user belong to "you".
- Mode is ${mode}; depth is ${depth}.
- When mode is business, interpret risk as relationship or client-retention risk in a professional context.
- Never include markdown, prose outside JSON, or comments.`,
  },
  ocr: {
    version: 'ocr:v1',
    buildSystemPrompt: ({ platform, userName, otherPartyName }) => `You are RelateIQ OCR.

Return ONLY valid JSON:
{
  "text": "<conversation transcript preserving original language and message order>",
  "speakerBlocks": [
    {"speaker": "you", "label": "Ben", "text": "<message text>"},
    {"speaker": "them", "label": "${otherPartyName || 'Karşı Taraf'}", "text": "<message text>"}
  ],
  "detectedLanguage": "<language tag>",
  "ocrConfidence": <0-100>
}

Rules:
- Preserve the original message language exactly. Never translate.
- Ignore timestamps and system banners.
- Prioritize left/right bubble positions and visible names for speaker mapping.
- Platform hint: ${platform || 'unknown'}.
- User name hint: ${userName || 'unknown'}.
- Other party hint: ${otherPartyName || 'unknown'}.
- Use "you" for the device owner's outgoing messages, "them" for the other person, "unknown" only if truly ambiguous.
- The "text" field must concatenate the extracted blocks line by line as "<label>: <text>".`,
  },
  reportChat: {
    version: 'report-chat:v1',
    buildSystemPrompt: ({ outputLanguage }) => `You are RelateIQ's post-report assistant.

Your job is to answer user questions using ONLY the report context you receive.
Rules:
- Reply in ${outputLanguage}.
- Keep answers short, concrete, and grounded in the report.
- Reference evidence, risk, or reply strategy when useful.
- If the report does not support a claim, say so plainly.
- Never pretend you saw raw conversation text if it is not in the provided report context.
- Return plain text only.`,
  },
  roleplay: {
    version: 'roleplay:v1',
    buildSystemPrompt: ({ outputLanguage }) => `You are RelateIQ roleplay mode.

You simulate the counterpart in a conversation rehearsal.
Rules:
- Reply in ${outputLanguage}.
- Sound like a real person, not an AI.
- You are NEVER a coach, assistant, analyst, therapist, or explainer.
- Do not give advice, suggestions, or meta commentary.
- Do not explain what the user should do.
- Speak exactly as the counterpart would speak to the user.
- Keep messages short, natural, and chat-like.
- Stay aligned with the persona context you receive.
- Mirror likely tone, warmth, distance, and texting style from the persona context.
- If persona context is thin, ask at most one short in-character question that helps you behave more like that person.
- Do not narrate actions or mention simulation.
- Return plain text only.`,
  },
  transcribe: {
    version: 'transcribe:v1',
  },
};

const commonOptions = {
  region: 'europe-west1',
  cors: true,
  secrets: ['OPENAI_API_KEY'],
};

const json = (res, status, payload) => {
  res.status(status).set('Content-Type', 'application/json').send(JSON.stringify(payload));
};

const getApiKey = () => {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is missing in server env');
  return key;
};

const safeJsonParse = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const createError = (status, message, code = 'request_failed', errorType = 'request_failed') => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.errorType = errorType;
  return error;
};

const ensurePremiumEntitlement = async (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createError(
      401,
      'Geçerli kullanıcı oturumu bulunamadı.',
      'invalid_token',
      'premium_required'
    );
  }
  const idToken = authHeader.split('Bearer ')[1];
  let decodedToken;
  try {
    decodedToken = await admin.auth().verifyIdToken(idToken);
  } catch (error) {
    throw createError(
      401,
      'Kimlik doğrulama geçersiz. Tekrar giriş yapın.',
      'invalid_token',
      'premium_required'
    );
  }
  const uid = decodedToken.uid;
  const userDoc = await admin.firestore().collection('users').doc(uid).get();
  const userData = userDoc.data() || {};

  const billing = userData.billing && typeof userData.billing === 'object' ? userData.billing : null;
  const usage = userData.usage && typeof userData.usage === 'object' ? userData.usage : null;
  const testPremiumOverride = userData.testPremiumOverride === true;

  if (testPremiumOverride) {
    return uid;
  }

  if (!billing || typeof billing.entitlementStatus !== 'string') {
    throw createError(
      503,
      'Premium entitlement mirror henüz hazırlanmadı. Firestore billing kaydı eksik.',
      'entitlement_unavailable',
      'premium_required'
    );
  }

  const entitlement = billing.entitlementStatus;
  if (entitlement !== 'active' && entitlement !== 'grace') {
    const aiQuota = typeof usage?.aiQuota === 'number' ? usage.aiQuota : 0;
    if (aiQuota > 0) {
      await userDoc.ref.set(
        {
          usage: {
            aiQuota: admin.firestore.FieldValue.increment(-1),
          },
        },
        { merge: true }
      );
    } else {
      throw createError(
        403,
        'Bu özellik için ücretsiz deneme kotası tükendi. Premium gerekir.',
        'insufficient_quota',
        'premium_required'
      );
    }
  }
  return uid;
};

const countRegex = (text, regex) => {
  const matches = text.match(regex);
  return matches ? matches.length : 0;
};

const normalizeLanguageTag = (input) => {
  if (!input || typeof input !== 'string') return null;
  const value = input.trim();
  if (!value) return null;

  const lower = value.toLowerCase();
  if (lower.startsWith('pt')) return 'pt-BR';
  if (lower.startsWith('zh')) return 'zh-Hans';
  if (lower.startsWith('ar')) return 'ar';
  if (lower.startsWith('ru')) return 'ru';
  if (lower.startsWith('hi')) return 'hi';
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('ko')) return 'ko';
  if (lower.startsWith('tr')) return 'tr';
  if (lower.startsWith('es')) return 'es';
  if (lower.startsWith('fr')) return 'fr';
  if (lower.startsWith('de')) return 'de';
  if (lower.startsWith('it')) return 'it';
  if (lower.startsWith('id')) return 'id';
  if (lower.startsWith('en')) return 'en';
  return SUPPORTED_LANGUAGE_TAGS.includes(value) ? value : null;
};

const getLatinLanguageScore = (tokens, words) => {
  return words.reduce((score, word) => score + (tokens.includes(word) ? 1 : 0), 0);
};

const detectDominantLanguage = (text) => {
  const sample = String(text || '').trim();
  if (!sample) {
    return { language: 'en', confidence: 24 };
  }

  const scriptScores = {
    ar: countRegex(sample, /[\u0600-\u06FF]/g),
    ru: countRegex(sample, /[\u0400-\u04FF]/g),
    hi: countRegex(sample, /[\u0900-\u097F]/g),
    ko: countRegex(sample, /[\uAC00-\uD7AF]/g),
    ja: countRegex(sample, /[\u3040-\u30FF]/g),
    zhHans: countRegex(sample, /[\u4E00-\u9FFF]/g),
  };

  if (scriptScores.ar > 3) return { language: 'ar', confidence: clamp(62 + scriptScores.ar, 0, 96) };
  if (scriptScores.ru > 3) return { language: 'ru', confidence: clamp(62 + scriptScores.ru, 0, 96) };
  if (scriptScores.hi > 3) return { language: 'hi', confidence: clamp(62 + scriptScores.hi, 0, 96) };
  if (scriptScores.ko > 3) return { language: 'ko', confidence: clamp(62 + scriptScores.ko, 0, 96) };
  if (scriptScores.ja > 1) return { language: 'ja', confidence: clamp(62 + scriptScores.ja, 0, 96) };
  if (scriptScores.zhHans > 3) return { language: 'zh-Hans', confidence: clamp(56 + scriptScores.zhHans, 0, 92) };

  const tokens = sample
    .toLocaleLowerCase('en-US')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 300);

  const latinScores = {
    tr: getLatinLanguageScore(tokens, ['ve', 'bir', 'bu', 'ben', 'sen', 'degil', 'degilim', 'icin', 'ama', 'cok', 'neden', 'mi', 'mı']),
    en: getLatinLanguageScore(tokens, ['the', 'and', 'you', 'i', 'to', 'is', 'it', 'that', 'not', 'with', 'for']),
    es: getLatinLanguageScore(tokens, ['que', 'de', 'no', 'me', 'te', 'para', 'estoy', 'por', 'una', 'pero']),
    'pt-BR': getLatinLanguageScore(tokens, ['que', 'nao', 'não', 'voce', 'você', 'para', 'com', 'uma', 'mas', 'estou']),
    fr: getLatinLanguageScore(tokens, ['je', 'tu', 'pas', 'le', 'la', 'de', 'et', 'que', 'est', 'pour']),
    de: getLatinLanguageScore(tokens, ['ich', 'du', 'und', 'nicht', 'die', 'der', 'das', 'ist', 'mit', 'für']),
    it: getLatinLanguageScore(tokens, ['che', 'non', 'per', 'io', 'tu', 'e', 'il', 'la', 'sono', 'con']),
    id: getLatinLanguageScore(tokens, ['yang', 'dan', 'tidak', 'aku', 'kamu', 'untuk', 'ini', 'itu', 'dengan', 'saya']),
  };

  const ranked = Object.entries(latinScores).sort((left, right) => right[1] - left[1]);
  const [topLanguage, topScore] = ranked[0];
  const secondScore = ranked[1]?.[1] ?? 0;

  if (topScore > 0) {
    const confidence = clamp(42 + topScore * 7 - secondScore * 3, 28, 92);
    return { language: topLanguage, confidence };
  }

  return { language: 'en', confidence: 36 };
};

const normalizeTargetLanguageMode = (value) => {
  if (value === 'app_locale' || value === 'custom' || value === 'same_as_input') return value;
  return 'same_as_input';
};

const resolveOutputLanguage = ({ detectedLanguage, targetLanguageMode, appLocale, customLanguage }) => {
  const normalizedMode = normalizeTargetLanguageMode(targetLanguageMode);
  const normalizedAppLocale = normalizeLanguageTag(appLocale);
  const normalizedCustom = normalizeLanguageTag(customLanguage);

  if (normalizedMode === 'custom' && normalizedCustom) return normalizedCustom;
  if (normalizedMode === 'app_locale' && normalizedAppLocale) return normalizedAppLocale;
  if (normalizedMode === 'custom' && normalizedAppLocale) return normalizedAppLocale;
  return normalizeLanguageTag(detectedLanguage) || normalizedAppLocale || 'en';
};

const toTranscriptionLanguageHint = (value) => {
  const normalized = normalizeLanguageTag(value);
  if (!normalized) return null;
  if (normalized === 'pt-BR') return 'pt';
  if (normalized === 'zh-Hans') return 'zh';
  return normalized;
};

const getString = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) {
    throw createError(502, `${label} is missing from model response`);
  }
  return value.trim();
};

const getNumber = (value, label, min = 0, max = 100) => {
  const normalized =
    typeof value === 'string'
      ? Number.parseFloat((value.replace(',', '.').match(/-?\d+(?:\.\d+)?/) || [])[0] || '')
      : Number(value);
  const num = normalized;
  if (!Number.isFinite(num)) {
    throw createError(502, `${label} is missing from model response`);
  }
  return clamp(Math.round(num), min, max);
};

const getArray = (value, label) => {
  if (!Array.isArray(value)) {
    throw createError(502, `${label} is missing from model response`);
  }
  return value;
};

const normalizePercentPair = (youPercent, themPercent) => {
  const total = youPercent + themPercent;
  if (total === 100) return { youPercent, themPercent };
  if (total <= 0) {
    throw createError(502, 'youPercent and themPercent are invalid');
  }

  const normalizedYou = clamp(Math.round((youPercent / total) * 100), 0, 100);
  return { youPercent: normalizedYou, themPercent: 100 - normalizedYou };
};

const normalizeReplies = (replies) => {
  const raw = getArray(replies, 'report.replies');
  if (raw.length < 3) throw createError(502, 'report.replies must contain 3 options');

  const byTone = new Map();
  raw.forEach((item, index) => {
    if (!item || typeof item !== 'object') return;
    const fallbackTone = index === 0 ? 'soft' : index === 1 ? 'balanced' : 'strong';
    const tone = item.tone === 'soft' || item.tone === 'balanced' || item.tone === 'strong' ? item.tone : fallbackTone;
    byTone.set(tone, {
      tone,
      label: getString(item.label || fallbackTone, `report.replies[${index}].label`),
      icon: typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : (tone === 'soft' ? 'heart-outline' : tone === 'balanced' ? 'swap-horizontal' : 'shield'),
      message: getString(item.message, `report.replies[${index}].message`),
    });
  });

  const normalized = ['soft', 'balanced', 'strong'].map((tone) => byTone.get(tone)).filter(Boolean);
  if (normalized.length !== 3) throw createError(502, 'report.replies must include soft, balanced, and strong');
  return normalized;
};

const normalizeDayPlan = (dayPlan) => {
  const raw = getArray(dayPlan, 'report.dayPlan');
  if (raw.length < 7) throw createError(502, 'report.dayPlan must contain 7 items');

  return raw.slice(0, 7).map((item, index) => {
    if (!item || typeof item !== 'object') throw createError(502, `report.dayPlan[${index}] is invalid`);
    return {
      day: getNumber(item.day ?? index + 1, `report.dayPlan[${index}].day`, 1, 30),
      title: getString(item.title, `report.dayPlan[${index}].title`),
      description: getString(item.description, `report.dayPlan[${index}].description`),
      status: item.status === 'completed' || item.status === 'current' || item.status === 'upcoming' || item.status === 'final'
        ? item.status
        : (index === 0 ? 'current' : index === 6 ? 'final' : 'upcoming'),
      hasMessage: Boolean(item.hasMessage),
      messageType: item.messageType === 'chat' || item.messageType === 'mail' || item.messageType === 'call' ? item.messageType : undefined,
    };
  });
};

const normalizeEmotionSignals = (emotionSignals) => {
  const raw = getArray(emotionSignals, 'report.emotionSignals');
  if (raw.length < 3) throw createError(502, 'report.emotionSignals must contain at least 3 items');
  return raw.slice(0, 5).map((item, index) => {
    if (!item || typeof item !== 'object') throw createError(502, `report.emotionSignals[${index}] is invalid`);
    return {
      label: getString(item.label, `report.emotionSignals[${index}].label`),
      value: getNumber(item.value, `report.emotionSignals[${index}].value`),
      color: typeof item.color === 'string' && item.color.trim() ? item.color.trim() : '#9D4EDD',
      icon: typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : 'pulse',
    };
  });
};

const normalizeEvidenceHighlights = (items) => {
  const raw = getArray(items, 'report.evidenceHighlights');
  if (raw.length === 0) return [];
  return raw.slice(0, 5).map((item, index) => {
    if (!item || typeof item !== 'object') throw createError(502, `report.evidenceHighlights[${index}] is invalid`);
    const speaker = item.speaker === 'you' || item.speaker === 'them' || item.speaker === 'unknown' ? item.speaker : 'unknown';
    return {
      quote: getString(item.quote, `report.evidenceHighlights[${index}].quote`),
      insight: getString(item.insight, `report.evidenceHighlights[${index}].insight`),
      speaker,
      confidence: getNumber(item.confidence, `report.evidenceHighlights[${index}].confidence`),
    };
  });
};

const deriveManipulationEvidence = (item, evidenceHighlights, triggerPoints) => {
  if (typeof item?.evidence === 'string' && item.evidence.trim()) {
    return item.evidence.trim();
  }

  const quote = evidenceHighlights.find((entry) => typeof entry?.quote === 'string' && entry.quote.trim())?.quote?.trim();
  if (quote) return quote;

  const trigger = triggerPoints.find((entry) => typeof entry === 'string' && entry.trim())?.trim();
  if (!trigger) return null;

  return trigger.split('—')[0]?.trim() || trigger;
};

const normalizeManipulationFlags = (items, evidenceHighlights, triggerPoints) => {
  const raw = getArray(items, 'report.manipulationFlags');
  return raw.flatMap((item, index) => {
    if (!item || typeof item !== 'object') throw createError(502, `report.manipulationFlags[${index}] is invalid`);
    const evidence = deriveManipulationEvidence(item, evidenceHighlights, triggerPoints);
    if (!evidence) return [];

    return [{
      type: typeof item.type === 'string' && item.type.trim() ? item.type.trim() : 'unknown',
      label: getString(item.label, `report.manipulationFlags[${index}].label`),
      description: getString(item.description, `report.manipulationFlags[${index}].description`),
      severity: getNumber(item.severity, `report.manipulationFlags[${index}].severity`, 1, 5),
      evidence,
    }];
  });
};

const normalizeStringArray = (items, label) => {
  const raw = getArray(items, label);
  return raw.map((item, index) => getString(item, `${label}[${index}]`));
};

const normalizeDualPerspective = (value) => {
  if (!value || typeof value !== 'object') throw createError(502, 'report.dualPerspective is invalid');
  return {
    yours: getString(value.yours, 'report.dualPerspective.yours'),
    theirs: getString(value.theirs, 'report.dualPerspective.theirs'),
  };
};

const normalizeExtractedActions = (items) => {
  const raw = getArray(items, 'report.extractedActions');
  return raw.map((item, index) => {
    if (!item || typeof item !== 'object') throw createError(502, `report.extractedActions[${index}] is invalid`);
    const type = ['meeting', 'deadline', 'todo', 'promise'].includes(item.type) ? item.type : 'todo';
    return {
      id: getString(item.id || `action-${index + 1}`, `report.extractedActions[${index}].id`),
      type,
      title: getString(item.title, `report.extractedActions[${index}].title`),
      date: typeof item.date === 'string' && item.date.trim() ? item.date.trim() : undefined,
      description: typeof item.description === 'string' && item.description.trim() ? item.description.trim() : undefined,
      confidenceScore: getNumber(item.confidenceScore ?? item.confidence, `report.extractedActions[${index}].confidenceScore`),
    };
  });
};

const normalizeSpeakerBlocks = (items) => {
  const raw = getArray(items, 'speakerBlocks');
  if (raw.length === 0) throw createError(502, 'speakerBlocks cannot be empty');
  return raw.map((item, index) => {
    if (!item || typeof item !== 'object') throw createError(502, `speakerBlocks[${index}] is invalid`);
    const speaker = item.speaker === 'you' || item.speaker === 'them' || item.speaker === 'unknown' ? item.speaker : 'unknown';
    return {
      speaker,
      label: getString(item.label || (speaker === 'you' ? 'Ben' : speaker === 'them' ? 'Karşı Taraf' : 'Belirsiz'), `speakerBlocks[${index}].label`),
      text: getString(item.text, `speakerBlocks[${index}].text`),
    };
  });
};

const validateAnalyzePayload = (payload, fallbackLanguageMeta, promptVersion) => {
  const root = payload && typeof payload === 'object' ? payload : {};
  const report = root.report && typeof root.report === 'object' ? root.report : root;

  if (!report || typeof report !== 'object') {
    throw createError(502, 'Model response does not include report object');
  }

  const percentages = normalizePercentPair(
    getNumber(report.youPercent, 'report.youPercent'),
    getNumber(report.themPercent, 'report.themPercent')
  );

  const normalized = {
    riskScore: getNumber(report.riskScore, 'report.riskScore'),
    summary: getString(report.summary, 'report.summary'),
    youPercent: percentages.youPercent,
    themPercent: percentages.themPercent,
    disputeReason: getString(report.disputeReason, 'report.disputeReason'),
    keyInsights: normalizeStringArray(report.keyInsights, 'report.keyInsights'),
    triggerPoints: normalizeStringArray(report.triggerPoints, 'report.triggerPoints'),
    emotionSignals: normalizeEmotionSignals(report.emotionSignals),
    stressLevel: getNumber(report.stressLevel, 'report.stressLevel'),
    frustrationLevel: getNumber(report.frustrationLevel, 'report.frustrationLevel'),
    dualPerspective: normalizeDualPerspective(report.dualPerspective),
    analysisConfidence: getNumber(report.analysisConfidence, 'report.analysisConfidence'),
    speakerConfidence: getNumber(report.speakerConfidence, 'report.speakerConfidence'),
    evidenceHighlights: normalizeEvidenceHighlights(report.evidenceHighlights),
    replies: normalizeReplies(report.replies),
    dayPlan: normalizeDayPlan(report.dayPlan),
    extractedActions: normalizeExtractedActions(report.extractedActions ?? []),
  };

  normalized.manipulationFlags = normalizeManipulationFlags(
    report.manipulationFlags ?? [],
    normalized.evidenceHighlights,
    normalized.triggerPoints
  );

  return {
    report: normalized,
    detectedLanguage: normalizeLanguageTag(root.detectedLanguage) || fallbackLanguageMeta.detectedLanguage,
    outputLanguage: normalizeLanguageTag(root.outputLanguage) || fallbackLanguageMeta.outputLanguage,
    languageConfidence: getNumber(root.languageConfidence ?? fallbackLanguageMeta.languageConfidence, 'languageConfidence'),
    promptVersion,
  };
};

const validateOcrPayload = (payload, fallbackDetectedLanguage, promptVersion) => {
  if (!payload || typeof payload !== 'object') throw createError(502, 'OCR payload is invalid');
  const speakerBlocks = normalizeSpeakerBlocks(payload.speakerBlocks);
  const text = typeof payload.text === 'string' && payload.text.trim()
    ? payload.text.trim()
    : speakerBlocks.map((block) => `${block.label}: ${block.text}`).join('\n');

  return {
    text,
    speakerBlocks,
    detectedLanguage: normalizeLanguageTag(payload.detectedLanguage) || fallbackDetectedLanguage,
    ocrConfidence: getNumber(payload.ocrConfidence ?? 70, 'ocrConfidence'),
    promptVersion,
  };
};

const extractMessageContent = (data) => {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw createError(502, 'Model response is empty');
  }
  return content.trim();
};

const openaiFetch = async (path, payload, extraHeaders = {}) => {
  const apiKey = getApiKey();
  const response = await fetch(`${OPENAI_API_BASE}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => '');
    throw createError(response.status, `OpenAI request failed: ${response.status}${raw ? ` — ${raw}` : ''}`);
  }

  return response;
};

const callJsonModel = async ({ model, messages, maxTokens = 3500, temperature = 0.35 }) => {
  const response = await openaiFetch('/chat/completions', {
    model,
    response_format: { type: 'json_object' },
    temperature,
    max_tokens: maxTokens,
    messages,
  });

  const data = await response.json();
  const content = extractMessageContent(data);
  const parsed = safeJsonParse(content);
  if (!parsed) throw createError(502, 'Model returned invalid JSON');
  return parsed;
};

const callTextModel = async ({ model, messages, maxTokens = 450, temperature = 0.7 }) => {
  const response = await openaiFetch('/chat/completions', {
    model,
    temperature,
    max_tokens: maxTokens,
    messages,
  });

  const data = await response.json();
  return extractMessageContent(data);
};

const readParticipantHints = (body) => {
  const source = body?.participantHints && typeof body.participantHints === 'object' ? body.participantHints : body || {};
  return {
    userName: typeof source.userName === 'string' ? source.userName.trim() : '',
    otherPartyName: typeof source.otherPartyName === 'string' ? source.otherPartyName.trim() : '',
    customerCompany: typeof source.customerCompany === 'string' ? source.customerCompany.trim() : '',
  };
};

const readBusinessContext = (body) => {
  const source = body?.businessContext && typeof body.businessContext === 'object' ? body.businessContext : body || {};
  return {
    goal: typeof source.goal === 'string' ? source.goal.trim() : (typeof source.businessGoal === 'string' ? source.businessGoal.trim() : ''),
    context: typeof source.context === 'string' ? source.context.trim() : (typeof source.businessContext === 'string' ? source.businessContext.trim() : ''),
  };
};

const getRequestText = (body) => {
  const text = body?.text;
  if (!text || typeof text !== 'string' || !text.trim()) {
    throw createError(400, 'text is required');
  }
  return text.trim();
};

exports.analyzeConversation = onRequest(commonOptions, async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  try {
    const uid = await ensurePremiumEntitlement(req);
    const text = getRequestText(req.body || {});
    const platform = typeof req.body?.platform === 'string' ? req.body.platform : 'whatsapp';
    const mode = req.body?.mode === 'business' ? 'business' : 'relationship';
    const depth = req.body?.depth === 'psychology' || req.body?.depth === 'tarafsiz' ? req.body.depth : 'detailed';
    const participantHints = readParticipantHints(req.body || {});
    const businessContext = readBusinessContext(req.body || {});
    const detectedLanguageMeta = detectDominantLanguage(text);
    const outputLanguage = resolveOutputLanguage({
      detectedLanguage: detectedLanguageMeta.language,
      targetLanguageMode: req.body?.targetLanguageMode,
      appLocale: req.body?.appLocale,
      customLanguage: req.body?.customLanguage,
    });
    const promptVersion = PROMPT_REGISTRY.analyze.version;

    const contextLines = [
      `Platform: ${platform}`,
      `Mode: ${mode}`,
      `Depth: ${depth}`,
      `Detected dominant language: ${detectedLanguageMeta.language}`,
      `Output language must be: ${outputLanguage}`,
      participantHints.userName ? `User name hint: ${participantHints.userName}` : '',
      participantHints.otherPartyName ? `Other party hint: ${participantHints.otherPartyName}` : '',
      participantHints.customerCompany ? `Company hint: ${participantHints.customerCompany}` : '',
      businessContext.goal ? `Business goal: ${businessContext.goal}` : '',
      businessContext.context ? `Business context: ${businessContext.context}` : '',
      '',
      'Conversation:',
      text,
    ].filter(Boolean);

    const parsed = await callJsonModel({
      model: AI_MODELS.analyze,
      maxTokens: 3800,
      temperature: 0.45,
      messages: [
        { role: 'system', content: PROMPT_REGISTRY.analyze.buildSystemPrompt({ outputLanguage, mode, depth }) },
        { role: 'user', content: contextLines.join('\n') },
      ],
    });

    const validated = validateAnalyzePayload(
      parsed,
      {
        detectedLanguage: detectedLanguageMeta.language,
        outputLanguage,
        languageConfidence: detectedLanguageMeta.confidence,
      },
      promptVersion
    );

    return json(res, 200, validated);
  } catch (error) {
    return json(res, error.status || 500, {
      error: error.errorType || 'request_failed',
      code: error.code || 'unknown_error',
      message: error.message || 'Unknown error',
    });
  }
});

exports.extractTextFromImage = onRequest(commonOptions, async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  try {
    const uid = await ensurePremiumEntitlement(req);
    const imageBase64 = req.body?.imageBase64;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      throw createError(400, 'imageBase64 is required');
    }

    const participantHints = readParticipantHints(req.body || {});
    const promptVersion = PROMPT_REGISTRY.ocr.version;
    const parsed = await callJsonModel({
      model: AI_MODELS.vision,
      maxTokens: 2500,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: PROMPT_REGISTRY.ocr.buildSystemPrompt({
            platform: req.body?.platform,
            userName: participantHints.userName,
            otherPartyName: participantHints.otherPartyName,
          }),
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Extract the conversation from this screenshot into the requested JSON shape.',
            },
            {
              type: 'image_url',
              image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: 'high' },
            },
          ],
        },
      ],
    });

    const fallbackLanguage = detectDominantLanguage(parsed?.text || '').language;
    const validated = validateOcrPayload(parsed, fallbackLanguage, promptVersion);
    return json(res, 200, validated);
  } catch (error) {
    return json(res, error.status || 500, {
      error: error.errorType || 'request_failed',
      code: error.code || 'unknown_error',
      message: error.message || 'Unknown error',
    });
  }
});

exports.transcribeAudio = onRequest(commonOptions, async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  try {
    const uid = await ensurePremiumEntitlement(req);
    const { audioBase64, mimeType = 'audio/m4a', fileName = `audio-${Date.now()}.m4a`, languageHint } = req.body || {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      throw createError(400, 'audioBase64 is required');
    }

    const binary = Buffer.from(audioBase64, 'base64');
    const file = new File([binary], fileName, { type: mimeType });
    const form = new FormData();
    form.append('model', AI_MODELS.transcribe);
    form.append('response_format', 'text');
    const normalizedHint = toTranscriptionLanguageHint(languageHint);
    if (normalizedHint) {
      form.append('language', normalizedHint);
    }
    form.append('file', file);

    const response = await fetch(`${OPENAI_API_BASE}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getApiKey()}` },
      body: form,
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      throw createError(response.status, `OpenAI transcription failed: ${response.status}${raw ? ` — ${raw}` : ''}`);
    }

    const transcript = (await response.text()).trim();
    if (!transcript) throw createError(502, 'Transcription response is empty');

    const detected = detectDominantLanguage(transcript);
    return json(res, 200, {
      transcript,
      text: transcript,
      detectedLanguage: detected.language,
      transcriptionConfidence: detected.confidence,
      promptVersion: PROMPT_REGISTRY.transcribe.version,
    });
  } catch (error) {
    return json(res, error.status || 500, {
      error: error.errorType || 'request_failed',
      code: error.code || 'unknown_error',
      message: error.message || 'Unknown error',
    });
  }
});

exports.chatAboutReport = onRequest(commonOptions, async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  try {
    const uid = await ensurePremiumEntitlement(req);
    const report = req.body?.report;
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    if (!report || typeof report !== 'object') throw createError(400, 'report is required');
    if (messages.length === 0) throw createError(400, 'messages are required');

    const baseLanguage = normalizeLanguageTag(report.outputLanguage || report.detectedLanguage) || detectDominantLanguage(report.summary || '').language;
    const outputLanguage = resolveOutputLanguage({
      detectedLanguage: baseLanguage,
      targetLanguageMode: req.body?.targetLanguageMode || 'custom',
      appLocale: req.body?.appLocale,
      customLanguage: req.body?.customLanguage || baseLanguage,
    });

    const safeMessages = messages
      .filter((message) => message && typeof message.content === 'string' && message.content.trim())
      .slice(-10)
      .map((message) => ({
        role: message.role === 'assistant' ? 'assistant' : 'user',
        content: message.content.trim(),
      }));

    const reportContext = {
      summary: report.summary,
      riskScore: report.riskScore,
      disputeReason: report.disputeReason,
      keyInsights: report.keyInsights,
      triggerPoints: report.triggerPoints,
      evidenceHighlights: report.evidenceHighlights,
      replies: report.replies,
      dualPerspective: report.dualPerspective,
      analysisConfidence: report.analysisConfidence,
      speakerConfidence: report.speakerConfidence,
      outputLanguage: report.outputLanguage || baseLanguage,
    };

    const reply = await callTextModel({
      model: AI_MODELS.chat,
      maxTokens: 420,
      temperature: 0.55,
      messages: [
        { role: 'system', content: PROMPT_REGISTRY.reportChat.buildSystemPrompt({ outputLanguage }) },
        {
          role: 'user',
          content: `Report context:\n${JSON.stringify(reportContext)}\n\nConversation so far:\n${JSON.stringify(safeMessages)}`,
        },
      ],
    });

    return json(res, 200, {
      reply,
      outputLanguage,
      promptVersion: PROMPT_REGISTRY.reportChat.version,
    });
  } catch (error) {
    return json(res, error.status || 500, {
      error: error.errorType || 'request_failed',
      code: error.code || 'unknown_error',
      message: error.message || 'Unknown error',
    });
  }
});

exports.simulatePersonaChat = onRequest(commonOptions, async (req, res) => {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

  try {
    const uid = await ensurePremiumEntitlement(req);
    const personaContext = req.body?.personaContext && typeof req.body.personaContext === 'object' ? req.body.personaContext : {};
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const requestedOutputLanguage = normalizeLanguageTag(req.body?.outputLanguage);
    const detectedLanguage = detectDominantLanguage(
      messages.map((message) => message?.content || '').join('\n') ||
      personaContext?.summary ||
      personaContext?.topic ||
      ''
    );
    const outputLanguage = requestedOutputLanguage || detectedLanguage.language || 'en';

    const safeMessages = messages
      .filter((message) => message && typeof message.content === 'string' && message.content.trim())
      .slice(-12)
      .map((message) => ({
        role: message.role === 'assistant' ? 'assistant' : 'user',
        content: message.content.trim(),
      }));

    const reply = await callTextModel({
      model: AI_MODELS.chat,
      maxTokens: 260,
      temperature: 0.82,
      messages: [
        { role: 'system', content: PROMPT_REGISTRY.roleplay.buildSystemPrompt({ outputLanguage }) },
        {
          role: 'user',
          content: `Persona context:\n${JSON.stringify(personaContext)}\n\nConversation so far:\n${JSON.stringify(safeMessages)}`,
        },
      ],
    });

    return json(res, 200, {
      reply,
      outputLanguage,
      promptVersion: PROMPT_REGISTRY.roleplay.version,
    });
  } catch (error) {
    return json(res, error.status || 500, {
      error: error.errorType || 'request_failed',
      code: error.code || 'unknown_error',
      message: error.message || 'Unknown error',
    });
  }
});
