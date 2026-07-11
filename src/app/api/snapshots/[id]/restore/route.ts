import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { snapshots, applications, technologies, infrastructure } from '@/db/schema';
import { eq } from 'drizzle-orm';

interface SnapshotData {
  applications: Array<{
    alias: string;
    name: string;
    description?: string | null;
    technologies?: string | null;
    applicationOwner?: string | null;
    area?: string | null;
    licensingModel?: string | null;
    cotsCustom?: string | null;
    status?: string | null;
    target?: string | null;
    cloud?: string | null;
    processL1?: string | null;
    processL2?: string | null;
    processL3?: string | null;
    notes?: string | null;
    mainApplication?: string | null;
    layerL0?: string | null;
    primaryTechnologies?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  technologies: Array<{
    name: string;
    category?: string | null;
    vendor?: string | null;
    version?: string | null;
    iconName?: string | null;
    layerL0?: string | null;
    processL1?: string | null;
    processL2?: string | null;
    processL3?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  infrastructure: Array<{
    name: string;
    type?: string | null;
    location?: string | null;
    specifications?: string | null;
    applications?: string | null;
    status?: string | null;
    notes?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { 
          error: 'Valid ID is required',
          code: 'INVALID_ID' 
        },
        { status: 400 }
      );
    }

    const snapshotId = parseInt(id);

    const snapshot = await db.select()
      .from(snapshots)
      .where(eq(snapshots.id, snapshotId))
      .limit(1);

    if (snapshot.length === 0) {
      return NextResponse.json(
        { 
          error: 'Snapshot not found',
          code: 'SNAPSHOT_NOT_FOUND' 
        },
        { status: 404 }
      );
    }

    const snapshotRecord = snapshot[0];
    let snapshotData: SnapshotData;

    try {
      snapshotData = typeof snapshotRecord.data === 'string' 
        ? JSON.parse(snapshotRecord.data) 
        : snapshotRecord.data;
    } catch (error) {
      return NextResponse.json(
        { 
          error: 'Invalid snapshot data format',
          code: 'INVALID_SNAPSHOT_DATA' 
        },
        { status: 400 }
      );
    }

    if (!snapshotData.applications || !snapshotData.technologies || !snapshotData.infrastructure) {
      return NextResponse.json(
        { 
          error: 'Snapshot data missing required tables',
          code: 'INCOMPLETE_SNAPSHOT_DATA' 
        },
        { status: 400 }
      );
    }

    const currentApplications = await db.select().from(applications);
    const currentTechnologies = await db.select().from(technologies);
    const currentInfrastructure = await db.select().from(infrastructure);

    const preRestoreData = {
      applications: currentApplications.map(({ id, ...rest }) => rest),
      technologies: currentTechnologies.map(({ id, ...rest }) => rest),
      infrastructure: currentInfrastructure.map(({ id, ...rest }) => rest),
    };

    const totalChanges = currentApplications.length + currentTechnologies.length + currentInfrastructure.length;

    const preRestoreSnapshot = await db.insert(snapshots)
      .values({
        createdAt: new Date().toISOString(),
        description: `Pre-restore snapshot (before restoring snapshot #${snapshotId})`,
        data: JSON.stringify(preRestoreData),
        changesCount: totalChanges,
      })
      .returning();

    await db.delete(applications);
    await db.delete(technologies);
    await db.delete(infrastructure);

    let restoredApplicationsCount = 0;
    let restoredTechnologiesCount = 0;
    let restoredInfrastructureCount = 0;

    if (snapshotData.applications.length > 0) {
      for (const app of snapshotData.applications) {
        if (!app.alias || !app.name || !app.createdAt || !app.updatedAt) {
          console.warn('Skipping invalid application record:', app);
          continue;
        }

        await db.insert(applications).values({
          alias: app.alias,
          name: app.name,
          description: app.description || null,
          technologies: app.technologies || null,
          applicationOwner: app.applicationOwner || null,
          area: app.area || null,
          licensingModel: app.licensingModel || null,
          cotsCustom: app.cotsCustom || null,
          status: app.status || null,
          target: app.target || null,
          cloud: app.cloud || null,
          processL1: app.processL1 || null,
          processL2: app.processL2 || null,
          processL3: app.processL3 || null,
          notes: app.notes || null,
          mainApplication: app.mainApplication || null,
          layerL0: app.layerL0 || null,
          primaryTechnologies: app.primaryTechnologies || null,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
        });
        restoredApplicationsCount++;
      }
    }

    if (snapshotData.technologies.length > 0) {
      for (const tech of snapshotData.technologies) {
        if (!tech.name || !tech.createdAt || !tech.updatedAt) {
          console.warn('Skipping invalid technology record:', tech);
          continue;
        }

        await db.insert(technologies).values({
          name: tech.name,
          category: tech.category || null,
          vendor: tech.vendor || null,
          version: tech.version || null,
          iconName: tech.iconName || null,
          layerL0: tech.layerL0 || null,
          processL1: tech.processL1 || null,
          processL2: tech.processL2 || null,
          processL3: tech.processL3 || null,
          createdAt: tech.createdAt,
          updatedAt: tech.updatedAt,
        });
        restoredTechnologiesCount++;
      }
    }

    if (snapshotData.infrastructure.length > 0) {
      for (const infra of snapshotData.infrastructure) {
        if (!infra.name || !infra.createdAt || !infra.updatedAt) {
          console.warn('Skipping invalid infrastructure record:', infra);
          continue;
        }

        await db.insert(infrastructure).values({
          name: infra.name,
          type: infra.type || null,
          location: infra.location || null,
          specifications: infra.specifications || null,
          applications: infra.applications || null,
          status: infra.status || null,
          notes: infra.notes || null,
          createdAt: infra.createdAt,
          updatedAt: infra.updatedAt,
        });
        restoredInfrastructureCount++;
      }
    }

    return NextResponse.json({
      message: 'Snapshot restored successfully',
      snapshotId: snapshotId,
      preRestoreSnapshotId: preRestoreSnapshot[0].id,
      restoredCounts: {
        applications: restoredApplicationsCount,
        technologies: restoredTechnologiesCount,
        infrastructure: restoredInfrastructureCount,
      },
    }, { status: 200 });

  } catch (error) {
    console.error('POST restore error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error'),
        code: 'INTERNAL_ERROR'
      },
      { status: 500 }
    );
  }
}