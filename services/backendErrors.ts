export class BackendServiceError extends Error {
    status: number;
    code: string;
    category: string;

    constructor(params: { message: string; status: number; code?: string; category?: string }) {
        super(params.message);
        this.name = 'BackendServiceError';
        this.status = params.status;
        this.code = params.code ?? 'unknown_error';
        this.category = params.category ?? 'request_failed';
    }
}

const cleanText = (raw: string): string =>
    raw
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

export const buildBackendServiceError = (
    status: number,
    raw: string,
    errorPrefix: string
): BackendServiceError => {
    const trimmed = raw.trim();
    if (!trimmed) {
        return new BackendServiceError({
            message: `${errorPrefix} servisi hata verdi (${status}).`,
            status,
        });
    }

    try {
        const parsed = JSON.parse(trimmed);
        const category = typeof parsed?.error === 'string' ? parsed.error : 'request_failed';
        const code = typeof parsed?.code === 'string' ? parsed.code : category;
        const message = typeof parsed?.message === 'string'
            ? parsed.message
            : typeof parsed?.error === 'string'
                ? parsed.error
                : cleanText(trimmed);

        return new BackendServiceError({
            message: `${errorPrefix} servisi hata verdi (${status}): ${message}`,
            status,
            code,
            category,
        });
    } catch {
        return new BackendServiceError({
            message: `${errorPrefix} servisi hata verdi (${status}): ${cleanText(trimmed)}`,
            status,
        });
    }
};

export const isPremiumGateError = (error: unknown): error is BackendServiceError => {
    if (!(error instanceof BackendServiceError)) return false;
    return error.category === 'premium_required';
};
