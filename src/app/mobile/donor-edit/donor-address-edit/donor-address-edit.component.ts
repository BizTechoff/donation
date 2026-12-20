import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { remult } from 'remult'
import { DonorPlace } from '../../../../shared/entity'
import { Place } from '../../../../shared/entity/place'
import { saveDonorAddress } from '../../../../shared/utils/donor-save'

/**
 * הוספה ועריכה של כתובת תורם במובייל (יעקב, סעיף 4). עם donorPlace - עריכה
 * של הכתובת הקיימת; בלי - כתובת חדשה. שדה הכתובת של הפלטפורמה שומר את
 * הכתובת עצמה כשנבחרה, ועריכת הפרטים שלה (רחוב, מספר...) והשיוך לתורם
 * נשמרים רק ב"שמור", במודול המשותף donor-save.
 * העריכה על עותק טרי מהמסד - כך "ביטול" לא משאיר שינוי שלא נשמר בכרטיס.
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

  async ngOnInit() {
    const placeId = this.donorPlace?.placeId
    if (!placeId) return
    try {
      this.place = (await remult.repo(Place).findId(placeId, { include: { country: true } })) ?? undefined
    } catch (err: any) {
      this.errorMessage = err?.message || 'שגיאה בטעינת הכתובת'
    }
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
      this.saved.emit(await saveDonorAddress(this.donorId, this.place, this.donorPlace?.id))
    } catch (err: any) {
      this.errorMessage = err?.message || 'שגיאה בשמירת הכתובת'
    } finally {
      this.saving = false
    }
  }
}
