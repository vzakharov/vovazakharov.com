-- The first three creatures' drawings, each told by the moment it was pinned at,
-- come down with their strokes, copies included, and as the world wakes it hangs
-- each at its creature's own home, its lines being in the code by now.
CREATE TABLE `gone` (`room` text PRIMARY KEY);
--> statement-breakpoint
INSERT INTO `gone`
SELECT json_extract(`entry`, '$.room') FROM `entry`
WHERE json_extract(`entry`, '$.about') = 'drawing'
	AND json_extract(`entry`, '$.receipt.at') IN (1798197216259, 1798190598944, 1798190325888);
--> statement-breakpoint
DELETE FROM `drawn` WHERE `room` IN (SELECT `room` FROM `gone`);
--> statement-breakpoint
UPDATE `entry` SET
	`seq` = `undone`.`seq`,
	`entry` = json_object('seq', `undone`.`seq`, 'about', 'undone', 'thing', `undone`.`thing`)
FROM (
	SELECT
		'drawing/' || `room` AS `thing`,
		(SELECT max(`seq`) FROM `entry`) + row_number() OVER (ORDER BY `rowid`) AS `seq`
	FROM `gone`
) AS `undone`
WHERE `entry`.`thing` = `undone`.`thing`;
--> statement-breakpoint
DROP TABLE `gone`;
