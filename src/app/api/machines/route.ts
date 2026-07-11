import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { machines } from '@/db/schema';
import { eq, like, and, or } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    // Single machine by ID
    if (id) {
      if (!id || isNaN(parseInt(id))) {
        return NextResponse.json(
          { error: 'Valid ID is required', code: 'INVALID_ID' },
          { status: 400 }
        );
      }

      const machine = await db
        .select()
        .from(machines)
        .where(eq(machines.id, parseInt(id)))
        .limit(1);

      if (machine.length === 0) {
        return NextResponse.json(
          { error: 'Machine not found', code: 'MACHINE_NOT_FOUND' },
          { status: 404 }
        );
      }

      return NextResponse.json(machine[0], { status: 200 });
    }

    // List machines with pagination and filters
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '100'), 500);
    const offset = parseInt(searchParams.get('offset') ?? '0');
    const search = searchParams.get('search');
    const farmId = searchParams.get('farmId');
    const Type = searchParams.get('Type') || searchParams.get('type');
    const os = searchParams.get('os');
    const status = searchParams.get('status');
    const provider = searchParams.get('provider');

    let query = db.select().from(machines);
    const conditions = [];

    // Search condition
    if (search) {
      conditions.push(
        or(
          like(machines.name, `%${search}%`),
          like(machines.hostname, `%${search}%`),
          like(machines.ipAddress, `%${search}%`)
        )
      );
    }

    // Filter conditions
    if (farmId) {
      const farmIdInt = parseInt(farmId);
      if (!isNaN(farmIdInt)) {
        conditions.push(eq(machines.farmId, farmIdInt));
      }
    }

    if (Type) {
      conditions.push(eq(machines.Type, Type));
    }

    if (os) {
      conditions.push(eq(machines.os, os));
    }

    if (status) {
      conditions.push(eq(machines.status, status));
    }

    if (provider) {
      conditions.push(eq(machines.provider, provider));
    }

    // Apply conditions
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

    // Validate required fields
    if (!body.name || typeof body.name !== 'string' || body.name.trim() === '') {
      return NextResponse.json(
        { error: 'Name is required and cannot be empty', code: 'MISSING_NAME' },
        { status: 400 }
      );
    }

    if (!body.farmId) {
      return NextResponse.json(
        { error: 'Farm ID is required', code: 'MISSING_FARM_ID' },
        { status: 400 }
      );
    }

    const farmIdInt = parseInt(body.farmId);
    if (isNaN(farmIdInt)) {
      return NextResponse.json(
        { error: 'Farm ID must be a valid integer', code: 'INVALID_FARM_ID' },
        { status: 400 }
      );
    }

    // Sanitize and prepare data
    const now = new Date().toISOString();
    const machineData = {
      farmId: farmIdInt,
      name: body.name.trim(),
      hostname: body.hostname ? body.hostname.trim() : null,
      Type: body.Type ? body.Type.trim() : (body.type ? body.type.trim() : null),
      os: body.os ? body.os.trim() : null,
      cpu: body.cpu ? body.cpu.trim() : null,
      ramGb: body.ramGb ? body.ramGb.trim() : null,
      storageGb: body.storageGb ? body.storageGb.trim() : null,
      ipAddress: body.ipAddress ? body.ipAddress.trim() : null,
      provider: body.provider ? body.provider.trim() : null,
      status: body.status ? body.status.trim() : 'active',
      createdAt: now,
      updatedAt: now,
    };

    const newMachine = await db
      .insert(machines)
      .values(machineData)
      .returning();

    return NextResponse.json(newMachine[0], { status: 201 });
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

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const machineId = parseInt(id);

    // Check if machine exists
    const existingMachine = await db
      .select()
      .from(machines)
      .where(eq(machines.id, machineId))
      .limit(1);

    if (existingMachine.length === 0) {
      return NextResponse.json(
        { error: 'Machine not found', code: 'MACHINE_NOT_FOUND' },
        { status: 404 }
      );
    }

    const body = await request.json();

    // Validate name if provided
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim() === '') {
        return NextResponse.json(
          { error: 'Name cannot be empty', code: 'INVALID_NAME' },
          { status: 400 }
        );
      }
    }

    // Validate farmId if provided
    if (body.farmId !== undefined) {
      const farmIdInt = parseInt(body.farmId);
      if (isNaN(farmIdInt)) {
        return NextResponse.json(
          { error: 'Farm ID must be a valid integer', code: 'INVALID_FARM_ID' },
          { status: 400 }
        );
      }
    }

    // Prepare update data
    const updateData: any = {
      updatedAt: new Date().toISOString(),
    };

    if (body.name !== undefined) {
      updateData.name = body.name.trim();
    }

    if (body.farmId !== undefined) {
      updateData.farmId = parseInt(body.farmId);
    }

    if (body.hostname !== undefined) {
      updateData.hostname = body.hostname ? body.hostname.trim() : null;
    }

    if (body.type !== undefined) {
      updateData.type = body.type ? body.type.trim() : null;
    }

    if (body.os !== undefined) {
      updateData.os = body.os ? body.os.trim() : null;
    }

    if (body.cpu !== undefined) {
      updateData.cpu = body.cpu ? body.cpu.trim() : null;
    }

    if (body.ramGb !== undefined) {
      updateData.ramGb = body.ramGb ? body.ramGb.trim() : null;
    }

    if (body.storageGb !== undefined) {
      updateData.storageGb = body.storageGb ? body.storageGb.trim() : null;
    }

    if (body.ipAddress !== undefined) {
      updateData.ipAddress = body.ipAddress ? body.ipAddress.trim() : null;
    }

    if (body.provider !== undefined) {
      updateData.provider = body.provider ? body.provider.trim() : null;
    }

    if (body.status !== undefined) {
      updateData.status = body.status ? body.status.trim() : null;
    }

    const updated = await db
      .update(machines)
      .set(updateData)
      .where(eq(machines.id, machineId))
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

    if (!id || isNaN(parseInt(id))) {
      return NextResponse.json(
        { error: 'Valid ID is required', code: 'INVALID_ID' },
        { status: 400 }
      );
    }

    const machineId = parseInt(id);

    // Check if machine exists
    const existingMachine = await db
      .select()
      .from(machines)
      .where(eq(machines.id, machineId))
      .limit(1);

    if (existingMachine.length === 0) {
      return NextResponse.json(
        { error: 'Machine not found', code: 'MACHINE_NOT_FOUND' },
        { status: 404 }
      );
    }

    const deleted = await db
      .delete(machines)
      .where(eq(machines.id, machineId))
      .returning();

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: 'Failed to delete machine', code: 'DELETE_FAILED' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: 'Machine deleted successfully',
        machine: deleted[0],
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