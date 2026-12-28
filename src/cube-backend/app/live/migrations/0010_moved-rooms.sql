-- Each room bought within the walls the world had before maze 2568062 goes to the
-- nearest room of its floor for sale within the new ones, itself where it still
-- is, and its sign to where that sale hangs it. The rooms of a suite make up one
-- suite again, in another arrangement.
--
-- Nothing here checks that the rows are all the rooms anybody holds: one bought
-- after they were worked out has no row, and the migration succeeds and leaves
-- it where it was, for sale or not. That is let be only because the live world
-- has a single player, the operator, who can hold off buying until the deploy.
-- With anybody else in it, a migration like this one has to find such a room and
-- move it too, or not be deployed.
CREATE TABLE `moved` (`from` text PRIMARY KEY, `to` text NOT NULL, `mount` text NOT NULL);
--> statement-breakpoint
INSERT INTO `moved` VALUES
	('14/7327/2963', '14/7327/2962', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('13/3711/4095', '13/3710/4095', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('10/104/116', '10/105/116', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('19/184980/125085', '19/184980/125084', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('13/3227/1563', '13/3226/1563', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('20/131950/134755', '20/131950/134754', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('20/131965/134752', '20/131966/134752', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('20/297560/125330', '20/297561/125330', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('21/844480/833372', '21/844479/833372', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('35/3526367516/10801254922', '35/3526367514/10801254923', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('65/7210400363819842924/14213384356972610869', '65/7210400363819842925/14213384356972610869', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('51/579117084006118/434422227659509', '51/579117084006118/434422227659508', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('59/110986493275548268/124833530977137572', '59/110986493275548267/124833530977137571', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('57/9914299457232175/62621767800599300', '57/9914299457232175/62621767800599299', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('57/9914299457232173/62621767800599327', '57/9914299457232173/62621767800599328', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('50/142091825628093/159842359801877', '50/142091825628092/159842359801877', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('43/2794732375416/3749840204664', '43/2794732375416/3749840204663', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('43/2794732375416/3749840204665', '43/2794732375416/3749840204662', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('43/2794732375417/3749840204664', '43/2794732375415/3749840204662', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('43/2794732375417/3749840204665', '43/2794732375416/3749840204661', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('43/2794732375405/3749840204732', '43/2794732375405/3749840204733', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('43/2794732375388/3749840204730', '43/2794732375388/3749840204730', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('34/2488012272/7077776866', '34/2488012272/7077776866', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('50/18738570158104/272347641347496', '50/18738570158105/272347641347496', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261294/2781390391692', '44/423966261294/2781390391692', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261289/2781390391680', '44/423966261288/2781390391678', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('44/423966261288/2781390391680', '44/423966261287/2781390391678', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261289/2781390391681', '44/423966261283/2781390391677', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261288/2781390391681', '44/423966261284/2781390391678', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('44/423966261288/2781390391682', '44/423966261284/2781390391677', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261289/2781390391682', '44/423966261285/2781390391677', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261291/2781390391681', '44/423966261285/2781390391678', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261291/2781390391680', '44/423966261286/2781390391678', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261290/2781390391680', '44/423966261285/2781390391679', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('44/423966261290/2781390391681', '44/423966261284/2781390391679', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261290/2781390391682', '44/423966261286/2781390391679', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261292/2781390391681', '44/423966261286/2781390391677', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('44/423966261292/2781390391680', '44/423966261286/2781390391676', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261293/2781390391680', '44/423966261284/2781390391680', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261295/2781390391680', '44/423966261284/2781390391681', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261294/2781390391680', '44/423966261284/2781390391682', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('44/423966261295/2781390391681', '44/423966261286/2781390391675', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('44/423966261294/2781390391681', '44/423966261285/2781390391676', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('44/423966261293/2781390391681', '44/423966261285/2781390391675', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('44/423966261294/2781390391679', '44/423966261283/2781390391678', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('44/423966261295/2781390391679', '44/423966261282/2781390391677', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('44/423966261293/2781390391679', '44/423966261282/2781390391676', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261296/2781390391680', '44/423966261282/2781390391675', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261296/2781390391681', '44/423966261282/2781390391674', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('37/34762465923/47561995033', '37/34762465921/47561995033', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('37/34762465943/47561995042', '37/34762465943/47561995040', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('56/11179202284810115/26946272238475323', '56/11179202284810114/26946272238475323', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('49/253023797386753/31284797922636', '49/253023797386753/31284797922635', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('49/253023797386800/31284797922668', '49/253023797386800/31284797922668', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('51/288217926596706/1113354665644454', '51/288217926596704/1113354665644455', '{"at":{"u":0.5,"v":1},"facing":{"u":0,"v":-1},"onPost":false}'),
	('50/492075157019376/1258453618932', '50/492075157019374/1258453618932', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('26/34/34', '26/33/33', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('33/2171124681/4026286227', '33/2171124681/4026286226', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('18/125611/14487', '18/125611/14486', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('17/55202/4201', '17/55203/4200', '{"at":{"u":1,"v":0.5},"facing":{"u":-1,"v":0},"onPost":false}'),
	('9/102/122', '9/101/122', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('9/100/121', '9/99/120', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('39/18080666909/259482706396', '39/18080666911/259482706396', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('44/423966261288/2781390391677', '44/423966261288/2781390391676', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('63/1095551875673364633/2477448934057766320', '63/1095551875673364634/2477448934057766319', '{"at":{"u":0.5,"v":0},"facing":{"u":0,"v":1},"onPost":false}'),
	('66/35243850965647143109/7866809868732691251', '66/35243850965647143109/7866809868732691250', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}'),
	('10/257/256', '10/256/256', '{"at":{"u":0,"v":0.5},"facing":{"u":1,"v":0},"onPost":false}');
--> statement-breakpoint
-- The rows are of the live world and the previews' together: one nobody holds in
-- this world has nothing to move, and one whose new room somebody has bought
-- since stays where it is.
DELETE FROM `moved`
WHERE NOT EXISTS (
	SELECT 1 FROM `entry`
	WHERE `thing` = 'room/' || `moved`.`from` AND json_extract(`entry`, '$.about') = 'room'
) OR (`from` <> `to` AND EXISTS (
	SELECT 1 FROM `entry`
	WHERE `thing` = 'room/' || `moved`.`to` AND json_extract(`entry`, '$.about') = 'room'
));
--> statement-breakpoint
INSERT INTO `entry` (`thing`, `seq`, `entry`)
SELECT
	'room/' || `new`.`to`,
	`new`.`seq`,
	json_set(`old`.`entry`, '$.room', `new`.`to`, '$.mount', json(`new`.`mount`), '$.seq', `new`.`seq`)
FROM (
	SELECT *, (SELECT max(`seq`) FROM `entry`) + row_number() OVER (ORDER BY `rowid`) AS `seq`
	FROM `moved`
) AS `new`
JOIN `entry` AS `old` ON `old`.`thing` = 'room/' || `new`.`from`
WHERE true
ON CONFLICT (`thing`) DO UPDATE SET `seq` = excluded.`seq`, `entry` = excluded.`entry`;
--> statement-breakpoint
-- A page that has the old room from an earlier copy of the ledger is told that
-- it is nobody's.
UPDATE `entry` SET
	`seq` = `gone`.`seq`,
	`entry` = json_object('seq', `gone`.`seq`, 'about', 'undone', 'thing', `gone`.`thing`)
FROM (
	SELECT
		'room/' || `from` AS `thing`,
		(SELECT max(`seq`) FROM `entry`) + row_number() OVER (ORDER BY `rowid`) AS `seq`
	FROM `moved`
	WHERE `from` <> `to`
) AS `gone`
WHERE `entry`.`thing` = `gone`.`thing`;
--> statement-breakpoint
DROP TABLE `moved`;
