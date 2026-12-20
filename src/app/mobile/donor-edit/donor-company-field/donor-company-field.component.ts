import { Component, EventEmitter, Input, OnChanges, Output, ViewChild } from '@angular/core'
import { Company, Donor } from '../../../../shared/entity'
import { addDonorCompany, findCompaniesByIds, findOrCreateCompany } from '../../../../shared/utils/donor-save'
import { SearchSelectComponent, SearchSelectOption } from '../../search-select/search-select.component'

/**
 * שם החברה בכרטיס התורם במובייל (יעקב, סעיף 7) - אייקון בניין, שמות החברות
 * של התורם, ופלוס שבוחר חברה קיימת או מוסיף חדשה לפי שם. החיפוש ברכיב
 * search-select, והשמירה במודול המשותף donor-save.
 */
@Component({
  selector: 'app-donor-company-field',
  templateUrl: './donor-company-field.component.html',
  styleUrls: ['./donor-company-field.component.scss']
})
export class DonorCompanyFieldComponent implements OnChanges {
  @Input() donor!: Donor
  /** החברות הפעילות לבחירה - מגיעות עם נתוני הכרטיס (getDonorDetailsData) */
  @Input() companies: Company[] = []
  /** התורם אחרי השיוך, והחברה (חדשה או קיימת) - כדי שהכרטיס יתעדכן */
  @Output() companyAdded = new EventEmitter<{ donor: Donor, company: Company }>()
  @ViewChild(SearchSelectComponent) picker?: SearchSelectComponent

  /** החברות המשויכות לתורם - כולל לא פעילות, כמו בכרטיס במחשב */
  donorCompanies: Company[] = []
  /** החברות שאפשר לבחור - בלי אלה שכבר משויכות. שדה ולא getter, כדי
   *  שהרשימה לא תיבנה מחדש בכל סבב של זיהוי שינויים */
  options: SearchSelectOption[] = []
  pickedId = ''
  /** מונה טעינות - תשובה של טעינה ישנה לא דורסת חדשה */
  private loadSeq = 0
  saving = false
  errorMessage = ''

  async ngOnChanges() {
    const ids = this.donor?.companyIds || []
    this.options = this.companies
      .filter(c => !ids.includes(c.id))
      .map(c => ({ id: c.id, label: c.name, hint: c.number || undefined }))
    await this.loadDonorCompanies(ids)
  }

  openPicker() {
    if (this.saving) return
    this.pickedId = ''
    this.errorMessage = ''
    this.picker?.openPanel()
  }

  async onPick(companyId: string) {
    const company = this.companies.find(c => c.id === companyId)
    if (company) await this.run(() => this.attach(company))
  }

  /** שם שהוקלד - חברה קיימת באותו שם (גם משויכת או לא פעילה) או חדשה */
  async onCreate(name: string) {
    await this.run(async () => {
      const company = await findOrCreateCompany(name)
      if ((this.donor.companyIds || []).includes(company.id)) {
        this.errorMessage = `החברה "${company.name}" כבר משויכת לתורם`
        return
      }
      await this.attach(company)
    })
  }

  private async attach(company: Company) {
    const donor = await addDonorCompany(this.donor.id, company.id)
    this.companyAdded.emit({ donor, company })
  }

  /** מהרשימה הפעילה, ומה שחסר (לא פעיל) - לפי המזהים */
  private async loadDonorCompanies(ids: string[]) {
    const seq = ++this.loadSeq
    const known = this.companies.filter(c => ids.includes(c.id))
    const missing = ids.filter(id => !known.some(c => c.id === id))
    let extra: Company[] = []
    if (missing.length) {
      try {
        extra = await findCompaniesByIds(missing)
      } catch (err: any) {
        // מציג את מה שידוע, ולא "ללא חברה" בשקט
        if (seq === this.loadSeq) this.errorMessage = 'טעינת חלק מהחברות של התורם נכשלה'
        console.error('Load donor companies failed:', err?.message || err)
      }
    }
    if (seq !== this.loadSeq) return
    // לפי סדר השיוך
    const all = [...known, ...extra]
    this.donorCompanies = ids.map(id => all.find(c => c.id === id)).filter((c): c is Company => !!c)
  }

  private async run(work: () => Promise<void>) {
    if (this.saving) return
    this.saving = true
    this.errorMessage = ''
    try {
      await work()
    } catch (err: any) {
      this.errorMessage = err?.message || 'שגיאה בשמירת החברה'
    } finally {
      this.saving = false
      this.pickedId = ''
    }
  }
}
