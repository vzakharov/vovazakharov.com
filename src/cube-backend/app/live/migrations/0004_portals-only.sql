-- A being on a floor without portals, on its way through a hole, or lit on such
-- a floor, where it could never walk home to, is a mannequin in its room again.
UPDATE `entry` SET
	`seq` = `back`.`seq`,
	`entry` = json_set(`entry`.`entry`, '$.beat', `back`.`beat`, '$.seq', `back`.`seq`)
FROM (
	SELECT
		'mannequin/' || json_extract(`life`, '$.home.room') AS `thing`,
		json_extract(`life`, '$.home.beat') AS `beat`,
		(SELECT max(`seq`) FROM `entry`) + row_number() OVER (ORDER BY `id`) AS `seq`
	FROM `being`
	WHERE CAST(json_extract(`life`, '$.plan.course.room') AS INTEGER) < 6
		OR CAST(json_extract(`life`, '$.home.room') AS INTEGER) < 6
		OR json_extract(`life`, '$.plan.next.do') = 'come-out'
) AS `back`
WHERE `entry`.`thing` = `back`.`thing`;
--> statement-breakpoint
DELETE FROM `being`
WHERE CAST(json_extract(`life`, '$.plan.course.room') AS INTEGER) < 6
	OR CAST(json_extract(`life`, '$.home.room') AS INTEGER) < 6
	OR json_extract(`life`, '$.plan.next.do') = 'come-out';
--> statement-breakpoint
-- One that wandered, its quarry another's, and one whose quarry is where no
-- portal leads, have none.
UPDATE `being` SET `life` = json_remove(
	CASE
		WHEN json_extract(`life`, '$.being.state') <> 'homing'
			AND json_extract(`life`, '$.plan.next.do') <> 'home'
			AND (
				json_extract(`life`, '$.loose') = 1
				OR CAST(json_extract(`life`, '$.quarry.room') AS INTEGER) < 6
			)
		THEN json_set(`life`, '$.quarry', NULL)
		ELSE `life`
	END,
	'$.fallen',
	'$.loose'
);
