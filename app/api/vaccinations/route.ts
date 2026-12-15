/**
 * GET/POST /api/vaccinations
 * Lista y registra vacunaciones
 * Solo para veterinario y admin
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth, withRole } from '@/lib/withAuth';
import { deleteVaccination, getVaccinations, registerVaccination } from '@/lib/vaccinationService';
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
    const vaccinationId = new URL(request.url).searchParams.get('vaccination_id');
    const validationResult = z.string().uuid('ID de vacunación inválido').safeParse(vaccinationId);

    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, error: 'ID de vacunación inválido' },
        { status: 400 }
      );
    }

    try {
      await deleteVaccination(validationResult.data, user.id);
      return NextResponse.json({ success: true });
    } catch (error) {
      console.error('Error eliminando vacunación:', error);
      return NextResponse.json(
        {
          success: false,
          error: error instanceof Error ? error.message : 'Error interno del servidor',
        },
        { status: error instanceof Error && error.message === 'Vacunación no encontrada' ? 404 : 500 }
      );
    }
  }
));