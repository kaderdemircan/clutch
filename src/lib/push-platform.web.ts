export const supportsPush = false;
export function setPushAccount(_userId?: string) {}
export async function unlinkPushDevice(_signingOut = false) {}
export async function syncPushDevice(_userId: string, _ask = false) { return false; }
export function listenForPushToken(_userId: string, _onSync: (result: Promise<boolean>) => void) {
  return { remove() {} };
}
export function listenForPush(_received: () => void, _tapped: (noticeId: unknown) => void) {
  return () => {};
}
