import * as SecureStore from 'expo-secure-store';

import type { AiSettings } from '@/ai/providers';
import { useStore } from './store';

const keyName = (provider: string) => `ai_key_${provider}`;

export async function saveApiKey(provider: string, key: string): Promise<void> {
  if (key) await SecureStore.setItemAsync(keyName(provider), key);
  else await SecureStore.deleteItemAsync(keyName(provider));
}

export async function loadApiKey(provider: string): Promise<string> {
  return (await SecureStore.getItemAsync(keyName(provider))) ?? '';
}

/** Current AI settings with the key, or null when AI is off. */
export async function currentAi(): Promise<AiSettings | null> {
  const { provider, model } = useStore.getState().ai;
  if (provider === 'none') return null;
  const apiKey = await loadApiKey(provider);
  return apiKey ? { provider, model, apiKey } : null;
}
