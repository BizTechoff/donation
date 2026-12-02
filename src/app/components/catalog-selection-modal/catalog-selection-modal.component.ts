import { Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { DialogConfig } from 'common-ui-elements';
import { CatalogOption } from '../catalog-select/catalog-select.component';

export interface CatalogSelectionModalArgs {
  title: string;
  /** שם הפריט ביחיד - "דרגה" -> "חפש דרגה...", "יצירת דרגה חדשה" */
  itemName: string;
  /** אייקון לכרטיס (mat-icon) */
  icon?: string;
  options: CatalogOption[];
  selected?: string;
  /** יוצר פריט חדש ומחזיר את הקוד שלו */
  add: (name: string) => Promise<string>;
}

/**
 * בחירה מקטלוג שהמשתמש מנהל - חיפוש, כרטיסים ו"יצירת ... חדש", באותו מראה
 * כמו בחירת חוג (משתמש ב-scss של circle-selection-modal). קומפוננטה אחת
 * לכל הקטלוגים (דרגת תורם, ...). מחזירה את הקוד שנבחר או null.
 */
@DialogConfig({
  hasBackdrop: true
})
@Component({
  selector: 'app-catalog-selection-modal',
  templateUrl: './catalog-selection-modal.component.html',
  styleUrls: ['../../routes/modals/circle-selection-modal/circle-selection-modal.component.scss']
})
export class CatalogSelectionModalComponent {
  args!: CatalogSelectionModalArgs;
  searchTerm = '';
  creating = false;

  constructor(public dialogRef: MatDialogRef<any>) {}

  get filtered(): CatalogOption[] {
    const term = this.searchTerm.trim().toLowerCase();
    return term
      ? this.args.options.filter(o => o.label.toLowerCase().includes(term))
      : this.args.options;
  }

  select(option: CatalogOption) {
    this.dialogRef.close(option.value);
  }

  createNew = async (name: string) => {
    this.dialogRef.close(await this.args.add(name));
  };

  close() {
    this.dialogRef.close(null);
  }
}
