-- The sheet of paper picked up in a room is a `haunted-sheet`, and so is what an
-- entry that undoes one is about.
UPDATE `entry` SET
	`thing` = 'haunted-sheet/' || substr(`thing`, 7),
	`entry` = CASE json_extract(`entry`, '$.about')
		WHEN 'undone' THEN json_set(`entry`, '$.thing', 'haunted-sheet/' || substr(`thing`, 7))
		ELSE json_set(`entry`, '$.about', 'haunted-sheet')
	END
WHERE `thing` LIKE 'sheet/%';
--> statement-breakpoint
-- The one a player holds is their `hauntedSheet`.
UPDATE `entry` SET `entry` = json_remove(
	json_set(`entry`, '$.hauntedSheet', json(json_extract(`entry`, '$.sheet'))),
	'$.sheet'
)
WHERE `thing` LIKE 'player/%' AND json_extract(`entry`, '$.sheet') IS NOT NULL;
