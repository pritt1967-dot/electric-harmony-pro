import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Compatibility endpoint: verifies an existing admin role without assigning it.
 * An empty role table denies access; provisioning is never a public action.
 */
export const claimAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { existingAdminAccess } = await import("./admin-access.server");
    return existingAdminAccess(
      (userId) => context.supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
      context.userId,
    );
  });
