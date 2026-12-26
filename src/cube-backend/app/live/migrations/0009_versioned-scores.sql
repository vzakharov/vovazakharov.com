-- No score recorded before says in which version of the language it was won, nor
-- which player's it is.
DELETE FROM `entry` WHERE `thing` LIKE 'scores/%';
