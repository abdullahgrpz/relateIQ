export type ConversationSpeaker = 'you' | 'them' | 'unknown';

export interface ConversationLine {
    id: string;
    speaker: ConversationSpeaker;
    text: string;
    label: string;
    rawLabel?: string;
}

export interface ConversationSummary {
    totalLines: number;
    youCount: number;
    themCount: number;
    unknownCount: number;
    labeledLineRatio: number;
}

export interface ConversationParticipantCandidate {
    name: string;
    lineCount: number;
}

export interface WorkingConversationWindow {
    text: string;
    sourceText: string;
    totalBlocks: number;
    usedBlocks: number;
    trimmed: boolean;
}

export interface ParticipantInference {
    participants: ConversationParticipantCandidate[];
    selfName: string | null;
    primaryOtherName: string | null;
    otherNames: string[];
    confidence: 'high' | 'medium' | 'low';
    isGroupChat: boolean;
    counterpartyHint: string | null;
}

const DEFAULT_YOU_LABEL = 'Ben';
const DEFAULT_THEM_LABEL = 'Karşı Taraf';
const MAX_WORKING_MESSAGE_BLOCKS = 1500;

const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const normalize = (value?: string): string =>
    value
        ?.trim()
        .replace(/^[\u200e\u200f\u202a-\u202e]+/, '')
        .toLocaleLowerCase('tr-TR')
        .replace(/\s+/g, ' ') ?? '';

const unique = <T,>(items: T[]): T[] => [...new Set(items)];

const GENERIC_PARTICIPANT_LABELS = new Set([
    'ben',
    'me',
    'user',
    'kullanici',
    'kullanıcı',
    'whatsapp',
    'whatsapp not',
    'whatsapp note',
    'whatsapp sohbet',
    'whatsapp sohbeti',
    'karşı taraf',
    'karsi taraf',
    'other',
    'other party',
    'partner',
    'system',
]);

const sanitizeParticipantName = (value?: string | null): string => {
    return String(value ?? '')
        .replace(/^[\u200e\u200f\u202a-\u202e]+/, '')
        .replace(/\.[a-z0-9]{1,6}$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
};

const normalizeParticipantName = (value?: string | null): string => normalize(sanitizeParticipantName(value));

const WHATSAPP_HEADER_REGEX =
    /^\[?(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap][Mm])?)\]?\s*(?:[—–-]\s*)?(.*)$/;

interface WhatsAppMessageBlock {
    id: string;
    timestamp: string;
    rawHeader: string;
    speakerLabel?: string;
    text: string;
    isSystem: boolean;
}

