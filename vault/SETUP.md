# Neptune Vault setup (first deployment)

1. In the existing BUYNEPTUNE Supabase project (vdwgozdsywisxewkbsgz), open SQL Editor and run the entire file [supabase/neptune-vault.sql](../supabase/neptune-vault.sql) once.
2. In Supabase > Authentication > URL Configuration, add `https://buyneptune.com/vault/` to the allowed redirect URLs. Keep existing homepage, Trading Hub and Price Alerts URLs.
3. Open https://buyneptune.com/vault/ and sign in using the existing Discord login.
4. Enter currency balances, item holdings, purchase costs and savings goals. Verify by signing out and back in, and using a second account to confirm isolation.
5. The page captures at most one wealth snapshot per date when it is visited or saved; it does not monitor holdings continuously. The estimate uses `items.json` reference prices adjusted by the latest publicly available BPI, not verified trade values.

**Security:** All four Vault tables have RLS; access is restricted to the current `auth.uid()` for every operation. Do not expose Supabase service-role or secret keys in website code. Test row policies with two separate signed-in accounts before announcing production readiness.

**Limits:** Worlds are manually valued. The initial goal tracker uses manually entered savings (not debited from Vault balances). Existing browser-local inventory can be imported on demand; existing cloud holdings are not overwritten. No AI advisor has been activated in this foundation version. Portfolio snapshots record modeled estimates at visit time, not transaction ledger profits.

## Neptune Intelligence 2.0 (Activity / Plan / Advisor)

Run [supabase/neptune-intelligence.sql](../supabase/neptune-intelligence.sql) **once** in the same Supabase SQL Editor. It adds the private `vault_trades` table with owner-only RLS. It does not delete or rewrite existing portfolios, balances, goals, or alerts.

- Activity: the journal records historical buys/sells; it does **not** automatically change existing balances or holdings. Realized P/L is based on FIFO matched purchases and sales, excluding incomplete lots and trading costs.
- Compare: numbers are BPI-modeled item valuations and sampled unverified active listings. Counts are not proof of liquidity or completed sales.
- Plan: saved goals plus hypothetical weekly additions. No transactions are executed and no automatic BGL accumulation occurs.
- Advisor: deterministic, portfolio-aware rule-based assistant; this version makes **no external AI API calls** and generates no free-form LLM reasoning. Do not market it as a generative AI model. A true hosted model requires a secure server-side endpoint, authentication, spending limits, privacy disclosure, and funded API credentials.
- Verify with a Discord account: load the Overview, record a test buy and sell, inspect the FIFO summary, use two-item comparison, try a goal projection, and try an Advisor prompt. Refresh and verify persisted trade entries. Test with a second account for RLS isolation.
