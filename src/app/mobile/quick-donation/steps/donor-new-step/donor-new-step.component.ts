import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { remult } from 'remult'
import { Donor } from '../../../../../shared/entity'
import { Place } from '../../../../../shared/entity/place'
import { Country } from '../../../../../shared/entity/country'
import { DEFAULT_PHONE_COUNTRY, phoneCountryOfAddress } from '../../../../../shared/utils/phone-format'
import { PhoneCountryOption } from '../../../../common/phone-input/phone-input.component'
import { loadPhoneCountryOptions } from '../../../../common/phone-input/phone-country-options'
import { PhoneType } from '../../../../../shared/enum/phone-type'
import { ANONYMOUS_LAST_NAME, createDonorBasic } from '../../../../../shared/utils/donor-create'
import { savePlaceEdits } from '../../../../../shared/utils/place-from-geo'

/**
 * תורם חדש במובייל - טופס קצר: שם, טלפון, וכתובת כשמגיעים מנקודה במפה.
 * שם משפחה ריק נשמר כ"אלמוני" (shared/utils/donor-create). פרטים נוספים -
 * בכרטיס התורם במחשב.
 */
@Component({
  selector: 'app-donor-new-step',
  templateUrl: './donor-new-step.component.html',
  styleUrls: ['./donor-new-step.component.scss']
})
export class DonorNewStepComponent implements OnInit {
  /** כתובת שכבר נשמרה מנקודה במפה - ממלאת את שדה הכתובת, וניתנת לשינוי
   *  (קשה לקלוע בדיוק לבית הנכון במפה). ריק כשנכנסים מכפתור "+" */
  @Input() placeId = ''
  @Output() saved = new EventEmitter<Donor>()
  @Output() cancel = new EventEmitter<void>()

  readonly anonymous = ANONYMOUS_LAST_NAME
  firstName = ''
  lastName = ''
  phoneNumber = ''
  private phoneDescription = ''
  /** הכתובת בשדה הכתובת - מהמפה, או שנבחרה ידנית. השדה יוצר אותה במסד כשנבחרה;
   *  עריכת הפרטים שלה (רחוב, מספר...) נשמרת רק ב"שמור" (savePlaceEdits) */
  place?: Place
  saving = false
  errorMessage = ''
  /** יעקב 02.12 - בוחר המדינה של הטלפון (כמו בכרטיס התורם במחשב), והמדינה
   *  נגזרת מהכתובת שנבחרה; בלי כתובת - ברירת המחדל של הפלטפורמה */
  phoneCountries: PhoneCountryOption[] = []
  phoneCountry: string = DEFAULT_PHONE_COUNTRY

  async ngOnInit() {
    loadPhoneCountryOptions().then(list => (this.phoneCountries = list))
    if (this.placeId) {
      this.place = (await remult.repo(Place).findId(this.placeId, { include: { country: true } })) ?? undefined
      await this.onPlaceChange(this.place)
    }
  }

  /** כתובת שנבחרה - מדינת הטלפון לפי מדינת הכתובת */
  async onPlaceChange(place?: Place) {
    this.place = place
    let code = place?.country?.code
    if (!code && place?.countryId) code = (await remult.repo(Country).findId(place.countryId))?.code
    this.phoneCountry = phoneCountryOfAddress(code)
  }

  onLineType(lineType: 'mobile' | 'landline' | 'unknown') {
    if (lineType === 'unknown') return
    this.phoneDescription = (lineType === 'mobile' ? PhoneType.mobile : PhoneType.phone).id
  }

  async save() {
    if (this.saving) return
    this.saving = true
    this.errorMessage = ''
    try {
      await savePlaceEdits(this.place)
      const donor = await createDonorBasic({
        firstName: this.firstName,
        lastName: this.lastName,
        phoneNumber: this.phoneNumber,
        phoneDescription: this.phoneDescription,
        placeId: this.place?.id || undefined
      })
      this.saved.emit(donor)
    } catch (err: any) {
      this.errorMessage = err?.message || 'שגיאה בשמירת התורם'
    } finally {
      this.saving = false
    }
  }
}
