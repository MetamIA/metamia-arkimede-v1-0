CREATE TABLE `changelogs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`created_at` text NOT NULL,
	`action_type` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` integer,
	`entity_alias` text,
	`changes` text NOT NULL,
	`confidence` real,
	`snapshot_id` integer,
	`status` text DEFAULT 'pending' NOT NULL,
	FOREIGN KEY (`snapshot_id`) REFERENCES `snapshots`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`created_at` text NOT NULL,
	`description` text,
	`data` text NOT NULL,
	`changes_count` integer NOT NULL
);
