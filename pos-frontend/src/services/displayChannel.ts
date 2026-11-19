export interface DisplayPayload {
  type: 'CART_UPDATE' | 'ORDER_PAID' | 'IDLE';
  items?: {
    id: string;
    name: string;
    variantName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    modifiers: string[];
  }[];
  subtotal?: number;
  discount?: number;
  total?: number;
  tokenNumber?: number;
  changeDue?: number;
}

const CHANNEL_NAME = 'fizz_brew_display_channel';

class DisplaySyncService {
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
    }
  }

  send(payload: DisplayPayload) {
    if (this.channel) {
      this.channel.postMessage(payload);
    }
  }

  subscribe(callback: (payload: DisplayPayload) => void): () => void {
    if (!this.channel) return () => {};

    const handler = (event: MessageEvent<DisplayPayload>) => {
      callback(event.data);
    };

    this.channel.addEventListener('message', handler);
    return () => {
      this.channel?.removeEventListener('message', handler);
    };
  }
}

export const displaySync = new DisplaySyncService();

