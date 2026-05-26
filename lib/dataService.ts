/**
 * dataService — punto único de acceso a datos para SIGBOVINO.
 *
 * Toda la app debería hablar con esta fachada; los servicios concretos
 * (CattleService, MilkProductionService, etc.) viven debajo y se exponen
 * agrupados aquí.
 *
 * Persistencia: 100% Supabase (Postgres para datos transaccionales,
 * Storage para archivos). Auditoría en tabla audit_log.
 */

import { CattleService } from '@/lib/cattleService';
import * as ShedService from '@/lib/shedService';
import { MilkProductionService } from '@/lib/milkProductionService';
import * as VaccinationService from '@/lib/vaccinationService';
import { ReproductionService } from '@/lib/reproductionService';
import { ReportsService } from '@/lib/reportsService';
import { GenealogyService } from '@/lib/genealogyService';
import { AuditService, recordAudit, queryAudit } from '@/lib/auditService';
import { files } from '@/lib/files';

export const db = {
  cattle: CattleService,
  sheds: ShedService,
  milk: MilkProductionService,
  vaccinations: VaccinationService,
  reproduction: ReproductionService,
  reports: ReportsService,
  genealogy: GenealogyService,
  audit: {
    record: recordAudit,
    query: queryAudit,
    legacy: AuditService,
  },
  files,
};

export type DataService = typeof db;
