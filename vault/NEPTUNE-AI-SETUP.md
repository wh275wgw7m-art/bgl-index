# Neptune AI Beta — activation checklist

**Status:** Site UI and Edge Function source are in GitHub; the function is not active until the project owner completes the steps below. Existing rule-based Advisor works independently.

## 1. Free Gemini API key (never paste it into ChatGPT or GitHub)
1. Open [Google AI Studio API Keys](https://aistudio.google.com/api-keys) and create an API key associated with a **Free tier** project.
2. Verify in the [official Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) that `gemini-2.5-flash-lite` is available free for that project and country. API allowances may vary. **Do not turn on billing** if you require a strict $0 project.
3. Know the privacy tradeoff: Google may use **free-tier** prompts and responses to improve products. The site requires each player to opt in before sending limited Vault context.

## 2. Database quota
Open [Supabase SQL Editor](https://supabase.com/dashboard/project/vdwgozdsywisxewkbsgz/sql) and run the full contents of [neptune-ai-quota.sql](../supabase/neptune-ai-quota.sql) **once**.

Creates `vault_ai_usage` and `vault_ai_global_usage`, restricted to the server. The `claim_vault_ai_quota` RPC is **only executable by service_role**. Per-user cap is **5 per UTC day**, with a conservative global cap of **120 requests/day**. Claims are atomic and may count failed provider attempts, intentionally to protect the free quota.

## 3. Store secret in Supabase (NEVER in the public website)
Supabase Dashboard → Project Settings → Edge Functions → Secrets (or Edge Functions → Secrets). Create:
- Name: `GEMINI_API_KEY`
- Value: the API key from Google AI Studio.

Do not expose `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in browser code or public GitHub files. The project should already provide `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as function environment variables; verify in the Supabase dashboard.

## 4. Deploy the Edge Function
The function source is [supabase/functions/neptune-ai/index.ts](../supabase/functions/neptune-ai/index.ts).

**Supabase Dashboard route:** Edge Functions → Deploy a new function → Create via Editor, name `neptune-ai`, paste the contents of `index.ts`, deploy. In function settings **disable legacy "Verify JWT" / gateway JWT verification** for this specific function because modern publishable-key JWT signing requires verification inside the function. The code itself **requires a valid bearer token** and verifies it with `supabase.auth.getUser(token)` before any private data is accessed. Never disable authentication checks in the code.

**Supabase CLI alternative:** with the CLI authenticated and linked to the correct project:

```bash
supabase functions deploy neptune-ai --project-ref vdwgozdsywisxewkbsgz --no-verify-jwt
```

The corresponding `supabase/config.toml` also sets `verify_jwt=false` for this function only.

## 5. Smoke test
1. Visit https://buyneptune.com/vault/ and sign in with Discord.
2. Confirm the **Use Gemini AI Beta** checkbox is unchecked. Ask a portfolio question; this must use the familiar rule-based response.
3. Read the disclosure, check the consent box and ask "Review my portfolio". The response should be labeled "Gemini AI Beta" and show the remaining free-message count.
4. Ask the next question based on its prior reply to verify limited conversation context.
5. Uncheck consent; new questions should use rule-based answers again.
6. Test with a second signed-in user: they should only see their own holdings, and unauthorized direct Edge Function calls should return 401/403.
7. Verify the daily limit after 5 attempted Gemini questions and confirm automatic rule-based fallback.

## Known limits and safety
- The free-tier model might not be available in all countries or projects; there is **no paid model fallback**. Check the API quota status in Google AI Studio before enabling the public beta.
- This code cannot buy/sell, place listings, send Discord messages, update private balances or edit goals.
- Only the question, last **6** chat turns, a summarized private Vault (limited holdings/goals/recent trades), and public reference prices are sent for a response **after consent**.
- Chats are kept in memory for the open browser session only; messages are **not persisted to Supabase**. Daily request counts are stored server-side. Provider data retention is governed by Google.
- Portfolio values remain estimates based on BUYNEPTUNE's BPI model, not verified game transactions.
- Use the Supabase Edge Function logs for runtime errors; do not log API keys, passwords or full private prompts.
