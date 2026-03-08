import { SpiderChart } from '@/components/ui/SpiderChart';
import { useI18n, type SupportedLocale } from '@/services/i18n';
import { openPaywallForFeature } from '@/services/premiumFlow';
import type { AnalysisReport } from '@/store/useRelateStore';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ViewShot from 'react-native-view-shot';

const { width: SCREEN_W } = Dimensions.get('window');
const CARD_W = SCREEN_W - 48;

type ArtifactMode = 'summary' | 'wrapped' | 'radar' | 'reply';

interface ShareStoryCardProps {
    report: AnalysisReport;
    isPremium?: boolean;
    shareSignal?: number;
}

type ShareCopy = {
    tabSummary: string;
    tabWrapped: string;
    tabRadar: string;
    tabReply: string;
    riskHigh: string;
    riskMedium: string;
    riskLow: string;
    scoreLabel: string;
    fairness: string;
    redFlags: string;
    stress: string;
    wrappedKicker: string;
    radarKicker: string;
    replyKicker: string;
    riskSignals: string;
    evidenceQuotes: string;
    readyReplies: string;
    dominantSignal: string;
    recommendedTone: string;
    confidenceMeta: string;
    analysisConfidence: string;
    speakerConfidence: string;
    bestTone: string;
    freePreview: string;
    footer: string;
    share: string;
    strongTone: string;
    softTone: string;
    balancedTone: string;
    replyPrompt: string;
    replyDesc: string;
    radarTitle: string;
    replyFootStrong: string;
    replyFootSoft: string;
    replyFootBalanced: string;
    fallbackReason: string;
    fallbackFlag: string;
    shareDialogTitle: string;
};

