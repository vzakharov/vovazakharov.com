CREATE TABLE `granted` (
	`cubon` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `taken` (
	`account` text NOT NULL,
	`cubon` text NOT NULL,
	PRIMARY KEY(`account`, `cubon`)
);
