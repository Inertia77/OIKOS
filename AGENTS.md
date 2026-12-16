# OIKOS — public repository security contract

This repository is public. Treat all files, Git history, pull requests, issues, Actions logs, artifacts, and deployed browser assets as public information.

## Mandatory boundaries
- Source, schemas, migrations, generic business logic, and fabricated fixtures are allowed. Never commit actual transactions, balances, accounts, statements, personal identifiers, household records, medical records, private URLs, screenshots, production exports, backups, or secrets.
- Keep personal business data behind server-side authorization in Supabase; retain private original documents in restricted storage. Never use the public repo as a data store. Do not change or migrate the external household ledger without explicit authorization.
- Never put privileged API keys, database credentials, access tokens, encryption keys or decrypted secrets in client bundles. A Supabase publishable key is not authorization; enforce backend access control and test it.
- Do not copy live database rows, real chat content, private file paths or private links into fixtures, debugging output, commit messages or public issue/PR descriptions. Use synthetic examples.
- Before creating a remote commit (including via an AI connector), inspect every proposed file/diff for sensitive information. A remote CI failure happens after exposure and is not a substitute for pre-push review.
- Run `node scripts/privacy-check.mjs --staged` before a local commit, and `node scripts/privacy-check.mjs --all` before publishing. For API-based commits, inspect the exact outgoing content separately. The scanner is heuristic; review binary files, generated files, dependencies, all release assets and the final site output manually. Never bypass a finding merely to pass CI.
- Do not upload production data into a public staging branch, test artifact, or temporary repository. Use a local or explicitly authorized private workspace instead.
- If a secret is exposed: revoke/rotate it, assess access, and address history, forks and caches. Do not merely delete the latest file. Preserve incident details privately.
- Changes to repository visibility, history, credentials, deployment targets or production data require explicit authorization and rollback planning.

## Scope
OIKOS is the personal economic development application within INERTIA. Its backend is separate from its public engineering source. No real money movement, autonomous investment execution, or unauthorized access is implemented here.
