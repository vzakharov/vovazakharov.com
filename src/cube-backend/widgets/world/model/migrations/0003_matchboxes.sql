-- A room's `matchbox`, once taken, is its `find`.
UPDATE `entry` SET
	`thing` = 'find/' || json_extract(`entry`, '$.room'),
	`entry` = json_set(`entry`, '$.about', 'find')
WHERE `thing` LIKE 'matchbox/%';
--> statement-breakpoint
-- A player's matches go into the matchboxes of the first rooms taken from, 40 in
-- each: whose find each room was is nowhere written. A matchbox was never had
-- without a room taken from, nor a match without another.
UPDATE `entry` SET `entry` = json_set(
	json_remove(`entry`, '$.carries'),
	'$.matchboxes',
	json((
		SELECT json_group_array(json_object(
			'room', `found`.`room`,
			'matches', max(0, min(40, coalesce(json_extract(`entry`.`entry`, '$.carries.match'), 0) - 40 * `found`.`before`))
		))
		FROM (
			SELECT
				json_extract(`taken`.`entry`, '$.room') AS `room`,
				row_number() OVER (ORDER BY `taken`.`seq`) - 1 AS `before`
			FROM `entry` AS `taken`
			WHERE `taken`.`thing` LIKE 'find/%'
			ORDER BY `taken`.`seq`
		) AS `found`
		WHERE coalesce(json_extract(`entry`.`entry`, '$.carries.match'), 0) > 40 * `found`.`before`
			OR (`found`.`before` = 0 AND json_extract(`entry`.`entry`, '$.carries.matchbox') IS NOT NULL)
	))
)
WHERE `thing` LIKE 'player/%';
