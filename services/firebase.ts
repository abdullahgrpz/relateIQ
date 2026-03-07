import AsyncStorage from '@react-native-async-storage/async-storage';
import { initializeApp, type FirebaseApp, getApps } from 'firebase/app';
import {
    getAuth,
    initializeAuth,
    onAuthStateChanged,
    signInAnonymously,
    type Auth,
    type User,
} from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { getPublicEnv } from '@/utils/env';

type FirebaseConfig = {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId?: string;
};

type FirebaseRuntime = {
    app: FirebaseApp;
    auth: Auth;
    db: Firestore;
};

type ReactNativeStorageAdapter = {
    setItem(key: string, value: string): Promise<unknown>;
    getItem(key: string): Promise<string | null>;
    removeItem(key: string): Promise<unknown>;
};

type AuthDependencies = NonNullable<Parameters<typeof initializeAuth>[1]>;
type ReactNativePersistenceFactory = (
    storage: ReactNativeStorageAdapter
) => NonNullable<AuthDependencies['persistence']>;

// Resolve through the package entry so Metro can use the react-native export condition without deep imports.
const { getReactNativePersistence } = require('@firebase/auth') as {
    getReactNativePersistence: ReactNativePersistenceFactory;
};

const REQUIRED_FIREBASE_ENV_KEYS = [
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
    'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
    'EXPO_PUBLIC_FIREBASE_APP_ID',
] as const;

let cachedRuntime: FirebaseRuntime | null = null;
let authBootstrapPromise: Promise<User | null> | null = null;

const getFirebaseConfig = (): FirebaseConfig | null => {
    const apiKey = getPublicEnv('EXPO_PUBLIC_FIREBASE_API_KEY');
    const authDomain = getPublicEnv('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN');
    const projectId = getPublicEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID');
    const storageBucket = getPublicEnv('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET');
    const messagingSenderId = getPublicEnv('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID');
    const appId = getPublicEnv('EXPO_PUBLIC_FIREBASE_APP_ID');

    if (!apiKey || !authDomain || !projectId || !storageBucket || !messagingSenderId || !appId) {
        return null;
    }

    return {
        apiKey,
        authDomain,
        projectId,
        storageBucket,
        messagingSenderId,
        appId,
        measurementId: getPublicEnv('EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID') ?? undefined,
    };
};

const waitForInitialAuthUser = (auth: Auth): Promise<User | null> =>
    new Promise((resolve) => {
        const unsubscribe = onAuthStateChanged(
            auth,
            (user) => {
                unsubscribe();
                resolve(user);
            },
            () => {
                unsubscribe();
                resolve(auth.currentUser);
            }
        );
    });

const createAuth = (app: FirebaseApp): Auth => {
    if (Platform.OS === 'web') {
        return getAuth(app);
    }

    try {
        return initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
        });
    } catch {
        return getAuth(app);
    }
};

const createFirestore = (app: FirebaseApp): Firestore => {
    try {
        return initializeFirestore(app, {
            experimentalAutoDetectLongPolling: true,
        });
    } catch {
        return getFirestore(app);
    }
};

export const getMissingFirebaseEnvKeys = (): string[] =>
    REQUIRED_FIREBASE_ENV_KEYS.filter((key) => !getPublicEnv(key));

export const isFirebaseConfigured = (): boolean => getMissingFirebaseEnvKeys().length === 0;

export const getFirebaseRuntime = (): FirebaseRuntime | null => {
    if (cachedRuntime) return cachedRuntime;

    const config = getFirebaseConfig();
    if (!config) return null;

    const app = getApps()[0] ?? initializeApp(config);
    cachedRuntime = {
        app,
        auth: createAuth(app),
        db: createFirestore(app),
    };
    return cachedRuntime;
};

export const ensureAnonymousFirebaseUser = async (): Promise<User | null> => {
    const runtime = getFirebaseRuntime();
    if (!runtime) return null;
    if (runtime.auth.currentUser) return runtime.auth.currentUser;
    if (authBootstrapPromise) return authBootstrapPromise;

    authBootstrapPromise = (async () => {
        const restoredUser = await waitForInitialAuthUser(runtime.auth);
        if (restoredUser) return restoredUser;

        try {
            const credentials = await signInAnonymously(runtime.auth);
            return credentials.user;
        } catch (error: any) {
            console.warn(
                '[RelateIQ] Firebase anonymous auth unavailable:',
                error?.message ?? 'Unknown auth error'
            );
            return null;
        }
    })().finally(() => {
        authBootstrapPromise = null;
    });

    return authBootstrapPromise;
};
