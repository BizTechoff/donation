import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { DonorPlace } from '../../../../shared/entity'
import { Place } from '../../../../shared/entity/place'
import { saveDonorAddress } from '../../../../shared/utils/donor-save'

/**
 * הוספה ועריכה של כתובת תורם במובייל (יעקב, סעיף 4). עם donorPlace - עריכה
 * של הכתובת הקיימת; בלי - כתובת חדשה. שדה הכתובת של הפלטפורמה שומר את
 * הכתובת עצמה, והשיוך לתורם במודול המשותף donor-save.
 */
@Component({
  selector: 'app-donor-address-edit',
  templateUrl: './donor-address-edit.component.html',
  styleUrls: ['./donor-address-edit.component.scss']
})
export class DonorAddressEditComponent implements OnInit {
  @Input() donorId = ''
  @Input() donorPlace?: DonorPlace
  @Output() saved = new EventEmitter<DonorPlace>()
  @Output() cancel = new EventEmitter<void>()

  place?: Place
  saving = false
  errorMessage = ''

  ngOnInit() {
    this.place = this.donorPlace?.place
  }

  onPlaceChange(place?: Place) {
    this.place = place
    this.errorMessage = ''
  }

  async save() {
    if (this.saving) return
    if (!this.place?.id) {
      this.errorMessage = 'יש לבחור כתובת מהרשימה'
      return
    }
    this.saving = true
    this.errorMessage = ''
    try {
      this.saved.emit(await saveDonorAddress(this.donorId, this.place.id, this.donorPlace?.id))
    } catch (err: any) {
      this.errorMessage = err?.message || 'שגיאה בשמירת הכתובת'
    } finally {
      this.saving = false
    }
  }
}
