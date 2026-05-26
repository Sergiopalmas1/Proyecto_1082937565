import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withRole } from '@/lib/withAuth';
import { MilkProductionService } from '@/lib/milkProductionService';
import { createMilkProductionSchema, CreateMilkProductionRequest } from '@/lib/validators';
import { SafeUser } from '@/lib/types';

// ============================================
// API ROUTE: /api/milk
// ============================================

// GET /api/milk - Lista producciones con filtros
export const GET = withAuth(async (request: NextRequest, _context, _user: SafeUser) => {
  try {
    const { searchParams } = new URL(request.url);
    const cattleId = searchParams.get('cattleId') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;
    const shift = searchParams.get('shift') as 'mañana' | 'tarde' | undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined;

    const productions = await MilkProductionService.getMilkProductions({
      cattleId,
      startDate,
      endDate,
      shift,
      limit,
    });

    return NextResponse.json({ productions });
  } catch (error) {
    console.error('[GET /api/milk]', error);
    return NextResponse.json(
      { error: 'Error obteniendo producciones' },
      { status: 500 }
    );
  }
});

// POST /api/milk - Registra nueva producción (admin + operario)
export const POST = withRole(['admin', 'operario'])(async (request: NextRequest, _ctx, user: SafeUser) => {
  try {
    const body: CreateMilkProductionRequest = await request.json();

    // Validar entrada
    const validationResult = createMilkProductionSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Datos inválidos', issues: validationResult.error.issues },
        { status: 400 }
      );
    }

    const { cattle_id, production_date, shift, liters } = validationResult.data;

    const production = await MilkProductionService.registerMilkProduction(
      cattle_id,
      production_date,
      shift,
      liters,
      user.id
    );

    return NextResponse.json(
      { production, message: 'Producción registrada exitosamente' },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error('[POST /api/milk]', error);

    const errMessage = error instanceof Error ? error.message : '';

    if (errMessage.includes('Solo las hembras') ||
        errMessage.includes('Solo animales activos') ||
        errMessage.includes('Ya existe registro') ||
        errMessage.includes('Litros deben estar')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 400 }
      );
    }

    if (errMessage.includes('Animal no encontrado')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Error registrando producción' },
      { status: 500 }
    );
  }
});