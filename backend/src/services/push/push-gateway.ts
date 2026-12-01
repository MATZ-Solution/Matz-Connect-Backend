/** Where one phone's push messages go: the address its browser gave, and the keys that seal them. */
export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** What a phone shows. Nothing private goes in it: it may appear on a locked screen. */
export interface PushMessage {
  title: string;
  body: string;
  /** Where the app opens when the message is tapped. */
  url: string;
  /** A newer message with the same tag replaces the older one instead of piling up. */
  tag: string;
}

/**
 * Sends a message to a phone through the browser's push service (DEC-081). `gone` means the phone
 * no longer takes messages (the app was removed or the permission withdrawn), so it is forgotten.
 * Any other failure is thrown.
 */
export interface PushGateway {
  /** The public half of the server's key, which a browser subscribes with. */
  readonly publicKey: string;
  send(target: PushTarget, message: PushMessage): Promise<'sent' | 'gone'>;
}
