# CampusConnect MVP requirements

CampusConnect is a responsive, campus-exclusive social discovery web app for verified adult students. This build is a front-end-first product demo grounded in the supplied PRD.

## MVP experience
- Public landing page explains adult-only eligibility, campus scope, safety controls, and non-affiliation.
- Demo onboarding presents email verification, 18+ eligibility, current-student verification, and profile setup states.
- Authenticated app shell includes Discover, Matches, Messages, Profile, Safety, and Settings.
- Discovery shows preference-compatible sample profiles with private like/pass actions, shared-interest explanations, and campus-area eligibility status.
- Mutual matches open match-only messaging. Users can unmatch, block, and report.
- Profile visibility can be paused. Safety center exposes reporting and blocking guidance.
- Admin view shows verification and moderation queues with role-scoped labels.

## Product boundaries
- Adults 18+ only; no under-18 access to discovery, matches, or chat.
- No exact location, distance, coordinates, public directory, popularity ranking, swipe gamification, or unsolicited messaging.
- CampusConnect and the LPU reference are treated as working concepts, not official university branding.
- Sample profiles and messages are synthetic demo data.

## Visual direction
- Premium dark minimal interface with charcoal surfaces, violet accents, calm trust-oriented interactions.
- Accessible labels, visible focus states, responsive layouts, and reduced-motion-friendly transitions.

## Future integration seams
- Replace demo auth/onboarding state with the existing server auth and verification routes.
- Replace sample data with database-backed profiles, likes, matches, conversations, reports, and audit records.
- Add server-side geospatial eligibility, private image storage, moderation, rate limits, and MFA-protected admin routes before pilot launch.
