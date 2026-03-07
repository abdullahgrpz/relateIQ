import type { AnalysisReport } from '@/store/useRelateStore';

export type SafetySeverity = 'elevated' | 'high';

export interface SafetyIntervention {
    severity: SafetySeverity;
    title: string;
    summary: string;
    actions: string[];
}

const ABUSE_LIKE_FLAGS = new Set([
    'gaslighting',
    'guilt_tripping',
    'silent_treatment',
    'blame_shifting',
]);

export const deriveSafetyIntervention = (
    report: AnalysisReport | null | undefined
): SafetyIntervention | null => {
    if (!report) return null;

    const abuseLikeFlags = report.manipulationFlags.filter((flag) => ABUSE_LIKE_FLAGS.has(flag.type));
    const maxSeverity = Math.max(0, ...report.manipulationFlags.map((flag) => flag.severity));

    if (report.riskScore >= 82 || abuseLikeFlags.length >= 2 || maxSeverity >= 5) {
        return {
            severity: 'high',
            title: 'Yuksek riskli iletisim sinyali',
            summary: 'Bu rapor, cevap yazmadan once guvenligi ve duygusal stabiliteyi one alman gerektigini gosteriyor.',
            actions: [
                'Hemen cevap vermek zorunda degilsin. Once bir ara ver.',
                'Guvendigin bir arkadasinla veya aile uyesiyle durumu paylas.',
                'Baskici ya da korkutucu hissediyorsan yuz yuze bulusma veya anlik cevap baskisindan cik.',
            ],
        };
    }

    if (report.riskScore >= 70 || abuseLikeFlags.length >= 1 || maxSeverity >= 4) {
        return {
            severity: 'elevated',
            title: 'Guvenli adimlarla ilerle',
            summary: 'Bu konusmada duygusal baski artmis olabilir. Once temponu dusurmek daha saglikli olur.',
            actions: [
                'Kisa bir mola ver ve cevabi daha sonra gonder.',
                'Mesaji gondermeden once bir kez yuksek sesle oku.',
                'Gerekirse durumu not alip bir sonraki konusmada sinirlarini daha net kur.',
            ],
        };
    }

    return null;
};
