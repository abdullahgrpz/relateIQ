import AsyncStorage from '@react-native-async-storage/async-storage';

const memoryStorage: Record<string, string> = {};

const readNative = async (key: string): Promise<string | null> => {
    try {
        return await AsyncStorage.getItem(key);
    } catch {
        return null;
    }
};

const writeNative = async (key: string, value: string): Promise<boolean> => {
    try {
        await AsyncStorage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
};

const removeNative = async (key: string): Promise<boolean> => {
    try {
        await AsyncStorage.removeItem(key);
        return true;
    } catch {
        return false;
    }
};

export const AppStorage = {
    getItem: async (key: string): Promise<string | null> => {
        const nativeValue = await readNative(key);
        if (nativeValue != null) {
            memoryStorage[key] = nativeValue;
            return nativeValue;
        }
        return memoryStorage[key] ?? null;
    },
    setItem: async (key: string, value: string): Promise<void> => {
        memoryStorage[key] = value;
        const didWrite = await writeNative(key, value);
        if (!didWrite) {
            throw new Error(`Native storage write failed for ${key}`);
        }
    },
    removeItem: async (key: string): Promise<void> => {
        delete memoryStorage[key];
        const didRemove = await removeNative(key);
        if (!didRemove) {
            throw new Error(`Native storage remove failed for ${key}`);
        }
    },
};
