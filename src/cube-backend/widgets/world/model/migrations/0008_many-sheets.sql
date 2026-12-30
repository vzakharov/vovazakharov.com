-- A player holds any number of sheets, in the order they found them.
UPDATE `entry` SET `entry` = json_remove(
	json_set(
		`entry`,
		'$.hauntedSheets',
		json_array(json(json_extract(`entry`, '$.hauntedSheet')))
	),
	'$.hauntedSheet'
)
WHERE `thing` LIKE 'player/%' AND json_extract(`entry`, '$.hauntedSheet') IS NOT NULL;
