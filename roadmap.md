# Roadmap

- [x] Fix all current preview typecheck/build errors and verify the build

- [ ] Set up Inbox AI analysis using the existing provider, durable results, safe retries, review and task creation; verify tests and database wiring

- [ ] Review and align mobile navigation, page headers, forms, and workspace layouts; verify phone/tablet widths without changing data access

- [x] Review password storage, owner access, and login-link handling; block unsafe links, mask inputs, expire reveals, disable reveal caching, redact database errors, and add regression tests

- [x] Login, AI features, saved AI chat
- [x] Email vault tables (email_accounts, lovable_projects) with encrypted passwords
- [x] CSV normalizer + tests
- [x] Server: import/sync, list, reveal password, add/edit, delete, AI vault audit
- [x] Accounts page (/accounts) + sidebar link with live count
- [x] Import the real "Data Email" sheet into the user's account
- [x] Remove all "Hermes" branding: rename app to "Ebran Aset Digital - Arsip Data Pribadi Aman", AI back on Lovable AI (no OpenAI key), rename chat table, rename vault key secret + re-encrypt, new logo, update copy/tests/docs
- [ ] Signed-in click-through in the browser — blocked: preview can't sign in to the user's own Supabase project automatically
- [ ] Verify the signed-in Expo Vault flow using the user's Supabase account; the preview cannot mint a session for this user-managed backend
