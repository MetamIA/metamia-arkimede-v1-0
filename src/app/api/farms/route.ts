import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { farms } from '@/db/schema';
import { eq, like, and, or } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    // Single farm by ID
    if (id) {
      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { error: 'Valid ID is required', code: 'INVALID_ID' },
          { status: 400 }
        );
      }

      const farm = await db
        .select()
        .from(farms)
        .where(eq(farms.id, parseInt(id)))
        .limit(1);

      if (farm.length === 0) {
        return NextResponse.json(
          { error: 'Farm not found', code: 'FARM_NOT_FOUND' },
          { status: 404 }
        );
      }

      return NextResponse.json(farm[0], { status: 200 });
    }

    // List farms with pagination, search, and filters
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);
    const offset = parseInt(searchParams.get('offset') ?? '0');
    const search = searchParams.get('search');
    const Type = searchParams.get('Type') || searchParams.get('type');
    const Hosting = searchParams.get('Hosting') || searchParams.get('cloudType');
    const location = searchParams.get('location');

    let query = db.select().from(farms);

    // Build conditions array
    const conditions = [];

    // Search condition
    if (search) {
      conditions.push(
        or(
          like(farms.name, `%${search}%`),
          like(farms.description, `%${search}%`)
        )
      );
    }

    // Filter conditions
    if (Type) {
      conditions.push(eq(farms.Type, Type));
    }

    if (Hosting) {
      conditions.push(eq(farms.Hosting, Hosting));
    }

    if (location) {
      conditions.push(eq(farms.location, location));
    }

    // Apply conditions if any exist
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const results = await query.limit(limit).offset(offset);

    return NextResponse.json(results, { status: 200 });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + error.message },
      { status: 500 }
    );
  }
}

  export async function POST(request: NextRequest) {
    try {
      const body = await request.json();
      const { name, Type, location, Hosting, description, technologies } = body;
  
      // Validate required field
      if (!name || typeof name !== 'string' || name.trim() === '') {
        return NextResponse.json(
          { error: 'Name is required and cannot be empty', code: 'MISSING_NAME' },
          { status: 400 }
        );
      }
  
      // Sanitize and prepare data
      const now = new Date().toISOString();
      const farmData = {
        name: name.trim(),
        Type: Type?.trim() || body.type?.trim() || null,
        location: location?.trim() || null,
        Hosting: Hosting?.trim() || body.cloudType?.trim() || null,
        description: description?.trim() || null,
        technologies: technologies?.trim() || null,
        createdAt: now,
        updatedAt: now,
      };
  
      const newFarm = await db.insert(farms).values(farmData).returning();
  
      return NextResponse.json(newFarm[0], { status: 201 });
    } catch (error) {
      console.error('POST error:', error);
      return NextResponse.json(
        { error: 'Internal server error: ' + error.message },
        { status: 500 }
      );
    }
  }
  
  export async function PUT(request: NextRequest) {
    try {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get('id');
  
      // Validate ID
      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { error: 'Valid ID is required', code: 'INVALID_ID' },
          { status: 400 }
        );
      }
  
      const body = await request.json();
      const { name, Type, location, Hosting, description, technologies } = body;
  
      // Check if farm exists
      const existingFarm = await db
        .select()
        .from(farms)
        .where(eq(farms.id, parseInt(id)))
        .limit(1);
  
      if (existingFarm.length === 0) {
        return NextResponse.json(
          { error: 'Farm not found', code: 'FARM_NOT_FOUND' },
          { status: 404 }
        );
      }
  
      // Validate name if provided
      if (name !== undefined && (typeof name !== 'string' || name.trim() === '')) {
        return NextResponse.json(
          { error: 'Name cannot be empty', code: 'INVALID_NAME' },
          { status: 400 }
        );
      }
  
      // Prepare update data
      const updateData: any = {
        updatedAt: new Date().toISOString(),
      };
  
      if (name !== undefined) updateData.name = name.trim();
      if (Type !== undefined) updateData.Type = Type?.trim() || null;
      else if (body.type !== undefined) updateData.Type = body.type?.trim() || null;
      
      if (location !== undefined) updateData.location = location?.trim() || null;
      
      if (Hosting !== undefined) updateData.Hosting = Hosting?.trim() || null;
      else if (body.cloudType !== undefined) updateData.Hosting = body.cloudType?.trim() || null;
      
      if (description !== undefined) updateData.description = description?.trim() || null;
      if (technologies !== undefined) updateData.technologies = technologies?.trim() || null;
  
      const updated = await db
        .update(farms)
        .set(updateData)
        .where(eq(farms.id, parseInt(id)))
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

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    // Check if farm exists
    const existingFarm = await db
      .select()
      .from(farms)
      .where(eq(farms.id, parseInt(id)))
      .limit(1);

    if (existingFarm.length === 0) {
      return NextResponse.json(
        { error: 'Farm not found', code: 'FARM_NOT_FOUND' },
        { status: 404 }
      );
    }

    const deleted = await db
      .delete(farms)
      .where(eq(farms.id, parseInt(id)))
      .returning();

    return NextResponse.json(
      {
        message: 'Farm deleted successfully',
        farm: deleted[0],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + error.message },
      { status: 500 }
    );
  }
}