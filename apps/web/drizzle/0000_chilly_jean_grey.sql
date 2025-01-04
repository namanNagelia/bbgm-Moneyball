CREATE TABLE `draft_picks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`snapshot_id` integer NOT NULL,
	`owned_by_tid` integer NOT NULL,
	`original_tid` integer NOT NULL,
	`season` integer NOT NULL,
	`round` integer NOT NULL,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `draft_projection` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`peak_age` integer NOT NULL,
	`projected_ratings_json` text NOT NULL,
	`projected_true_value` real NOT NULL,
	`formula_version` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_archetype` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`primary` text NOT NULL,
	`secondary` text,
	`confidence` real NOT NULL,
	`rules_version` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_composites` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`shooting_three_pointer` real NOT NULL,
	`shooting_at_rim` real NOT NULL,
	`shooting_low_post` real NOT NULL,
	`shooting_mid_range` real NOT NULL,
	`usage` real NOT NULL,
	`passing` real NOT NULL,
	`dribbling` real NOT NULL,
	`pace` real NOT NULL,
	`drawing_fouls` real NOT NULL,
	`defense` real NOT NULL,
	`defense_interior` real NOT NULL,
	`defense_perimeter` real NOT NULL,
	`stealing` real NOT NULL,
	`blocking` real NOT NULL,
	`rebounding` real NOT NULL,
	`fouling` real NOT NULL,
	`jump_ball` real NOT NULL,
	`athleticism` real NOT NULL,
	`endurance` real NOT NULL,
	`turnovers` real NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_notes` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_ratings` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`hgt` integer NOT NULL,
	`stre` integer NOT NULL,
	`spd` integer NOT NULL,
	`jmp` integer NOT NULL,
	`endu` integer NOT NULL,
	`ins` integer NOT NULL,
	`dnk` integer NOT NULL,
	`ft` integer NOT NULL,
	`fg` integer NOT NULL,
	`tp` integer NOT NULL,
	`oiq` integer NOT NULL,
	`diq` integer NOT NULL,
	`drb` integer NOT NULL,
	`pss` integer NOT NULL,
	`reb` integer NOT NULL,
	`ovr` integer NOT NULL,
	`pot` integer NOT NULL,
	`fuzz` real NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_stats` (
	`player_id` integer NOT NULL,
	`season` integer NOT NULL,
	`team_abbr` text NOT NULL,
	`gp` integer NOT NULL,
	`gs` integer NOT NULL,
	`min` real NOT NULL,
	`fgm` real NOT NULL,
	`fga` real NOT NULL,
	`tpm` real NOT NULL,
	`tpa` real NOT NULL,
	`ftm` real NOT NULL,
	`fta` real NOT NULL,
	`orb` real NOT NULL,
	`drb` real NOT NULL,
	`ast` real NOT NULL,
	`tov` real NOT NULL,
	`stl` real NOT NULL,
	`blk` real NOT NULL,
	`pf` real NOT NULL,
	`pts` real NOT NULL,
	`per` real NOT NULL,
	PRIMARY KEY(`player_id`, `season`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_value` (
	`player_id` integer PRIMARY KEY NOT NULL,
	`formula_version` text NOT NULL,
	`true_value` real NOT NULL,
	`offense_score` real NOT NULL,
	`defense_score` real NOT NULL,
	`rebound_score` real NOT NULL,
	`durability_score` real NOT NULL,
	`foul_risk` real NOT NULL,
	`computed_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `players` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`snapshot_id` integer NOT NULL,
	`bbgm_pid` integer NOT NULL,
	`name` text NOT NULL,
	`pos` text NOT NULL,
	`tid` integer NOT NULL,
	`age` integer NOT NULL,
	`born_year` integer NOT NULL,
	`contract_amount` real NOT NULL,
	`contract_exp` integer NOT NULL,
	`draft_year` integer NOT NULL,
	`jersey_number` text,
	`injury_json` text,
	`awards_json` text,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_snapshot_bbgm_pid` ON `players` (`snapshot_id`,`bbgm_pid`);--> statement-breakpoint
CREATE TABLE `saved_lineups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`snapshot_id` integer NOT NULL,
	`team_tid` integer,
	`name` text NOT NULL,
	`pg_pid` integer NOT NULL,
	`sg_pid` integer NOT NULL,
	`sf_pid` integer NOT NULL,
	`pf_pid` integer NOT NULL,
	`c_pid` integer NOT NULL,
	`notes` text,
	`synergy_off` real,
	`synergy_def` real,
	`synergy_reb` real,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`season` integer NOT NULL,
	`imported_at` text NOT NULL,
	`source_filename` text NOT NULL,
	`raw_meta` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `teams` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`snapshot_id` integer NOT NULL,
	`bbgm_tid` integer NOT NULL,
	`abbrev` text NOT NULL,
	`name` text NOT NULL,
	`region` text NOT NULL,
	`cap_used` real NOT NULL,
	`cap_max` real NOT NULL,
	`facilities_lvl` integer NOT NULL,
	`coaching_lvl` integer NOT NULL,
	`scouting_lvl` integer NOT NULL,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teams_snapshot_bbgm_tid` ON `teams` (`snapshot_id`,`bbgm_tid`);