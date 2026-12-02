import { ReminderType } from '../shared/entity/reminder-type'
import { SYSTEM_REMINDER_TYPES } from '../shared/enum/reminder-type'
import { ensureSystemCatalog } from './system-catalog'

/** שלב ג׳ 7.4 - 12 סוגי המערכת קיימים בקטלוג ReminderType (system-catalog). */
export async function ensureSystemReminderTypes(): Promise<void> {
  await ensureSystemCatalog(ReminderType,
    Object.entries(SYSTEM_REMINDER_TYPES).map(([code, name]) => ({ code, name })), 'reminder-types')
}
