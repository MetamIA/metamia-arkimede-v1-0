import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { solutionComponents } from '@/db/schema';
import { eq, like, and, or } from 'drizzle-orm';

const VALID_COMPONENT_TYPES = ['Server', 'VM', 'DB', 'Container', 'Client', 'LB', 'Firewall'];
const VALID_LAYERS = ['FE', 'BE', 'DATA'];

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');
    const componentId = searchParams.get('componentId');
    const componentType = searchParams.get('componentType');
    const layer = searchParams.get('layer');
    const environment = searchParams.get('environment');
    const provider = searchParams.get('provider');
    const search = searchParams.get('search');
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);
    const offset = parseInt(searchParams.get('offset') ?? '0');

    // Single record by ID
    if (id) {
      if (isNaN(parseInt(id))) {
        return NextResponse.json({ 
          error: "Valid ID is required",
          code: "INVALID_ID" 
        }, { status: 400 });
      }

      const component = await db.select()
        .from(solutionComponents)
        .where(eq(solutionComponents.id, parseInt(id)))
        .limit(1);

      if (component.length === 0) {
        return NextResponse.json({ 
          error: 'Solution component not found',
          code: "COMPONENT_NOT_FOUND" 
        }, { status: 404 });
      }

      return NextResponse.json(component[0], { status: 200 });
    }

    // Single record by componentId
    if (componentId) {
      const component = await db.select()
        .from(solutionComponents)
        .where(eq(solutionComponents.componentId, componentId))
        .limit(1);

      if (component.length === 0) {
        return NextResponse.json({ 
          error: 'Solution component not found',
          code: "COMPONENT_NOT_FOUND" 
        }, { status: 404 });
      }

      return NextResponse.json(component[0], { status: 200 });
    }

    // Build filter conditions
    const conditions = [];

    if (componentType) {
      conditions.push(eq(solutionComponents.componentType, componentType));
    }

    if (layer) {
      conditions.push(eq(solutionComponents.layer, layer));
    }

    if (environment) {
      conditions.push(eq(solutionComponents.environment, environment));
    }

    if (provider) {
      conditions.push(eq(solutionComponents.provider, provider));
    }

    if (search) {
      const searchCondition = or(
        like(solutionComponents.name, `%${search}%`),
        like(solutionComponents.description, `%${search}%`),
        like(solutionComponents.hostname, `%${search}%`),
        like(solutionComponents.ipAddress, `%${search}%`)
      );
      conditions.push(searchCondition);
    }

    let query = db.select().from(solutionComponents);

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const results = await query.limit(limit).offset(offset);

    return NextResponse.json(results, { status: 200 });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error as Error).message 
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      componentId, 
      componentType, 
      name, 
      description,
      layer,
      environment,
      ipAddress,
      hostname,
      os,
      cpu,
      ramGb,
      storageGb,
      location,
      provider,
      networkZone,
      vlan,
      target,
      port
    } = body;

    // Validate required fields
    if (!componentId || !componentId.trim()) {
      return NextResponse.json({ 
        error: "Component ID is required",
        code: "MISSING_COMPONENT_ID" 
      }, { status: 400 });
    }

    if (!componentType || !componentType.trim()) {
      return NextResponse.json({ 
        error: "Component type is required",
        code: "MISSING_COMPONENT_TYPE" 
      }, { status: 400 });
    }

    if (!name || !name.trim()) {
      return NextResponse.json({ 
        error: "Name is required",
        code: "MISSING_NAME" 
      }, { status: 400 });
    }

    // Validate componentType
    if (!VALID_COMPONENT_TYPES.includes(componentType)) {
      return NextResponse.json({ 
        error: `Component type must be one of: ${VALID_COMPONENT_TYPES.join(', ')}`,
        code: "INVALID_COMPONENT_TYPE" 
      }, { status: 400 });
    }

    // Validate layer if provided
    if (layer && !VALID_LAYERS.includes(layer)) {
      return NextResponse.json({ 
        error: `Layer must be one of: ${VALID_LAYERS.join(', ')}`,
        code: "INVALID_LAYER" 
      }, { status: 400 });
    }

    // Check if componentId is unique
    const existing = await db.select()
      .from(solutionComponents)
      .where(eq(solutionComponents.componentId, componentId.trim()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ 
        error: "Component ID already exists",
        code: "DUPLICATE_COMPONENT_ID" 
      }, { status: 400 });
    }

    // Create new component
    const newComponent = await db.insert(solutionComponents)
      .values({
        componentId: componentId.trim(),
        componentType: componentType.trim(),
        name: name.trim(),
        description: description?.trim() || null,
        layer: layer?.trim() || null,
        environment: environment?.trim() || null,
        ipAddress: ipAddress?.trim() || null,
        hostname: hostname?.trim() || null,
        os: os?.trim() || null,
        cpu: cpu?.trim() || null,
        ramGb: ramGb?.trim() || null,
        storageGb: storageGb?.trim() || null,
        location: location?.trim() || null,
        provider: provider?.trim() || null,
        networkZone: networkZone?.trim() || null,
        vlan: vlan?.trim() || null,
        target: target?.trim() || null,
        port: port?.trim() || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      })
      .returning();

    return NextResponse.json(newComponent[0], { status: 201 });
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error as Error).message 
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json({ 
        error: "Valid ID is required",
        code: "INVALID_ID" 
      }, { status: 400 });
    }

    const body = await request.json();
    const { 
      componentId, 
      componentType, 
      name, 
      description,
      layer,
      environment,
      ipAddress,
      hostname,
      os,
      cpu,
      ramGb,
      storageGb,
      location,
      provider,
      networkZone,
      vlan,
      target,
      port
    } = body;

    // Check if component exists
    const existing = await db.select()
      .from(solutionComponents)
      .where(eq(solutionComponents.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ 
        error: 'Solution component not found',
        code: "COMPONENT_NOT_FOUND" 
      }, { status: 404 });
    }

    // Validate componentType if provided
    if (componentType && !VALID_COMPONENT_TYPES.includes(componentType)) {
      return NextResponse.json({ 
        error: `Component type must be one of: ${VALID_COMPONENT_TYPES.join(', ')}`,
        code: "INVALID_COMPONENT_TYPE" 
      }, { status: 400 });
    }

    // Validate layer if provided
    if (layer && !VALID_LAYERS.includes(layer)) {
      return NextResponse.json({ 
        error: `Layer must be one of: ${VALID_LAYERS.join(', ')}`,
        code: "INVALID_LAYER" 
      }, { status: 400 });
    }

    // Check if componentId is unique (if being updated)
    if (componentId && componentId.trim() !== existing[0].componentId) {
      const duplicate = await db.select()
        .from(solutionComponents)
        .where(eq(solutionComponents.componentId, componentId.trim()))
        .limit(1);

      if (duplicate.length > 0) {
        return NextResponse.json({ 
          error: "Component ID already exists",
          code: "DUPLICATE_COMPONENT_ID" 
        }, { status: 400 });
      }
    }

    // Build update object with only provided fields
    const updates: any = {
      updatedAt: new Date().toISOString()
    };

    if (componentId !== undefined) updates.componentId = componentId.trim();
    if (componentType !== undefined) updates.componentType = componentType.trim();
    if (name !== undefined) updates.name = name.trim();
    if (description !== undefined) updates.description = description?.trim() || null;
    if (layer !== undefined) updates.layer = layer?.trim() || null;
    if (environment !== undefined) updates.environment = environment?.trim() || null;
    if (ipAddress !== undefined) updates.ipAddress = ipAddress?.trim() || null;
    if (hostname !== undefined) updates.hostname = hostname?.trim() || null;
    if (os !== undefined) updates.os = os?.trim() || null;
    if (cpu !== undefined) updates.cpu = cpu?.trim() || null;
    if (ramGb !== undefined) updates.ramGb = ramGb?.trim() || null;
    if (storageGb !== undefined) updates.storageGb = storageGb?.trim() || null;
    if (location !== undefined) updates.location = location?.trim() || null;
    if (provider !== undefined) updates.provider = provider?.trim() || null;
    if (networkZone !== undefined) updates.networkZone = networkZone?.trim() || null;
    if (vlan !== undefined) updates.vlan = vlan?.trim() || null;
    if (target !== undefined) updates.target = target?.trim() || null;
    if (port !== undefined) updates.port = port?.trim() || null;

    const updated = await db.update(solutionComponents)
      .set(updates)
      .where(eq(solutionComponents.id, parseInt(id)))
      .returning();

    return NextResponse.json(updated[0], { status: 200 });
  } catch (error) {
    console.error('PUT error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error as Error).message 
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json({ 
        error: "Valid ID is required",
        code: "INVALID_ID" 
      }, { status: 400 });
    }

    // Check if component exists
    const existing = await db.select()
      .from(solutionComponents)
      .where(eq(solutionComponents.id, parseInt(id)))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ 
        error: 'Solution component not found',
        code: "COMPONENT_NOT_FOUND" 
      }, { status: 404 });
    }

    const deleted = await db.delete(solutionComponents)
      .where(eq(solutionComponents.id, parseInt(id)))
      .returning();

    return NextResponse.json({
      message: 'Solution component deleted successfully',
      component: deleted[0]
    }, { status: 200 });
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ 
      error: 'Internal server error: ' + (error as Error).message 
    }, { status: 500 });
  }
}