import { ensureAnonymousFirebaseUser } from '@/services/firebase';
import { buildBackendServiceError } from '@/services/backendErrors';
import type { AnalysisDepth, AnalysisMode, AnalysisReport, Platform } from '@/store/useRelateStore';
import { getPublicEnv } from '@/utils/env';

const ANALYZE_URL = getPublicEnv('EXPO_PUBLIC_ANALYZE_URL');
const BACKEND_BASE_URL = getPublicEnv('EXPO_PUBLIC_BACKEND_URL');
const ANALYZE_ENDPOINT = ANALYZE_URL ?? (BACKEND_BASE_URL ? `${BACKEND_BASE_URL}/analyzeConversation` : null);
const REPORT_CHAT_ENDPOINT = BACKEND_BASE_URL ? `${BACKEND_BASE_URL}/chatAboutReport` : null;
const ROLEPLAY_ENDPOINT = BACKEND_BASE_URL ? `${BACKEND_BASE_URL}/simulatePersonaChat` : null;

export type TargetLanguageMode = 'same_as_input' | 'app_locale' | 'custom';

export interface AnalyzeOptions {
  text: string;
  platform: Platform;
  mode: AnalysisMode;
  depth: AnalysisDepth;
  userName?: string;
  otherPartyName?: string;
  customerCompany?: string;
  businessGoal?: string;
  businessContext?: string;
  appLocale?: string;
  targetLanguageMode?: TargetLanguageMode;
  customLanguage?: string;
}

export interface LanguageMetadata {
  detectedLanguage: string;
  outputLanguage: string;
  languageConfidence: number;
  promptVersion: string;
}

export interface ReportChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ReportChatOptions {
  report: AnalysisReport;
  messages: ReportChatMessage[];
  appLocale?: string;
  targetLanguageMode?: TargetLanguageMode;
  customLanguage?: string;
}

