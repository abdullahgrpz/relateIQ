import type { AnalysisReport } from '@/store/useRelateStore';

export type MemoryTrendDirection = 'up' | 'down' | 'stable';
export type PatternCategory = 'flag' | 'reason' | 'trigger';

export interface RiskDelta {
    delta: number;
    direction: MemoryTrendDirection;
    summary: string;
}

export interface PatternTrend {
    id: string;
    category: PatternCategory;
    label: string;
    count: number;
    detail: string;
}

export interface RelationshipMemorySnapshot {
    totalReports: number;
    recentReports: AnalysisReport[];
    averageRisk: number | null;
    latestRisk: number | null;
    highestRisk: number | null;
    riskDelta: RiskDelta | null;
    risingRisk: boolean;
    topPatterns: PatternTrend[];
    topReason: string | null;
    mostRecentAt: string | null;
}

const summarizeDelta = (delta: number): RiskDelta => {
    if (delta >= 8) {
        return {
            delta,
            direction: 'up',
            summary: `Risk son analizde ${delta} puan artti.`,
        };
    }

    if (delta <= -8) {
        return {
            delta,
            direction: 'down',
            summary: `Risk son analizde ${Math.abs(delta)} puan geriledi.`,
        };
    }

    return {
        delta,
        direction: 'stable',
        summary: 'Risk seviyesi son analizlerde genel olarak sabit.',
    };
};

const toTopPatterns = (reports: AnalysisReport[]): PatternTrend[] => {
    const bucket = new Map<string, PatternTrend>();

    reports.forEach((report) => {
        report.manipulationFlags.forEach((flag) => {
            const key = `flag:${flag.label}`;
            const current = bucket.get(key);
            bucket.set(key, {
                id: key,
                category: 'flag',
                label: flag.label,
                count: (current?.count ?? 0) + 1,
                detail: flag.description || flag.evidence || 'Tekrarlayan risk sinyali.',
            });
        });

        if (report.disputeReason) {
            const key = `reason:${report.disputeReason}`;
            const current = bucket.get(key);
            bucket.set(key, {
                id: key,
                category: 'reason',
                label: report.disputeReason,
                count: (current?.count ?? 0) + 1,
                detail: 'Bu baslik birden fazla analizde tekrar ediyor.',
            });
        }

        report.triggerPoints.slice(0, 2).forEach((point) => {
            const snippet = point.split('—')[0]?.trim() || point.trim();
            if (!snippet) return;
            const key = `trigger:${snippet}`;
            const current = bucket.get(key);
            bucket.set(key, {
                id: key,
                category: 'trigger',
                label: snippet,
                count: (current?.count ?? 0) + 1,
                detail: 'Benzer bir tetikleyici tekrar ortaya cikiyor.',
            });
        });
    });

    return [...bucket.values()]
        .sort((left, right) => right.count - left.count)
        .slice(0, 6);
};

export const buildRelationshipMemorySnapshot = (reports: AnalysisReport[]): RelationshipMemorySnapshot => {
    const recentReports = [...reports]
        .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
        .slice(0, 5);

    if (recentReports.length === 0) {
        return {
            totalReports: 0,
            recentReports: [],
            averageRisk: null,
            latestRisk: null,
            highestRisk: null,
            riskDelta: null,
            risingRisk: false,
            topPatterns: [],
            topReason: null,
            mostRecentAt: null,
        };
    }

    const averageRisk = Math.round(recentReports.reduce((sum, report) => sum + report.riskScore, 0) / recentReports.length);
    const latestRisk = recentReports[0].riskScore;
    const highestRisk = Math.max(...recentReports.map((report) => report.riskScore));
    const previousRisk = recentReports[1]?.riskScore ?? null;
    const riskDelta = previousRisk == null ? null : summarizeDelta(latestRisk - previousRisk);
    const ascendingWindow = recentReports
        .slice(0, 3)
        .map((report) => report.riskScore)
        .reverse();
    const risingRisk =
        ascendingWindow.length === 3 &&
        ascendingWindow[0] < ascendingWindow[1] &&
        ascendingWindow[1] < ascendingWindow[2];

    const topPatterns = toTopPatterns(recentReports);
    const topReason = topPatterns.find((pattern) => pattern.category === 'reason')?.label ?? recentReports[0].disputeReason;

    return {
        totalReports: reports.length,
        recentReports,
        averageRisk,
        latestRisk,
        highestRisk,
        riskDelta,
        risingRisk,
        topPatterns,
        topReason,
        mostRecentAt: recentReports[0].createdAt,
    };
};
