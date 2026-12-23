# CampusConnect backend integration

## Implemented in this milestone

CampusConnect now uses the starter's real Manus OAuth session and protected tRPC procedures instead of silently treating the local demo as an authenticated account. The public landing page has a real secure sign-in action. The existing visual experience remains available as a clearly labelled synthetic demo at `/?demo=1`; the demo never claims a real account, verification, or persisted conversation.

The managed MySQL schema now includes users, profiles, age checks, student verification, preferences (including persistent match/message notification switches), interests, user interests, private profile photos, likes/passes, matches, conversations, messages, blocks, reports, moderation actions, consent records, location checks, campus configuration, audit logs, and deletion requests. The additive migrations are `drizzle/0001_sweet_loa.sql` and `drizzle/0002_sturdy_warlock.sql`.

Protected API operations are available under the typed tRPC router:

| Procedure | Purpose |
| --- | --- |
| `account.snapshot` | Read the authenticated account, profile, preferences, and verification state |
| `account.saveProfile` | Create or update the authenticated profile and mark it pending review |
| `account.uploadProfilePhoto` | Validate a JPG, PNG, or WebP upload up to 5 MB and store it in private managed storage with pending moderation status |
| `account.photoUrl` | Return the authenticated user's latest non-rejected photo through a short-lived signed URL |
| `account.savePreferences` | Persist age, intent, discovery visibility, and match/message notification preferences |
| `account.consent` | Persist versioned required/optional consent records |
| `account.requestDeletion` | Create a deletion request and mark the account deleted |
| `account.requestDataExport` | Queue a private data-copy request in the audit trail |
| `location.checkEligibility` | Perform a transient foreground location radius check and persist only the outcome |
| `discovery.list` | Return only active, approved, adult-verified, preference-compatible, unblocked profiles after a current eligible location check |
| `discovery.action` | Persist an idempotent like/pass and create a canonical match only after reciprocal likes |
| `matches.list` | List the authenticated user's active matches with safe opposite-profile and conversation metadata |
| `matches.unmatch` | Authorize the participant, end the match, and close its conversation |
| `matches.block` / `safety.block` | Persist a block and close the corresponding active match |
| `conversations.messages` | Read messages only when the caller is a participant in the active match |
| `conversations.send` | Send a bounded message only inside an authorized conversation |
| `safety.report` | Persist a categorized private report and an audit event |
| `safety.blocked` / `safety.unblock` | Read and remove the authenticated user's own blocks |
| `admin.verificationQueue` | Read the verification queue only for application admins |
| `admin.overview` | Return live student, login, review, report and match counts for admins |
| `admin.students` | Search students by display name, login name, email or stable `CC-000001` support ID |
| `admin.reviewVerification` / `admin.reviewProfile` / `admin.reviewPhoto` | Apply role-scoped moderation decisions and write audit events |

## Authentication configuration

The project uses the platform-provided Manus OAuth session contract and keeps the required `webdev_app_session` cookie behavior. The project supports the platform's configured OAuth identity. It does not claim to provide email/password registration, password reset, or outbound email verification because the managed platform does not provide those primitives by default.

To add application-owned email/password accounts, configure Better Auth and an outbound email provider as a separate, explicitly approved authentication replacement. Never implement password hashing or reset tokens manually.

## Location implementation note

The managed database is MySQL-compatible, not PostgreSQL/PostGIS. The implementation therefore performs a server-side Haversine calculation against an admin-configured campus latitude/longitude and radius, persists only the eligibility result, and never stores raw coordinates. If a future deployment requires PostGIS specifically, it must move this capability to an external PostgreSQL service and migrate the location query contract.

The active managed configuration currently uses the authorized safe-default LPU main-campus anchor at latitude `31.2534000`, longitude `75.7051000`, with a conservative `3000` metre radius. This is a configuration default for MVP testing and should be reviewed against an official campus boundary before pilot launch.

## Required configuration before a real pilot

The pilot still needs a reviewed age-assurance provider or manual workflow, a campus-verification provider or secured reviewer upload route, private storage configuration for evidence and approved photos, an outbound mail provider if email/password is selected, configured OAuth providers, rate limiting, MFA for privileged roles, a verified campus anchor, retention periods, and legal/privacy approval for the India launch context.

