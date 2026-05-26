import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withRole, RouteHandlerContext } from '@/lib/withAuth';
import { CattleService } from '@/lib/cattleService';
import { updateCattleSchema, statusChangeSchema, UpdateCattleRequest, StatusChangeRequest } from '@/lib/validators';
import { SafeUser } from '@/lib/types';

// ============================================
// API ROUTE: /api/cattle/[id]
// ============================================

type CattleIdCtx = RouteHandlerContext<{ id: string }>;

// GET /api/cattle/[id] - Obtiene un animal específico
export const GET = withAuth(async (_request: NextRequest, context: CattleIdCtx, _user: SafeUser) => {
  try {
    const { id } = await context.params;

    const cattle = await CattleService.getCattleById(id);

    if (!cattle) {
      return NextResponse.json(
        { error: 'Animal no encontrado' },
        { status: 404 }
      );
    }

    return NextResponse.json(cattle);
  } catch (error) {
    console.error('Error fetching cattle:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
});

// PUT /api/cattle/[id] - Actualiza un animal (admin + veterinario)
export const PUT = withRole(['admin', 'veterinario'])(async (request: NextRequest, context: CattleIdCtx, user: SafeUser) => {
  try {
    const { id } = await context.params;
    const body: UpdateCattleRequest = await request.json();

    // Validar con Zod
    const validatedData = updateCattleSchema.parse(body);

    // Actualizar animal
    const cattle = await CattleService.updateCattle(id, validatedData, user.id);

    return NextResponse.json(cattle);
  } catch (error: unknown) {
    console.error('Error updating cattle:', error);

    const errMessage = error instanceof Error ? error.message : '';
    const errName = error instanceof Error ? error.name : '';

    // Manejar errores específicos
    if (errMessage.includes('encontrado')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 404 }
      );
    }

    if (errMessage.includes('código')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 409 }
      );
    }

    if (errMessage.includes('madre') || errMessage.includes('padre') || errMessage.includes('ciclo')) {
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

    if (errMessage.includes('dado de baja')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 400 }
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

// DELETE /api/cattle/[id] - Elimina un animal (admin only)
export const DELETE = withRole(['admin'])(async (_request: NextRequest, context: CattleIdCtx, user: SafeUser) => {
  try {
    const { id } = await context.params;
    await CattleService.deleteCattle(id, user.id);

    return NextResponse.json({ message: 'Animal eliminado exitosamente' });
  } catch (error: unknown) {
    console.error('Error deleting cattle:', error);

    const errMessage = error instanceof Error ? error.message : '';

    if (errMessage.includes('encontrado')) {
      return NextResponse.json(
        { error: errMessage },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
});

// ============================================
// RUTAS ADICIONALES PARA FUNCIONALIDAD ESPECÍFICA
// ============================================

// PATCH /api/cattle/[id]/status - Cambia el estado de un animal (admin only)
export const PATCH = withRole(['admin'])(async (request: NextRequest, context: CattleIdCtx, user: SafeUser) => {
  try {
    const { id } = await context.params;
    const body: StatusChangeRequest = await request.json();
    const validatedData = statusChangeSchema.parse(body);
    const cattle = await CattleService.changeCattleStatus(id, validatedData, user.id);

    return NextResponse.json(cattle);
  } catch (error: unknown) {
    console.error('Error changing cattle status:', error);

    const errMessage = error instanceof Error ? error.message : '';
    const errName = error instanceof Error ? error.name : '';

    if (errMessage.includes('encontrado')) {
      return NextResponse.json({ error: errMessage }, { status: 404 });
    }
    if (errName === 'ZodError') {
      const zodErrors = (error as { errors?: unknown }).errors;
      return NextResponse.json({ error: 'Datos inválidos', details: zodErrors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
});