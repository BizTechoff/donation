import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { Donor } from '../../../../shared/entity'
import { saveDonorNames } from '../../../../shared/utils/donor-save'
import { DonorNames } from '../../../../shared/type/donor-save.type'

/**
 * תיקון שם התורם במובייל - עברית ואנגלית (יעקב, סעיף 4). השמירה במודול
 * המשותף donor-save; הרכיב רק מחזיק את הטופס.
 */
@Component({
  selector: 'app-donor-names-edit',
  templateUrl: './donor-names-edit.component.html',
  styleUrls: ['./donor-names-edit.component.scss']
})
export class DonorNamesEditComponent implements OnInit {
  @Input() donor!: Donor
  @Output() saved = new EventEmitter<Donor>()
  @Output() cancel = new EventEmitter<void>()

  names: DonorNames = { firstName: '', lastName: '', firstNameEnglish: '', lastNameEnglish: '' }
  saving = false
  errorMessage = ''

  ngOnInit() {
    this.names = {
      firstName: this.donor.firstName || '',
      lastName: this.donor.lastName || '',
      firstNameEnglish: this.donor.firstNameEnglish || '',
      lastNameEnglish: this.donor.lastNameEnglish || ''
    }
  }

  async save() {
    if (this.saving) return
    if (!this.names.lastName.trim()) {
      this.errorMessage = 'שם משפחה: שדה חובה'
      return
    }
    this.saving = true
    this.errorMessage = ''
    try {
      this.saved.emit(await saveDonorNames(this.donor.id, this.names))
    } catch (err: any) {
      this.errorMessage = err?.message || 'שגיאה בשמירת השם'
    } finally {
      this.saving = false
    }
  }
}
