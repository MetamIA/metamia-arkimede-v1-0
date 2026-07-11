CREATE TABLE `solution_components` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`component_id` text NOT NULL,
	`component_type` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`layer` text,
	`environment` text,
	`ip_address` text,
	`hostname` text,
	`os` text,
	`cpu` text,
	`ram_gb` text,
	`storage_gb` text,
	`location` text,
	`provider` text,
	`network_zone` text,
	`vlan` text,
	`target` text,
	`port` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `solution_components_component_id_unique` ON `solution_components` (`component_id`);