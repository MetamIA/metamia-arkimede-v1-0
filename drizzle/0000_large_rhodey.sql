CREATE TABLE `applications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`alias` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`technologies` text,
	`application_owner` text,
	`area` text,
	`licensing_model` text,
	`cots_custom` text,
	`status` text,
	`target` text,
	`cloud` text,
	`process_l1` text,
	`process_l2` text,
	`process_l3` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `applications_alias_unique` ON `applications` (`alias`);--> statement-breakpoint
CREATE TABLE `infrastructure` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`type` text,
	`location` text,
	`specifications` text,
	`applications` text,
	`status` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `technologies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`category` text,
	`vendor` text,
	`version` text,
	`icon_name` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `technologies_name_unique` ON `technologies` (`name`);