## Security model

Every mutable operation is behind a protected procedure. Admin queue access uses the server-side application role, not a client-provided flag. Message access verifies match participation. Likes, matches, blocks, reports, deletion requests, consent, and location results are persisted. Audit records intentionally omit message bodies, raw coordinates, and verification evidence.

The managed MySQL service does not expose PostgreSQL Row Level Security. The project therefore uses server-side object authorization and role checks. If RLS is a hard launch requirement, the database must be moved to a PostgreSQL service with explicit policies and a reviewed migration.

## Profile UI completion

The authenticated My profile screen now reads `account.snapshot` instead of showing a hardcoded personal profile. New accounts get default preference and age-check rows initialized safely on their first snapshot request. Users see a clear create-profile onboarding state when no profile exists, and can create or edit display name, bio, course, and year through a validated modal backed by `account.saveProfile`; successful saves invalidate the account snapshot. The labelled demo is read-only: its Add photo/Edit profile actions send the user into secure sign-in, where the real backend-connected profile flow is available.

## Discover UI completion

Authenticated Discover now requests a foreground browser location check through `location.checkEligibility`, shows pending, denied, outside-campus, and unconfigured states, and only fetches candidates through `discovery.list` after eligibility succeeds. Candidate cards use backend profile data and do not invent ages, photos, or interest badges when those fields are unavailable. Like and pass controls call the protected `discovery.action` mutation, preserve idempotency on the server, and surface mutual-match success without claiming a match before the backend confirms it. The labelled demo remains synthetic and independent.

## Private profile photo flow

Authenticated users can select a JPG, PNG, or WebP image up to 5 MB from My profile. The server validates the declared MIME type, data-URL shape, decoded byte size, and image magic signature before storing the bytes under a private `private/profiles/{userId}/...` object key through the managed storage helper. Storage credentials and private object paths are never sent to the browser.

New uploads are inserted into `profilePhotos` with `pending` moderation status. The owner can see the latest non-rejected upload using a five-minute signed URL, including its pending state. Discover and Matches call the same server-side approved-photo lookup and only return a short-lived signed `photoUrl` for photos whose moderation status is `approved`; otherwise the UI falls back to initials. Direct private gateway access remains blocked.

## Operations and account controls

Every logged-in account receives a stable support identifier derived from its server user row, such as `CC-000001`; it is safe to share with support but is not an authentication credential. The admin workspace is live-only in authenticated mode and shows total students, active accounts, today’s login count, pending profile/photo/verification work, open reports, active matches, and a searchable student directory. Duplicate names can therefore be disambiguated by Student ID or email without exposing OAuth identifiers.

Settings now persists discovery visibility and both notification toggles through `account.savePreferences` backed by the `preferences` table, queues data-export requests, and requires confirmation before account deletion. In labelled demo mode, preference/data/account actions route to secure sign-in rather than pretending to save synthetic data. The authenticated Messages screen reads and sends only through participant-authorized conversation procedures; the labelled demo remains synthetic. Safety Centre can read the current user's blocked list and unblock accounts without exposing another user's private data.

## Validation completed

## Matches UI and unmatch completion

Authenticated Matches now consumes `matches.list` and never renders the synthetic match records. It displays the other participant's safe profile fields, initials fallback, match date, conversation availability, loading/error/empty states, and a message action. `matches.unmatch` requires the authenticated user to be a participant, ends the active match, closes the associated conversation, and is exposed in the UI behind an explicit confirmation modal. Blocked participants are filtered from match results and block operations also close related conversations. Authenticated Messages now reads and sends persistent conversation messages through the same participant checks.

- TypeScript check passes.
- Production build passes.
- Additive migrations apply successfully in an isolated empty database.
- The managed migration was applied successfully to the project database.
- `/api/health` returns a healthy response.
- `/manus-routes.json` returns valid JSON.
- Existing test suite passes: 7 files, 123 tests.
- Demo HTML/runtime smoke check passes.

Browser-level mobile and visual QA, live OAuth callback testing, real provider age verification, live private storage upload testing, moderation tooling, and end-to-end authenticated writes still require configured credentials and an authorized test account.
