import { and, count, desc, eq, gte, inArray, like, ne, or } from "drizzle-orm";
import { getDb } from "./db";
import {
  ageChecks, auditLogs, blocks, campusConfig, consentRecords, conversations, deletionRequests,
  interests, likes, locationChecks, matches, messages, preferences, profilePhotos, profiles, reports,
  studentVerifications, users,
} from "../drizzle/schema";
import { storageGetSignedUrl, storagePutPrivate } from "./storage";

export function formatStudentId(userId: number) {
  return `CC-${String(userId).padStart(6, "0")}`;
}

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

const PHOTO_LIMIT_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

function hasValidImageSignature(bytes: Buffer, mimeType: keyof typeof PHOTO_TYPES) {
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
}

export async function uploadProfilePhoto(userId: number, input: { dataUrl: string; mimeType: keyof typeof PHOTO_TYPES }) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const prefix = `data:${input.mimeType};base64,`;
  if (!input.dataUrl.startsWith(prefix)) throw new Error("Invalid image payload");
  const bytes = Buffer.from(input.dataUrl.slice(prefix.length), "base64");
  if (!bytes.length || bytes.length > PHOTO_LIMIT_BYTES || !hasValidImageSignature(bytes, input.mimeType)) throw new Error("Invalid or oversized image");
  const stored = await storagePutPrivate(`profiles/${userId}/${crypto.randomUUID()}.${PHOTO_TYPES[input.mimeType]}`, bytes, input.mimeType);
  await db.insert(profilePhotos).values({ userId, objectKey: stored.key, moderationStatus: "pending" });
  return { uploaded: true, status: "pending" } as const;
}

export async function getOwnProfilePhotoUrl(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [photo] = await db.select().from(profilePhotos).where(and(eq(profilePhotos.userId, userId), ne(profilePhotos.moderationStatus, "rejected"))).orderBy(desc(profilePhotos.createdAt)).limit(1);
  return photo ? { url: await storageGetSignedUrl(photo.objectKey, 300), status: photo.moderationStatus } : { url: null, status: null };
}

async function getApprovedProfilePhotoUrl(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const [photo] = await db.select().from(profilePhotos).where(and(eq(profilePhotos.userId, userId), eq(profilePhotos.moderationStatus, "approved"))).orderBy(desc(profilePhotos.createdAt)).limit(1);
  return photo ? storageGetSignedUrl(photo.objectKey, 300) : null;
}

export async function updatePreferences(userId: number, input: { ageMin: number; ageMax: number; intent: "friends" | "dating" | "open_to_both"; discoveryEnabled: boolean; matchNotifications?: boolean; messageNotifications?: boolean }) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const normalized = { ...input, matchNotifications: input.matchNotifications ?? true, messageNotifications: input.messageNotifications ?? true };
  await db.insert(preferences).values({ userId, ...normalized }).onDuplicateKeyUpdate({ set: normalized });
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
  return Promise.all(rows.filter(row => !exclusions.includes(row.user.id) && ageSet.has(row.user.id) && row.preference.ageMin <= me.ageMax && row.preference.ageMax >= me.ageMin && (me.intent === "open_to_both" || row.preference.intent === me.intent || row.preference.intent === "open_to_both")).map(async row => ({ ...row.profile, name: row.profile.displayName, course: row.profile.courseLabel, year: row.profile.yearLabel, photoUrl: await getApprovedProfilePhotoUrl(row.user.id) })));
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
    result.push({ matchId: row.match.id, otherUserId, conversationId: row.conversation?.id ?? null, createdAt: row.match.createdAt, status: row.match.status, profile: other.profile ? { displayName: other.profile.displayName, bio: other.profile.bio, courseLabel: other.profile.courseLabel, yearLabel: other.profile.yearLabel, profileStatus: other.profile.profileStatus } : null, photoUrl: await getApprovedProfilePhotoUrl(otherUserId) });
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

export async function requestDataExport(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.insert(auditLogs).values({ actorId: userId, action: "data.export_request", objectType: "user", objectId: String(userId), outcome: "queued" });
  return { queued: true } as const;
}

export async function listBlockedUsers(userId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const rows = await db.select({ block: blocks, user: users, profile: profiles }).from(blocks).innerJoin(users, eq(users.id, blocks.blockedId)).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(blocks.blockerId, userId)).orderBy(desc(blocks.createdAt));
  return rows.map(row => ({ userId: row.user.id, studentId: formatStudentId(row.user.id), name: row.profile?.displayName || row.user.name || "Campus member", blockedAt: row.block.createdAt }));
}

export async function unblockUser(userId: number, blockedId: number) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.delete(blocks).where(and(eq(blocks.blockerId, userId), eq(blocks.blockedId, blockedId)));
  return { success: true, userId: blockedId } as const;
}

