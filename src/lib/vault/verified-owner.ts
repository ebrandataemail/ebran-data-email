/** Require the live Auth identity to match the already validated token subject. */
export async function verifiedVaultOwner(
  claimedUserId: string,
  getUser: () => Promise<{ id: string } | null>,
): Promise<string | null> {
  if (!claimedUserId) return null;
  const user = await getUser();
  return user?.id === claimedUserId ? user.id : null;
}
