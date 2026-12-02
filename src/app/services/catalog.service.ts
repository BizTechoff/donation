import { remult } from 'remult';

/** שורת קטלוג שהמשתמש מנהל: קוד קבוע, שם לתצוגה, סדר ופעיל */
export interface CatalogRow {
  code: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

/**
 * הלוגיקה המשותפת לכל קטלוג שהמשתמש מנהל (סוגי תזכורת, דרגות תורם, ...):
 * טעינה פעם אחת, שם לפי קוד, הוספה בסוף הרשימה ותיקון שם. הרשומות שומרות רק
 * את הקוד, ולכן תיקון שם כאן מתעדכן בכל המקומות. הכללים (ניקוי, כפילות, קוד
 * אוטומטי) יושבים ביישות ורצים בשרת. כל קטלוג = מחלקה קטנה שיורשת מכאן.
 */
export abstract class CatalogService<T extends CatalogRow> {
  private loading?: Promise<T[]>;
  /** השורות הפעילות, בסדר המיון. */
  rows: T[] = [];

  protected constructor(private entity: new () => T) {}

  private get repo() {
    return remult.repo(this.entity);
  }

  load(force = false): Promise<T[]> {
    if (!this.loading || force) {
      this.loading = this.repo.find({ where: { isActive: true } as any }).then(rows => this.rows = rows);
    }
    return this.loading;
  }

  /** השם להצגה. קוד שאינו בקטלוג - מוצג הקוד עצמו. */
  label(code: string | null | undefined): string {
    if (!code) return '';
    return this.rows.find(r => r.code === code)?.name || code;
  }

  /** שורה חדשה - מקבלת קוד אוטומטי בשרת, ונכנסת בסוף הרשימה. */
  async add(name: string): Promise<T> {
    const sortOrder = Math.max(0, ...this.rows.map(r => r.sortOrder || 0)) + 1;
    const created = await this.repo.save(this.repo.create({ name, sortOrder } as Partial<T>));
    await this.load(true);
    return created;
  }

  /** תיקון שם - מתעדכן בכל הרשומות שמפנות לקוד הזה. */
  async rename(code: string, name: string): Promise<void> {
    const row = await this.repo.findFirst({ code } as any);
    if (!row) return;
    row.name = name;
    await this.repo.save(row);
    await this.load(true);
  }

  /** לבחירה ברשימה (app-catalog-select) */
  options(): { value: string; label: string }[] {
    return this.rows.map(r => ({ value: r.code, label: r.name }));
  }
}
