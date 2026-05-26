import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withRole, RouteHandlerContext } from '@/lib/withAuth';
import { updateShedSchema } from '@/lib/validators';
import { getShedById, updateShed, deleteShed } from '@/lib/shedService';
import { SafeUser } from '@/lib/types';

type ShedIdCtx = RouteHandlerContext<{ id: string }>;

/**
 * GET /api/sheds/[id]
 * Obtener una bodega específica con conteo de animales
 */
export const GET = withAuth(async (_request: NextRequest, context: ShedIdCtx, _user: SafeUser) => {
  try {
    const { id } = await context.params;

    const shed = await getShedById(id);
    if (!shed) {
      return NextResponse.json(
        { error: 'Bodega no encontrada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ shed });
  } catch (error) {
    console.error('Error obteniendo bodega:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
});

/**
 * PUT /api/sheds/[id]
 * Actualizar una bodega (admin only)
 */
export const PUT = withRole(['admin'])(async (request: NextRequest, context: ShedIdCtx, _user: SafeUser) => {
  try {
    const { id } = await context.params;
    const body = await request.json();

    // Validar datos de entrada
    const validationResult = updateShedSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: validationResult.error.issues },
        { status: 400 }
      );
    }

    const updatedShed = await updateShed(id, validationResult.data);

    return NextResponse.json({
      shed: updatedShed,
      message: 'Bodega actualizada exitosamente'
    });
  } catch (error: unknown) {
    console.error('Error actualizando bodega:', error);

    const errMessage = error instanceof Error ? error.message : '';

    if (errMessage.includes('no encontrada')) {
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

/**
 * DELETE /api/sheds/[id]
 * Eliminar una bodega (admin only)
 */
export const DELETE = withRole(['admin'])(async (_request: NextRequest, context: ShedIdCtx, _user: SafeUser) => {
  try {
    const { id } = await context.params;

    await deleteShed(id);

    return NextResponse.json({
      message: 'Bodega eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error eliminando bodega:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
});