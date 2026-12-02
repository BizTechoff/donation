import { Component, EventEmitter, Input, Output } from '@angular/core';

export interface CatalogOption {
  value: string;
  label: string;
}

/**
 * בחירה מקטלוג שהמשתמש מנהל (דרגת תורם, ...) - רשימה, "+" להוספה ועיפרון
 * לתיקון שם, ושדה ההזנה המשותף app-catalog-name-edit. קומפוננטה אחת לכל
 * הקטלוגים (ישראל 02.12.2026). הוספה ותיקון - דרך הפונקציות שהמסך מעביר,
 * שמחזירות Promise; הכללים (ניקוי, כפילות) רצים ביישות בשרת.
 */
@Component({
  selector: 'app-catalog-select',
  templateUrl: './catalog-select.component.html',
  styleUrls: ['./catalog-select.component.scss']
})
export class CatalogSelectComponent {
  @Input() options: CatalogOption[] = [];
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
  /** טקסט לבחירה הריקה; ריק = אין בחירה ריקה */
  @Input() emptyLabel = '';
  @Input() addPlaceholder = 'חדש';
  @Input() renamePlaceholder = 'שם';
  /** מוסיף ומחזיר את הקוד החדש */
  @Input() add!: (name: string) => Promise<string>;
  @Input() rename!: (value: string, name: string) => Promise<void>;

  mode: 'add' | 'rename' | null = null;

  get currentLabel(): string {
    return this.options.find(o => o.value === this.value)?.label || '';
  }

  onSelect(value: string) {
    this.value = value;
    this.valueChange.emit(value);
  }

  saveName = async (name: string) => {
    if (this.mode === 'rename') {
      await this.rename(this.value, name);
    } else {
      this.onSelect(await this.add(name));
    }
  };
}
