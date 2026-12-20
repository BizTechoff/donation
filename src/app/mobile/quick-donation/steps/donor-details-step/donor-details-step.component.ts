import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { countryEnglishName } from '../../../../../shared/utils/address-language'
import { remult } from 'remult'
import { Donor, DonorContact, DonorPlace, DonorEvent, DonorNote, Circle, Company, DonorRelation } from '../../../../../shared/entity'
import { DonorReceptionHour } from '../../../../../shared/entity/donor-reception-hour'
import { DonorController } from '../../../../../shared/controllers/donor.controller'
import { Place } from '../../../../../shared/entity/place'

@Component({
  selector: 'app-donor-details-step',
  templateUrl: './donor-details-step.component.html',
  styleUrls: ['./donor-details-step.component.scss']
})
export class DonorDetailsStepComponent implements OnInit {
  @Input() donor!: Donor
  /** הלשונית הפתוחה - מגיעה מהכתובת, כדי ש-Back יחזור לאותה לשונית */
  @Input() initialSection = ''
  @Output() back = new EventEmitter<void>()
  @Output() newDonation = new EventEmitter<Donor>()
  /** "תרומות" בסרגל התחתון - מעבר לרשימת התרומות של התורם */
  @Output() viewDonations = new EventEmitter<Donor>()
  @Output() sectionChange = new EventEmitter<string>()
  /** התורם אחרי עריכה - כדי שגם שאר המסכים (רשימת התרומות, הטופס) יראו את
   *  השם והחברה המעודכנים */
  @Output() donorChange = new EventEmitter<Donor>()

  loading = true
  activeSection = 'personal'

  contacts: DonorContact[] = []
  places: DonorPlace[] = []

  /**
   * סעיף 9 - שורת הרחוב הגיעה מ-"{{ street }} {{ houseNumber }}" בתבנית, ולכן
   * כתובת באנגליה הוצגה הפוך. getStreetLine מחזיק את הכלל (isHouseNumberFirst).
   * ה-guard על typeof - place לא תמיד מגיע כמופע ישות מהודר, כדפוס הקיים
   * בכרטיס התורם.
   */
  streetLine(place: Place | undefined): string {
    // Place.from - ראה ההערה שם. place שמגיע מ-BackendMethod הוא JSON בלי
    // מתודות, ו-fallback שכותב ביד תמיד טועה בפורמט של ארה"ב ובריטניה.
    return Place.from(place)?.getStreetLine() || ''
  }
  events: DonorEvent[] = []
  notes: DonorNote[] = []
  circles: Circle[] = []
  relations: DonorRelation[] = []
  receptionHours: DonorReceptionHour[] = []
  /** החברות הפעילות - לשדה החברה (donor-edit/donor-company-field) */
  companies: Company[] = []

  /** עריכה (יעקב, סעיפים 4 ו-7) - הטפסים ברכיבי mobile/donor-edit, והשמירה
   *  במודול המשותף shared/utils/donor-save. כאן רק מה פתוח ועדכון התצוגה */
  editingNames = false
  /** הכתובת שבעריכה (DonorPlace.id), או 'new' לכתובת חדשה */
  editingPlaceId = ''
  /** הכתובת נשמרה אבל הרענון נכשל - שלא תוצג כתובת ישנה בשקט */
  addressReloadError = ''

  sections = [
    { id: 'personal', label: 'פרטים אישיים', icon: 'person' },
    { id: 'address', label: 'כתובת', icon: 'location_on' },
    { id: 'preferences', label: 'העדפות', icon: 'tune' },
    { id: 'family', label: 'משפחה', icon: 'family_restroom' },
    { id: 'events', label: 'אירועים', icon: 'event' },
    { id: 'circles', label: 'חוגים', icon: 'groups' },
    { id: 'notes', label: 'הערות', icon: 'sticky_note_2' }
  ]

  async ngOnInit() {
    if (this.sections.some(s => s.id === this.initialSection)) {
      this.activeSection = this.initialSection
    }
    await this.loadDetails()
  }

  selectSection(id: string) {
    this.activeSection = id
    // טופס עריכה פתוח לא נשאר פתוח בלשונית אחרת
    this.editingNames = false
    this.editingPlaceId = ''
    this.addressReloadError = ''
    this.sectionChange.emit(id)
  }

