import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { applications, technologies, infrastructure, snapshots, changelogs } from "@/db/schema";
import { eq } from "drizzle-orm";

interface ParsedChange {
  type: "application" | "technology" | "infrastructure";
  action: "create" | "update";
  id?: number;
  alias?: string;
  data: Record<string, any>;
  confidence: number;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { changes } = body as { changes: ParsedChange[] };

    if (!changes || !Array.isArray(changes)) {
      return NextResponse.json(
        { error: "Invalid changes array" },
        { status: 400 }
      );
    }

    // ↩️ SISTEMA ROLLBACK: Crea snapshot pre-commit
    const currentApplications = await db.select().from(applications);
    const currentTechnologies = await db.select().from(technologies);
    const currentInfrastructure = await db.select().from(infrastructure);

    const snapshotData = {
      applications: currentApplications.map(({ id, ...rest }) => rest),
      technologies: currentTechnologies.map(({ id, ...rest }) => rest),
      infrastructure: currentInfrastructure.map(({ id, ...rest }) => rest),
    };

    const [snapshot] = await db.insert(snapshots).values({
      createdAt: new Date().toISOString(),
      description: `Pre-commit snapshot (${changes.length} changes)`,
      data: JSON.stringify(snapshotData),
      changesCount: changes.length,
    }).returning();

    const applied: ParsedChange[] = [];
    const errors: Array<{ change: ParsedChange; error: string }> = [];

    for (const change of changes) {
      try {
        const timestamp = new Date().toISOString();

        if (change.type === "application") {
          if (change.action === "create") {
            const [newApp] = await db.insert(applications).values({
              ...change.data,
              createdAt: timestamp,
              updatedAt: timestamp,
            }).returning();

            // 📝 LOG MODIFICHE: Crea changelog entry
            await db.insert(changelogs).values({
              createdAt: timestamp,
              actionType: "document_parse",
              entityType: "application",
              entityId: newApp.id,
              entityAlias: newApp.alias,
              changes: JSON.stringify({ action: "create", data: change.data }),
              confidence: change.confidence,
              snapshotId: snapshot.id,
              status: "applied",
            });

            applied.push(change);
          } else if (change.action === "update" && change.id) {
            // Get old data for changelog
            const [oldData] = await db.select().from(applications).where(eq(applications.id, change.id));
            
            const [updatedApp] = await db.update(applications)
              .set({ ...change.data, updatedAt: timestamp })
              .where(eq(applications.id, change.id))
              .returning();

            // 📝 LOG MODIFICHE: Crea changelog con before/after
            await db.insert(changelogs).values({
              createdAt: timestamp,
              actionType: "document_parse",
              entityType: "application",
              entityId: change.id,
              entityAlias: updatedApp.alias,
              changes: JSON.stringify({
                action: "update",
                before: oldData,
                after: change.data
              }),
              confidence: change.confidence,
              snapshotId: snapshot.id,
              status: "applied",
            });

            applied.push(change);
          }
        } else if (change.type === "technology") {
          if (change.action === "create") {
            const [newTech] = await db.insert(technologies).values({
              ...change.data,
              createdAt: timestamp,
              updatedAt: timestamp,
            }).returning();

            await db.insert(changelogs).values({
              createdAt: timestamp,
              actionType: "document_parse",
              entityType: "technology",
              entityId: newTech.id,
              entityAlias: newTech.name,
              changes: JSON.stringify({ action: "create", data: change.data }),
              confidence: change.confidence,
              snapshotId: snapshot.id,
              status: "applied",
            });

            applied.push(change);
          } else if (change.action === "update" && change.id) {
            const [oldData] = await db.select().from(technologies).where(eq(technologies.id, change.id));
            
            const [updatedTech] = await db.update(technologies)
              .set({ ...change.data, updatedAt: timestamp })
              .where(eq(technologies.id, change.id))
              .returning();

            await db.insert(changelogs).values({
              createdAt: timestamp,
              actionType: "document_parse",
              entityType: "technology",
              entityId: change.id,
              entityAlias: updatedTech.name,
              changes: JSON.stringify({
                action: "update",
                before: oldData,
                after: change.data
              }),
              confidence: change.confidence,
              snapshotId: snapshot.id,
              status: "applied",
            });

            applied.push(change);
          }
        } else if (change.type === "infrastructure") {
          if (change.action === "create") {
            const [newInfra] = await db.insert(infrastructure).values({
              ...change.data,
              createdAt: timestamp,
              updatedAt: timestamp,
            }).returning();

            await db.insert(changelogs).values({
              createdAt: timestamp,
              actionType: "document_parse",
              entityType: "infrastructure",
              entityId: newInfra.id,
              entityAlias: newInfra.name,
              changes: JSON.stringify({ action: "create", data: change.data }),
              confidence: change.confidence,
              snapshotId: snapshot.id,
              status: "applied",
            });

            applied.push(change);
          } else if (change.action === "update" && change.id) {
            const [oldData] = await db.select().from(infrastructure).where(eq(infrastructure.id, change.id));
            
            const [updatedInfra] = await db.update(infrastructure)
              .set({ ...change.data, updatedAt: timestamp })
              .where(eq(infrastructure.id, change.id))
              .returning();

            await db.insert(changelogs).values({
              createdAt: timestamp,
              actionType: "document_parse",
              entityType: "infrastructure",
              entityId: change.id,
              entityAlias: updatedInfra.name,
              changes: JSON.stringify({
                action: "update",
                before: oldData,
                after: change.data
              }),
              confidence: change.confidence,
              snapshotId: snapshot.id,
              status: "applied",
            });

            applied.push(change);
          }
        }
      } catch (error) {
        errors.push({
          change,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      success: true,
      applied,
      errors,
      snapshotId: snapshot.id,
      message: `${applied.length} modifiche applicate. Snapshot #${snapshot.id} creato per rollback.`
    });
  } catch (error) {
    console.error("Commit changes error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to commit changes" },
      { status: 500 }
    );
  }
}