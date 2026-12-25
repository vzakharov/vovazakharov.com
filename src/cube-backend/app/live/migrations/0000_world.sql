CREATE TABLE `entry` (
	`thing` text PRIMARY KEY NOT NULL,
	`seq` integer NOT NULL,
	`entry` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `entry_seq_unique` ON `entry` (`seq`);--> statement-breakpoint
CREATE TABLE `gift` (
	`account` text NOT NULL,
	`day` integer NOT NULL,
	PRIMARY KEY(`account`, `day`)
);
--> statement-breakpoint
CREATE TABLE `place` (
	`account` text PRIMARY KEY NOT NULL,
	`pose` text NOT NULL,
	`ashore` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `waiting` (
	`account` text PRIMARY KEY NOT NULL,
	`death` text NOT NULL
);