const isLikelyParticipantName = (value?: string | null): boolean => {
    const candidate = sanitizeParticipantName(value);
    const normalized = normalizeParticipantName(candidate);
    if (!normalized || GENERIC_PARTICIPANT_LABELS.has(normalized)) return false;

    if (candidate.length < 2 || candidate.length > 60) return false;
    if (/https?:\/\//i.test(candidate) || /www\./i.test(candidate)) return false;
    if (/[\\/<>@#$%^&*=+]/.test(candidate)) return false;
    if (/\.[a-z]{2,}$/i.test(candidate)) return false;
    if ((candidate.match(/\d/g) ?? []).length >= 4) return false;

    const words = candidate.split(/\s+/).filter(Boolean);
    if (words.length > 6) return false;

    const letterCount = (candidate.match(/\p{L}/gu) ?? []).length;
    if (letterCount < Math.max(2, Math.floor(candidate.length * 0.45))) return false;

    return true;
};

const parseWhatsAppBlocks = (text: string): WhatsAppMessageBlock[] => {
    const sourceLines = text
        .split('\n')
        .map((line) => line.replace(/\r/g, ''))
        .filter((line) => line.trim().length > 0);

    const blocks: WhatsAppMessageBlock[] = [];
    let current: WhatsAppMessageBlock | null = null;

    const pushCurrent = () => {
        if (!current) return;
        current.text = current.text.trim();
        if (current.text) {
            blocks.push(current);
        }
        current = null;
    };

    sourceLines.forEach((rawLine) => {
        const line = rawLine.trim();
        const match = line.match(WHATSAPP_HEADER_REGEX);

        if (match) {
            pushCurrent();

            const [, datePart, timePart, remainder] = match;
            const colonIndex = remainder.indexOf(':');
            const rawLabel = colonIndex > 0 ? sanitizeParticipantName(remainder.slice(0, colonIndex)) : '';
            const maybeMessage = colonIndex > 0 ? remainder.slice(colonIndex + 1).trim() : remainder.trim();
            const hasSpeaker = isLikelyParticipantName(rawLabel);

            current = {
                id: generateId(),
                timestamp: `${datePart} ${timePart}`,
                rawHeader: `${datePart} ${timePart}`,
                speakerLabel: hasSpeaker ? rawLabel : undefined,
                text: maybeMessage,
                isSystem: !hasSpeaker,
            };
            return;
        }

        if (current) {
            current.text = `${current.text}\n${line}`.trim();
            return;
        }

        const colonIndex = line.indexOf(':');
        const rawLabel = colonIndex > 0 ? sanitizeParticipantName(line.slice(0, colonIndex)) : '';
        const maybeMessage = colonIndex > 0 ? line.slice(colonIndex + 1).trim() : line;
        const hasSpeaker = isLikelyParticipantName(rawLabel);

        current = {
            id: generateId(),
            timestamp: '',
            rawHeader: '',
            speakerLabel: hasSpeaker ? rawLabel : undefined,
            text: maybeMessage,
            isSystem: !hasSpeaker,
        };
    });

    pushCurrent();
    return blocks;
};

const buildWorkingSourceText = (blocks: WhatsAppMessageBlock[]): string =>
    blocks
        .map((block) => {
            const message = block.text.trim();
            if (!message) return null;
            const label = block.speakerLabel?.trim();
            return label ? `${label}: ${message}` : message;
        })
        .filter(Boolean)
        .join('\n');

const getSignificantParticipants = (
    candidates: ConversationParticipantCandidate[],
    preservedNames: string[]
): ConversationParticipantCandidate[] => {
    if (candidates.length <= 2) return candidates;

    const topCount = candidates[0]?.lineCount ?? 0;
    const secondCount = candidates[1]?.lineCount ?? 0;
    const thirdCount = candidates[2]?.lineCount ?? 0;
    const preservedSet = new Set(
        preservedNames.map((name) => normalizeParticipantName(name)).filter(Boolean)
    );

    const dynamicFloor = Math.max(3, Math.floor(secondCount * 0.55));
    const dominantFloor = Math.max(3, Math.floor(topCount * 0.18));
    const isLikelyGroup = thirdCount >= dynamicFloor && thirdCount >= dominantFloor;

    if (!isLikelyGroup) {
        return candidates
            .filter((participant, index) => index < 2 || preservedSet.has(normalizeParticipantName(participant.name)))
            .slice(0, 2);
    }

    return candidates
        .filter(
            (participant) =>
                participant.lineCount >= dominantFloor ||
                preservedSet.has(normalizeParticipantName(participant.name))
        )
        .slice(0, 8);
};

const buildConversationLine = (
    rawLabel: string | undefined,
    text: string,
    userName?: string,
    otherPartyName?: string
): ConversationLine => {
    const normalizedLabel = sanitizeParticipantName(rawLabel);
    const speaker = normalizedLabel
        ? detectSpeaker(normalizedLabel, userName, otherPartyName)
        : 'unknown';

    return {
        id: generateId(),
        speaker,
        rawLabel: normalizedLabel || undefined,
        label: getSpeakerLabel(speaker, userName, otherPartyName, normalizedLabel),
        text: text.trim(),
    };
};

export const getWorkingConversationWindow = (
    text: string,
    userName?: string,
    otherPartyName?: string,
    maxBlocks = MAX_WORKING_MESSAGE_BLOCKS
): WorkingConversationWindow => {
    const source = text.trim();
    if (!source) {
        return { text: '', sourceText: '', totalBlocks: 0, usedBlocks: 0, trimmed: false };
    }

    const whatsappBlocks = parseWhatsAppBlocks(source).filter((block) => Boolean(block.speakerLabel) && block.text.trim().length > 0);
    if (whatsappBlocks.length > 0) {
        const recentBlocks = whatsappBlocks.slice(-maxBlocks);
        const lines = recentBlocks.map((block) =>
            buildConversationLine(block.speakerLabel, block.text, userName, otherPartyName)
        );

        return {
            text: buildConversationText(lines, userName, otherPartyName),
            sourceText: buildWorkingSourceText(recentBlocks),
            totalBlocks: whatsappBlocks.length,
            usedBlocks: recentBlocks.length,
            trimmed: whatsappBlocks.length > recentBlocks.length,
        };
    }

    const genericLines = parseConversationText(source, userName, otherPartyName);
    return {
        text: buildConversationText(genericLines, userName, otherPartyName),
        sourceText: source,
        totalBlocks: genericLines.length,
        usedBlocks: genericLines.length,
        trimmed: false,
    };
};

export const extractConversationParticipants = (text: string): ConversationParticipantCandidate[] => {
    const counts = new Map<string, number>();
    const whatsappBlocks = parseWhatsAppBlocks(text);
    const candidateBlocks = whatsappBlocks.filter((block) => Boolean(block.speakerLabel));

    if (candidateBlocks.length > 0) {
        candidateBlocks.forEach((block) => {
            const name = sanitizeParticipantName(block.speakerLabel);
            if (!isLikelyParticipantName(name)) return;
            counts.set(name, (counts.get(name) ?? 0) + 1);
        });
    } else {
        const lines = text
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);

        lines.forEach((line) => {
            const match = line.match(/^([^:]{1,60})\s*:\s*(.+)$/);
            if (!match) return;

            const name = sanitizeParticipantName(match[1]);
            if (!isLikelyParticipantName(name)) return;
            counts.set(name, (counts.get(name) ?? 0) + 1);
        });
    }

    return [...counts.entries()]
        .map(([name, lineCount]) => ({ name, lineCount }))
        .sort((left, right) => right.lineCount - left.lineCount);
};

export const extractWhatsAppCounterpartyHint = (fileName?: string | null): string | null => {
    const source = sanitizeParticipantName(fileName);
    if (!source) return null;

    const patterns = [
        /^(.+?)\s+ile\s+whatsapp sohbeti(?:\s+\d+)?$/i,
        /^whatsapp chat with\s+(.+?)(?:\s+\d+)?$/i,
        /^chat de whatsapp con\s+(.+?)(?:\s+\d+)?$/i,
        /^conversa do whatsapp com\s+(.+?)(?:\s+\d+)?$/i,
        /^discussion whatsapp avec\s+(.+?)(?:\s+\d+)?$/i,
        /^whatsapp-chat mit\s+(.+?)(?:\s+\d+)?$/i,
        /^chat di whatsapp con\s+(.+?)(?:\s+\d+)?$/i,
    ];

    for (const pattern of patterns) {
        const match = source.match(pattern);
        if (match?.[1]) {
            return sanitizeParticipantName(match[1]);
        }
    }

    return null;
};

export const inferConversationParticipants = (
    text: string,
    options?: {
        fileName?: string | null;
        userNameHint?: string | null;
        otherPartyNameHint?: string | null;
    }
): ParticipantInference | null => {
    const allParticipants = extractConversationParticipants(text);
    if (!allParticipants.length) return null;

    const userHint = sanitizeParticipantName(options?.userNameHint);
    const otherHint = sanitizeParticipantName(options?.otherPartyNameHint);
    const fileHint = extractWhatsAppCounterpartyHint(options?.fileName);
    const participantPool = getSignificantParticipants(allParticipants, [
        userHint,
        otherHint,
        fileHint ?? '',
    ]);

    const findParticipant = (candidate?: string | null): string | null => {
        const normalizedCandidate = normalizeParticipantName(candidate);
        if (!normalizedCandidate) return null;
        const match = participantPool.find((participant) => normalizeParticipantName(participant.name) === normalizedCandidate);
        return match?.name ?? null;
    };

    const matchedUser = findParticipant(userHint);
    const matchedOther = findParticipant(otherHint);
    const matchedFileHint = findParticipant(fileHint);
    const isGroupChat = participantPool.length > 2;
    const topParticipants = participantPool.slice(0, 2).map((participant) => participant.name);

    let selfName: string | null = matchedUser;
    let primaryOtherName: string | null = matchedOther || matchedFileHint;
    let confidence: ParticipantInference['confidence'] = 'low';

    if (!isGroupChat && topParticipants.length === 2) {
        if (matchedOther && topParticipants.includes(matchedOther)) {
            primaryOtherName = matchedOther;
        } else if (matchedFileHint && topParticipants.includes(matchedFileHint)) {
            primaryOtherName = matchedFileHint;
        }

        if (matchedUser && topParticipants.includes(matchedUser)) {
            selfName = matchedUser;
        }

        if (!selfName && primaryOtherName) {
            selfName = topParticipants.find((name) => name !== primaryOtherName) ?? null;
        }

        if (!primaryOtherName && selfName) {
            primaryOtherName = topParticipants.find((name) => name !== selfName) ?? null;
        }

        if (!selfName && !primaryOtherName) {
            selfName = topParticipants[0] ?? null;
            primaryOtherName = topParticipants[1] ?? null;
        }

        if (selfName && primaryOtherName) {
            confidence = matchedUser || matchedOther || matchedFileHint ? 'high' : 'medium';
        }
    } else if (!isGroupChat && topParticipants.length === 1) {
        selfName = matchedUser || topParticipants[0] || null;
        primaryOtherName = matchedOther || matchedFileHint || otherHint || fileHint || null;
        if (selfName && primaryOtherName && selfName !== primaryOtherName) {
            confidence = matchedOther || matchedFileHint || otherHint || fileHint ? 'medium' : 'low';
        }
    } else {
        if (!selfName) {
            selfName =
                participantPool.find((participant) => participant.name !== matchedOther && participant.name !== matchedFileHint)?.name ??
                participantPool[0]?.name ??
                null;
        }

        const groupedOthers = unique(
            participantPool
                .map((participant) => participant.name)
                .filter((name) => name !== selfName)
        );

        if (!primaryOtherName) {
            primaryOtherName = groupedOthers[0] ?? null;
        }

        if (selfName && primaryOtherName) {
            confidence = matchedUser || matchedOther || matchedFileHint ? 'medium' : 'low';
        }
    }

    const otherNames = unique(
        participantPool
            .map((participant) => participant.name)
            .filter((name) => name !== selfName)
    );

    return {
        participants: participantPool,
        selfName,
        primaryOtherName,
        otherNames,
        confidence,
        isGroupChat,
        counterpartyHint: matchedFileHint,
    };
};

const isYouLabel = (label: string, userName?: string): boolean => {
    const normalized = normalize(label);
    if (!normalized) return false;

    return [
        'ben',
        'me',
        'kullanici',
        'kullanıcı',
        'user',
        normalize(userName),
    ].filter(Boolean).includes(normalized);
};

const isThemLabel = (label: string, otherPartyName?: string): boolean => {
    const normalized = normalize(label);
    if (!normalized) return false;

    return [
        'karşı taraf',
        'karsi taraf',
        'other',
        'other party',
        'partner',
        normalize(otherPartyName),
    ].filter(Boolean).includes(normalized);
};

export const getSpeakerLabel = (
    speaker: ConversationSpeaker,
    userName?: string,
    otherPartyName?: string,
    rawLabel?: string
): string => {
    if (speaker === 'you') return userName?.trim() || DEFAULT_YOU_LABEL;
    if (speaker === 'them') return otherPartyName?.trim() || DEFAULT_THEM_LABEL;
    return rawLabel?.trim() || 'Not';
};

export const detectSpeaker = (
    label: string,
    userName?: string,
    otherPartyName?: string
): ConversationSpeaker => {
    if (isYouLabel(label, userName)) return 'you';
    if (isThemLabel(label, otherPartyName)) return 'them';
    return 'unknown';
};

export const parseConversationText = (
    text: string,
    userName?: string,
    otherPartyName?: string
): ConversationLine[] => {
    const whatsappBlocks = parseWhatsAppBlocks(text);
    if (whatsappBlocks.length > 0) {
        return whatsappBlocks.map((block) => {
            if (block.speakerLabel) {
                return buildConversationLine(block.speakerLabel, block.text, userName, otherPartyName);
            }

            return {
                id: generateId(),
                speaker: 'unknown',
                text: block.text.trim(),
                label: 'Not',
            };
        });
    }

    const sourceLines = text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    const parsed: ConversationLine[] = [];

    sourceLines.forEach((line) => {
        const match = line.match(/^([^:]{1,40})\s*:\s*(.+)$/);

        if (!match) {
            const previous = parsed[parsed.length - 1];
            if (previous) {
                previous.text = `${previous.text}\n${line}`.trim();
                return;
            }

            parsed.push({
                id: generateId(),
                speaker: 'unknown',
                text: line,
                label: 'Not',
            });
            return;
        }

        const [, rawLabel, message] = match;
        parsed.push(buildConversationLine(rawLabel, message, userName, otherPartyName));
    });

    return parsed;
};

export const buildConversationText = (
    lines: ConversationLine[],
    userName?: string,
    otherPartyName?: string
): string =>
    lines
        .map((line) => {
            const text = line.text.trim();
            if (!text) return null;
            const label = getSpeakerLabel(line.speaker, userName, otherPartyName, line.rawLabel);
            return `${label}: ${text}`;
        })
        .filter(Boolean)
        .join('\n');

export const swapConversationSides = (
    input: string,
    userName?: string,
    otherPartyName?: string
): string => {
    const lines = parseConversationText(input, userName, otherPartyName).map((line) => ({
        ...line,
        speaker:
            line.speaker === 'you'
                ? 'them'
                : line.speaker === 'them'
                    ? 'you'
                    : 'unknown' as ConversationSpeaker,
    }));

    return buildConversationText(lines, userName, otherPartyName);
};

export const summarizeConversation = (lines: ConversationLine[]): ConversationSummary => {
    const totalLines = lines.length;
    const youCount = lines.filter((line) => line.speaker === 'you').length;
    const themCount = lines.filter((line) => line.speaker === 'them').length;
    const unknownCount = lines.filter((line) => line.speaker === 'unknown').length;
    const labeledCount = youCount + themCount;

    return {
        totalLines,
        youCount,
        themCount,
        unknownCount,
        labeledLineRatio: totalLines > 0 ? labeledCount / totalLines : 0,
    };
};

export const estimateSpeakerConfidence = (
    text: string,
    userName?: string,
    otherPartyName?: string
): number => {
    const summary = summarizeConversation(parseConversationText(text, userName, otherPartyName));
    if (summary.totalLines === 0) return 35;

    let score = 45;
    score += Math.round(summary.labeledLineRatio * 35);
    if (summary.youCount > 0 && summary.themCount > 0) score += 12;
    if (summary.unknownCount === 0) score += 8;

    return Math.max(20, Math.min(98, score));
};
