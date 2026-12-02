import { Injectable } from '@angular/core';
import { DonorLevelType } from '../../shared/entity';
import { CatalogService } from './catalog.service';

/**
 * דרגות התורם לקליינט (ישראל 02.12.2026). הלוגיקה בקטלוג המשותף (catalog.service).
 */
@Injectable({
  providedIn: 'root'
})
export class DonorLevelService extends CatalogService<DonorLevelType> {
  constructor() {
    super(DonorLevelType);
  }

  /** לבחירה ברשימה - עם האייקון של הדרגה */
  override options(): { value: string; label: string }[] {
    return this.rows.map(l => ({ value: l.code, label: (l.icon ? l.icon + ' ' : '') + l.name }));
  }
}
