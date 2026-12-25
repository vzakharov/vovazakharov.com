ALTER TABLE `entry` ADD `account` text;
--> statement-breakpoint
UPDATE `entry` SET `account` = json_extract(`entry`, '$.owner') WHERE `thing` LIKE 'room/%';
--> statement-breakpoint
UPDATE `entry` SET `account` = json_extract(`entry`, '$.player') WHERE `thing` LIKE 'player/%';
--> statement-breakpoint
-- Who took a find was never written down, but a matchbox is known by the room it
-- was found in. Loose matches, and a room whose box several carry, stay nobody's.
UPDATE `entry` SET `account` = `found`.`account`
FROM (
	SELECT
		'find/' || json_extract(`box`.`value`, '$.room') AS `thing`,
		min(json_extract(`held`.`entry`, '$.player')) AS `account`
	FROM `entry` AS `held`, json_each(`held`.`entry`, '$.matchboxes') AS `box`
	WHERE `held`.`thing` LIKE 'player/%'
	GROUP BY 1
	HAVING count(*) = 1
) AS `found`
WHERE `entry`.`thing` = `found`.`thing`;
