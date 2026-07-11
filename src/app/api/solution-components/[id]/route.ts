import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { solutionComponents } from '@/db/schema';
import { eq, and, ne } from 'drizzle-orm';

const VALID_COMPONENT_TYPES = ['Server', 'VM', 'DB', 'Container', 'Client', 'LB', 'Firewall'];
const VALID_LAYERS = ['FE', 'BE', 'DATA'];

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const component = await db
      .select()
      .from(solutionComponents)
      .where(eq(solutionComponents.id, parseInt(id)))
      .limit(1);

    if (component.length === 0) {
      return NextResponse.json(
        { error: 'Solution component not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    return NextResponse.json(component[0], { status: 200 });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error') },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const componentId = parseInt(id);

    const existingComponent = await db
      .select()
      .from(solutionComponents)
      .where(eq(solutionComponents.id, componentId))
      .limit(1);

    if (existingComponent.length === 0) {
      return NextResponse.json(
        { error: 'Solution component not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    const body = await request.json();

    if (body.componentId !== undefined) {
      const trimmedComponentId = body.componentId.trim();
      
      if (!trimmedComponentId) {
        return NextResponse.json(
          { error: 'Component ID cannot be empty', code: 'INVALID_COMPONENT_ID' },
          { status: 400 }
        );
      }

      const duplicateCheck = await db
        .select()
        .from(solutionComponents)
        .where(
          and(
            eq(solutionComponents.componentId, trimmedComponentId),
            ne(solutionComponents.id, componentId)
          )
        )
        .limit(1);

      if (duplicateCheck.length > 0) {
        return NextResponse.json(
          { error: 'Component ID already exists', code: 'DUPLICATE_COMPONENT_ID' },
          { status: 400 }
        );
      }

      body.componentId = trimmedComponentId;
    }

    if (body.componentType !== undefined) {
      if (!VALID_COMPONENT_TYPES.includes(body.componentType)) {
        return NextResponse.json(
          { 
            error: `Invalid component type. Must be one of: ${VALID_COMPONENT_TYPES.join(', ')}`, 
            code: 'INVALID_COMPONENT_TYPE' 
          },
          { status: 400 }
        );
      }
    }

    if (body.layer !== undefined && body.layer !== null && body.layer !== '') {
      if (!VALID_LAYERS.includes(body.layer)) {
        return NextResponse.json(
          { 
            error: `Invalid layer. Must be one of: ${VALID_LAYERS.join(', ')}`, 
            code: 'INVALID_LAYER' 
          },
          { status: 400 }
        );
      }
    }

    if (body.name !== undefined && typeof body.name === 'string') {
      body.name = body.name.trim();
      if (!body.name) {
        return NextResponse.json(
          { error: 'Name cannot be empty', code: 'INVALID_NAME' },
          { status: 400 }
        );
      }
    }

    if (body.description !== undefined && typeof body.description === 'string') {
      body.description = body.description.trim() || null;
    }

    if (body.environment !== undefined && typeof body.environment === 'string') {
      body.environment = body.environment.trim() || null;
    }

    if (body.ipAddress !== undefined && typeof body.ipAddress === 'string') {
      body.ipAddress = body.ipAddress.trim() || null;
    }

    if (body.hostname !== undefined && typeof body.hostname === 'string') {
      body.hostname = body.hostname.trim() || null;
    }

    if (body.os !== undefined && typeof body.os === 'string') {
      body.os = body.os.trim() || null;
    }

    if (body.cpu !== undefined && typeof body.cpu === 'string') {
      body.cpu = body.cpu.trim() || null;
    }

    if (body.ramGb !== undefined && typeof body.ramGb === 'string') {
      body.ramGb = body.ramGb.trim() || null;
    }

    if (body.storageGb !== undefined && typeof body.storageGb === 'string') {
      body.storageGb = body.storageGb.trim() || null;
    }

    if (body.location !== undefined && typeof body.location === 'string') {
      body.location = body.location.trim() || null;
    }

    if (body.provider !== undefined && typeof body.provider === 'string') {
      body.provider = body.provider.trim() || null;
    }

    if (body.networkZone !== undefined && typeof body.networkZone === 'string') {
      body.networkZone = body.networkZone.trim() || null;
    }

    if (body.vlan !== undefined && typeof body.vlan === 'string') {
      body.vlan = body.vlan.trim() || null;
    }

    if (body.target !== undefined && typeof body.target === 'string') {
      body.target = body.target.trim() || null;
    }

    if (body.port !== undefined && typeof body.port === 'string') {
      body.port = body.port.trim() || null;
    }

    const updateData: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

    const allowedFields = [
      'componentId',
      'componentType',
      'name',
      'description',
      'layer',
      'environment',
      'ipAddress',
      'hostname',
      'os',
      'cpu',
      'ramGb',
      'storageGb',
      'location',
      'provider',
      'networkZone',
      'vlan',
      'target',
      'port',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    const updated = await db
      .update(solutionComponents)
      .set(updateData)
      .where(eq(solutionComponents.id, componentId))
      .returning();

    return NextResponse.json(updated[0], { status: 200 });
  } catch (error) {
    console.error('PUT error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error') },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const componentId = parseInt(id);

    const existingComponent = await db
      .select()
      .from(solutionComponents)
      .where(eq(solutionComponents.id, componentId))
      .limit(1);

    if (existingComponent.length === 0) {
      return NextResponse.json(
        { error: 'Solution component not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    const deleted = await db
      .delete(solutionComponents)
      .where(eq(solutionComponents.id, componentId))
      .returning();

    return NextResponse.json(
      {
        message: 'Solution component deleted successfully',
        component: deleted[0],
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json(
      { error: 'Internal server error: ' + (error instanceof Error ? error.message : 'Unknown error') },
      { status: 500 }
    );
  }
}