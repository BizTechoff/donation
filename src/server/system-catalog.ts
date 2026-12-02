import { remult } from 'remult'

/**
 * מוודא שערכי המערכת של קטלוג קיימים (סוגי תזכורת, דרגות תורם, ...).
 * מוסיף רק קוד חסר - לא נוגע בשם שהמשתמש כבר שינה. רץ בעליית השרת.
 * הסדר ברשימה קובע את sortOrder ההתחלתי.
 */
export async function ensureSystemCatalog<T extends { code: string }>(
  entity: new () => T,
  rows: Array<Partial<T> & { code: string; name: string }>,
  tag: string
): Promise<void> {
  const repo = remult.repo(entity)
  const existing = new Set((await repo.find()).map(r => r.code))
  let sortOrder = 0
  let added = 0
  for (const row of rows) {
    sortOrder++
    if (existing.has(row.code)) continue
    await repo.insert({ ...row, sortOrder, isSystem: true, isActive: true } as any)
    added++
  }
  if (added) console.info(`[${tag}] ${added} system rows added.`)
}
