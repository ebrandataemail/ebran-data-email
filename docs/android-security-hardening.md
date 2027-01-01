# Android Security Hardening (Tahap 2A)

This change does not create accounts, change database schemas, rotate encryption keys, or delete user data.

## Boundaries
- The Android main Activity receives `FLAG_SECURE` at native prebuild time. Android blocks ordinary screenshots, screen recording/casting, and task-switcher captures on supported devices. This does not prevent external cameras, compromised devices, or clipboard copies. The current installed app is not updated until a new native build is installed.
- Vault list/detail use a foreground and focused screen lease associated with the current signed-in owner and account. Screen blur, background, Android window blur, route or account change invalidate the lease and discard late responses. Authentication event ordering prevents an initial session read from overwriting a newer auth event.
- Passwords stay visible for at most 20 seconds in an active screen, with a hard timeout/countdown. Manual concealment invalidates any in-flight reveal. Copy is explicit and guarded; no promise of OS clipboard deletion is made.
- Logout requests local Supabase sign-out (other devices/web sessions remain intact). The UI checks local session removal and distinguishes remote confirmation failure.
- Mobile Vault list, detail and reveal require live Auth `getUser()` matching the validated JWT subject. Reveal additionally filters the data query by verified owner ID, with existing RLS as defense in depth. No schema changes. This is stronger than claims alone; server-side session checks are limited to the available Auth API, not direct checks of `auth.sessions`.
- Native screenshots protection applies to the whole main Activity (including sign-in/settings). Create listing screenshots only in a separate test environment with synthetic records; never disable security in production.

## Verification

Dedicated GitHub workflow checks focused regressions, live-auth guard logic with synthetic identities, native plugin injection, frozen Expo dependency install, TypeScript checks and Android prebuild. The workflow does not sign or publish an AAB.

Before release, test on an actual Android device with two synthetic user accounts:
1. Verify correct login/list/search/detail and no data crossing accounts.
2. Tap Reveal, leave screen or send app to background before a deliberately delayed server response; return and confirm no password is shown.
3. Reveal, wait 20 seconds; also press Hide now, open notification shade, navigate back and confirm both secrets are hidden.
4. Try screenshot, screen recording and Recents on new native build.
5. Test logout offline and online, including remote failure; confirm local behavior, then verify normal sign-in.
6. Verify expired/revoked session gets refusal from protected mobile routes and no cross-owner reveal. Use synthetic records only; don't expose production credentials.
