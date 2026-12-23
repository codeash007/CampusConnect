CREATE TABLE `age_checks` (
	`userId` int NOT NULL,
	`status` enum('pending','verified_18_plus','ineligible','unavailable') NOT NULL DEFAULT 'pending',
	`method` varchar(64),
	`providerRef` varchar(128),
	`verifiedAt` timestamp,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `age_checks_userId` PRIMARY KEY(`userId`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorId` int,
	`action` varchar(80) NOT NULL,
	`objectType` varchar(80) NOT NULL,
	`objectId` varchar(80),
	`outcome` varchar(80) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `blocks` (
	`blockerId` int NOT NULL,
	`blockedId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `blocks_pair_idx` UNIQUE(`blockerId`,`blockedId`)
);
--> statement-breakpoint
CREATE TABLE `campus_config` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`radiusMeters` int NOT NULL DEFAULT 7000,
	`active` boolean NOT NULL DEFAULT true,
	`updatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `campus_config_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `consent_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`noticeVersion` varchar(32) NOT NULL,
	`consentType` varchar(64) NOT NULL,
	`granted` boolean NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `consent_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `conversations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`matchId` int NOT NULL,
	`status` enum('active','closed') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `conversations_id` PRIMARY KEY(`id`),
	CONSTRAINT `conversations_matchId_unique` UNIQUE(`matchId`)
);
--> statement-breakpoint
CREATE TABLE `deletion_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`status` enum('requested','processing','completed','cancelled') NOT NULL DEFAULT 'requested',
	`requestedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `deletion_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `interests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`label` varchar(64) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `interests_id` PRIMARY KEY(`id`),
	CONSTRAINT `interests_label_unique` UNIQUE(`label`)
);
--> statement-breakpoint
CREATE TABLE `likes` (
	`senderId` int NOT NULL,
	`receiverId` int NOT NULL,
	`action` enum('like','pass') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `likes_pair_idx` UNIQUE(`senderId`,`receiverId`)
);
--> statement-breakpoint
CREATE TABLE `location_checks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`eligible` boolean NOT NULL,
	`checkedAt` timestamp NOT NULL DEFAULT (now()),
	`method` varchar(64) NOT NULL,
	`coarseRiskFlag` boolean NOT NULL DEFAULT false,
	CONSTRAINT `location_checks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `matches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userLowId` int NOT NULL,
	`userHighId` int NOT NULL,
	`status` enum('active','ended') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`endedAt` timestamp,
	CONSTRAINT `matches_id` PRIMARY KEY(`id`),
	CONSTRAINT `matches_pair_idx` UNIQUE(`userLowId`,`userHighId`)
);
--> statement-breakpoint
CREATE TABLE `messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversationId` int NOT NULL,
	`senderId` int NOT NULL,
	`body` varchar(2000) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`deletedAt` timestamp,
	CONSTRAINT `messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `moderation_actions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reportId` int NOT NULL,
	`actorId` int NOT NULL,
	`action` varchar(64) NOT NULL,
	`reasonCode` varchar(80) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `moderation_actions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `preferences` (
	`userId` int NOT NULL,
	`ageMin` int NOT NULL DEFAULT 18,
	`ageMax` int NOT NULL DEFAULT 99,
	`intent` enum('friends','dating','open_to_both') NOT NULL DEFAULT 'open_to_both',
	`discoveryEnabled` boolean NOT NULL DEFAULT true,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `preferences_userId` PRIMARY KEY(`userId`)
);
--> statement-breakpoint
CREATE TABLE `profile_photos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`objectKey` varchar(255) NOT NULL,
	`moderationStatus` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `profile_photos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`userId` int NOT NULL,
	`displayName` varchar(80) NOT NULL,
	`bio` varchar(500),
	`courseLabel` varchar(120),
	`yearLabel` varchar(32),
	`profileStatus` enum('draft','pending','approved','rejected') NOT NULL DEFAULT 'draft',
	`paused` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `profiles_userId` PRIMARY KEY(`userId`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reporterId` int NOT NULL,
	`targetUserId` int NOT NULL,
	`targetMessageId` int,
	`category` varchar(80) NOT NULL,
	`details` varchar(1000),
	`status` enum('open','reviewing','resolved','dismissed') NOT NULL DEFAULT 'open',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `student_verifications` (
	`userId` int NOT NULL,
	`status` enum('pending','approved','rejected','more_info') NOT NULL DEFAULT 'pending',
	`method` varchar(64),
	`evidenceKey` varchar(255),
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`reasonCode` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `student_verifications_userId` PRIMARY KEY(`userId`)
);
--> statement-breakpoint
CREATE TABLE `user_interests` (
	`userId` int NOT NULL,
	`interestId` int NOT NULL,
	CONSTRAINT `user_interest_pair_idx` UNIQUE(`userId`,`interestId`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','verifier','moderator','support') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `users` ADD `status` enum('active','restricted','deleted') DEFAULT 'active' NOT NULL;--> statement-breakpoint
CREATE INDEX `audit_time_idx` ON `audit_logs` (`createdAt`);--> statement-breakpoint
CREATE INDEX `consent_user_idx` ON `consent_records` (`userId`);--> statement-breakpoint
CREATE INDEX `deletion_user_idx` ON `deletion_requests` (`userId`,`status`);--> statement-breakpoint
CREATE INDEX `likes_receiver_idx` ON `likes` (`receiverId`);--> statement-breakpoint
CREATE INDEX `location_user_idx` ON `location_checks` (`userId`,`checkedAt`);--> statement-breakpoint
CREATE INDEX `matches_high_idx` ON `matches` (`userHighId`);--> statement-breakpoint
CREATE INDEX `messages_conversation_idx` ON `messages` (`conversationId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `profile_photo_user_idx` ON `profile_photos` (`userId`);--> statement-breakpoint
CREATE INDEX `reports_status_idx` ON `reports` (`status`);--> statement-breakpoint
CREATE INDEX `student_verification_status_idx` ON `student_verifications` (`status`);--> statement-breakpoint
CREATE INDEX `user_interest_user_idx` ON `user_interests` (`userId`);--> statement-breakpoint
CREATE INDEX `users_status_idx` ON `users` (`status`);