import { deleteDoc, doc } from 'firebase/firestore';

import { stopCloudSync } from '@/services/cloudSync';
import { getFirebaseRuntime } from '@/services/firebase';
import { getInstallationId } from '@/services/installations';
import { useRelateStore } from '@/store/useRelateStore';

export const buildLocalPrivacyExport = () => {
    const state = useRelateStore.getState();

    return {
        exportedAt: new Date().toISOString(),
        privacyModeEnabled: state.isPrivateMode,
        metadataSyncEnabled: state.isCloudSyncEnabled,
        summary: {
            analysisCount: state.analysisHistory.length,
            profileCount: state.profiles.length,
            hasCurrentReport: Boolean(state.currentReport),
        },
        profiles: state.profiles,
        analysisHistory: state.analysisHistory,
        currentReport: state.currentReport,
        quota: state.quota,
    };
};

export const clearCloudMetadata = async (): Promise<void> => {
    await useRelateStore.getState().setCloudSyncEnabled(false);
    stopCloudSync();

    const runtime = getFirebaseRuntime();
    const user = runtime?.auth.currentUser;

    if (!runtime || !user) {
        return;
    }

    const installationId = await getInstallationId();
    const userRef = doc(runtime.db, 'users', user.uid);
    const deviceRef = doc(runtime.db, 'users', user.uid, 'devices', installationId);

    await Promise.all([
        deleteDoc(deviceRef),
        deleteDoc(userRef),
    ]);
};
