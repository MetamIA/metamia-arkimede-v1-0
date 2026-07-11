import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { changelogs } from '@/db/schema';
import { eq, and, desc } from 'drizzle-orm';

const VALID_ACTION_TYPES = ['document_parse', 'manual_edit', 'rollback'];
const VALID_ENTITY_TYPES = ['application', 'technology', 'infrastructure'];
const VALID_STATUSES = ['pending', 'approved', 'rejected', 'applied'];

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    // Single changelog fetch
    if (id) {
      const changelogId = parseInt(id);
      if (isNaN(changelogId)) {
        return NextResponse.json(
          { error: 'Valid ID is required', code: 'INVALID_ID' },
          { status: 400 }
        );
      }

      const changelog = await db
        .select()
        .from(changelogs)
        .where(eq(changelogs.id, changelogId))
        .limit(1);

      if (changelog.length === 0) {
        return NextResponse.json(
          { error: 'Changelog not found', code: 'NOT_FOUND' },
          { status: 404 }
        );
      }

      return NextResponse.json(changelog[0], { status: 200 });
    }

    // List changelogs with filtering
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '20'), 100);
    const offset = parseInt(searchParams.get('offset') ?? '0');
    const entityType = searchParams.get('entity_type');
    const status = searchParams.get('status');
    const actionType = searchParams.get('action_type');
    const snapshotId = searchParams.get('snapshot_id');

    // Build filter conditions
    const conditions = [];

    if (entityType) {
      if (!VALID_ENTITY_TYPES.includes(entityType)) {
        return NextResponse.json(
          { 
            error: `Invalid entity_type. Must be one of: ${VALID_ENTITY_TYPES.join(', ')}`,
            code: 'INVALID_ENTITY_TYPE' 
          },
          { status: 400 }
        );
      }
      conditions.push(eq(changelogs.entityType, entityType));
    }

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { 
            error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
            code: 'INVALID_STATUS' 
          },
          { status: 400 }
        );
      }
      conditions.push(eq(changelogs.status, status));
    }

    if (actionType) {
      if (!VALID_ACTION_TYPES.includes(actionType)) {
        return NextResponse.json(
          { 
            error: `Invalid action_type. Must be one of: ${VALID_ACTION_TYPES.join(', ')}`,
            code: 'INVALID_ACTION_TYPE' 
          },
          { status: 400 }
        );
      }
      conditions.push(eq(changelogs.actionType, actionType));
    }

    if (snapshotId) {
      const parsedSnapshotId = parseInt(snapshotId);
      if (isNaN(parsedSnapshotId)) {
        return NextResponse.json(
          { error: 'Valid snapshot_id is required', code: 'INVALID_SNAPSHOT_ID' },
          { status: 400 }
        );
      }
      conditions.push(eq(changelogs.snapshotId, parsedSnapshotId));
    }

    // Execute query
    let query = db.select().from(changelogs);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const results = await query
      .orderBy(desc(changelogs.createdAt))
      .limit(limit)
      .offset(offset);

    return NextResponse.json(results, { status: 200 });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error as Error).message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { actionType, entityType, changes, entityId, entityAlias, confidence, snapshotId, status } = body;

    // Validate required fields
    if (!actionType) {
      return NextResponse.json(
        { error: 'actionType is required', code: 'MISSING_ACTION_TYPE' },
        { status: 400 }
      );
    }

    if (!entityType) {
      return NextResponse.json(
        { error: 'entityType is required', code: 'MISSING_ENTITY_TYPE' },
        { status: 400 }
      );
    }

    if (!changes) {
      return NextResponse.json(
        { error: 'changes is required', code: 'MISSING_CHANGES' },
        { status: 400 }
      );
    }

    // Validate enum values
    if (!VALID_ACTION_TYPES.includes(actionType)) {
      return NextResponse.json(
        { 
          error: `Invalid actionType. Must be one of: ${VALID_ACTION_TYPES.join(', ')}`,
          code: 'INVALID_ACTION_TYPE' 
        },
        { status: 400 }
      );
    }

    if (!VALID_ENTITY_TYPES.includes(entityType)) {
      return NextResponse.json(
        { 
          error: `Invalid entityType. Must be one of: ${VALID_ENTITY_TYPES.join(', ')}`,
          code: 'INVALID_ENTITY_TYPE' 
        },
        { status: 400 }
      );
    }

    if (status && !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { 
          error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
          code: 'INVALID_STATUS' 
        },
        { status: 400 }
      );
    }

    // Validate changes is an object
    if (typeof changes !== 'object' || Array.isArray(changes)) {
      return NextResponse.json(
        { error: 'changes must be a valid object', code: 'INVALID_CHANGES' },
        { status: 400 }
      );
    }

    // Validate confidence range
    if (confidence !== undefined && confidence !== null) {
      const confidenceNum = parseFloat(confidence);
      if (isNaN(confidenceNum) || confidenceNum < 0 || confidenceNum > 1) {
        return NextResponse.json(
          { error: 'confidence must be between 0 and 1', code: 'INVALID_CONFIDENCE' },
          { status: 400 }
        );
      }
    }

    // Validate entityId is integer if provided
    if (entityId !== undefined && entityId !== null) {
      const entityIdNum = parseInt(entityId);
      if (isNaN(entityIdNum)) {
        return NextResponse.json(
          { error: 'entityId must be a valid integer', code: 'INVALID_ENTITY_ID' },
          { status: 400 }
        );
      }
    }

    // Validate snapshotId is integer if provided
    if (snapshotId !== undefined && snapshotId !== null) {
      const snapshotIdNum = parseInt(snapshotId);
      if (isNaN(snapshotIdNum)) {
        return NextResponse.json(
          { error: 'snapshotId must be a valid integer', code: 'INVALID_SNAPSHOT_ID' },
          { status: 400 }
        );
      }
    }

    // Prepare insert data
    const insertData: any = {
      actionType,
      entityType,
      changes: JSON.stringify(changes),
      createdAt: new Date().toISOString(),
      status: status || 'pending'
    };

    if (entityId !== undefined && entityId !== null) {
      insertData.entityId = parseInt(entityId);
    }

    if (entityAlias) {
      insertData.entityAlias = entityAlias.trim();
    }

    if (confidence !== undefined && confidence !== null) {
      insertData.confidence = parseFloat(confidence);
    }

    if (snapshotId !== undefined && snapshotId !== null) {
      insertData.snapshotId = parseInt(snapshotId);
    }

    // Insert changelog
    const newChangelog = await db.insert(changelogs)
      .values(insertData)
      .returning();

    return NextResponse.json(newChangelog[0], { status: 201 });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error as Error).message },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const changelogId = parseInt(id);

    // Check if changelog exists
    const existing = await db
      .select()
      .from(changelogs)
      .where(eq(changelogs.id, changelogId))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json(
        { error: 'Changelog not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    const body = await request.json();
    const { status, confidence, entityAlias } = body;

    // Validate status if provided
    if (status && !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { 
          error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
          code: 'INVALID_STATUS' 
        },
        { status: 400 }
      );
    }

    // Validate confidence range if provided
    if (confidence !== undefined && confidence !== null) {
      const confidenceNum = parseFloat(confidence);
      if (isNaN(confidenceNum) || confidenceNum < 0 || confidenceNum > 1) {
        return NextResponse.json(
          { error: 'confidence must be between 0 and 1', code: 'INVALID_CONFIDENCE' },
          { status: 400 }
        );
      }
    }

    // Prepare update data
    const updateData: any = {};

    if (status) {
      updateData.status = status;
    }

    if (confidence !== undefined && confidence !== null) {
      updateData.confidence = parseFloat(confidence);
    }

    if (entityAlias !== undefined) {
      updateData.entityAlias = entityAlias ? entityAlias.trim() : null;
    }

    // Check if there's anything to update
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields to update', code: 'NO_UPDATE_FIELDS' },
        { status: 400 }
      );
    }

    // Update changelog
    const updated = await db
      .update(changelogs)
      .set(updateData)
      .where(eq(changelogs.id, changelogId))
      .returning();

    return NextResponse.json(updated[0], { status: 200 });
  } catch (error) {
    console.error('PUT error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error as Error).message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const changelogId = parseInt(id);

    // Check if changelog exists
    const existing = await db
      .select()
      .from(changelogs)
      .where(eq(changelogs.id, changelogId))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json(
        { error: 'Changelog not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    // Delete changelog
    const deleted = await db
      .delete(changelogs)
      .where(eq(changelogs.id, changelogId))
      .returning();

    return NextResponse.json(
      { 
        message: 'Changelog deleted successfully',
        changelog: deleted[0]
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error as Error).message },
      { status: 500 }
    );
  }
}