  private async loadDetails() {
    this.loading = true
    try {
      const data = await DonorController.getDonorDetailsData(this.donor.id)

      // Use fresh donor data from backend (has all fields including circleIds)
      if (data.donor) {
        this.donor = data.donor
      }

      this.contacts = data.donorContacts || []
      this.places = data.donorPlaces || []
      this.events = data.donorEvents || []
      this.notes = data.donorNotes || []
      this.relations = data.donorRelations || []
      this.receptionHours = data.donorReceptionHours || []
      this.companies = data.companies || []

      // Resolve circles from donor.circleIds
      const allCircles = data.circles || []
      const circleIds = this.donor.circleIds || []
      this.circles = allCircles.filter(c => circleIds.includes(c.id))
    } finally {
      this.loading = false
    }
  }

  onNamesSaved(donor: Donor) {
    this.setDonor(donor)
    this.editingNames = false
  }

  /** כתובת נשמרה - טוען מחדש, כדי שהכתובת תגיע עם המדינה והסדר הנכון */
  async onAddressSaved() {
    this.editingPlaceId = ''
    this.addressReloadError = ''
    try {
      await this.loadDetails()
      // הטעינה מחליפה את מופע התורם - גם האב מקבל אותו
      this.donorChange.emit(this.donor)
    } catch (err) {
      console.error('Reload after address save failed:', err)
      this.addressReloadError = 'הכתובת נשמרה, אבל טעינת הכרטיס מחדש נכשלה. יש לחזור לרשימה ולפתוח שוב.'
    }
  }

  onCompanyAdded(e: { donor: Donor, company: Company }) {
    if (e.company.isActive && !this.companies.some(c => c.id === e.company.id)) {
      this.companies = [...this.companies, e.company]
    }
    this.setDonor(e.donor)
  }

  /** תורם חדש (מופע חדש) - הרכיבים שמקבלים אותו מתעדכנים, וגם האב */
  private setDonor(donor: Donor) {
    this.donor = donor
    this.donorChange.emit(donor)
  }

  /** שם המדינה באנגלית - shared/utils/address-language */
  countryName(country: { nameEn?: string, name?: string, code?: string } | null | undefined): string {
    return countryEnglishName(country)
  }

  getDonorFullName(): string {
    return `${this.donor.firstName} ${this.donor.lastName}`.trim()
  }

  getPhones(): DonorContact[] {
    return this.contacts.filter(c => c.type === 'phone' && c.isActive)
  }

  getEmails(): DonorContact[] {
    return this.contacts.filter(c => c.type === 'email' && c.isActive)
  }

  getActivePlaces(): DonorPlace[] {
    return this.places.filter(p => p.isActive).sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0))
  }

  getActiveEvents(): DonorEvent[] {
    return this.events.filter(e => e.isActive)
  }

  getActiveNotes(): DonorNote[] {
    return this.notes.filter(n => n.isActive)
  }

  getMaritalStatusLabel(): string {
    const map: Record<string, string> = {
      'married': 'נשוי/אה',
      'single': 'רווק/ה',
      'widowed': 'אלמן/ה',
      'divorced': 'גרוש/ה'
    }
    return map[this.donor.maritalStatus] || ''
  }

  getPreferredContactMethods(): string[] {
    const methods: string[] = []
    if (this.donor.preferPhone) methods.push('טלפון')
    if (this.donor.preferEmail) methods.push('אימייל')
    if (this.donor.preferSMS) methods.push('SMS')
    if (this.donor.preferHomeVisit) methods.push('ביקור בית')
    if (this.donor.preferOfficeVisit) methods.push('ביקור משרד')
    return methods
  }

  getAvailableDays(): string[] {
    const days: string[] = []
    if (this.donor.sundayAvailable) days.push('א\'')
    if (this.donor.mondayAvailable) days.push('ב\'')
    if (this.donor.tuesdayAvailable) days.push('ג\'')
    if (this.donor.wednesdayAvailable) days.push('ד\'')
    if (this.donor.thursdayAvailable) days.push('ה\'')
    if (this.donor.fridayAvailable) days.push('ו\'')
    if (this.donor.saturdayAvailable) days.push('ש\'')
    return days
  }

  getRelationName(relation: DonorRelation): string {
    const other = relation.donor1Id === this.donor.id ? relation.donor2 : relation.donor1
    if (!other) return ''
    return `${other.firstName} ${other.lastName}`.trim()
  }

  getRelationType(relation: DonorRelation): string {
    const typeMap: Record<string, string> = {
      'spouse': 'בן/בת זוג',
      'parent': 'הורה',
      'child': 'ילד/ה',
      'sibling': 'אח/ות',
      'grandparent': 'סב/תא',
      'grandchild': 'נכד/ה'
    }
    return typeMap[relation.relationshipType1] || relation.relationshipType1 || ''
  }

  formatEventDate(date: Date | null | undefined): string {
    if (!date) return ''
    return new Date(date).toLocaleDateString('he-IL')
  }
}
