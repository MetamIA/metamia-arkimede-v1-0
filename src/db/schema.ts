import { sqliteTable, integer, text, real } from 'drizzle-orm/sqlite-core';

// Capabilities table - L0/L1/L2/L3 mapping from Excel "1.Capabilities"
export const capabilities = sqliteTable('capabilities', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  l0: text('l0').notNull(),
  l1: text('l1').notNull(),
  l2: text('l2').notNull(),
  l3: text('l3').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add applications table
export const applications = sqliteTable('applications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  alias: text('alias').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  technologies: text('technologies'),
  applicationOwner: text('application_owner'),
  area: text('area'),
  licensingModel: text('licensing_model'),
  cotsCustom: text('cots_custom'),
  status: text('status'),
  target: text('target'),
  cloud: text('cloud'),
  processL1: text('process_l1'),
  processL2: text('process_l2'),
  processL3: text('process_l3'),
  notes: text('notes'),
  mainApplication: text('main_application'),
  layerL0: text('layer_l0'),
  primaryTechnologies: text('primary_technologies'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add technologies table
export const technologies = sqliteTable('technologies', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  category: text('category'),
  vendor: text('vendor'),
  version: text('version'),
  iconName: text('icon_name'),
  layerL0: text('layer_l0'),
  processL1: text('process_l1'),
  processL2: text('process_l2'),
  processL3: text('process_l3'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add infrastructure table
export const infrastructure = sqliteTable('infrastructure', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  Type: text('Type'),
  location: text('location'),
  specifications: text('specifications'),
  applications: text('applications'),
  status: text('status'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add snapshots table
export const snapshots = sqliteTable('snapshots', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  createdAt: text('created_at').notNull(),
  description: text('description'),
  data: text('data', { mode: 'json' }).notNull(),
  changesCount: integer('changes_count').notNull(),
});

// Add changelogs table
export const changelogs = sqliteTable('changelogs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  createdAt: text('created_at').notNull(),
  actionType: text('action_type').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: integer('entity_id'),
  entityAlias: text('entity_alias'),
  changes: text('changes', { mode: 'json' }).notNull(),
  confidence: real('confidence'),
  snapshotId: integer('snapshot_id').references(() => snapshots.id),
  status: text('status').notNull().default('pending'),
});

// Add farms table
export const farms = sqliteTable('farms', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  Type: text('Type'),
  location: text('location'),
  Hosting: text('Hosting'),
  provider: text('provider'),
  description: text('description'),
  technologies: text('technologies'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add machines table
export const machines = sqliteTable('machines', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  farmId: integer('farm_id').notNull().references(() => farms.id),
  name: text('name').notNull(),
  hostname: text('hostname'),
  Type: text('Type'),
  os: text('os'),
  cpu: text('cpu'),
  ramGb: text('ram_gb'),
  storageGb: text('storage_gb'),
  ipAddress: text('ip_address'),
  provider: text('provider'),
  status: text('status'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add solution_components table
export const solutionComponents = sqliteTable('solution_components', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  componentId: text('component_id').notNull().unique(),
  componentType: text('component_type').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  layer: text('layer'),
  environment: text('environment'),
  ipAddress: text('ip_address'),
  hostname: text('hostname'),
  os: text('os'),
  cpu: text('cpu'),
  ramGb: text('ram_gb'),
  storageGb: text('storage_gb'),
  location: text('location'),
  provider: text('provider'),
  networkZone: text('network_zone'),
  vlan: text('vlan'),
  target: text('target'),
  port: text('port'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Add settings table for dropdown values
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  category: text('category').notNull(),
  value: text('value').notNull(),
  sheet: text('sheet'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// Context Diagram Interactions - Application-level architecture
export const contextDiagramInteractions = sqliteTable('context_diagram_interactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  source: text('source').notNull(),
  target: text('target').notNull(),
  interaction: text('interaction').notNull(),
  direction: text('direction').notNull(),
  readWrite: text('read_write').notNull(),
  description: text('description'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});
