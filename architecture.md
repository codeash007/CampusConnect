# CampusConnect architecture and design

## Design selection
Three viable directions were considered: trust-first editorial dark (0.42), warm campus bulletin (0.31), and playful social utility (0.27). The selected direction is **trust-first editorial dark** because the PRD prioritizes safety, privacy, calm interactions, and an adult verified community over engagement mechanics.

## Design movement
A restrained editorial product aesthetic: dark charcoal canvas, violet signal color, oversized but concise typography, soft borders, and quiet status surfaces.

## Core principles
The interface should make safety visible without making it feel alarming, keep actions reversible and explicit, and let users understand why a profile is shown. Layouts use clear hierarchy rather than gamified density.

## Color philosophy
Charcoal grounds the experience in privacy and focus. Violet is used as a distinctive, non-aggressive signal for active intent and connection. Green is reserved for confirmed states such as eligibility or verification; red is only for destructive/safety outcomes.

## Layout paradigm
Desktop uses a narrow rail plus a single working canvas with an intentionally asymmetric split between a featured profile and supporting context. Mobile collapses into a compact header and bottom navigation, keeping the active task focused.

## Signature elements
A rounded violet mark made of two connected dots; quiet “campus-area eligible” status pills; and profile cards that pair one strong photo with concise context and shared-interest chips.

## Interaction philosophy
Every high-impact action has a clear label, accessible focus treatment, and safe default. Match creation is celebratory but neutral. Report, block, pause, and delete are always reachable without hidden gestures.

## Animation
Use short opacity/translate transitions only. Respect prefers-reduced-motion. Avoid timers, streaks, aggressive match animations, and anything that pressures continued use.

## Typography
Use an Inter/system sans stack. Headings are compact, semibold, and sentence case. Supporting copy uses a generous line height and muted zinc tones for hierarchy.

## Brand essence
A verified adult campus community for meeting people through shared interests and mutual choice. Personality: calm, candid, considered.

## Brand voice
Headlines are direct and grounded, for example “A quieter way to meet on campus” and “Mutual interest opens the door.” CTAs are explicit: “See how it works”, “Enter demo”, “Open conversation”.

## Wordmark and logo
The wordmark uses “CampusConnect” beside a two-dot connected mark. The mark is a small custom CSS treatment in the demo and can be replaced by an approved brand asset later.

## Implementation
The starter React/Vite client contains the demo UI and uses local state to make the core journeys explorable without requiring production credentials. Stable routes are registered in `public/manus-routes.json`. The server/database starter remains available for wiring real auth, storage, moderation, and geospatial checks in the next increment.