export async function adminVerificationQueue() {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  return db.select({ verification: studentVerifications, user: users, profile: profiles }).from(studentVerifications).innerJoin(users, eq(users.id, studentVerifications.userId)).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(studentVerifications.status, "pending")).orderBy(desc(studentVerifications.createdAt));
}

export async function adminProfileQueue() {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  return db.select({ profile: profiles, user: users }).from(profiles).innerJoin(users, eq(users.id, profiles.userId)).where(eq(profiles.profileStatus, "pending")).orderBy(desc(profiles.updatedAt));
}

export async function adminPhotoQueue() {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  return db.select({ photo: profilePhotos, user: users, profile: profiles }).from(profilePhotos).innerJoin(users, eq(users.id, profilePhotos.userId)).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(profilePhotos.moderationStatus, "pending")).orderBy(desc(profilePhotos.createdAt));
}

export async function adminOverview() {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const [total, active, today, pendingProfiles, pendingVerifications, pendingPhotos, activeMatches, openReportCount] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(users).where(eq(users.status, "active")),
    db.select({ total: count() }).from(users).where(gte(users.lastSignedIn, startOfToday)),
    db.select({ total: count() }).from(profiles).where(eq(profiles.profileStatus, "pending")),
    db.select({ total: count() }).from(studentVerifications).where(eq(studentVerifications.status, "pending")),
    db.select({ total: count() }).from(profilePhotos).where(eq(profilePhotos.moderationStatus, "pending")),
    db.select({ total: count() }).from(matches).where(eq(matches.status, "active")),
    db.select({ total: count() }).from(reports).where(eq(reports.status, "open")),
  ]);
  const value = (rows: Array<{ total: number | bigint }>) => Number(rows[0]?.total ?? 0);
  return {
    totalStudents: value(total), activeStudents: value(active), loginsToday: value(today),
    pendingProfiles: value(pendingProfiles), pendingVerifications: value(pendingVerifications),
    pendingPhotos: value(pendingPhotos), activeMatches: value(activeMatches), openReports: value(openReportCount),
  };
}

export async function adminStudents(input: { q?: string; limit: number; offset: number }) {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  const query = input.q?.trim() ?? "";
  const clauses = query ? [like(users.name, `%${query}%`), like(users.email, `%${query}%`), like(profiles.displayName, `%${query}%`)] : [];
  const idText = query.match(/^CC[-_ ]?(\d+)$/i)?.[1] ?? (query.match(/^\d+$/) ? query : null);
  const idMatch = idText ? Number(idText) : null;
  if (idMatch !== null && Number.isSafeInteger(idMatch)) clauses.push(eq(users.id, idMatch));
  const where = clauses.length ? or(...clauses) : undefined;
  const rows = await db.select({ user: users, profile: profiles, verification: studentVerifications })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(studentVerifications, eq(studentVerifications.userId, users.id))
    .where(where)
    .orderBy(desc(users.lastSignedIn))
    .limit(input.limit)
    .offset(input.offset);
  return rows.map(row => ({
    studentId: formatStudentId(row.user.id), userId: row.user.id, name: row.user.name, email: row.user.email,
    status: row.user.status, role: row.user.role, createdAt: row.user.createdAt, lastSignedIn: row.user.lastSignedIn,
    profile: row.profile ? { displayName: row.profile.displayName, status: row.profile.profileStatus, course: row.profile.courseLabel, year: row.profile.yearLabel } : null,
    verificationStatus: row.verification?.status ?? null,
  }));
}

export async function adminReviewVerification(adminId: number, userId: number, status: "approved" | "rejected" | "more_info") {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.update(studentVerifications).set({ status, reviewedBy: adminId, reviewedAt: new Date() }).where(eq(studentVerifications.userId, userId));
  await db.insert(auditLogs).values({ actorId: adminId, action: "verification.review", objectType: "student_verification", objectId: String(userId), outcome: status });
  return { userId, status } as const;
}

export async function adminReviewProfile(adminId: number, userId: number, status: "approved" | "rejected") {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.update(profiles).set({ profileStatus: status }).where(eq(profiles.userId, userId));
  await db.insert(auditLogs).values({ actorId: adminId, action: "profile.review", objectType: "profile", objectId: String(userId), outcome: status });
  return { userId, status } as const;
}

export async function adminReviewPhoto(adminId: number, photoId: number, status: "approved" | "rejected") {
  const db = await getDb(); if (!db) throw new Error("Database is not available");
  await db.update(profilePhotos).set({ moderationStatus: status }).where(eq(profilePhotos.id, photoId));
  await db.insert(auditLogs).values({ actorId: adminId, action: "photo.review", objectType: "profile_photo", objectId: String(photoId), outcome: status });
  return { photoId, status } as const;
}
