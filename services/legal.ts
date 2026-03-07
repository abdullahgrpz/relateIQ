import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import {
    getLegalLink as getConfigLegalLink,
    hasLegalLink as hasConfigLegalLink,
    type LegalLinkKind,
} from '@/services/appConfig';

export { type LegalLinkKind } from '@/services/appConfig';

export const getLegalLink = (kind: LegalLinkKind): string | null => getConfigLegalLink(kind);

export const hasLegalLink = (kind: LegalLinkKind): boolean => hasConfigLegalLink(kind);

export const openLegalLink = async (kind: LegalLinkKind): Promise<boolean> => {
    const url = getLegalLink(kind);
    if (!url) return false;

    try {
        const result = await WebBrowser.openBrowserAsync(url);
        if (result.type === 'opened' || result.type === 'locked') {
            return true;
        }
    } catch {
        // Fall back to native linking below.
    }

    try {
        const supported = await Linking.canOpenURL(url);
        if (!supported) return false;
        await Linking.openURL(url);
        return true;
    } catch {
        return false;
    }
};
