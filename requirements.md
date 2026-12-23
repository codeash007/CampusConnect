# CampusConnect MVP requirements

CampusConnect is a responsive, campus-exclusive social discovery web app for verified adult students. The authenticated MVP uses the managed OAuth session, database-backed profiles/matches/messages, private photos, campus eligibility and role-scoped administration; `/?demo=1` remains the clearly labelled synthetic demo.

## MVP experience
- Public landing page explains adult-only eligibility, campus scope, safety controls, and non-affiliation.
- Demo onboarding presents email verification, 18+ eligibility, current-student verification, and profile setup states.
- Authenticated app shell includes Discover, Matches, Messages, Profile, Safety, and Settings.
- Discovery shows preference-compatible sample profiles with private like/pass actions, shared-interest explanations, and campus-area eligibility status.
- Mutual matches open match-only messaging. Users can unmatch, block, and report.
- Profile visibility can be paused. Safety center exposes reporting and blocking guidance.
- Admin view shows live student counts, today’s login count, open review totals, verification actions and a searchable student directory.
- Every account has a stable support identifier in the form `CC-000001`; admins can search by this ID, name, login name or email to disambiguate duplicate names.

## Product boundaries
- Adults 18+ only; no under-18 access to discovery, matches, or chat.
- No exact location, distance, coordinates, public directory, popularity ranking, swipe gamification, or unsolicited messaging.
- CampusConnect and the LPU reference are treated as working concepts, not official university branding.
- Synthetic profiles and messages are limited to the labelled demo; the demo is read-only for profile data and routes Add photo/Edit profile to secure sign-in. Authenticated mode must not invent profiles, ages, interests, photos or conversations.

## Visual direction
- Premium dark minimal interface with charcoal surfaces, violet accents, calm trust-oriented interactions.
- Accessible labels, visible focus states, responsive layouts, and reduced-motion-friendly transitions.

## Pilot readiness gaps
- Complete an authorized age-assurance and student-verification workflow, including reviewer evidence handling.
- Review the configured campus anchor against an official boundary and add MFA/rate limiting for privileged pilot operations.
- Add production notification delivery and a real data-export worker; the MVP currently queues export requests in the audit trail.
