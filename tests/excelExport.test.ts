import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { buildMilkWorkbook, workbookToBuffer, type MilkExportRow } from '../lib/excelExport';

const SAMPLE: MilkExportRow[] = [
  { fecha: '2026-05-26', codigo: 'BV-1001', nombre: 'Lucero', turno: 'mañana', litros: 22.5, registrado_por: 'op@example.com' },
  { fecha: '2026-05-26', codigo: 'BV-1001', nombre: 'Lucero', turno: 'tarde', litros: 14.8, registrado_por: 'op@example.com' },
  { fecha: '2026-05-26', codigo: 'BV-1002', nombre: 'Estrella', turno: 'mañana', litros: 19.3, registrado_por: 'op@example.com' },
];

describe('lib/excelExport', () => {
  it('builds a workbook with three sheets', () => {
    const wb = buildMilkWorkbook(SAMPLE);
    expect(wb.SheetNames).toEqual(['Producción', 'Resumen', 'Por animal']);
  });

  it('produces a non-empty buffer that round-trips through XLSX', () => {
    const wb = buildMilkWorkbook(SAMPLE);
    const buf = workbookToBuffer(wb);
    expect(buf.length).toBeGreaterThan(100);

    const reopened = XLSX.read(buf, { type: 'buffer' });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(reopened.Sheets['Producción']);
    expect(rows).toHaveLength(3);
    expect(rows[0]['Código animal']).toBe('BV-1001');
  });

  it('summary sheet contains accurate totals', () => {
    const wb = buildMilkWorkbook(SAMPLE);
    const buf = workbookToBuffer(wb);
    const reopened = XLSX.read(buf, { type: 'buffer' });
    const summary = XLSX.utils.sheet_to_json<Record<string, unknown>>(reopened.Sheets['Resumen']);

    const totalRow = summary.find((r) => r.Métrica === 'Total registros');
    expect(totalRow?.Valor).toBe(3);

    const totalLiters = summary.find((r) => r.Métrica === 'Total litros');
    // 22.5 + 14.8 + 19.3 = 56.6
    expect(totalLiters?.Valor).toBeCloseTo(56.6, 1);

    const unique = summary.find((r) => r.Métrica === 'Animales únicos');
    expect(unique?.Valor).toBe(2);
  });

  it('per-animal sheet aggregates by code', () => {
    const wb = buildMilkWorkbook(SAMPLE);
    const buf = workbookToBuffer(wb);
    const reopened = XLSX.read(buf, { type: 'buffer' });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(reopened.Sheets['Por animal']);

    expect(rows).toHaveLength(2);
    const lucero = rows.find((r) => r['Código animal'] === 'BV-1001');
    expect(lucero?.['Registros']).toBe(2);
    expect(lucero?.['Litros totales']).toBeCloseTo(37.3, 1);
  });

  it('handles empty input safely', () => {
    const wb = buildMilkWorkbook([]);
    const buf = workbookToBuffer(wb);
    expect(buf.length).toBeGreaterThan(0);
    const reopened = XLSX.read(buf, { type: 'buffer' });
    const summary = XLSX.utils.sheet_to_json<Record<string, unknown>>(reopened.Sheets['Resumen']);
    const totalRow = summary.find((r) => r.Métrica === 'Total registros');
    expect(totalRow?.Valor).toBe(0);
  });
});
