CREATE TABLE `granted` (
	`cubon` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `taken` (
	`cubon` text PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`isRedeemed` integer NOT NULL,
	`isHeard` integer NOT NULL
);
