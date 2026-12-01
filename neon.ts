import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Admin auth is app-owned (ADMIN_PASSWORD + signed cookie), not Neon Auth.
  auth: false,
  buckets: {
    // Public media URLs for project covers / about portraits (authenticated writes).
    "portfolio-media": { access: "public_read" },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
