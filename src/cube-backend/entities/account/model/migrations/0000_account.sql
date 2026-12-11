CREATE TABLE `account` (
	`id` integer PRIMARY KEY NOT NULL,
	`current` text,
	`retired` text NOT NULL,
	`banned` integer NOT NULL,
	CONSTRAINT "one_row" CHECK("account"."id" = 1)
);
