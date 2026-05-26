import * as XLSX from 'xlsx';

export interface MilkExportRow {
  fecha: string;
  codigo: string;
  nombre: string | null;
  turno: 'mañana' | 'tarde';
  litros: number;
  registrado_por: string | null;
}

export function buildMilkWorkbook(rows: MilkExportRow[], meta?: { from?: string; to?: string }): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // Hoja principal: Producción
  const sheetData = rows.map((r) => ({
    Fecha: r.fecha,
    'Código animal': r.codigo,
    Nombre: r.nombre ?? '',
    Turno: r.turno,
    'Litros': r.litros,
    'Registrado por': r.registrado_por ?? '',
  }));

  const ws = XLSX.utils.json_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 12 }, // Fecha
    { wch: 14 }, // Código
    { wch: 18 }, // Nombre
    { wch: 10 }, // Turno
    { wch: 10 }, // Litros
    { wch: 24 }, // Registrado por
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Producción');

  // Hoja resumen
  const totalLitros = rows.reduce((sum, r) => sum + Number(r.litros), 0);
  const promedio = rows.length > 0 ? totalLitros / rows.length : 0;
  const perAnimal = new Map<string, { code: string; nombre: string; total: number; n: number }>();
  for (const r of rows) {
    const key = r.codigo;
    const cur = perAnimal.get(key) ?? { code: r.codigo, nombre: r.nombre ?? '', total: 0, n: 0 };
    cur.total += Number(r.litros);
    cur.n += 1;
    perAnimal.set(key, cur);
  }
  const summaryRows = [
    { Métrica: 'Total registros', Valor: rows.length },
    { Métrica: 'Total litros', Valor: Math.round(totalLitros * 10) / 10 },
    { Métrica: 'Promedio por registro (L)', Valor: Math.round(promedio * 10) / 10 },
    { Métrica: 'Animales únicos', Valor: perAnimal.size },
    { Métrica: 'Período (desde)', Valor: meta?.from ?? '' },
    { Métrica: 'Período (hasta)', Valor: meta?.to ?? '' },
    { Métrica: 'Generado', Valor: new Date().toISOString() },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen');

  // Hoja por animal
  const byAnimalRows = [...perAnimal.values()]
    .sort((a, b) => b.total - a.total)
    .map((a) => ({
      'Código animal': a.code,
      Nombre: a.nombre,
      'Registros': a.n,
      'Litros totales': Math.round(a.total * 10) / 10,
      'Promedio por registro': Math.round((a.total / a.n) * 10) / 10,
    }));
  const wsByAnimal = XLSX.utils.json_to_sheet(byAnimalRows);
  wsByAnimal['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 10 }, { wch: 14 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsByAnimal, 'Por animal');

  return wb;
}

export function workbookToBuffer(wb: XLSX.WorkBook): Buffer {
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
