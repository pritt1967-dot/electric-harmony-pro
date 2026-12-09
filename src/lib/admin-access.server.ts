type RoleReader = (userId: string) => PromiseLike<{ data: unknown; error: unknown }>;

/** Existing roles only: an empty role table must never grant privileges. */
export async function existingAdminAccess(readRole: RoleReader, userId: string) {
  const { data, error } = await readRole(userId);
  const granted = !error && data === true;
  return { granted, reason: granted ? "ok" : "exists" };
}