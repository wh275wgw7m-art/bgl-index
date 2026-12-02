# Neptune Vault setup (first deployment)

1. In the existing BUYNEPTUNE Supabase project (vdwgozdsywisxewkbsgz), open SQL Editor and run the entire file [supabase/neptune-vault.sql](../supabase/neptune-vault.sql) once.
2. In Supabase > Authentication > URL Configuration, add `https://buyneptune.com/vault/` to the allowed redirect URLs. Keep existing homepage, Trading Hub and Price Alerts URLs.
3. Open https://buyneptune.com/vault/ and sign in using the existing Discord login.
4. Enter currency balances, item holdings, purchase costs and savings goals. Verify by signing out and back in, and using a second account to confirm isolation.
5. The page captures at most one wealth snapshot per date when it is visited or saved; it does not monitor holdings continuously. The estimate uses `items.json` reference prices adjusted by the latest publicly available BPI, not verified trade values.

**Security:** All four Vault tables have RLS; access is restricted to the current `auth.uid()` for every operation. Do not expose Supabase service-role or secret keys in website code. Test row policies with two separate signed-in accounts before announcing production readiness.

**Limits:** Worlds are manually valued. The initial goal tracker uses manually entered savings (not debited from Vault balances). Existing browser-local inventory can be imported on demand; existing cloud holdings are not overwritten. No AI advisor has been activated in this foundation version. Portfolio snapshots record modeled estimates at visit time, not transaction ledger profits.
