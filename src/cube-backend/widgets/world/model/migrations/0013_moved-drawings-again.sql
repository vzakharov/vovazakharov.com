-- Each drawing pinned where a restroom stood before every dead end came to have
-- the same chance of being one goes, strokes and all, to the nearest restroom of
-- its floor that has none, two of them to two.
-- As in 0011, a drawing pinned since the rows were worked out has no row, and
-- nothing here says so.
CREATE TABLE `moved` (`from` text PRIMARY KEY, `to` text NOT NULL);
--> statement-breakpoint
INSERT INTO `moved` VALUES
	('22/45/24', '22/36/25'),
	('22/46/62', '22/35/64'),
	('26/45/25', '26/57/43');
--> statement-breakpoint
-- A world without the drawing has nothing to move, and one whose new restroom
-- somebody has pinned another in since stays where it is.
DELETE FROM `moved` WHERE NOT EXISTS (
	SELECT 1 FROM `entry`
	WHERE `thing` = 'drawing/' || `moved`.`from` AND json_extract(`entry`, '$.about') = 'drawing'
) OR EXISTS (
	SELECT 1 FROM `entry`
	WHERE `thing` = 'drawing/' || `moved`.`to` AND json_extract(`entry`, '$.about') = 'drawing'
);
--> statement-breakpoint
UPDATE OR REPLACE `drawn` SET `room` = `moved`.`to` FROM `moved` WHERE `drawn`.`room` = `moved`.`from`;
--> statement-breakpoint
INSERT INTO `entry` (`thing`, `seq`, `entry`)
SELECT
	'drawing/' || `new`.`to`,
	`new`.`seq`,
	json_set(`old`.`entry`, '$.room', `new`.`to`, '$.seq', `new`.`seq`)
FROM (
	SELECT *, (SELECT max(`seq`) FROM `entry`) + row_number() OVER (ORDER BY `rowid`) AS `seq`
	FROM `moved`
) AS `new`
JOIN `entry` AS `old` ON `old`.`thing` = 'drawing/' || `new`.`from`
WHERE true
ON CONFLICT (`thing`) DO UPDATE SET `seq` = excluded.`seq`, `entry` = excluded.`entry`;
--> statement-breakpoint
-- A page that has the old drawing from an earlier copy of the ledger is told that
-- none hangs there.
UPDATE `entry` SET
	`seq` = `gone`.`seq`,
	`entry` = json_object('seq', `gone`.`seq`, 'about', 'undone', 'thing', `gone`.`thing`)
FROM (
	SELECT
		'drawing/' || `from` AS `thing`,
		(SELECT max(`seq`) FROM `entry`) + row_number() OVER (ORDER BY `rowid`) AS `seq`
	FROM `moved`
) AS `gone`
WHERE `entry`.`thing` = `gone`.`thing`;
--> statement-breakpoint
DROP TABLE `moved`;
