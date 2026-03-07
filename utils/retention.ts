import type { AnalysisReport } from '@/store/useRelateStore';

export type CheckInMood = 'steady' | 'hopeful' | 'uncertain' | 'overwhelmed';
export type WeeklyTrend = 'up' | 'down' | 'stable';

export interface DailyCheckInEntry {
    id: string;
    date: string;
    mood: CheckInMood;
    note?: string;
    createdAt: string;
}

export interface StreakState {
    current: number;
    best: number;
    lastCheckInDate: string | null;
}

export interface WeeklyDigest {
    startDate: string;
    endDate: string;
    checkInCount: number;
    analysisCount: number;
    avgRisk: number | null;
    riskTrend: WeeklyTrend;
    topSignal: string | null;
    dominantMood: CheckInMood | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const sortDatesAsc = (dates: string[]): string[] =>
    [...new Set(dates)]
        .map((date) => new Date(date))
        .filter((date) => !Number.isNaN(date.getTime()))
        .sort((left, right) => left.getTime() - right.getTime())
        .map((date) => date.toISOString().slice(0, 10));

export const getTodayKey = (): string => new Date().toISOString().slice(0, 10);

export const calculateStreakState = (entries: DailyCheckInEntry[]): StreakState => {
    const uniqueDates = sortDatesAsc(entries.map((entry) => entry.date));

    if (uniqueDates.length === 0) {
        return { current: 0, best: 0, lastCheckInDate: null };
    }

    let best = 1;
    let running = 1;

    for (let index = 1; index < uniqueDates.length; index += 1) {
        const previous = new Date(uniqueDates[index - 1]).getTime();
        const current = new Date(uniqueDates[index]).getTime();

        if (current - previous === DAY_MS) {
            running += 1;
            best = Math.max(best, running);
        } else {
            running = 1;
        }
    }

    let current = 0;
    let cursor = new Date(getTodayKey()).getTime();

    for (let index = uniqueDates.length - 1; index >= 0; index -= 1) {
        const entryTime = new Date(uniqueDates[index]).getTime();
        if (cursor - entryTime === 0) {
            current += 1;
            cursor -= DAY_MS;
            continue;
        }

        if (current === 0 && cursor - entryTime === DAY_MS) {
            current += 1;
            cursor = entryTime - DAY_MS;
            continue;
        }

        if (current > 0) break;
    }

    return {
        current,
        best,
        lastCheckInDate: uniqueDates[uniqueDates.length - 1] ?? null,
    };
};

export const buildWeeklyDigest = (
    entries: DailyCheckInEntry[],
    reports: AnalysisReport[]
): WeeklyDigest => {
    const endDate = getTodayKey();
    const startTime = new Date(endDate).getTime() - DAY_MS * 6;
    const startDate = new Date(startTime).toISOString().slice(0, 10);

    const windowEntries = entries.filter((entry) => entry.date >= startDate && entry.date <= endDate);
    const windowReports = reports.filter((report) => report.createdAt.slice(0, 10) >= startDate);

    const avgRisk = windowReports.length > 0
        ? Math.round(windowReports.reduce((sum, report) => sum + report.riskScore, 0) / windowReports.length)
        : null;

    const firstRisk = windowReports[windowReports.length - 1]?.riskScore ?? null;
    const lastRisk = windowReports[0]?.riskScore ?? null;
    const riskTrend: WeeklyTrend =
        firstRisk == null || lastRisk == null
            ? 'stable'
            : lastRisk - firstRisk >= 8
                ? 'up'
                : lastRisk - firstRisk <= -8
                    ? 'down'
                    : 'stable';

    const signalCounts = new Map<string, number>();
    windowReports.forEach((report) => {
        report.manipulationFlags.forEach((flag) => {
            signalCounts.set(flag.label, (signalCounts.get(flag.label) ?? 0) + 1);
        });
    });

    let topSignal: string | null = null;
    let topSignalCount = 0;
    signalCounts.forEach((count, label) => {
        if (count > topSignalCount) {
            topSignal = label;
            topSignalCount = count;
        }
    });

    const moodCounts = new Map<CheckInMood, number>();
    windowEntries.forEach((entry) => {
        moodCounts.set(entry.mood, (moodCounts.get(entry.mood) ?? 0) + 1);
    });

    let dominantMood: CheckInMood | null = null;
    let dominantMoodCount = 0;
    moodCounts.forEach((count, mood) => {
        if (count > dominantMoodCount) {
            dominantMood = mood;
            dominantMoodCount = count;
        }
    });

    return {
        startDate,
        endDate,
        checkInCount: windowEntries.length,
        analysisCount: windowReports.length,
        avgRisk,
        riskTrend,
        topSignal,
        dominantMood,
    };
};
