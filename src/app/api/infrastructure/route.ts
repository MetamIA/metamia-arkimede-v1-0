import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { infrastructure } from '@/db/schema';
import { eq, like, and, or } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const Type = searchParams.get('Type') || searchParams.get('type');
    const location = searchParams.get('location');
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);
    const offset = parseInt(searchParams.get('offset') ?? '0');

    // Single record by ID
    if (id) {
      if (isNaN(parseInt(id))) {
        return NextResponse.json(
          { error: 'Valid ID is required', code: 'INVALID_ID' },
          { status: 400 }
        );
      }

      const record = await db
        .select()
        .from(infrastructure)
        .where(eq(infrastructure.id, parseInt(id)))
        .limit(1);

      if (record.length === 0) {
        return NextResponse.json(
          { error: 'Infrastructure not found', code: 'NOT_FOUND' },
          { status: 404 }
        );
      }

      return NextResponse.json(record[0], { status: 200 });
    }

    // Build query with filters
    const conditions = [];

    if (Type) {
      conditions.push(eq(infrastructure.Type, Type));
    }

    if (location) {
      conditions.push(eq(infrastructure.location, location));
    }

    if (status) {
      conditions.push(eq(infrastructure.status, status));
    }

    if (search) {
      conditions.push(
        or(
          like(infrastructure.name, `%${search}%`),
          like(infrastructure.applications, `%${search}%`),
          like(infrastructure.specifications, `%${search}%`)
        )
      );
    }

    let query = db.select().from(infrastructure);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const results = await query.limit(limit).offset(offset);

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
      const { name, Type, location, specifications, applications, status, notes } = body;
  
      // Validate required fields
      if (!name || typeof name !== 'string' || name.trim() === '') {
        return NextResponse.json(
          { error: 'Name is required and must not be empty', code: 'MISSING_NAME' },
          { status: 400 }
        );
      }
  
      // Prepare insert data with auto-generated fields
      const now = new Date().toISOString();
      const insertData = {
        name: name.trim(),
        Type: Type?.trim() || body.type?.trim() || null,
        location: location?.trim() || null,
        specifications: specifications?.trim() || null,
        applications: applications?.trim() || null,
        status: status?.trim() || null,
        notes: notes?.trim() || null,
        createdAt: now,
        updatedAt: now,
      };
  
      const newInfrastructure = await db
        .insert(infrastructure)
        .values(insertData)
        .returning();
  
      return NextResponse.json(newInfrastructure[0], { status: 201 });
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
      const searchParams = request.nextUrl.searchParams;
      const id = searchParams.get('id');
  
      // Validate ID
      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { error: 'Valid ID is required', code: 'INVALID_ID' },
          { status: 400 }
        );
      }
  
      // Check if infrastructure exists
      const existing = await db
        .select()
        .from(infrastructure)
        .where(eq(infrastructure.id, parseInt(id)))
        .limit(1);
  
      if (existing.length === 0) {
        return NextResponse.json(
          { error: 'Infrastructure not found', code: 'NOT_FOUND' },
          { status: 404 }
        );
      }
  
      const body = await request.json();
      const { name, Type, location, specifications, applications, status, notes } = body;
  
      // Prepare update data
      const updateData: any = {
        updatedAt: new Date().toISOString(),
      };
  
      if (name !== undefined) {
        if (typeof name !== 'string' || name.trim() === '') {
          return NextResponse.json(
            { error: 'Name must not be empty', code: 'INVALID_NAME' },
            { status: 400 }
          );
        }
        updateData.name = name.trim();
      }
  
      if (Type !== undefined) {
        updateData.Type = Type?.trim() || null;
      } else if (body.type !== undefined) {
        updateData.Type = body.type?.trim() || null;
      }

    if (location !== undefined) {
      updateData.location = location?.trim() || null;
    }

    if (specifications !== undefined) {
      updateData.specifications = specifications?.trim() || null;
    }

    if (applications !== undefined) {
      updateData.applications = applications?.trim() || null;
    }

    if (status !== undefined) {
      updateData.status = status?.trim() || null;
    }

    if (notes !== undefined) {
      updateData.notes = notes?.trim() || null;
    }

    const updated = await db
      .update(infrastructure)
      .set(updateData)
      .where(eq(infrastructure.id, parseInt(id)))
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
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    // Check if infrastructure exists
    const existing = await db
      .select()
      .from(infrastructure)
      .where(eq(infrastructure.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json(
        { error: 'Infrastructure not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    const deleted = await db
      .delete(infrastructure)
      .where(eq(infrastructure.id, parseInt(id)))
      .returning();

    return NextResponse.json(
      {
        message: 'Infrastructure deleted successfully',
        deleted: deleted[0],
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