import { DonorLevelType } from '../shared/entity/donor-level-type'
import { DONOR_LEVELS_ARRAY } from '../shared/enum/donor-levels'
import { ensureSystemCatalog } from './system-catalog'

/** 12 דרגות המערכת קיימות בקטלוג DonorLevelType (ישראל 02.12.2026, system-catalog). */
export async function ensureSystemDonorLevels(): Promise<void> {
  await ensureSystemCatalog(DonorLevelType,
    DONOR_LEVELS_ARRAY.map(l => ({ code: l.value, name: l.label, icon: l.icon })), 'donor-levels')
}
