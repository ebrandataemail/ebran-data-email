export type LogoutResult = { localCleared: boolean; remoteConfirmed: boolean };

/**
 * Supabase local sign-out can report a network error after removing the local
 * session. Check the actual local session rather than assuming either outcome.
 */
export async function finishLocalLogout(
  revoke: () => Promise<{ error: unknown }>,
  read: () => Promise<{ sessionPresent: boolean; error: unknown }>,
): Promise<LogoutResult> {
  let remoteConfirmed = false;
  try {
    remoteConfirmed = !(await revoke()).error;
  } catch {
    // A failed network request does not establish whether local storage cleared.
  }

  try {
    const result = await read();
    return { localCleared: !result.error && !result.sessionPresent, remoteConfirmed };
  } catch {
    return { localCleared: false, remoteConfirmed };
  }
}
