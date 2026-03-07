export type GuidedMessageType = 'chat' | 'mail' | 'call';
export type PlanProgressState = 'pending' | 'active' | 'completed';

export interface GuidedRepairSourceStep {
    day: number;
    title: string;
    description: string;
    hasMessage: boolean;
    messageType?: GuidedMessageType;
}

export interface GuidedRepairStep extends GuidedRepairSourceStep {
    status: PlanProgressState;
    completedAt?: string | null;
}

export interface GuidedRepairSession {
    reportId: string;
    createdAt: string;
    updatedAt: string;
    paused: boolean;
    remindersEnabled: boolean;
    steps: GuidedRepairStep[];
}

const normalizeSteps = (
    steps: GuidedRepairStep[],
    paused: boolean
): GuidedRepairStep[] => {
    let hasActiveStep = false;

    return steps
        .slice()
        .sort((left, right) => left.day - right.day)
        .map((step) => {
            if (step.completedAt) {
                return { ...step, status: 'completed' };
            }

            if (!paused && !hasActiveStep) {
                hasActiveStep = true;
                return { ...step, status: 'active' };
            }

            return { ...step, status: 'pending' };
        });
};

export const buildGuidedRepairSession = (
    reportId: string,
    sourceSteps: GuidedRepairSourceStep[]
): GuidedRepairSession => {
    const now = new Date().toISOString();
    const steps = normalizeSteps(
        sourceSteps.map((step) => ({
            ...step,
            status: 'pending',
            completedAt: null,
        })),
        false
    );

    return {
        reportId,
        createdAt: now,
        updatedAt: now,
        paused: false,
        remindersEnabled: false,
        steps,
    };
};

export const toggleGuidedRepairStep = (
    session: GuidedRepairSession,
    day: number
): GuidedRepairSession => {
    const now = new Date().toISOString();
    const nextSteps = session.steps.map((step) =>
        step.day === day
            ? {
                ...step,
                completedAt: step.completedAt ? null : now,
            }
            : step
    );

    return {
        ...session,
        updatedAt: now,
        steps: normalizeSteps(nextSteps, session.paused),
    };
};

export const setGuidedRepairPaused = (
    session: GuidedRepairSession,
    paused: boolean
): GuidedRepairSession => ({
    ...session,
    paused,
    updatedAt: new Date().toISOString(),
    steps: normalizeSteps(session.steps, paused),
});

export const setGuidedRepairReminders = (
    session: GuidedRepairSession,
    remindersEnabled: boolean
): GuidedRepairSession => ({
    ...session,
    remindersEnabled,
    updatedAt: new Date().toISOString(),
});

export const getCurrentGuidedRepairStep = (
    session: GuidedRepairSession | null | undefined
): GuidedRepairStep | null => {
    if (!session) return null;
    return session.steps.find((step) => step.status === 'active') ?? null;
};

export const getCompletedGuidedRepairCount = (session: GuidedRepairSession | null | undefined): number => {
    if (!session) return 0;
    return session.steps.filter((step) => step.status === 'completed').length;
};

export const toNotificationSteps = (
    session: GuidedRepairSession
): GuidedRepairSourceStep[] =>
    session.steps
        .filter((step) => step.status !== 'completed')
        .map((step, index) => ({
            day: index + 1,
            title: step.title,
            description: step.description,
            hasMessage: step.hasMessage,
            messageType: step.messageType,
        }));
