/**
 * GET/POST/DELETE /api/vaccinations
 * Lista y registra vacunaciones
 * Solo para veterinario y admin
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth, withRole } from '@/lib/withAuth';
import { deleteVaccinations, getVaccinations, registerVaccination } from '@/lib/vaccinationService';
import { createVaccinationSchema } from '@/lib/validators';
import { SafeUser } from '@/lib/types';

export const GET = withAuth(withRole(['admin', 'veterinario'])(
  async (request: NextRequest, _context, user: SafeUser) => {
    try {
      const { searchParams } = new URL(request.url);
      const cattleId = searchParams.get('cattle_id');

      if (!cattleId) {
        return NextResponse.json(
          { success: false, error: 'Parámetro cattle_id requerido' },
          { status: 400 }
        );
      }

      const vaccinations = await getVaccinations(cattleId);

      return NextResponse.json({
        success: true,
        vaccinations,
      });
    } catch (error) {
      console.error('Error obteniendo vacunaciones:', error);
      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : 'Error interno del servidor',
        },
        { status: 500 }
      );
    }
  }
));

export const POST = withAuth(withRole(['admin', 'veterinario'])(
  async (request: NextRequest, _context, user: SafeUser) => {
    try {
      const body = await request.json();

      // Validar schema
      const validationResult = createVaccinationSchema.safeParse(body);
      if (!validationResult.success) {
        return NextResponse.json(
          {
            success: false,
            error: 'Datos inválidos',
            details: validationResult.error.issues,
          },
          { status: 400 }
        );
      }

      const vaccination = await registerVaccination(validationResult.data, user.id);

      return NextResponse.json({
        success: true,
        vaccination,
      }, { status: 201 });
    } catch (error) {
      console.error('Error registrando vacunación:', error);

      // Determinar código de error apropiado
      let statusCode = 500;
      if (error instanceof Error) {
        if (error.message.includes('Solo se puede vacunar') ||
            error.message.includes('Esta vacuna solo puede aplicarse')) {
          statusCode = 400;
        } else if (error.message.includes('no encontrado')) {
          statusCode = 404;
        }
      }

      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : 'Error interno del servidor',
        },
        { status: statusCode }
      );
    }
  }
));

export const DELETE = withAuth(withRole(['admin', 'veterinario'])(
  async (request: NextRequest, _context, user: SafeUser) => {
    const legacyVaccinationId = new URL(request.url).searchParams.get('vaccination_id');
    let body: unknown = legacyVaccinationId
      ? { vaccination_ids: [legacyVaccinationId] }
      : undefined;

    if (!legacyVaccinationId) {
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          { success: false, error: 'Solicitud inválida' },
          { status: 400 }
        );
      }
    }

    const validationResult = z.object({
      vaccination_ids: z.array(z.string().uuid('ID de vacunación inválido'))
        .min(1, 'Seleccione al menos una vacunación')
        .max(100, 'No se pueden eliminar más de 100 vacunaciones a la vez'),
    }).safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: 'IDs de vacunación inválidos' },
        { status: 400 }
      );
    }

    try {
      const deletedCount = await deleteVaccinations(validationResult.data.vaccination_ids, user.id);
      return NextResponse.json({ success: true, deleted_count: deletedCount });
    } catch (error) {
      console.error('Error eliminando vacunación:', error);
      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : 'Error interno del servidor',
        },
        { status: 500 }
      );
    }
  }
));