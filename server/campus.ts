import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { getDb } from "./db";
import {
  ageChecks, auditLogs, blocks, campusConfig, consentRecords, conversations, deletionRequests,
  interests, likes, locationChecks, matches, messages, preferences, profiles, reports,
  studentVerifications, users,
} from "../drizzle/schema";

export async function ensureCampusAccount(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(preferences).values({ userId }).onDuplicateKeyUpdate({ set: { userId } });
  await db.insert(ageChecks).values({ userId }).onDuplicateKeyUpdate({ set: { userId } });
}

export async function getAccountSnapshot(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await ensureCampusAccount(userId);
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const [preference] = await db.select().from(preferences).where(eq(preferences.userId, userId)).limit(1);
  const [verification] = await db.select().from(studentVerifications).where(eq(studentVerifications.userId, userId)).limit(1);
  return { user, profile, preference, verification };
}

export async function saveProfile(userId: number, input: { displayName: string; bio?: string; courseLabel?: string; yearLabel?: string }) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(profiles).values({ userId, displayName: input.displayName, bio: input.bio ?? null, courseLabel: input.courseLabel ?? null, yearLabel: input.yearLabel ?? null, profileStatus: "pending" }).onDuplicateKeyUpdate({ set: { displayName: input.displayName, bio: input.bio ?? null, courseLabel: input.courseLabel ?? null, yearLabel: input.yearLabel ?? null, profileStatus: "pending" } });
  return getAccountSnapshot(userId);
}

export async function updatePreferences(userId: number, input: { ageMin: number; ageMax: number; intent: "friends" | "dating" | "open_to_both"; discoveryEnabled: boolean }) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(preferences).values({ userId, ...input }).onDuplicateKeyUpdate({ set: input });
  return db.select().from(preferences).where(eq(preferences.userId, userId)).limit(1);
}

export async function recordConsent(userId: number, consentType: string, granted: boolean, noticeVersion = "2026-12-23") {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(consentRecords).values({ userId, consentType, granted, noticeVersion });
}

export async function recordLocationEligibility(userId: number, latitude: number, longitude: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [campus] = await db.select().from(campusConfig).where(eq(campusConfig.active, true)).limit(1);
  if (!campus) return { eligible: false, configured: false };
  const toRad = (value: number) => value * Math.PI / 180;
  const earth = 6371000;
  const dLat = toRad(latitude - Number(campus.latitude));
  const dLon = toRad(longitude - Number(campus.longitude));
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(Number(campus.latitude))) * Math.cos(toRad(latitude)) * Math.sin(dLon / 2) ** 2;
  const distance = 2 * earth * Math.asin(Math.sqrt(a));
  const eligible = distance <= campus.radiusMeters;
  await db.insert(locationChecks).values({ userId, eligible, method: "foreground_geolocation_haversine" });
  return { eligible, configured: true };
}

export async function getDiscoverCandidates(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [me] = await db.select().from(preferences).where(eq(preferences.userId, userId)).limit(1);
  const [latestLocation] = await db.select().from(locationChecks).where(eq(locationChecks.userId, userId)).orderBy(desc(locationChecks.checkedAt)).limit(1);
  if (!me?.discoveryEnabled || !latestLocation?.eligible) return [];
  const blocked = await db.select({ id: blocks.blockedId }).from(blocks).where(eq(blocks.blockerId, userId));
  const blockedBy = await db.select({ id: blocks.blockerId }).from(blocks).where(eq(blocks.blockedId, userId));
  const exclusions = [...blocked.map(x => x.id), ...blockedBy.map(x => x.id), userId];
  const rows = await db.select({ profile: profiles, user: users, preference: preferences }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).innerJoin(preferences, eq(preferences.userId, profiles.userId)).where(and(eq(users.status, "active"), eq(profiles.profileStatus, "approved"), eq(profiles.paused, false), exclusions.length ? ne(profiles.userId, exclusions[0]) : undefined)).limit(50);
  const ids = rows.map(row => row.user.id);
  const approvedAges = ids.length ? await db.select().from(ageChecks).where(and(inArray(ageChecks.userId, ids), eq(ageChecks.status, "verified_18_plus"))) : [];
  const ageSet = new Set(approvedAges.map(row => row.userId));
  return rows.filter(row => !exclusions.includes(row.user.id) && ageSet.has(row.user.id) && row.preference.ageMin <= me.ageMax && row.preference.ageMax >= me.ageMin && (me.intent === "open_to_both" || row.preference.intent === me.intent || row.preference.intent === "open_to_both")).map(row => ({ ...row.profile, name: row.profile.displayName, course: row.profile.courseLabel, year: row.profile.yearLabel }));
}

