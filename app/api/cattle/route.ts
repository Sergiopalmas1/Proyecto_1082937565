import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withRole } from '@/lib/withAuth';
import { CattleService } from '@/lib/cattleService';
import { createCattleSchema, CreateCattleRequest } from '@/lib/validators';
import { SafeUser } from '@/lib/types';

// ============================================
// API ROUTE: /api/cattle
// ============================================

// GET /api/cattle - Lista todos los animales
export const GET = withAuth(async (_request: NextRequest, _context, _user: SafeUser) => {
  try {
    const cattle = await CattleService.getCattle();
    return NextResponse.json(cattle);
  } catch (error) {
    console.error('Error fetching cattle:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
});

// POST /api/cattle - Crea un nuevo animal (admin + veterinario)
export const POST = withRole(['admin', 'veterinario'])(async (request: NextRequest, _ctx, user: SafeUser) => {
  try {
    const body: CreateCattleRequest = await request.json();

    // Validar con Zod
    const validatedData = createCattleSchema.parse(body);

    // Crear animal
    const cattle = await CattleService.createCattle(validatedData, user.id);

    return NextResponse.json(cattle, { status: 201 });
  } catch (error: unknown) {
    console.error('Error creating cattle:', error);

    const errMessage = error instanceof Error ? error.message : '';
    const errName = error instanceof Error ? error.name : '';

    // Manejar errores específicos
    if (errMessage.includes('código')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 409 }
      );
    }

    if (errMessage.includes('madre') || errMessage.includes('padre')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 400 }
      );
    }

    if (errMessage.includes('capacidad')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 409 }
      );
    }

    // Error de validación Zod
    if (errName === 'ZodError') {
      const zodErrors = (error as { errors?: unknown }).errors;
      return NextResponse.json(
        { error: 'Datos inválidos', details: zodErrors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
});