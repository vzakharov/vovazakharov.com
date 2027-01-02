CREATE TABLE `notified` (
	`endpoint` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`seenAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `push_key` (
	`publicKey` text PRIMARY KEY NOT NULL,
	`privateKey` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `woken` (
	`creature` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`aliveAt` integer NOT NULL,
	`pushedUntil` integer,
	`isShown` integer NOT NULL
);