export async function applyLike(userId: number, receiverId: number, action: "like" | "pass") {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  if (userId === receiverId) throw new Error("Cannot interact with yourself");
  const [blocked] = await db.select().from(blocks).where(or(and(eq(blocks.blockerId, userId), eq(blocks.blockedId, receiverId)), and(eq(blocks.blockerId, receiverId), eq(blocks.blockedId, userId)))).limit(1);
  if (blocked) throw new Error("This interaction is unavailable");
  await db.insert(likes).values({ senderId: userId, receiverId, action }).onDuplicateKeyUpdate({ set: { action } });
  if (action !== "like") return { matched: false };
  const [reciprocal] = await db.select().from(likes).where(and(eq(likes.senderId, receiverId), eq(likes.receiverId, userId), eq(likes.action, "like"))).limit(1);
  if (!reciprocal) return { matched: false };
  const low = Math.min(userId, receiverId), high = Math.max(userId, receiverId);
  await db.insert(matches).values({ userLowId: low, userHighId: high }).onDuplicateKeyUpdate({ set: { status: "active" } });
  const [match] = await db.select().from(matches).where(and(eq(matches.userLowId, low), eq(matches.userHighId, high))).limit(1);
  if (match) await db.insert(conversations).values({ matchId: match.id }).onDuplicateKeyUpdate({ set: { status: "active" } });
  return { matched: true, matchId: match?.id ?? null };
}

export async function listMatches(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const rows = await db.select({ match: matches, conversation: conversations }).from(matches).leftJoin(conversations, eq(conversations.matchId, matches.id)).where(and(eq(matches.status, "active"), or(eq(matches.userLowId, userId), eq(matches.userHighId, userId)))).orderBy(desc(matches.createdAt));
  const result = [];
  for (const row of rows) {
    const otherUserId = row.match.userLowId === userId ? row.match.userHighId : row.match.userLowId;
    const [other] = await db.select({ user: users, profile: profiles }).from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(and(eq(users.id, otherUserId), eq(users.status, "active"))).limit(1);
    if (!other) continue;
    const [blocked] = await db.select().from(blocks).where(or(and(eq(blocks.blockerId, userId), eq(blocks.blockedId, otherUserId)), and(eq(blocks.blockerId, otherUserId), eq(blocks.blockedId, userId)))).limit(1);
    if (blocked) continue;
    result.push({ matchId: row.match.id, otherUserId, conversationId: row.conversation?.id ?? null, createdAt: row.match.createdAt, status: row.match.status, profile: other.profile ? { displayName: other.profile.displayName, bio: other.profile.bio, courseLabel: other.profile.courseLabel, yearLabel: other.profile.yearLabel, profileStatus: other.profile.profileStatus } : null });
  }
  return result;
}

export async function unmatch(userId: number, matchId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [match] = await db.select().from(matches).where(and(eq(matches.id, matchId), eq(matches.status, "active"), or(eq(matches.userLowId, userId), eq(matches.userHighId, userId)))).limit(1);
  if (!match) throw new Error("Match unavailable");
  await db.update(matches).set({ status: "ended", endedAt: new Date() }).where(eq(matches.id, matchId));
  await db.update(conversations).set({ status: "closed" }).where(eq(conversations.matchId, matchId));
  return { success: true, matchId } as const;
}

export async function listMessages(userId: number, conversationId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [conversation] = await db.select({ conversation: conversations, match: matches }).from(conversations).innerJoin(matches, eq(matches.id, conversations.matchId)).where(and(eq(conversations.id, conversationId), eq(conversations.status, "active"), or(eq(matches.userLowId, userId), eq(matches.userHighId, userId)))).limit(1);
  if (!conversation) throw new Error("Conversation unavailable");
  return db.select().from(messages).where(and(eq(messages.conversationId, conversationId))).orderBy(messages.createdAt);
}

export async function sendMessage(userId: number, conversationId: number, body: string) {
  const existing = await listMessages(userId, conversationId);
  if (existing.length > 500) throw new Error("Conversation rate limit reached");
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(messages).values({ conversationId, senderId: userId, body: body.trim() });
  return listMessages(userId, conversationId);
}

export async function blockUser(userId: number, blockedId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(blocks).values({ blockerId: userId, blockedId }).onDuplicateKeyUpdate({ set: { blockerId: userId } });
  await db.update(matches).set({ status: "ended", endedAt: new Date() }).where(or(and(eq(matches.userLowId, userId), eq(matches.userHighId, blockedId)), and(eq(matches.userLowId, blockedId), eq(matches.userHighId, userId))));
  const ended = await db.select({ id: matches.id }).from(matches).where(or(and(eq(matches.userLowId, userId), eq(matches.userHighId, blockedId)), and(eq(matches.userLowId, blockedId), eq(matches.userHighId, userId))));
  for (const match of ended) await db.update(conversations).set({ status: "closed" }).where(eq(conversations.matchId, match.id));
}

export async function createReport(userId: number, targetUserId: number, category: string, details?: string, targetMessageId?: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [result] = await db.insert(reports).values({ reporterId: userId, targetUserId, category, details: details ?? null, targetMessageId: targetMessageId ?? null });
  await db.insert(auditLogs).values({ actorId: userId, action: "report.create", objectType: "report", objectId: String(result.insertId), outcome: "created" });
  return { id: result.insertId };
}

export async function requestDeletion(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(deletionRequests).values({ userId });
  await db.update(users).set({ status: "deleted" }).where(eq(users.id, userId));
}

export async function adminVerificationQueue() {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  return db.select({ verification: studentVerifications, user: users, profile: profiles }).from(studentVerifications).innerJoin(users, eq(users.id, studentVerifications.userId)).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(studentVerifications.status, "pending")).orderBy(desc(studentVerifications.createdAt));
}
