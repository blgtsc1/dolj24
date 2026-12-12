export interface PendingTokenEntry {
  subscriberId: string;
  email: string;
  status: 'pending' | 'confirmed' | 'unsubscribed';
  createdAt: number;
}

const globalTokens = globalThis as unknown as {
  __doljSubTokens?: Map<string, PendingTokenEntry>;
};

export function getSubscriberTokenStore(): Map<string, PendingTokenEntry> {
  if (!globalTokens.__doljSubTokens) {
    globalTokens.__doljSubTokens = new Map<string, PendingTokenEntry>();
  }
  return globalTokens.__doljSubTokens;
}
