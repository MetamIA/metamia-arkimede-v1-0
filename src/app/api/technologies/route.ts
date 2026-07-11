import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { technologies } from '@/db/schema';
import { eq, like, and, or } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const category = searchParams.get('category');
    const vendor = searchParams.get('vendor');
    const processL1 = searchParams.get('processL1');
    const processL2 = searchParams.get('processL2');
    const search = searchParams.get('search');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);
    const offset = parseInt(searchParams.get('offset') ?? '0');

    // Single record by ID
    if (id) {
      if (isNaN(parseInt(id))) {
        return NextResponse.json({ 
          error: 'Valid ID is required',
          code: 'INVALID_ID' 
        }, { status: 400 });
      }

      const technology = await db.select()
        .from(technologies)
        .where(eq(technologies.id, parseInt(id)))
        .limit(1);

      if (technology.length === 0) {
        return NextResponse.json({ 
          error: 'Technology not found',
          code: 'NOT_FOUND' 
        }, { status: 404 });
      }

      return NextResponse.json(technology[0]);
    }

    // List with filters
    let query = db.select().from(technologies);
    const conditions = [];

    // Search filter
    if (search) {
      conditions.push(
        or(
          like(technologies.name, `%${search}%`),
          like(technologies.vendor, `%${search}%`)
        )
      );
    }

    // Category filter
    if (category) {
      conditions.push(eq(technologies.category, category));
    }

    // Vendor filter
    if (vendor) {
      conditions.push(eq(technologies.vendor, vendor));
    }

    // Process filters
    if (processL1) {
      conditions.push(eq(technologies.processL1, processL1));
    }

    if (processL2) {
      conditions.push(eq(technologies.processL2, processL2));
    }

    // Apply all conditions
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const results = await query.limit(limit).offset(offset);
    return NextResponse.json(results);

  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, category, vendor, version, iconName, layerL0, processL1, processL2, processL3 } = body;

    // Validate required fields
    if (!name || name.trim() === '') {
      return NextResponse.json({ 
        error: 'Name is required and cannot be empty',
        code: 'MISSING_REQUIRED_FIELD' 
      }, { status: 400 });
    }

    // Prepare insert data
    const now = new Date().toISOString();
    const insertData = {
      name: name.trim(),
      category: category || null,
      vendor: vendor || null,
      version: version || null,
      iconName: iconName || null,
      layerL0: layerL0 || null,
      processL1: processL1 || null,
      processL2: processL2 || null,
      processL3: processL3 || null,
      createdAt: now,
      updatedAt: now,
    };

    const newTechnology = await db.insert(technologies)
      .values(insertData)
      .returning();

    return NextResponse.json(newTechnology[0], { status: 201 });

  } catch (error) {
    console.error('POST error:', error);
    
    // Handle unique constraint violation
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      return NextResponse.json({ 
        error: 'A technology with this name already exists',
        code: 'DUPLICATE_NAME' 
      }, { status: 400 });
    }

    return NextResponse.json({ 
      error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json({ 
        error: 'Valid ID is required',
        code: 'INVALID_ID' 
      }, { status: 400 });
    }

    // Check if technology exists
    const existing = await db.select()
      .from(technologies)
      .where(eq(technologies.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ 
        error: 'Technology not found',
        code: 'NOT_FOUND' 
      }, { status: 404 });
    }

    const body = await request.json();
    const { name, category, vendor, version, iconName, layerL0, processL1, processL2, processL3 } = body;

    // Prepare update data
    const updateData: any = {
      updatedAt: new Date().toISOString(),
    };

    if (name !== undefined) {
      if (name.trim() === '') {
        return NextResponse.json({ 
          error: 'Name cannot be empty',
          code: 'INVALID_NAME' 
        }, { status: 400 });
      }
      updateData.name = name.trim();
    }

    if (category !== undefined) updateData.category = category;
    if (vendor !== undefined) updateData.vendor = vendor;
    if (version !== undefined) updateData.version = version;
    if (iconName !== undefined) updateData.iconName = iconName;
    if (layerL0 !== undefined) updateData.layerL0 = layerL0;
    if (processL1 !== undefined) updateData.processL1 = processL1;
    if (processL2 !== undefined) updateData.processL2 = processL2;
    if (processL3 !== undefined) updateData.processL3 = processL3;

    const updated = await db.update(technologies)
      .set(updateData)
      .where(eq(technologies.id, parseInt(id)))
      .returning();

    return NextResponse.json(updated[0]);

  } catch (error) {
    console.error('PUT error:', error);

    // Handle unique constraint violation
    if (error instanceof Error && error.message.includes('UNIQUE')) {
      return NextResponse.json({ 
        error: 'A technology with this name already exists',
        code: 'DUPLICATE_NAME' 
      }, { status: 400 });
    }

    return NextResponse.json({ 
      error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json({ 
        error: 'Valid ID is required',
        code: 'INVALID_ID' 
      }, { status: 400 });
    }

    // Check if technology exists
    const existing = await db.select()
      .from(technologies)
      .where(eq(technologies.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ 
        error: 'Technology not found',
        code: 'NOT_FOUND' 
      }, { status: 404 });
    }

    const deleted = await db.delete(technologies)
      .where(eq(technologies.id, parseInt(id)))
      .returning();

    return NextResponse.json({ 
      message: 'Technology deleted successfully',
      technology: deleted[0]
    });

  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error')
    }, { status: 500 });
  }
}