export interface PersonaChatOptions {
  messages: ReportChatMessage[];
  personaContext: {
    summary?: string;
    disputeReason?: string;
    theirsPerspective?: string;
    yoursPerspective?: string;
    avatar?: string;
    topic?: string;
    mode?: AnalysisMode;
    outputLanguage?: string;
    personaNotes?: string;
    relationshipContext?: string;
    userName?: string;
    otherPartyName?: string;
    selfName?: string;
    counterpartyName?: string;
    selectedPrimaryOther?: string;
    recentSummary?: string;
  };
  appLocale?: string;
  outputLanguage?: string;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

const assertString = (value: unknown, label: string): string => {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label} eksik veya bozuk döndü.`);
  }
  return value.trim();
};

const assertNumber = (value: unknown, label: string, min = 0, max = 100): number => {
  const normalizedValue =
    typeof value === 'string'
      ? Number.parseFloat(value.replace(',', '.').match(/-?\d+(?:\.\d+)?/)?.[0] ?? '')
      : Number(value);
  const num = normalizedValue;
  if (!Number.isFinite(num)) {
    throw new Error(`${label} eksik veya bozuk döndü.`);
  }
  return clamp(Math.round(num), min, max);
};

const assertArray = <T>(value: unknown, label: string): T[] => {
  if (!Array.isArray(value)) {
    throw new Error(`${label} eksik veya bozuk döndü.`);
  }
  return value as T[];
};

const deriveManipulationEvidence = (
  flag: any,
  evidenceHighlights: Array<{ quote: string }>,
  triggerPoints: string[]
): string | null => {
  if (typeof flag?.evidence === 'string' && flag.evidence.trim()) {
    return flag.evidence.trim();
  }

  const evidenceQuote = evidenceHighlights.find((item) => item.quote?.trim())?.quote?.trim();
  if (evidenceQuote) return evidenceQuote;

  const triggerEvidence = triggerPoints.find((item) => typeof item === 'string' && item.trim())?.trim();
  if (!triggerEvidence) return null;

  const compactTrigger = triggerEvidence.split('—')[0]?.trim() || triggerEvidence;
  return compactTrigger || null;
};

const normalizeReport = (raw: any, options: AnalyzeOptions, meta: LanguageMetadata): AnalysisReport => {
  const emotionSignals = assertArray<any>(raw?.emotionSignals, 'emotionSignals').map((signal, index) => ({
    label: assertString(signal?.label, `emotionSignals[${index}].label`),
    value: assertNumber(signal?.value, `emotionSignals[${index}].value`),
    color: typeof signal?.color === 'string' && signal.color.trim() ? signal.color.trim() : '#9D4EDD',
    icon: typeof signal?.icon === 'string' && signal.icon.trim() ? signal.icon.trim() : 'pulse',
  }));

  const replies = assertArray<any>(raw?.replies, 'replies').map((reply, index) => ({
    tone: reply?.tone === 'soft' || reply?.tone === 'balanced' || reply?.tone === 'strong' ? reply.tone : (index === 0 ? 'soft' : index === 1 ? 'balanced' : 'strong'),
    label: assertString(reply?.label, `replies[${index}].label`),
    message: assertString(reply?.message, `replies[${index}].message`),
    icon: typeof reply?.icon === 'string' && reply.icon.trim() ? reply.icon.trim() : (index === 0 ? 'heart-outline' : index === 1 ? 'swap-horizontal' : 'shield'),
  }));

  const dayPlan = assertArray<any>(raw?.dayPlan, 'dayPlan').map((step, index) => ({
    day: assertNumber(step?.day ?? index + 1, `dayPlan[${index}].day`, 1, 30),
    title: assertString(step?.title, `dayPlan[${index}].title`),
    description: assertString(step?.description, `dayPlan[${index}].description`),
    status:
      step?.status === 'completed' || step?.status === 'current' || step?.status === 'upcoming' || step?.status === 'final'
        ? step.status
        : (index === 0 ? 'current' : index === 6 ? 'final' : 'upcoming'),
    hasMessage: Boolean(step?.hasMessage),
    messageType: step?.messageType === 'chat' || step?.messageType === 'mail' || step?.messageType === 'call' ? step.messageType : undefined,
  }));

  const evidenceHighlights = assertArray<any>(raw?.evidenceHighlights, 'evidenceHighlights').map((item, index) => ({
    id: assertString(item?.id ?? `evidence-${index + 1}`, `evidenceHighlights[${index}].id`),
    quote: assertString(item?.quote, `evidenceHighlights[${index}].quote`),
    insight: assertString(item?.insight, `evidenceHighlights[${index}].insight`),
    speaker: item?.speaker === 'you' || item?.speaker === 'them' || item?.speaker === 'unknown' ? item.speaker : 'unknown',
    confidence: assertNumber(item?.confidence, `evidenceHighlights[${index}].confidence`),
  }));

  const triggerPoints = assertArray<string>(raw?.triggerPoints, 'triggerPoints').map((item, index) => assertString(item, `triggerPoints[${index}]`));

  const manipulationFlags = assertArray<any>(raw?.manipulationFlags, 'manipulationFlags')
    .map((flag, index) => {
      const evidence = deriveManipulationEvidence(flag, evidenceHighlights, triggerPoints);
      if (!evidence) return null;

      return {
        type: typeof flag?.type === 'string' && flag.type.trim() ? flag.type.trim() : 'unknown',
        label: assertString(flag?.label, `manipulationFlags[${index}].label`),
        description: assertString(flag?.description, `manipulationFlags[${index}].description`),
        severity: assertNumber(flag?.severity, `manipulationFlags[${index}].severity`, 1, 5),
        evidence,
      };
    })
    .filter(Boolean) as AnalysisReport['manipulationFlags'];

  const extractedActions = assertArray<any>(raw?.extractedActions ?? [], 'extractedActions').map((action, index) => ({
    id: assertString(action?.id ?? `action-${index + 1}`, `extractedActions[${index}].id`),
    type: action?.type === 'meeting' || action?.type === 'deadline' || action?.type === 'todo' || action?.type === 'promise' ? action.type : 'todo',
    title: assertString(action?.title, `extractedActions[${index}].title`),
    date: typeof action?.date === 'string' && action.date.trim() ? action.date.trim() : undefined,
    description: typeof action?.description === 'string' && action.description.trim() ? action.description.trim() : undefined,
    confidenceScore: assertNumber(action?.confidenceScore ?? action?.confidence, `extractedActions[${index}].confidenceScore`),
  }));

  const youPercent = assertNumber(raw?.youPercent, 'youPercent');
  const themPercentRaw = assertNumber(raw?.themPercent, 'themPercent');
  const normalizedYouPercent = clamp(Math.round((youPercent / Math.max(youPercent + themPercentRaw, 1)) * 100), 0, 100);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
    createdAt: new Date().toISOString(),
    platform: options.platform,
    mode: options.mode,
    riskScore: assertNumber(raw?.riskScore, 'riskScore'),
    summary: assertString(raw?.summary, 'summary'),
    youPercent: normalizedYouPercent,
    themPercent: 100 - normalizedYouPercent,
    disputeReason: assertString(raw?.disputeReason, 'disputeReason'),
    keyInsights: assertArray<string>(raw?.keyInsights, 'keyInsights').map((item, index) => assertString(item, `keyInsights[${index}]`)),
    triggerPoints,
    emotionSignals,
    manipulationFlags,
    replies,
    dayPlan,
    stressLevel: assertNumber(raw?.stressLevel, 'stressLevel'),
    frustrationLevel: assertNumber(raw?.frustrationLevel, 'frustrationLevel'),
    dualPerspective: {
      yours: assertString(raw?.dualPerspective?.yours, 'dualPerspective.yours'),
      theirs: assertString(raw?.dualPerspective?.theirs, 'dualPerspective.theirs'),
    },
    analysisConfidence: assertNumber(raw?.analysisConfidence, 'analysisConfidence'),
    speakerConfidence: assertNumber(raw?.speakerConfidence, 'speakerConfidence'),
    evidenceHighlights,
    extractedActions,
    detectedLanguage: meta.detectedLanguage,
    outputLanguage: meta.outputLanguage,
    languageConfidence: meta.languageConfidence,
    promptVersion: meta.promptVersion,
    sourceText: options.text,
    analysisContext: {
      depth: options.depth,
      userName: options.userName,
      otherPartyName: options.otherPartyName,
      customerCompany: options.customerCompany,
      businessGoal: options.businessGoal,
      businessContext: options.businessContext,
      appLocale: options.appLocale,
      targetLanguageMode: options.targetLanguageMode ?? 'same_as_input',
      customLanguage: options.customLanguage,
    },
  };
};

const parseLanguageMetadata = (payload: any): LanguageMetadata => ({
  detectedLanguage: assertString(payload?.detectedLanguage ?? 'en', 'detectedLanguage'),
  outputLanguage: assertString(payload?.outputLanguage ?? payload?.detectedLanguage ?? 'en', 'outputLanguage'),
  languageConfidence: assertNumber(payload?.languageConfidence ?? 50, 'languageConfidence'),
  promptVersion: assertString(payload?.promptVersion ?? 'unknown', 'promptVersion'),
});

const postJson = async (url: string | null, body: Record<string, unknown>, errorPrefix: string) => {
  if (!url) {
    throw new Error(`${errorPrefix} servisi yapılandırılmamış. Güvenli backend URL gerekli.`);
  }

  let token = '';
  const user = await ensureAnonymousFirebaseUser();
  if (user) {
    try {
      token = await user.getIdToken();
    } catch {
      // ignore
    }
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const raw = await response.text().catch(() => '');
    throw buildBackendServiceError(response.status, raw, errorPrefix);
  }

  return response.json();
};

export const analyzeConversation = async (options: AnalyzeOptions): Promise<AnalysisReport> => {
  const payload = await postJson(
    ANALYZE_ENDPOINT,
    {
      text: options.text,
      platform: options.platform,
      mode: options.mode,
      depth: options.depth,
      participantHints: {
        userName: options.userName,
        otherPartyName: options.otherPartyName,
        customerCompany: options.customerCompany,
      },
      businessContext: {
        goal: options.businessGoal,
        context: options.businessContext,
      },
      appLocale: options.appLocale,
      targetLanguageMode: options.targetLanguageMode ?? 'same_as_input',
      customLanguage: options.customLanguage,
    },
    'Analiz'
  );

  const meta = parseLanguageMetadata(payload);
  if (!payload?.report || typeof payload.report !== 'object') {
    throw new Error('Analiz servisi beklenen rapor formatını döndürmedi.');
  }

  return normalizeReport(payload.report, options, meta);
};

export const chatAboutReport = async (options: ReportChatOptions): Promise<{ reply: string; outputLanguage: string; promptVersion: string }> => {
  const payload = await postJson(
    REPORT_CHAT_ENDPOINT,
    {
      report: {
        id: options.report.id,
        summary: options.report.summary,
        riskScore: options.report.riskScore,
        disputeReason: options.report.disputeReason,
        keyInsights: options.report.keyInsights,
        triggerPoints: options.report.triggerPoints,
        evidenceHighlights: options.report.evidenceHighlights,
        replies: options.report.replies,
        dualPerspective: options.report.dualPerspective,
        analysisConfidence: options.report.analysisConfidence,
        speakerConfidence: options.report.speakerConfidence,
        detectedLanguage: options.report.detectedLanguage,
        outputLanguage: options.report.outputLanguage,
      },
      messages: options.messages,
      appLocale: options.appLocale,
      targetLanguageMode: options.targetLanguageMode ?? 'custom',
      customLanguage: options.customLanguage ?? options.report.outputLanguage ?? options.report.detectedLanguage,
    },
    'Asistan'
  );

  return {
    reply: assertString(payload?.reply, 'reply'),
    outputLanguage: assertString(payload?.outputLanguage ?? options.report.outputLanguage ?? 'en', 'outputLanguage'),
    promptVersion: assertString(payload?.promptVersion ?? 'unknown', 'promptVersion'),
  };
};

export const simulatePersonaChat = async (options: PersonaChatOptions): Promise<{ reply: string; outputLanguage: string; promptVersion: string }> => {
  const payload = await postJson(
    ROLEPLAY_ENDPOINT,
    {
      personaContext: options.personaContext,
      messages: options.messages,
      appLocale: options.appLocale,
      outputLanguage: options.outputLanguage ?? options.personaContext.outputLanguage,
    },
    'Roleplay'
  );

  return {
    reply: assertString(payload?.reply, 'reply'),
    outputLanguage: assertString(payload?.outputLanguage ?? options.outputLanguage ?? 'en', 'outputLanguage'),
    promptVersion: assertString(payload?.promptVersion ?? 'unknown', 'promptVersion'),
  };
};
