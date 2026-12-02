import { Injectable } from '@angular/core';
import { ReminderType } from '../../shared/entity';
import { CatalogService } from './catalog.service';

/**
 * שלב ג׳ 7.4 - סוגי התזכורת לקליינט. הלוגיקה בקטלוג המשותף (catalog.service).
 */
@Injectable({
  providedIn: 'root'
})
export class ReminderTypeService extends CatalogService<ReminderType> {
  constructor() {
    super(ReminderType);
  }

  /** הסוגים הפעילים, בסדר המיון. */
  get types(): ReminderType[] {
    return this.rows;
  }
}