const SHARE_COPY: Record<SupportedLocale, ShareCopy> = {
    tr: {
        tabSummary: 'Özet',
        tabWrapped: 'Konuşma Özeti',
        tabRadar: 'Risk Radarı',
        tabReply: 'Cevap Tonu',
        riskHigh: 'YÜKSEK RİSK',
        riskMedium: 'ORTA RİSK',
        riskLow: 'DÜŞÜK RİSK',
        scoreLabel: 'Risk skoru',
        fairness: 'Haklılık',
        redFlags: 'Red flag',
        stress: 'Stres',
        wrappedKicker: 'Konuşma Özeti',
        radarKicker: 'Risk Radarı',
        replyKicker: 'Cevap Tonu Skoru',
        riskSignals: 'Risk sinyali',
        evidenceQuotes: 'Kanıt alıntısı',
        readyReplies: 'Hazır cevap',
        dominantSignal: 'Baskın sinyal',
        recommendedTone: 'Önerilen cevap tonu',
        confidenceMeta: 'Analiz güveni ve taraf güveni ile birlikte.',
        analysisConfidence: 'Analiz güveni',
        speakerConfidence: 'Taraf güveni',
        bestTone: 'En uygun ton',
        freePreview: 'RelateIQ kartı • ücretsiz önizleme',
        footer: 'Mahremiyet sende kalır • relateiq.app',
        share: 'Kartı Paylaş',
        strongTone: 'net sınır',
        softTone: 'yumuşak',
        balancedTone: 'dengeli',
        replyPrompt: 'Bu konuşma için hangi ton daha doğru?',
        replyDesc: 'Risk, stres ve taraf güveni üzerinden önerilen cevap karakteri.',
        radarTitle: 'Konuşmanın sürtünme haritası',
        replyFootStrong: 'Yüksek riskte kısa, net ve sınır koyan cevap en güvenli tercih.',
        replyFootSoft: 'Gerilim düşükken yumuşak ton savunma duvarını azaltır.',
        replyFootBalanced: 'Belirsiz alanlarda dengeli ton hem net hem de tırmandırmayan seçenek olur.',
        fallbackReason: 'GENEL ANALİZ',
        fallbackFlag: 'Belirgin risk sinyali yok',
        shareDialogTitle: 'RelateIQ Kartı',
    },
    en: {
        tabSummary: 'Summary',
        tabWrapped: 'Wrapped',
        tabRadar: 'Red Flag Radar',
        tabReply: 'Reply Style',
        riskHigh: 'HIGH RISK',
        riskMedium: 'MEDIUM RISK',
        riskLow: 'LOW RISK',
        scoreLabel: 'Risk score',
        fairness: 'Fairness',
        redFlags: 'Red flags',
        stress: 'Stress',
        wrappedKicker: 'Conversation Wrapped',
        radarKicker: 'Red Flag Radar',
        replyKicker: 'Reply Style Score',
        riskSignals: 'Risk signals',
        evidenceQuotes: 'Evidence quotes',
        readyReplies: 'Ready replies',
        dominantSignal: 'Dominant signal',
        recommendedTone: 'Recommended reply style',
        confidenceMeta: 'Together with confidence and speaker certainty.',
        analysisConfidence: 'Analysis confidence',
        speakerConfidence: 'Speaker confidence',
        bestTone: 'Recommended tone',
        freePreview: 'RelateIQ card • free preview',
        footer: 'Privacy stays with you • relateiq.app',
        share: 'Share Artifact',
        strongTone: 'strong boundary',
        softTone: 'soft',
        balancedTone: 'balanced',
        replyPrompt: 'Which tone fits this conversation best?',
        replyDesc: 'Suggested reply posture based on risk, stress, and speaker confidence.',
        radarTitle: 'Friction map of the conversation',
        replyFootStrong: 'When risk is high, a short and firm boundary-setting reply is usually safest.',
        replyFootSoft: 'When tension is low, a softer tone can reduce defensiveness.',
        replyFootBalanced: 'In ambiguous situations, a balanced tone keeps things clear without escalating.',
        fallbackReason: 'GENERAL ANALYSIS',
        fallbackFlag: 'No dominant warning sign',
        shareDialogTitle: 'RelateIQ Card',
    },
    es: {
        tabSummary: 'Resumen',
        tabWrapped: 'Resumen del chat',
        tabRadar: 'Radar de alertas',
        tabReply: 'Tono de respuesta',
        riskHigh: 'ALTO RIESGO',
        riskMedium: 'RIESGO MEDIO',
        riskLow: 'RIESGO BAJO',
        scoreLabel: 'Puntaje de riesgo',
        fairness: 'Equidad',
        redFlags: 'Alertas',
        stress: 'Estrés',
        wrappedKicker: 'Resumen del chat',
        radarKicker: 'Radar de alertas',
        replyKicker: 'Puntaje del tono de respuesta',
        riskSignals: 'Señales de riesgo',
        evidenceQuotes: 'Citas de evidencia',
        readyReplies: 'Respuestas listas',
        dominantSignal: 'Señal dominante',
        recommendedTone: 'Tono sugerido',
        confidenceMeta: 'Con confianza del análisis y certeza de interlocutores.',
        analysisConfidence: 'Confianza del análisis',
        speakerConfidence: 'Confianza de interlocutores',
        bestTone: 'Mejor tono',
        freePreview: 'Tarjeta de RelateIQ • vista previa gratuita',
        footer: 'Tu privacidad sigue contigo • relateiq.app',
        share: 'Compartir tarjeta',
        strongTone: 'límite firme',
        softTone: 'suave',
        balancedTone: 'equilibrado',
        replyPrompt: '¿Qué tono encaja mejor con esta conversación?',
        replyDesc: 'Postura sugerida según riesgo, estrés y certeza de interlocutores.',
        radarTitle: 'Mapa de fricción de la conversación',
        replyFootStrong: 'Cuando el riesgo es alto, una respuesta breve y con límites firmes suele ser la más segura.',
        replyFootSoft: 'Cuando la tensión es baja, un tono más suave puede reducir la actitud defensiva.',
        replyFootBalanced: 'En situaciones ambiguas, un tono equilibrado mantiene la claridad sin escalar.',
        fallbackReason: 'ANÁLISIS GENERAL',
        fallbackFlag: 'No hay una señal dominante',
        shareDialogTitle: 'Tarjeta de RelateIQ',
    },
    'pt-BR': {
        tabSummary: 'Resumo',
        tabWrapped: 'Resumo da conversa',
        tabRadar: 'Radar de alertas',
        tabReply: 'Tom da resposta',
        riskHigh: 'RISCO ALTO',
        riskMedium: 'RISCO MÉDIO',
        riskLow: 'RISCO BAIXO',
        scoreLabel: 'Pontuação de risco',
        fairness: 'Equilíbrio',
        redFlags: 'Alertas',
        stress: 'Estresse',
        wrappedKicker: 'Resumo da conversa',
        radarKicker: 'Radar de alertas',
        replyKicker: 'Pontuação do tom de resposta',
        riskSignals: 'Sinais de risco',
        evidenceQuotes: 'Trechos de evidência',
        readyReplies: 'Respostas prontas',
        dominantSignal: 'Sinal dominante',
        recommendedTone: 'Tom sugerido',
        confidenceMeta: 'Com confiança da análise e certeza sobre os interlocutores.',
        analysisConfidence: 'Confiança da análise',
        speakerConfidence: 'Confiança dos interlocutores',
        bestTone: 'Melhor tom',
        freePreview: 'Cartão do RelateIQ • prévia gratuita',
        footer: 'Sua privacidade continua com você • relateiq.app',
        share: 'Compartilhar cartão',
        strongTone: 'limite firme',
        softTone: 'suave',
        balancedTone: 'equilibrado',
        replyPrompt: 'Qual tom combina melhor com esta conversa?',
        replyDesc: 'Postura sugerida com base no risco, no estresse e na confiança sobre os interlocutores.',
        radarTitle: 'Mapa de atrito da conversa',
        replyFootStrong: 'Quando o risco é alto, uma resposta curta, firme e com limites claros costuma ser a mais segura.',
        replyFootSoft: 'Quando a tensão é baixa, um tom mais suave pode reduzir a postura defensiva.',
        replyFootBalanced: 'Em situações ambíguas, um tom equilibrado mantém a clareza sem escalar o conflito.',
        fallbackReason: 'ANÁLISE GERAL',
        fallbackFlag: 'Nenhum sinal dominante',
        shareDialogTitle: 'Cartão do RelateIQ',
    },
    fr: {
        tabSummary: 'Résumé',
        tabWrapped: 'Résumé de l’échange',
        tabRadar: 'Radar des signaux',
        tabReply: 'Ton de réponse',
        riskHigh: 'RISQUE ÉLEVÉ',
        riskMedium: 'RISQUE MODÉRÉ',
        riskLow: 'RISQUE FAIBLE',
        scoreLabel: 'Score de risque',
        fairness: 'Équité',
        redFlags: 'Alertes',
        stress: 'Stress',
        wrappedKicker: 'Résumé de l’échange',
        radarKicker: 'Radar des signaux',
        replyKicker: 'Score du ton de réponse',
        riskSignals: 'Signaux de risque',
        evidenceQuotes: 'Citations de preuve',
        readyReplies: 'Réponses prêtes',
        dominantSignal: 'Signal dominant',
        recommendedTone: 'Ton conseillé',
        confidenceMeta: 'Avec confiance d’analyse et certitude sur les interlocuteurs.',
        analysisConfidence: 'Confiance d’analyse',
        speakerConfidence: 'Confiance interlocuteurs',
        bestTone: 'Meilleur ton',
        freePreview: 'Carte RelateIQ • aperçu gratuit',
        footer: 'Votre vie privée reste avec vous • relateiq.app',
        share: 'Partager la carte',
        strongTone: 'limite ferme',
        softTone: 'doux',
        balancedTone: 'équilibré',
        replyPrompt: 'Quel ton convient le mieux à cet échange ?',
        replyDesc: 'Posture de réponse suggérée selon le risque, le stress et la certitude sur les interlocuteurs.',
        radarTitle: 'Carte des frictions de la conversation',
        replyFootStrong: 'Quand le risque est élevé, une réponse courte et ferme, qui pose des limites, est souvent la plus sûre.',
        replyFootSoft: 'Quand la tension est faible, un ton plus doux peut réduire la défensive.',
        replyFootBalanced: 'Dans les situations ambiguës, un ton équilibré permet de rester clair sans escalader.',
        fallbackReason: 'ANALYSE GÉNÉRALE',
        fallbackFlag: 'Aucun signal dominant',
        shareDialogTitle: 'Carte RelateIQ',
    },
    de: {
        tabSummary: 'Übersicht',
        tabWrapped: 'Gesprächszusammenfassung',
        tabRadar: 'Risiko-Radar',
        tabReply: 'Antwortton',
        riskHigh: 'HOHES RISIKO',
        riskMedium: 'MITTLERES RISIKO',
        riskLow: 'NIEDRIGES RISIKO',
        scoreLabel: 'Risiko-Score',
        fairness: 'Fairness',
        redFlags: 'Warnsignale',
        stress: 'Stress',
        wrappedKicker: 'Gesprächszusammenfassung',
        radarKicker: 'Risiko-Radar',
        replyKicker: 'Antwortton-Score',
        riskSignals: 'Risikosignale',
        evidenceQuotes: 'Belegzitate',
        readyReplies: 'Fertige Antworten',
        dominantSignal: 'Dominantes Signal',
        recommendedTone: 'Empfohlener Ton',
        confidenceMeta: 'Mit Analyse- und Sprecher-Sicherheit.',
        analysisConfidence: 'Analyse-Sicherheit',
        speakerConfidence: 'Sprecher-Sicherheit',
        bestTone: 'Bester Ton',
        freePreview: 'RelateIQ-Karte • kostenlose Vorschau',
        footer: 'Deine Privatsphäre bleibt bei dir • relateiq.app',
        share: 'Karte teilen',
        strongTone: 'klare Grenze',
        softTone: 'sanft',
        balancedTone: 'ausgewogen',
        replyPrompt: 'Welcher Ton passt am besten zu dieser Unterhaltung?',
        replyDesc: 'Empfohlene Antwortlinie auf Basis von Risiko, Stress und Sprecher-Sicherheit.',
        radarTitle: 'Reibungskarte der Unterhaltung',
        replyFootStrong: 'Bei hohem Risiko ist eine kurze, klare und grenzensetzende Antwort meist am sichersten.',
        replyFootSoft: 'Bei geringer Spannung kann ein weicherer Ton Abwehrhaltungen reduzieren.',
        replyFootBalanced: 'In unklaren Situationen hält ein ausgewogener Ton die Sache klar, ohne zu eskalieren.',
        fallbackReason: 'ALLGEMEINE ANALYSE',
        fallbackFlag: 'Kein dominantes Warnsignal',
        shareDialogTitle: 'RelateIQ-Karte',
    },
    it: {
        tabSummary: 'Sintesi',
        tabWrapped: 'Sintesi della conversazione',
        tabRadar: 'Radar dei segnali',
        tabReply: 'Tono di risposta',
        riskHigh: 'RISCHIO ALTO',
        riskMedium: 'RISCHIO MEDIO',
        riskLow: 'RISCHIO BASSO',
        scoreLabel: 'Punteggio di rischio',
        fairness: 'Equilibrio',
        redFlags: 'Segnali d’allarme',
        stress: 'Stress',
        wrappedKicker: 'Sintesi della conversazione',
        radarKicker: 'Radar dei segnali',
        replyKicker: 'Punteggio del tono di risposta',
        riskSignals: 'Segnali di rischio',
        evidenceQuotes: 'Citazioni di prova',
        readyReplies: 'Risposte pronte',
        dominantSignal: 'Segnale dominante',
        recommendedTone: 'Tono consigliato',
        confidenceMeta: 'Con affidabilità dell’analisi e certezza sugli interlocutori.',
        analysisConfidence: 'Affidabilità analisi',
        speakerConfidence: 'Affidabilità interlocutori',
        bestTone: 'Tono migliore',
        freePreview: 'Carta RelateIQ • anteprima gratuita',
        footer: 'La tua privacy resta con te • relateiq.app',
        share: 'Condividi carta',
        strongTone: 'confine fermo',
        softTone: 'morbido',
        balancedTone: 'equilibrato',
        replyPrompt: 'Quale tono si adatta meglio a questa conversazione?',
        replyDesc: 'Stile di risposta suggerito in base a rischio, stress e affidabilità degli interlocutori.',
        radarTitle: 'Mappa della tensione della conversazione',
        replyFootStrong: 'Quando il rischio è alto, una risposta breve, chiara e con confini netti è di solito la scelta più sicura.',
        replyFootSoft: 'Quando la tensione è bassa, un tono più morbido può ridurre la chiusura difensiva.',
        replyFootBalanced: 'Nelle situazioni ambigue, un tono equilibrato mantiene chiarezza senza alzare il conflitto.',
        fallbackReason: 'ANALISI GENERALE',
        fallbackFlag: 'Nessun segnale dominante',
        shareDialogTitle: 'Carta RelateIQ',
    },
    ar: {
        tabSummary: 'ملخص',
        tabWrapped: 'خلاصة المحادثة',
        tabRadar: 'رادار الإشارات',
        tabReply: 'نبرة الرد',
        riskHigh: 'مخاطر مرتفعة',
        riskMedium: 'مخاطر متوسطة',
        riskLow: 'مخاطر منخفضة',
        scoreLabel: 'درجة الخطر',
        fairness: 'الإنصاف',
        redFlags: 'إشارات التحذير',
        stress: 'التوتر',
        wrappedKicker: 'خلاصة المحادثة',
        radarKicker: 'رادار الإشارات',
        replyKicker: 'تقييم نبرة الرد',
        riskSignals: 'إشارات الخطر',
        evidenceQuotes: 'اقتباسات داعمة',
        readyReplies: 'ردود جاهزة',
        dominantSignal: 'الإشارة الأبرز',
        recommendedTone: 'نبرة الرد المقترحة',
        confidenceMeta: 'مع موثوقية التحليل وثقة تحديد المتحدثين.',
        analysisConfidence: 'موثوقية التحليل',
        speakerConfidence: 'ثقة تحديد المتحدثين',
        bestTone: 'أفضل نبرة',
        freePreview: 'بطاقة RelateIQ • معاينة مجانية',
        footer: 'خصوصيتك تبقى معك • relateiq.app',
        share: 'مشاركة البطاقة',
        strongTone: 'حد حازم',
        softTone: 'لطيفة',
        balancedTone: 'متوازنة',
        replyPrompt: 'ما النبرة الأنسب لهذه المحادثة؟',
        replyDesc: 'نبرة رد مقترحة بناءً على الخطر والتوتر وثقة تحديد المتحدثين.',
        radarTitle: 'خريطة احتكاك المحادثة',
        replyFootStrong: 'عند ارتفاع الخطر، يكون الرد القصير والحازم وواضح الحدود هو الخيار الأكثر أماناً.',
        replyFootSoft: 'عند انخفاض التوتر، قد تقلل النبرة اللطيفة من الدفاعية.',
        replyFootBalanced: 'في المواقف الملتبسة، تحافظ النبرة المتوازنة على الوضوح من دون تصعيد.',
        fallbackReason: 'تحليل عام',
        fallbackFlag: 'لا توجد إشارة تحذير بارزة',
        shareDialogTitle: 'بطاقة RelateIQ',
    },
    ru: {
        tabSummary: 'Сводка',
        tabWrapped: 'Сводка разговора',
        tabRadar: 'Радар сигналов',
        tabReply: 'Тон ответа',
        riskHigh: 'ВЫСОКИЙ РИСК',
        riskMedium: 'СРЕДНИЙ РИСК',
        riskLow: 'НИЗКИЙ РИСК',
        scoreLabel: 'Уровень риска',
        fairness: 'Баланс',
        redFlags: 'Тревожные сигналы',
        stress: 'Стресс',
        wrappedKicker: 'Сводка разговора',
        radarKicker: 'Радар сигналов',
        replyKicker: 'Оценка тона ответа',
        riskSignals: 'Сигналы риска',
        evidenceQuotes: 'Цитаты',
        readyReplies: 'Готовые ответы',
        dominantSignal: 'Главный сигнал',
        recommendedTone: 'Рекомендуемый тон',
        confidenceMeta: 'С учетом уверенности анализа и точности определения собеседников.',
        analysisConfidence: 'Уверенность анализа',
        speakerConfidence: 'Уверенность в говорящих',
        bestTone: 'Лучший тон',
        freePreview: 'Карточка RelateIQ • бесплатный предпросмотр',
        footer: 'Приватность остается у вас • relateiq.app',
        share: 'Поделиться карточкой',
        strongTone: 'твердая граница',
        softTone: 'мягкий',
        balancedTone: 'сбалансированный',
        replyPrompt: 'Какой тон лучше подойдет для этой переписки?',
        replyDesc: 'Рекомендуемая манера ответа с учетом риска, стресса и уверенности в определении собеседников.',
        radarTitle: 'Карта напряжения в разговоре',
        replyFootStrong: 'При высоком риске самый безопасный вариант — короткий, четкий ответ с обозначением границ.',
        replyFootSoft: 'При низком напряжении более мягкий тон может снизить защитную реакцию.',
        replyFootBalanced: 'В неоднозначных ситуациях сбалансированный тон помогает быть ясным и не обострять конфликт.',
        fallbackReason: 'ОБЩИЙ АНАЛИЗ',
        fallbackFlag: 'Явного тревожного сигнала нет',
        shareDialogTitle: 'Карточка RelateIQ',
    },
    hi: {
        tabSummary: 'सार',
        tabWrapped: 'बातचीत सार',
        tabRadar: 'संकेत रडार',
        tabReply: 'जवाब का लहजा',
        riskHigh: 'उच्च जोखिम',
        riskMedium: 'मध्यम जोखिम',
        riskLow: 'कम जोखिम',
        scoreLabel: 'जोखिम स्कोर',
        fairness: 'संतुलन',
        redFlags: 'चेतावनी संकेत',
        stress: 'तनाव',
        wrappedKicker: 'बातचीत सार',
        radarKicker: 'संकेत रडार',
        replyKicker: 'जवाब के लहजे का स्कोर',
        riskSignals: 'जोखिम संकेत',
        evidenceQuotes: 'साक्ष्य उद्धरण',
        readyReplies: 'तैयार जवाब',
        dominantSignal: 'मुख्य संकेत',
        recommendedTone: 'सुझाया गया जवाबी लहजा',
        confidenceMeta: 'विश्लेषण भरोसे और वक्ता-विश्वास के साथ।',
        analysisConfidence: 'विश्लेषण भरोसा',
        speakerConfidence: 'वक्ता भरोसा',
        bestTone: 'सबसे बेहतर लहजा',
        freePreview: 'RelateIQ कार्ड • मुफ्त झलक',
        footer: 'आपकी निजता आपके साथ रहती है • relateiq.app',
        share: 'कार्ड साझा करें',
        strongTone: 'स्पष्ट सीमा',
        softTone: 'नरम',
        balancedTone: 'संतुलित',
        replyPrompt: 'इस बातचीत के लिए कौन-सा लहजा सबसे सही है?',
        replyDesc: 'जोखिम, तनाव और वक्ता-विश्वास के आधार पर सुझाया गया जवाबी अंदाज़।',
        radarTitle: 'बातचीत का तनाव मानचित्र',
        replyFootStrong: 'जब जोखिम ज्यादा हो, तब छोटा, स्पष्ट और सीमा तय करने वाला जवाब सबसे सुरक्षित रहता है।',
        replyFootSoft: 'जब तनाव कम हो, तब नरम लहजा रक्षात्मक प्रतिक्रिया घटा सकता है।',
        replyFootBalanced: 'अस्पष्ट स्थिति में संतुलित लहजा बात को साफ रखता है और तनाव नहीं बढ़ाता।',
        fallbackReason: 'सामान्य विश्लेषण',
        fallbackFlag: 'कोई प्रमुख चेतावनी संकेत नहीं',
        shareDialogTitle: 'RelateIQ कार्ड',
    },
    id: {
        tabSummary: 'Ringkasan',
        tabWrapped: 'Ringkasan percakapan',
        tabRadar: 'Radar sinyal',
        tabReply: 'Nada balasan',
        riskHigh: 'RISIKO TINGGI',
        riskMedium: 'RISIKO SEDANG',
        riskLow: 'RISIKO RENDAH',
        scoreLabel: 'Skor risiko',
        fairness: 'Keseimbangan',
        redFlags: 'Sinyal bahaya',
        stress: 'Stres',
        wrappedKicker: 'Ringkasan percakapan',
        radarKicker: 'Radar sinyal',
        replyKicker: 'Skor nada balasan',
        riskSignals: 'Sinyal risiko',
        evidenceQuotes: 'Kutipan bukti',
        readyReplies: 'Balasan siap pakai',
        dominantSignal: 'Sinyal utama',
        recommendedTone: 'Nada yang disarankan',
        confidenceMeta: 'Dengan keyakinan analisis dan kepastian penutur.',
        analysisConfidence: 'Keyakinan analisis',
        speakerConfidence: 'Keyakinan penutur',
        bestTone: 'Nada terbaik',
        freePreview: 'Kartu RelateIQ • pratinjau gratis',
        footer: 'Privasi tetap di tangan Anda • relateiq.app',
        share: 'Bagikan kartu',
        strongTone: 'batas tegas',
        softTone: 'lembut',
        balancedTone: 'seimbang',
        replyPrompt: 'Nada mana yang paling cocok untuk percakapan ini?',
        replyDesc: 'Arah balasan yang disarankan berdasarkan risiko, stres, dan kepastian penutur.',
        radarTitle: 'Peta gesekan percakapan',
        replyFootStrong: 'Saat risiko tinggi, balasan singkat, tegas, dan jelas batasnya biasanya paling aman.',
        replyFootSoft: 'Saat ketegangan rendah, nada yang lebih lembut dapat mengurangi sikap defensif.',
        replyFootBalanced: 'Dalam situasi yang ambigu, nada seimbang menjaga kejelasan tanpa memperkeruh keadaan.',
        fallbackReason: 'ANALISIS UMUM',
        fallbackFlag: 'Tidak ada sinyal dominan',
        shareDialogTitle: 'Kartu RelateIQ',
    },
    ja: {
        tabSummary: '概要',
        tabWrapped: '会話の要約',
        tabRadar: 'シグナルレーダー',
        tabReply: '返信トーン',
        riskHigh: '高リスク',
        riskMedium: '中リスク',
        riskLow: '低リスク',
        scoreLabel: 'リスクスコア',
        fairness: 'バランス',
        redFlags: '警戒サイン',
        stress: 'ストレス',
        wrappedKicker: '会話の要約',
        radarKicker: 'シグナルレーダー',
        replyKicker: '返信トーンスコア',
        riskSignals: 'リスクシグナル',
        evidenceQuotes: '根拠の引用',
        readyReplies: '使える返信',
        dominantSignal: '最も強いシグナル',
        recommendedTone: '推奨される返信トーン',
        confidenceMeta: '分析信頼度と話者判定の確かさを含みます。',
        analysisConfidence: '分析信頼度',
        speakerConfidence: '話者信頼度',
        bestTone: '最適なトーン',
        freePreview: 'RelateIQカード • 無料プレビュー',
        footer: 'プライバシーはあなたの手元に残ります • relateiq.app',
        share: 'カードを共有',
        strongTone: '明確な境界',
        softTone: 'やわらかめ',
        balancedTone: 'バランス型',
        replyPrompt: 'この会話にはどのトーンが最も合いますか？',
        replyDesc: 'リスク、ストレス、話者信頼度をもとにした返信スタイルの提案です。',
        radarTitle: '会話の摩擦マップ',
        replyFootStrong: 'リスクが高いときは、短く明確で境界線を示す返信がもっとも安全です。',
        replyFootSoft: '緊張が低いときは、やわらかいトーンの方が防御的な反応を減らせます。',
        replyFootBalanced: '曖昧な場面では、バランスの取れたトーンが明確さを保ちつつエスカレートを防ぎます。',
        fallbackReason: '総合分析',
        fallbackFlag: '目立った警戒サインはありません',
        shareDialogTitle: 'RelateIQカード',
    },
    ko: {
        tabSummary: '요약',
        tabWrapped: '대화 요약',
        tabRadar: '신호 레이더',
        tabReply: '답장 톤',
        riskHigh: '높은 위험',
        riskMedium: '보통 위험',
        riskLow: '낮은 위험',
        scoreLabel: '위험 점수',
        fairness: '균형',
        redFlags: '경고 신호',
        stress: '스트레스',
        wrappedKicker: '대화 요약',
        radarKicker: '신호 레이더',
        replyKicker: '답장 톤 점수',
        riskSignals: '위험 신호',
        evidenceQuotes: '근거 인용',
        readyReplies: '바로 쓸 답장',
        dominantSignal: '가장 큰 신호',
        recommendedTone: '추천 답장 톤',
        confidenceMeta: '분석 신뢰도와 화자 판별 신뢰도를 함께 보여줍니다.',
        analysisConfidence: '분석 신뢰도',
        speakerConfidence: '화자 신뢰도',
        bestTone: '가장 적합한 톤',
        freePreview: 'RelateIQ 카드 • 무료 미리보기',
        footer: '프라이버시는 사용자에게 남습니다 • relateiq.app',
        share: '카드 공유',
        strongTone: '분명한 경계',
        softTone: '부드러움',
        balancedTone: '균형형',
        replyPrompt: '이 대화에는 어떤 톤이 가장 잘 맞을까요?',
        replyDesc: '위험도, 스트레스, 화자 신뢰도를 바탕으로 추천하는 답장 방향입니다.',
        radarTitle: '대화 마찰 지도',
        replyFootStrong: '위험이 높을 때는 짧고 분명하며 경계를 세우는 답장이 가장 안전한 편입니다.',
        replyFootSoft: '긴장이 낮을 때는 더 부드러운 톤이 방어적인 반응을 줄일 수 있습니다.',
        replyFootBalanced: '애매한 상황에서는 균형 잡힌 톤이 선명함을 유지하면서도 갈등을 키우지 않습니다.',
        fallbackReason: '일반 분석',
        fallbackFlag: '두드러진 경고 신호가 없습니다',
        shareDialogTitle: 'RelateIQ 카드',
    },
    'zh-Hans': {
        tabSummary: '摘要',
        tabWrapped: '对话摘要',
        tabRadar: '信号雷达',
        tabReply: '回复语气',
        riskHigh: '高风险',
        riskMedium: '中等风险',
        riskLow: '低风险',
        scoreLabel: '风险分',
        fairness: '平衡度',
        redFlags: '预警信号',
        stress: '压力',
        wrappedKicker: '对话摘要',
        radarKicker: '信号雷达',
        replyKicker: '回复语气评分',
        riskSignals: '风险信号',
        evidenceQuotes: '证据引用',
        readyReplies: '可直接使用的回复',
        dominantSignal: '主导信号',
        recommendedTone: '建议回复语气',
        confidenceMeta: '同时显示分析置信度和说话方识别置信度。',
        analysisConfidence: '分析置信度',
        speakerConfidence: '说话方置信度',
        bestTone: '最佳语气',
        freePreview: 'RelateIQ 卡片 • 免费预览',
        footer: '隐私留在你手中 • relateiq.app',
        share: '分享卡片',
        strongTone: '明确边界',
        softTone: '柔和',
        balancedTone: '平衡',
        replyPrompt: '这段对话最适合哪种语气？',
        replyDesc: '基于风险、压力和说话方置信度给出的回复风格建议。',
        radarTitle: '对话摩擦地图',
        replyFootStrong: '当风险较高时，简短、明确并划清边界的回复通常最安全。',
        replyFootSoft: '当紧张度较低时，更柔和的语气可以减少对方的防御感。',
        replyFootBalanced: '在模糊场景下，平衡的语气既能保持清晰，也不容易升级冲突。',
        fallbackReason: '综合分析',
        fallbackFlag: '没有明显的主导预警信号',
        shareDialogTitle: 'RelateIQ 卡片',
    },
} as const;

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(value)));

