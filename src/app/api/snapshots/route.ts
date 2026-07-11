import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { snapshots } from '@/db/schema';
import { eq, desc } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    // Single snapshot by ID
    if (id) {
      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { 
            error: 'Valid ID is required',
            code: 'INVALID_ID' 
          },
          { status: 400 }
        );
      }

      const snapshot = await db.select()
        .from(snapshots)
        .where(eq(snapshots.id, parseInt(id)))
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

      return NextResponse.json(snapshot[0], { status: 200 });
    }

    // List snapshots with pagination
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '10'), 100);
    const offset = parseInt(searchParams.get('offset') ?? '0');

    const results = await db.select()
      .from(snapshots)
      .orderBy(desc(snapshots.createdAt))
      .limit(limit)
      .offset(offset);

    return NextResponse.json(results, { status: 200 });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { description, data, changesCount } = body;

    // Validate required fields
    if (data === undefined || data === null) {
      return NextResponse.json(
        { 
          error: 'data field is required',
          code: 'MISSING_DATA' 
        },
        { status: 400 }
      );
    }

    if (typeof data !== 'object') {
      return NextResponse.json(
        { 
          error: 'data must be a valid object',
          code: 'INVALID_DATA_TYPE' 
        },
        { status: 400 }
      );
    }

    if (changesCount === undefined || changesCount === null) {
      return NextResponse.json(
        { 
          error: 'changesCount field is required',
          code: 'MISSING_CHANGES_COUNT' 
        },
        { status: 400 }
      );
    }

    if (typeof changesCount !== 'number' || changesCount < 0) {
      return NextResponse.json(
        { 
          error: 'changesCount must be a number >= 0',
          code: 'INVALID_CHANGES_COUNT' 
        },
        { status: 400 }
      );
    }

    // Create new snapshot
    const newSnapshot = await db.insert(snapshots)
      .values({
        description: description ?? null,
        data: JSON.stringify(data),
        changesCount,
        createdAt: new Date().toISOString()
      })
      .returning();

    return NextResponse.json(newSnapshot[0], { status: 201 });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    // Validate ID parameter
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { 
          error: 'Valid ID is required',
          code: 'INVALID_ID' 
        },
        { status: 400 }
      );
    }

    // Check if snapshot exists
    const existing = await db.select()
      .from(snapshots)
      .where(eq(snapshots.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json(
        { 
          error: 'Snapshot not found',
          code: 'SNAPSHOT_NOT_FOUND' 
        },
        { status: 404 }
      );
    }

    // Delete snapshot
    const deleted = await db.delete(snapshots)
      .where(eq(snapshots.id, parseInt(id)))
      .returning();

    return NextResponse.json(
      {
        message: 'Snapshot deleted successfully',
        snapshot: deleted[0]
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
      },
      { status: 500 }
    );
  }
}