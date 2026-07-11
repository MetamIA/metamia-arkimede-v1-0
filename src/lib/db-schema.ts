import { db } from "@/db";
import { sql } from "drizzle-orm";

let cachedSchema: string | null = null;
let schemaCacheTime = 0;
const CACHE_TTL = 3600000; // 1 hour

export async function getDatabaseSchema(): Promise<string> {
  // Return cached if fresh
  if (cachedSchema && Date.now() - schemaCacheTime < CACHE_TTL) {
    return cachedSchema;
  }

  try {
    // Get all tables
    const tables = await db.all(
      sql`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name`
    );

    const schemaText: string[] = [];

    for (const table of tables as Array<{ name: string }>) {
      // Get columns for each table
      const columns = await db.all(sql`PRAGMA table_info(${sql.raw(table.name)})`);
      
      const columnInfo = (columns as Array<{
        name: string;
        type: string;
        notnull: number;
        pk: number;
      }>)
        .map((col) => {
          const nullable = col.notnull === 0 ? " (nullable)" : " (required)";
          const primary = col.pk === 1 ? " [PRIMARY KEY]" : "";
          return `  - ${col.name}: ${col.type}${nullable}${primary}`;
        })
        .join("\n");

      schemaText.push(`TABLE: ${table.name}\n${columnInfo}`);
    }

    cachedSchema = schemaText.join("\n\n");
    schemaCacheTime = Date.now();

    return cachedSchema;
  } catch (error) {
    console.error("Failed to fetch schema:", error);
    return "Schema unavailable";
  }
}

export function getSchemaDescription(): string {
  return `
Database Tables:
1. applications - Enterprise applications with details like name, description, technologies, owner, area, licensing model, status, cloud deployment, and business processes
2. technologies - Technologies used across applications with category, vendor, version, and icon information
3. infrastructure - Infrastructure resources like servers, VMs, storage, networks with type, location, specifications, and hosted applications

Key Columns:
- applications: id, alias, name, description, technologies, applicationOwner, area, licensingModel, cotsCustom, status, target, cloud, processL1, processL2, processL3, notes
- technologies: id, name, category, vendor, version, iconName
- infrastructure: id, name, type, location, specifications, applications, status, notes
`;
}
