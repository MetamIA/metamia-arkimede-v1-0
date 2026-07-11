import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { solutionComponents } from '@/db/schema';
import { eq } from 'drizzle-orm';

const VALID_COMPONENT_TYPES = ['Server', 'VM', 'DB', 'Container', 'Client', 'LB', 'Firewall'];
const VALID_LAYERS = ['FE', 'BE', 'DATA'];

interface ComponentInput {
  componentId: string;
  componentType: string;
  name: string;
  description?: string;
  layer?: string;
  environment?: string;
  ipAddress?: string;
  hostname?: string;
  os?: string;
  cpu?: string;
  ramGb?: string;
  storageGb?: string;
  location?: string;
  provider?: string;
  networkZone?: string;
  vlan?: string;
  target?: string;
  port?: string;
}

interface BulkSaveResult {
  success: boolean;
  created: number;
  updated: number;
  failed: number;
  errors: Array<{ componentId: string; error: string }>;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate request body structure
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { 
          error: 'Invalid request body format',
          code: 'INVALID_REQUEST_FORMAT'
        },
        { status: 400 }
      );
    }

    const { components } = body;

    // Validate components array
    if (!components || !Array.isArray(components)) {
      return NextResponse.json(
        { 
          error: 'Components array is required',
          code: 'MISSING_COMPONENTS_ARRAY'
        },
        { status: 400 }
      );
    }

    if (components.length === 0) {
      return NextResponse.json(
        { 
          error: 'Components array cannot be empty',
          code: 'EMPTY_COMPONENTS_ARRAY'
        },
        { status: 400 }
      );
    }

    const result: BulkSaveResult = {
      success: true,
      created: 0,
      updated: 0,
      failed: 0,
      errors: []
    };

    // Process each component
    for (const component of components) {
      try {
        // Validate required fields
        if (!component.componentId || typeof component.componentId !== 'string') {
          result.failed++;
          result.errors.push({
            componentId: component.componentId || 'unknown',
            error: 'componentId is required and must be a string'
          });
          continue;
        }

        if (!component.componentType || typeof component.componentType !== 'string') {
          result.failed++;
          result.errors.push({
            componentId: component.componentId,
            error: 'componentType is required and must be a string'
          });
          continue;
        }

        if (!component.name || typeof component.name !== 'string') {
          result.failed++;
          result.errors.push({
            componentId: component.componentId,
            error: 'name is required and must be a string'
          });
          continue;
        }

        // Validate componentType
        if (!VALID_COMPONENT_TYPES.includes(component.componentType)) {
          result.failed++;
          result.errors.push({
            componentId: component.componentId,
            error: `componentType must be one of: ${VALID_COMPONENT_TYPES.join(', ')}`
          });
          continue;
        }

        // Validate layer if provided
        if (component.layer && !VALID_LAYERS.includes(component.layer)) {
          result.failed++;
          result.errors.push({
            componentId: component.componentId,
            error: `layer must be one of: ${VALID_LAYERS.join(', ')}`
          });
          continue;
        }

        // Sanitize string inputs
        const sanitizedComponent: ComponentInput = {
          componentId: component.componentId.trim(),
          componentType: component.componentType.trim(),
          name: component.name.trim(),
          description: component.description ? component.description.trim() : undefined,
          layer: component.layer ? component.layer.trim() : undefined,
          environment: component.environment ? component.environment.trim() : undefined,
          ipAddress: component.ipAddress ? component.ipAddress.trim() : undefined,
          hostname: component.hostname ? component.hostname.trim() : undefined,
          os: component.os ? component.os.trim() : undefined,
          cpu: component.cpu ? component.cpu.trim() : undefined,
          ramGb: component.ramGb ? component.ramGb.trim() : undefined,
          storageGb: component.storageGb ? component.storageGb.trim() : undefined,
          location: component.location ? component.location.trim() : undefined,
          provider: component.provider ? component.provider.trim() : undefined,
          networkZone: component.networkZone ? component.networkZone.trim() : undefined,
          vlan: component.vlan ? component.vlan.trim() : undefined,
          target: component.target ? component.target.trim() : undefined,
          port: component.port ? component.port.trim() : undefined
        };

        // Check if component exists
        const existingComponent = await db.select()
          .from(solutionComponents)
          .where(eq(solutionComponents.componentId, sanitizedComponent.componentId))
          .limit(1);

        const timestamp = new Date().toISOString();

        if (existingComponent.length > 0) {
          // Update existing component
          const updateData: any = {
            componentType: sanitizedComponent.componentType,
            name: sanitizedComponent.name,
            updatedAt: timestamp
          };

          // Include optional fields if provided
          if (sanitizedComponent.description !== undefined) updateData.description = sanitizedComponent.description;
          if (sanitizedComponent.layer !== undefined) updateData.layer = sanitizedComponent.layer;
          if (sanitizedComponent.environment !== undefined) updateData.environment = sanitizedComponent.environment;
          if (sanitizedComponent.ipAddress !== undefined) updateData.ipAddress = sanitizedComponent.ipAddress;
          if (sanitizedComponent.hostname !== undefined) updateData.hostname = sanitizedComponent.hostname;
          if (sanitizedComponent.os !== undefined) updateData.os = sanitizedComponent.os;
          if (sanitizedComponent.cpu !== undefined) updateData.cpu = sanitizedComponent.cpu;
          if (sanitizedComponent.ramGb !== undefined) updateData.ramGb = sanitizedComponent.ramGb;
          if (sanitizedComponent.storageGb !== undefined) updateData.storageGb = sanitizedComponent.storageGb;
          if (sanitizedComponent.location !== undefined) updateData.location = sanitizedComponent.location;
          if (sanitizedComponent.provider !== undefined) updateData.provider = sanitizedComponent.provider;
          if (sanitizedComponent.networkZone !== undefined) updateData.networkZone = sanitizedComponent.networkZone;
          if (sanitizedComponent.vlan !== undefined) updateData.vlan = sanitizedComponent.vlan;
          if (sanitizedComponent.target !== undefined) updateData.target = sanitizedComponent.target;
          if (sanitizedComponent.port !== undefined) updateData.port = sanitizedComponent.port;

          await db.update(solutionComponents)
            .set(updateData)
            .where(eq(solutionComponents.componentId, sanitizedComponent.componentId));

          result.updated++;
        } else {
          // Insert new component
          const insertData: any = {
            componentId: sanitizedComponent.componentId,
            componentType: sanitizedComponent.componentType,
            name: sanitizedComponent.name,
            description: sanitizedComponent.description || null,
            layer: sanitizedComponent.layer || null,
            environment: sanitizedComponent.environment || null,
            ipAddress: sanitizedComponent.ipAddress || null,
            hostname: sanitizedComponent.hostname || null,
            os: sanitizedComponent.os || null,
            cpu: sanitizedComponent.cpu || null,
            ramGb: sanitizedComponent.ramGb || null,
            storageGb: sanitizedComponent.storageGb || null,
            location: sanitizedComponent.location || null,
            provider: sanitizedComponent.provider || null,
            networkZone: sanitizedComponent.networkZone || null,
            vlan: sanitizedComponent.vlan || null,
            target: sanitizedComponent.target || null,
            port: sanitizedComponent.port || null,
            createdAt: timestamp,
            updatedAt: timestamp
          };

          await db.insert(solutionComponents)
            .values(insertData);

          result.created++;
        }
      } catch (componentError: any) {
        result.failed++;
        result.errors.push({
          componentId: component.componentId || 'unknown',
          error: componentError.message || 'Unknown error occurred'
        });
      }
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error('POST bulk save error:', error);
    return NextResponse.json(
      { 
        error: 'Internal server error: ' + error.message 
      },
      { status: 500 }
    );
  }
}