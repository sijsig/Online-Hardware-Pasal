# Supabase local development

`seed.sql` is the local demo-data seed configured in `supabase/config.toml`. It
creates six local test accounts and a small marketplace dataset with related
orders, delivery, payouts, loyalty, messages, and operational records. It is
idempotent and includes a row in every current public application table.

The seed is intended for a local Supabase database only. `supabase db push` does
not apply it. It contains synthetic auth users and fake bank, push-token, and
monitoring records; do not execute it against a hosted project.

Apply the seed only to a local database that already has the current schema:

```sh
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -v ON_ERROR_STOP=1 -f supabase/seed.sql
```

The active migration directory does not currently contain the foundational
marketplace schema, so a fresh local database cannot be built with
`supabase db reset` yet. Use the command above only when a local database with
the current schema is already available. Do not substitute a hosted connection
URL.

All six demo accounts use `DemoPass123!`. On the web login page, choose
**Sign in with password** and enter the listed email and password:

| Workspace | Email |
| --- | --- |
| Admin | `seed-admin@hardware.test` |
| Vendor owner | `seed-vendor@hardware.test` |
| Vendor staff | `seed-staff@hardware.test` |
| Rider | `seed-rider@hardware.test` |
| Customer | `seed-customer@hardware.test` |
| Referred customer | `seed-friend@hardware.test` |

The old `seed_test_data.sql` fixture targeted a previous database model and was
removed; `seed.sql` is the single maintained seed file.
