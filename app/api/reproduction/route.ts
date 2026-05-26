import { NextRequest, NextResponse } from 'next/server';
import { withAuth, withRole } from '@/lib/withAuth';
import { ReproductionService } from '@/lib/reproductionService';
import { CreateReproductiveEventRequest, SafeUser } from '@/lib/types';

export const GET = withAuth(withRole(['admin', 'veterinario'])(
  async (request: NextRequest, _context, _user: SafeUser) => {
    try {
      const url = new URL(request.url);
      const cattleId = url.searchParams.get('cattle_id');
      const stateFilter = url.searchParams.get('state') || undefined;

      if (cattleId) {
        const timeline = await ReproductionService.getReproductiveTimeline(cattleId);
        return NextResponse.json({ timeline });
      }

      const items = await ReproductionService.getReproductiveStatus(stateFilter);
      return NextResponse.json({ items });
    } catch (error: unknown) {
      console.error('Error en /api/reproduction GET:', error);
      const errMessage = error instanceof Error ? error.message : 'Error interno del servidor';
      return NextResponse.json(
        { error: errMessage },
        { status: 500 }
      );
    }
  }
));

export const POST = withAuth(withRole(['admin', 'veterinario'])(
  async (request: NextRequest, _context, user: SafeUser) => {
    try {
      const body = (await request.json()) as CreateReproductiveEventRequest;
      const event = await ReproductionService.registerReproductiveEvent(body, user.id);
      return NextResponse.json(event, { status: 201 });
    } catch (error: unknown) {
      console.error('Error en /api/reproduction POST:', error);

      const errName = error instanceof Error ? error.name : '';
      const errMessage = error instanceof Error ? error.message : 'Error interno del servidor';

      if (errName === 'ZodError') {
        const zodErrors = (error as { errors?: unknown }).errors;
        return NextResponse.json(
          { error: 'Datos inválidos', details: zodErrors },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: errMessage },
        { status: 400 }
      );
    }
  }
));
