import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { applications } from '@/db/schema';
import { eq, like, and, or } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    
    // Single record fetch by ID
    if (id) {
      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json({ 
          error: "Valid ID is required",
          code: "INVALID_ID" 
        }, { status: 400 });
      }

      const application = await db.select()
        .from(applications)
        .where(eq(applications.id, parseInt(id)))
        .limit(1);

      if (application.length === 0) {
        return NextResponse.json({ 
          error: 'Application not found',
          code: 'NOT_FOUND' 
        }, { status: 404 });
      }

      return NextResponse.json(application[0]);
    }

    // List with filters, search, and pagination
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);
    const offset = parseInt(searchParams.get('offset') ?? '0');
    const search = searchParams.get('search');
    const status = searchParams.get('status');
    const cloud = searchParams.get('cloud');
    const area = searchParams.get('area');
    const target = searchParams.get('target');

    let query = db.select().from(applications);

    // Build filter conditions
    const conditions = [];

    if (search) {
      conditions.push(
        or(
          like(applications.name, `%${search}%`),
          like(applications.alias, `%${search}%`),
          like(applications.description, `%${search}%`),
          like(applications.area, `%${search}%`)
        )
      );
    }

    if (status) {
      conditions.push(eq(applications.status, status));
    }

    if (cloud) {
      conditions.push(eq(applications.cloud, cloud));
    }

    if (area) {
      conditions.push(eq(applications.area, area));
    }

    if (target) {
      conditions.push(eq(applications.target, target));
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
      error: 'Internal server error: ' + error.message 
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { alias, name, description, technologies, primaryTechnologies, applicationOwner, area, licensingModel, cotsCustom, status, target, cloud, processL1, processL2, processL3, notes, mainApplication, layerL0 } = body;

    // Validate required fields
    if (!alias || alias.trim() === '') {
      return NextResponse.json({ 
        error: "Alias is required and cannot be empty",
        code: "MISSING_ALIAS" 
      }, { status: 400 });
    }

    if (!name || name.trim() === '') {
      return NextResponse.json({ 
        error: "Name is required and cannot be empty",
        code: "MISSING_NAME" 
      }, { status: 400 });
    }

    // Sanitize inputs
    const sanitizedAlias = alias.trim();
    const sanitizedName = name.trim();

    // Prepare data with auto-generated fields
    const now = new Date().toISOString();
    const newApplication = await db.insert(applications)
      .values({
        alias: sanitizedAlias,
        name: sanitizedName,
        description: description?.trim() || null,
        technologies: technologies?.trim() || null,
        primaryTechnologies: primaryTechnologies?.trim() || null,
        applicationOwner: applicationOwner?.trim() || null,
        area: area?.trim() || null,
        licensingModel: licensingModel?.trim() || null,
        cotsCustom: cotsCustom?.trim() || null,
        status: status?.trim() || null,
        target: target?.trim() || null,
        cloud: cloud?.trim() || null,
        processL1: processL1?.trim() || null,
        processL2: processL2?.trim() || null,
        processL3: processL3?.trim() || null,
        notes: notes?.trim() || null,
        mainApplication: mainApplication?.trim() || null,
        layerL0: layerL0?.trim() || null,
        createdAt: now,
        updatedAt: now
      })
      .returning();

    return NextResponse.json(newApplication[0], { status: 201 });

  } catch (error) {
    console.error('POST error:', error);
    
    // Handle unique constraint violation for alias
    if (error.message && error.message.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ 
        error: 'An application with this alias already exists',
        code: 'DUPLICATE_ALIAS' 
      }, { status: 400 });
    }

    return NextResponse.json({ 
      error: 'Internal server error: ' + error.message 
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    // Validate ID parameter
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json({ 
        error: "Valid ID is required",
        code: "INVALID_ID" 
      }, { status: 400 });
    }

    // Check if application exists
    const existing = await db.select()
      .from(applications)
      .where(eq(applications.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ 
        error: 'Application not found',
        code: 'NOT_FOUND' 
      }, { status: 404 });
    }

    const body = await request.json();
    const updates: any = {};

    // Only include provided fields in update
    if (body.alias !== undefined) updates.alias = body.alias.trim();
    if (body.name !== undefined) updates.name = body.name.trim();
    if (body.description !== undefined) updates.description = body.description?.trim() || null;
    if (body.technologies !== undefined) updates.technologies = body.technologies?.trim() || null;
    if (body.primaryTechnologies !== undefined) updates.primaryTechnologies = body.primaryTechnologies?.trim() || null;
    if (body.applicationOwner !== undefined) updates.applicationOwner = body.applicationOwner?.trim() || null;
    if (body.area !== undefined) updates.area = body.area?.trim() || null;
    if (body.licensingModel !== undefined) updates.licensingModel = body.licensingModel?.trim() || null;
    if (body.cotsCustom !== undefined) updates.cotsCustom = body.cotsCustom?.trim() || null;
    if (body.status !== undefined) updates.status = body.status?.trim() || null;
    if (body.target !== undefined) updates.target = body.target?.trim() || null;
    if (body.cloud !== undefined) updates.cloud = body.cloud?.trim() || null;
    if (body.processL1 !== undefined) updates.processL1 = body.processL1?.trim() || null;
    if (body.processL2 !== undefined) updates.processL2 = body.processL2?.trim() || null;
    if (body.processL3 !== undefined) updates.processL3 = body.processL3?.trim() || null;
    if (body.notes !== undefined) updates.notes = body.notes?.trim() || null;
    if (body.mainApplication !== undefined) updates.mainApplication = body.mainApplication?.trim() || null;
    if (body.layerL0 !== undefined) updates.layerL0 = body.layerL0?.trim() || null;

    // Validate required fields if provided
    if (updates.alias !== undefined && updates.alias === '') {
      return NextResponse.json({ 
        error: "Alias cannot be empty",
        code: "INVALID_ALIAS" 
      }, { status: 400 });
    }

    if (updates.name !== undefined && updates.name === '') {
      return NextResponse.json({ 
        error: "Name cannot be empty",
        code: "INVALID_NAME" 
      }, { status: 400 });
    }

    // Always update updatedAt
    updates.updatedAt = new Date().toISOString();

    const updated = await db.update(applications)
      .set(updates)
      .where(eq(applications.id, parseInt(id)))
      .returning();

    return NextResponse.json(updated[0]);

  } catch (error) {
    console.error('PUT error:', error);

    // Handle unique constraint violation for alias
    if (error.message && error.message.includes('UNIQUE constraint failed')) {
      return NextResponse.json({ 
        error: 'An application with this alias already exists',
        code: 'DUPLICATE_ALIAS' 
      }, { status: 400 });
    }

    return NextResponse.json({ 
      error: 'Internal server error: ' + error.message 
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    // Validate ID parameter
    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json({ 
        error: "Valid ID is required",
        code: "INVALID_ID" 
      }, { status: 400 });
    }

    // Check if application exists
    const existing = await db.select()
      .from(applications)
      .where(eq(applications.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ 
        error: 'Application not found',
        code: 'NOT_FOUND' 
      }, { status: 404 });
    }

    const deleted = await db.delete(applications)
      .where(eq(applications.id, parseInt(id)))
      .returning();

    return NextResponse.json({
      message: 'Application deleted successfully',
      application: deleted[0]
    });

  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + error.message 
    }, { status: 500 });
  }
}