export const ShareStoryCard = ({ report, isPremium = false, shareSignal }: ShareStoryCardProps) => {
    const { locale } = useI18n();
    const [artifactMode, setArtifactMode] = useState<ArtifactMode>('wrapped');
    const viewShotRef = useRef<ViewShot>(null);
    const copy = SHARE_COPY[locale] ?? SHARE_COPY.en;

    const safeRiskScore = Number.isFinite(report.riskScore) ? report.riskScore : 0;
    const safeYouPercent = Number.isFinite(report.youPercent) ? report.youPercent : 0;
    const safeStressLevel = Number.isFinite(report.stressLevel) ? report.stressLevel : 0;
    const safeAnalysisConfidence = Number.isFinite(report.analysisConfidence) ? report.analysisConfidence : 70;
    const safeSpeakerConfidence = Number.isFinite(report.speakerConfidence) ? report.speakerConfidence : 65;
    const safeDisputeReason = (report.disputeReason || '').trim() || copy.fallbackReason;
    const safeFlags = Array.isArray(report.manipulationFlags) ? report.manipulationFlags : [];
    const safeEvidence = Array.isArray(report.evidenceHighlights) ? report.evidenceHighlights : [];

    const riskColor = safeRiskScore > 70 ? '#FF9B85' : safeRiskScore > 40 ? '#F4C95D' : '#69D2B0';
    const riskLabel = safeRiskScore > 70 ? copy.riskHigh : safeRiskScore > 40 ? copy.riskMedium : copy.riskLow;
    const dominantFlag = safeFlags[0]?.label ?? copy.fallbackFlag;
    const dominantQuote = safeEvidence[0]?.quote ?? report.summary;
    const recommendedTone = safeRiskScore > 72 ? 'strong' : safeRiskScore < 38 ? 'soft' : 'balanced';

    const replyScores = useMemo(() => {
        const soft = clamp(88 - safeRiskScore * 0.35 + (100 - safeStressLevel) * 0.15);
        const balanced = clamp(76 + safeAnalysisConfidence * 0.18 - Math.abs(safeRiskScore - 55) * 0.35);
        const strong = clamp(safeRiskScore * 0.82 + safeFlags.length * 6 + safeSpeakerConfidence * 0.08);
        return [
            { tone: 'soft', label: copy.softTone, score: soft, color: '#69D2B0' },
            { tone: 'balanced', label: copy.balancedTone, score: balanced, color: '#9FB8FF' },
            { tone: 'strong', label: copy.strongTone, score: strong, color: '#FF9B85' },
        ];
    }, [copy.balancedTone, copy.softTone, copy.strongTone, safeAnalysisConfidence, safeFlags.length, safeRiskScore, safeSpeakerConfidence, safeStressLevel]);

    const replyWinner = useMemo(() => {
        return [...replyScores].sort((left, right) => right.score - left.score)[0];
    }, [replyScores]);

    useEffect(() => {
        if (!isPremium && artifactMode !== 'summary') {
            setArtifactMode('summary');
        }
    }, [artifactMode, isPremium]);

    const handleShare = useCallback(async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            if (viewShotRef.current?.capture) {
                const uri = await viewShotRef.current.capture();
                if (await Sharing.isAvailableAsync()) {
                    await Sharing.shareAsync(uri, {
                        mimeType: 'image/png',
                        dialogTitle: copy.shareDialogTitle,
                    });
                } else {
                    await Share.share({
                        message: `RelateIQ • ${copy.scoreLabel}: ${safeRiskScore}/100 — ${safeDisputeReason}`,
                    });
                }
            }
        } catch (error) {
            console.warn('Share failed:', error);
        }
    }, [copy.scoreLabel, copy.shareDialogTitle, safeDisputeReason, safeRiskScore]);

    useEffect(() => {
        if (!shareSignal) return;
        void handleShare();
    }, [handleShare, shareSignal]);

    const renderArtifactContent = () => {
        if (artifactMode === 'summary') {
            return (
                <>
                    <View style={styles.scoreSection}>
                        <View style={[styles.scoreCircle, { borderColor: `${riskColor}45` }]}>
                            <Text style={[styles.scoreNumber, { color: riskColor }]}>{safeRiskScore}</Text>
                            <Text style={styles.scoreLabel}>{copy.scoreLabel}</Text>
                        </View>
                        <Text style={styles.headlineText}>{safeDisputeReason}</Text>
                        <Text style={styles.subheadText} numberOfLines={3}>
                            {report.summary}
                        </Text>
                    </View>

                    <View style={styles.statsRow}>
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{safeYouPercent}%</Text>
                            <Text style={styles.statLabel}>{copy.fairness}</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{safeFlags.length}</Text>
                            <Text style={styles.statLabel}>{copy.redFlags}</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statBox}>
                            <Text style={styles.statValue}>{safeStressLevel}%</Text>
                            <Text style={styles.statLabel}>{copy.stress}</Text>
                        </View>
                    </View>

                    <View style={styles.chartWrap}>
                        <SpiderChart data={report.emotionSignals} size={150} color={riskColor} />
                    </View>
                </>
            );
        }

        if (artifactMode === 'wrapped') {
            return (
                <>
                    <View style={styles.artifactHero}>
                        <Text style={styles.artifactKicker}>{copy.wrappedKicker}</Text>
                        <Text style={styles.headlineText}>{safeDisputeReason}</Text>
                        <Text style={styles.subheadText} numberOfLines={3}>
                            &quot;{dominantQuote}&quot;
                        </Text>
                    </View>

                    <View style={styles.metricTiles}>
                        <View style={styles.metricTile}>
                            <Text style={styles.metricTileValue}>{safeFlags.length}</Text>
                            <Text style={styles.metricTileLabel}>{copy.riskSignals}</Text>
                        </View>
                        <View style={styles.metricTile}>
                            <Text style={styles.metricTileValue}>{safeEvidence.length}</Text>
                            <Text style={styles.metricTileLabel}>{copy.evidenceQuotes}</Text>
                        </View>
                        <View style={styles.metricTile}>
                            <Text style={styles.metricTileValue}>{report.replies.length}</Text>
                            <Text style={styles.metricTileLabel}>{copy.readyReplies}</Text>
                        </View>
                    </View>

                    <View style={styles.quoteCard}>
                        <Text style={styles.quoteCardLabel}>{copy.dominantSignal}</Text>
                        <Text style={styles.quoteCardText}>{dominantFlag}</Text>
                        <Text style={styles.quoteCardFoot}>{copy.recommendedTone}: {recommendedTone === 'strong' ? copy.strongTone : recommendedTone === 'soft' ? copy.softTone : copy.balancedTone}</Text>
                    </View>
                </>
            );
        }

        if (artifactMode === 'radar') {
            return (
                <>
                    <View style={styles.artifactHero}>
                        <Text style={styles.artifactKicker}>{copy.radarKicker}</Text>
                        <Text style={styles.headlineText}>{copy.radarTitle}</Text>
                        <Text style={styles.subheadText}>{copy.confidenceMeta}</Text>
                    </View>

                    <View style={styles.radarSection}>
                        {safeFlags.slice(0, 3).map((flag, index) => (
                            <View key={`${flag.label}-${index}`} style={styles.radarRow}>
                                <View style={styles.radarLabelRow}>
                                    <Text style={styles.radarLabel}>{flag.label}</Text>
                                    <Text style={styles.radarPercent}>{clamp(flag.severity * 20)}%</Text>
                                </View>
                                <View style={styles.radarTrack}>
                                    <View style={[styles.radarFill, { width: `${clamp(flag.severity * 20)}%` }]} />
                                </View>
                            </View>
                        ))}
                        <View style={styles.radarMetaRow}>
                            <View style={styles.metaPill}>
                                <Text style={styles.metaPillText}>{copy.analysisConfidence} {safeAnalysisConfidence}</Text>
                            </View>
                            <View style={styles.metaPill}>
                                <Text style={styles.metaPillText}>{copy.speakerConfidence} {safeSpeakerConfidence}</Text>
                            </View>
                        </View>
                    </View>
                </>
            );
        }

        return (
            <>
                <View style={styles.artifactHero}>
                    <Text style={styles.artifactKicker}>{copy.replyKicker}</Text>
                    <Text style={styles.headlineText}>{copy.replyPrompt}</Text>
                    <Text style={styles.subheadText}>{copy.replyDesc}</Text>
                </View>

                <View style={styles.replySection}>
                    {replyScores.map((entry) => (
                        <View key={entry.tone} style={styles.replyRow}>
                            <View style={styles.replyLabelRow}>
                                <Text style={styles.replyLabel}>{entry.label}</Text>
                                <Text style={[styles.replyPercent, { color: entry.color }]}>{entry.score}</Text>
                            </View>
                            <View style={styles.replyTrack}>
                                <View style={[styles.replyFill, { width: `${entry.score}%`, backgroundColor: entry.color }]} />
                            </View>
                        </View>
                    ))}
                </View>

                <View style={styles.quoteCard}>
                    <Text style={styles.quoteCardLabel}>{copy.bestTone}</Text>
                    <Text style={styles.quoteCardText}>{replyWinner.label}</Text>
                    <Text style={styles.quoteCardFoot}>
                        {replyWinner.tone === 'strong'
                            ? copy.replyFootStrong
                            : replyWinner.tone === 'soft'
                                ? copy.replyFootSoft
                                : copy.replyFootBalanced}
                    </Text>
                </View>
            </>
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.tabRow}>
                {[
                    { mode: 'summary' as const, label: copy.tabSummary },
                    { mode: 'wrapped' as const, label: copy.tabWrapped },
                    { mode: 'radar' as const, label: copy.tabRadar },
                    { mode: 'reply' as const, label: copy.tabReply },
                ].map((tab) => {
                    const active = artifactMode === tab.mode;
                    const locked = !isPremium && tab.mode !== 'summary';
                    return (
                        <TouchableOpacity
                            key={tab.mode}
                            style={[styles.tabChip, active && styles.tabChipActive]}
                            onPress={() => {
                                if (locked) {
                                    openPaywallForFeature({
                                        feature: 'share_artifacts',
                                        sourceRoute: '/report',
                                        reportId: report.id,
                                    });
                                    return;
                                }
                                setArtifactMode(tab.mode);
                            }}
                            activeOpacity={0.85}
                        >
                            <Text style={[styles.tabChipText, active && styles.tabChipTextActive]}>{locked ? `🔒 ${tab.label}` : tab.label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1 }}>
                <View style={styles.card}>
                    <LinearGradient colors={['#12061F', '#250C3D', '#090312']} style={StyleSheet.absoluteFillObject} />

                    <View style={styles.headerRow}>
                        <View style={styles.logoRow}>
                            <View style={styles.logoCircle}>
                                <Ionicons name="sparkles-outline" size={14} color="#FFD6F6" />
                            </View>
                            <Text style={styles.logoText}>RelateIQ</Text>
                        </View>
                        <View style={[styles.riskBadge, { backgroundColor: `${riskColor}14`, borderColor: `${riskColor}30` }]}>
                            <Text style={[styles.riskLabel, { color: riskColor }]}>{riskLabel}</Text>
                        </View>
                    </View>

                    {renderArtifactContent()}

                    {!isPremium && (
                        <View style={styles.watermark}>
                            <Ionicons name="diamond-outline" size={12} color="#E8D9A8" />
                            <Text style={styles.watermarkText}>{copy.freePreview}</Text>
                        </View>
                    )}

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>{copy.footer}</Text>
                    </View>
                </View>
            </ViewShot>

            <TouchableOpacity style={styles.shareButton} onPress={handleShare} activeOpacity={0.88}>
                <LinearGradient colors={['#7C3AED', '#EC4899']} style={[StyleSheet.absoluteFillObject, { borderRadius: 24 }]} />
                <Ionicons name="share-social-outline" size={18} color="#FFFFFF" />
                <Text style={styles.shareText}>{copy.share}</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        gap: 16,
    },
    tabRow: {
        width: CARD_W,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    tabChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.14)',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    tabChipActive: {
        backgroundColor: 'rgba(255, 99, 210, 0.16)',
        borderColor: 'rgba(255, 99, 210, 0.26)',
    },
    tabChipText: {
        color: '#CDB7ED',
        fontSize: 12,
        fontWeight: '700',
    },
    tabChipTextActive: {
        color: '#F5FBFF',
    },
    card: {
        width: CARD_W,
        borderRadius: 24,
        padding: 24,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.18)',
        gap: 18,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    logoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    logoCircle: {
        width: 28,
        height: 28,
        borderRadius: 9,
        backgroundColor: 'rgba(255, 99, 210, 0.12)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    logoText: {
        color: '#F5FBFF',
        fontSize: 16,
        fontWeight: '800',
    },
    riskBadge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
    },
    riskLabel: {
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.6,
    },
    artifactHero: {
        gap: 8,
    },
    artifactKicker: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
    },
    headlineText: {
        color: '#F5FBFF',
        fontSize: 24,
        lineHeight: 29,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    subheadText: {
        color: '#D6C7EC',
        fontSize: 13,
        lineHeight: 20,
    },
    scoreSection: {
        alignItems: 'center',
        gap: 10,
    },
    scoreCircle: {
        width: 108,
        height: 108,
        borderRadius: 54,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scoreNumber: {
        fontSize: 38,
        fontWeight: '900',
    },
    scoreLabel: {
        color: '#C79DFF',
        fontSize: 10,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    statsRow: {
        flexDirection: 'row',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 16,
        paddingVertical: 12,
    },
    statBox: {
        flex: 1,
        alignItems: 'center',
        gap: 2,
    },
    statValue: {
        color: '#F5FBFF',
        fontSize: 18,
        fontWeight: '800',
    },
    statLabel: {
        color: '#C79DFF',
        fontSize: 10,
        fontWeight: '600',
    },
    statDivider: {
        width: 1,
        backgroundColor: 'rgba(201, 143, 255, 0.18)',
    },
    chartWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 4,
    },
    metricTiles: {
        flexDirection: 'row',
        gap: 10,
    },
    metricTile: {
        flex: 1,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.14)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        paddingVertical: 14,
        alignItems: 'center',
        gap: 4,
    },
    metricTileValue: {
        color: '#F5FBFF',
        fontSize: 22,
        fontWeight: '800',
    },
    metricTileLabel: {
        color: '#C1AADF',
        fontSize: 11,
        fontWeight: '600',
    },
    quoteCard: {
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(201, 143, 255, 0.14)',
        backgroundColor: 'rgba(255,255,255,0.05)',
        padding: 16,
        gap: 6,
    },
    quoteCardLabel: {
        color: '#C79DFF',
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1.2,
        textTransform: 'uppercase',
    },
    quoteCardText: {
        color: '#F5FBFF',
        fontSize: 18,
        fontWeight: '800',
        lineHeight: 22,
    },
    quoteCardFoot: {
        color: '#D6C7EC',
        fontSize: 12,
        lineHeight: 18,
    },
    radarSection: {
        gap: 12,
    },
    radarRow: {
        gap: 8,
    },
    radarLabelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    radarLabel: {
        color: '#F5FBFF',
        fontSize: 13,
        fontWeight: '700',
        flex: 1,
    },
    radarPercent: {
        color: '#FF9B85',
        fontSize: 12,
        fontWeight: '800',
    },
    radarTrack: {
        height: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.06)',
        overflow: 'hidden',
    },
    radarFill: {
        height: '100%',
        borderRadius: 999,
        backgroundColor: '#FF9B85',
    },
    radarMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 4,
    },
    metaPill: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(201, 143, 255, 0.12)',
    },
    metaPillText: {
        color: '#E4D0FF',
        fontSize: 11,
        fontWeight: '700',
    },
    replySection: {
        gap: 14,
    },
    replyRow: {
        gap: 8,
    },
    replyLabelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    replyLabel: {
        color: '#F5FBFF',
        fontSize: 13,
        fontWeight: '700',
    },
    replyPercent: {
        fontSize: 12,
        fontWeight: '800',
    },
    replyTrack: {
        height: 9,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.06)',
        overflow: 'hidden',
    },
    replyFill: {
        height: '100%',
        borderRadius: 999,
    },
    watermark: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(232, 217, 168, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(232, 217, 168, 0.15)',
    },
    watermarkText: {
        color: '#E8D9A8',
        fontSize: 11,
        fontWeight: '700',
    },
    footer: {
        alignItems: 'center',
    },
    footerText: {
        color: '#C1AADF',
        fontSize: 11,
        fontWeight: '600',
    },
    shareButton: {
        width: CARD_W,
        height: 52,
        borderRadius: 24,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    shareText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '800',
        letterSpacing: 0.2,
    },
});
