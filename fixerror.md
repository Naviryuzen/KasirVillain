Fixing Your Next.js Build: ESLint/TypeScript Errors

What’s breaking your build:
Next.js is failing during the linting stage due to multiple ESLint/TypeScript rule violations (notably @typescript-eslint/no-explicit-any, prefer-const, and react/no-unescaped-entities). This commonly shows up in CI (e.g., Vercel) logs.

Below are two solution paths—pick the one that fits your priorities.

==================================================
1) Quick Unblock (get the deploy working first)
==================================================
If the priority is to pass the build immediately, configure Next.js to NOT block the build because of lint errors:

next.config.ts
--------------------------------------------------
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // Only enable the line below if you really need it.
  // typescript: { ignoreBuildErrors: true },
};

export default nextConfig;

Alternatively, if you want to keep linting but downgrade the errors to warnings (so the build doesn’t fail), tune ESLint rules:

.eslintrc.{js,cjs,json} (example)
--------------------------------------------------
module.exports = {
  // your extends/presets here...
  rules: {
    "@typescript-eslint/no-explicit-any": "warn",
    "prefer-const": "warn",
    "react/no-unescaped-entities": "off" // often noisy for static text
  },
  overrides: [
    {
      files: ["src/app/api/**/*.ts", "src/lib/**/*.ts", "src/**/*.tsx"],
      rules: {
        "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" }]
      }
    }
  ]
};

Note: This is a workaround. It’s great to unblock deployment, but you should still fix types/rules for long-term quality.

==================================================
2) Fix It Properly (recommended)
==================================================

A) Replace any with precise types (or use unknown + narrowing)

API Route (src/app/api/**/route.ts)
--------------------------------------------------
import { NextRequest, NextResponse } from "next/server";

type PinRole = "owner" | "admin" | "kasir";
interface PinPayload { pin: string; role: PinRole; userId: string; }

export async function POST(req: NextRequest) {
  const body = (await req.json()) as PinPayload; // explicit type instead of any
  // ... logic
  return NextResponse.json({ ok: true });
}

Supabase
--------------------------------------------------
- Use official types like PostgrestError and generate a typed Database (types.ts).

import { createClient, PostgrestError } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!
);

type QResult<T> = { data: T | null; error: PostgrestError | null };

React event/handler typing
--------------------------------------------------
function onChange(e: React.ChangeEvent<HTMLInputElement>) { /* ... */ }

Utility that used to be any
--------------------------------------------------
- Free-form objects: Record<string, unknown>
- Free-form arrays: unknown[] (then narrow with type guards)
- Free-form JSON responses: unknown → parse & validate (e.g., Zod) before use

B) Fix prefer-const
--------------------------------------------------
Use const if a variable is never reassigned:
// ❌ let existingPin = ...
// ✅
const existingPin = ...

C) Clean up no-unused-vars
--------------------------------------------------
- Remove truly unused variables, or
- Rename to _var so the rule ignores them (see overrides in .eslintrc above).

D) Address react/no-unescaped-entities
--------------------------------------------------
In JSX, escape quotes or disable the rule:
// ❌ <p>Don't forget "quotes"</p>
// ✅ <p>Don&apos;t forget &quot;quotes&quot;</p>

(We also turned this rule off in the quick-unblock path.)

E) React hooks dependency warnings
--------------------------------------------------
Add the missing dependency or wrap functions with useCallback:

const loadSettings = useCallback(async () => { /* ... */ }, []);
useEffect(() => { loadSettings(); }, [loadSettings]);

==================================================
3) Auto-fix as much as possible
==================================================
Run locally:
pnpm prettier --write .
pnpm eslint "src/**/*.{ts,tsx}" --fix
# or npm/yarn equivalents for your project

==================================================
4) File-by-file triage (to go green fastest)
==================================================
Start with the files that will clear the most build errors quickly:

1. src/app/api/pins/route.ts — Define PinPayload and PinRole, use NextRequest/NextResponse, replace all any.
2. src/app/api/settings/route.ts and src/app/api/sync/route.ts — Same approach: strong request/response typing + Supabase result types.
3. Page components (kasir, laporan, produk, etc.) — Replace any in event handlers, remove unused imports, escape quotes in JSX.
4. src/lib/** (dexie, supabase, sync-wrapper) — Add generics and types to utilities and query results (avoid any at boundaries).

If you’d like, share one or two of the noisiest files (for example, src/app/api/pins/route.ts). I can rewrite the types precisely so your build is clean right away.
