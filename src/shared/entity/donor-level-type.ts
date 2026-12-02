import { Allow, Entity, Fields, IdEntity, isBackend } from 'remult'
import { assertUniqueCatalogName, normalizeCatalogName } from '../utils/catalog-name'
import { CreatedByField, UpdatedByField } from '../utils/audit-fields'

/**
 * דרגות התורמים כקטלוג שהמשתמש מנהל: הוספה ועריכת שם (ישראל 02.12.2026).
 * כמו סוגי התזכורת (reminder-type.ts): התורם שומר רק את הקוד (donors.level),
 * והשם יושב כאן בלבד - תיקון שם במקום אחד מתעדכן בכרטיס, בסינון ובכל מקום.
 *
 * 12 דרגות המערכת נטענות פעם אחת עם הקודים הקיימים (server/donor-levels.ts),
 * ולכן אין מיגרציה לתורמים. את הקוד לא משנים ואין מחיקה - במקום מחיקה: isActive.
 */
@Entity<DonorLevelType>('donorLevelTypes', {
  allowApiCrud: Allow.authenticated,
  allowApiDelete: false,
  caption: 'דרגות תורם',
  defaultOrderBy: { sortOrder: 'asc', name: 'asc' },
  saving: async (level) => {
    if (isBackend()) {
      level.name = normalizeCatalogName(level.name)
      await assertUniqueCatalogName(DonorLevelType, 'name', level)
      // דרגה שהמשתמש הוסיף מקבלת קוד אוטומטי. הקוד לא נכתב מהקליינט (allowApiUpdate: false).
      if (level._.isNew() && !level.code) level.code = 'custom_' + Date.now().toString(36)
    }
  }
})
export class DonorLevelType extends IdEntity {
  @CreatedByField()
  createdById = ''

  @UpdatedByField()
  updatedById = ''

  @Fields.string({ caption: 'קוד', allowApiUpdate: false })
  code = ''

  @Fields.string({ caption: 'שם הדרגה' })
  name = ''

  @Fields.string({ caption: 'אייקון' })
  icon = ''

  @Fields.integer({ caption: 'סדר מיון' })
  sortOrder = 0

  @Fields.boolean({ caption: 'פעיל' })
  isActive = true

  @Fields.boolean({ caption: 'דרגת מערכת', allowApiUpdate: false })
  isSystem = false

  @Fields.createdAt({ caption: 'תאריך יצירה' })
  createdDate = new Date()

  @Fields.updatedAt({ caption: 'תאריך עדכון' })
  updatedDate = new Date()
}
