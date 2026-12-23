import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as campus from "./campus";

const profileInput = z.object({ displayName: z.string().trim().min(2).max(80), bio: z.string().trim().max(500).optional(), courseLabel: z.string().trim().max(120).optional(), yearLabel: z.string().trim().max(32).optional() });
const preferenceInput = z.object({ ageMin: z.number().int().min(18).max(99), ageMax: z.number().int().min(18).max(99), intent: z.enum(["friends", "dating", "open_to_both"]), discoveryEnabled: z.boolean() }).refine(value => value.ageMin <= value.ageMax, "ageMin must not exceed ageMax");
const photoInput = z.object({ mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]), dataUrl: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).max(7_000_000) });

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => { const cookieOptions = getSessionCookieOptions(ctx.req); ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 }); return { success: true } as const; }),
  }),
  account: router({
    snapshot: protectedProcedure.query(({ ctx }) => campus.getAccountSnapshot(ctx.user.id)),
    saveProfile: protectedProcedure.input(profileInput).mutation(({ ctx, input }) => campus.saveProfile(ctx.user.id, input)),
    uploadProfilePhoto: protectedProcedure.input(photoInput).mutation(({ ctx, input }) => campus.uploadProfilePhoto(ctx.user.id, input)),
    photoUrl: protectedProcedure.query(({ ctx }) => campus.getOwnProfilePhotoUrl(ctx.user.id)),
    savePreferences: protectedProcedure.input(preferenceInput).mutation(({ ctx, input }) => campus.updatePreferences(ctx.user.id, input)),
    consent: protectedProcedure.input(z.object({ consentType: z.string().min(1).max(64), granted: z.boolean(), noticeVersion: z.string().max(32).optional() })).mutation(({ ctx, input }) => campus.recordConsent(ctx.user.id, input.consentType, input.granted, input.noticeVersion)),
    requestDeletion: protectedProcedure.mutation(({ ctx }) => campus.requestDeletion(ctx.user.id)),
  }),
  location: router({
    checkEligibility: protectedProcedure.input(z.object({ latitude: z.number().gte(-90).lte(90), longitude: z.number().gte(-180).lte(180) })).mutation(({ ctx, input }) => campus.recordLocationEligibility(ctx.user.id, input.latitude, input.longitude)),
  }),
  discovery: router({
    list: protectedProcedure.query(({ ctx }) => campus.getDiscoverCandidates(ctx.user.id)),
    action: protectedProcedure.input(z.object({ receiverId: z.number().int().positive(), action: z.enum(["like", "pass"]) })).mutation(({ ctx, input }) => campus.applyLike(ctx.user.id, input.receiverId, input.action)),
  }),
  matches: router({ list: protectedProcedure.query(({ ctx }) => campus.listMatches(ctx.user.id)), unmatch: protectedProcedure.input(z.object({ matchId: z.number().int().positive() })).mutation(({ ctx, input }) => campus.unmatch(ctx.user.id, input.matchId)), block: protectedProcedure.input(z.object({ userId: z.number().int().positive() })).mutation(({ ctx, input }) => campus.blockUser(ctx.user.id, input.userId)) }),
  conversations: router({
    messages: protectedProcedure.input(z.object({ conversationId: z.number().int().positive() })).query(({ ctx, input }) => campus.listMessages(ctx.user.id, input.conversationId)),
    send: protectedProcedure.input(z.object({ conversationId: z.number().int().positive(), body: z.string().trim().min(1).max(2000) })).mutation(({ ctx, input }) => campus.sendMessage(ctx.user.id, input.conversationId, input.body)),
  }),
  safety: router({ report: protectedProcedure.input(z.object({ targetUserId: z.number().int().positive(), targetMessageId: z.number().int().positive().optional(), category: z.string().trim().min(1).max(80), details: z.string().trim().max(1000).optional() })).mutation(({ ctx, input }) => campus.createReport(ctx.user.id, input.targetUserId, input.category, input.details, input.targetMessageId)), block: protectedProcedure.input(z.object({ userId: z.number().int().positive() })).mutation(({ ctx, input }) => campus.blockUser(ctx.user.id, input.userId)) }),
  admin: router({
    verificationQueue: adminProcedure.query(() => campus.adminVerificationQueue()),
  }),
});

export type AppRouter = typeof appRouter;
