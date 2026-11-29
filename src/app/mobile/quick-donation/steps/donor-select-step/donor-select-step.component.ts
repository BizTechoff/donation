import { Component, EventEmitter, OnInit, OnDestroy, Output } from '@angular/core'
import { countryEnglishName } from '../../../../../shared/utils/address-language'
import { Subject } from 'rxjs'
import { debounceTime, takeUntil } from 'rxjs/operators'
import { remult } from 'remult'
import { BusyService } from 'common-ui-elements'
import { Donor, Donation, Place } from '../../../../../shared/entity'
import { DonorController } from '../../../../../shared/controllers/donor.controller'
import { DonorMapController } from '../../../../../shared/controllers/donor-map.controller'

/** כמה תורמים מוצגים ב"תורמים אחרונים" */
const RECENT_DONORS_COUNT = 20

@Component({
  selector: 'app-donor-select-step',
  templateUrl: './donor-select-step.component.html',
  styleUrls: ['./donor-select-step.component.scss']
})
export class DonorSelectStepComponent implements OnInit, OnDestroy {
  @Output() donorSelected = new EventEmitter<Donor>()
  @Output() viewDonorDetails = new EventEmitter<Donor>()
  @Output() viewDonations = new EventEmitter<Donor>()
  @Output() addDonor = new EventEmitter<void>()

  searchTerm = ''
  loading = true
  searching = false

  filteredDonors: Donor[] = []
  recentDonors: Donor[] = []
  donorPhoneMap: Record<string, string> = {}
  donorMobileMap: Record<string, string> = {} // item 18
  donorPlaceMap: Record<string, Place> = {}

  private searchSubject = new Subject<void>()
  private destroy$ = new Subject<void>()

  async ngOnInit() {
    this.searchSubject.pipe(
      debounceTime(250),
      takeUntil(this.destroy$)
    ).subscribe(() => this.filterDonors())

    await this.loadData()
  }

  ngOnDestroy() {
    this.destroy$.next()
    this.destroy$.complete()
  }

  private async loadData() {
    this.loading = true
    try {
      await this.loadRecentDonors()
    } finally {
      this.loading = false
    }
  }

  private async loadRecentDonors() {
    // סעיף 4 (יעקב 23.11) - 20 תורמים ולא 5, לפי מועד ההזנה (createdDate) ולא
    // לפי תאריך התרומה: תרומה שהוזנה עכשיו עם תאריך ישן היא עדיין "אחרונה"
    const recentDonations = await remult.repo(Donation).find({
      orderBy: { createdDate: 'desc' },
      limit: RECENT_DONORS_COUNT * 5
    })

    const seen = new Set<string>()
    const recentDonorIds: string[] = []
    for (const d of recentDonations) {
      if (d.donorId && !seen.has(d.donorId)) {
        seen.add(d.donorId)
        recentDonorIds.push(d.donorId)
        if (recentDonorIds.length >= RECENT_DONORS_COUNT) break
      }
    }

    if (recentDonorIds.length === 0) return

    const [donors, exportData] = await Promise.all([
      remult.repo(Donor).find({ where: { id: { $in: recentDonorIds } } }),
      DonorMapController.loadDonorsForExport(recentDonorIds)
    ])

    for (const d of exportData) {
      if (d.phone) this.donorPhoneMap[d.id] = d.phone
      if (d.mobile) this.donorMobileMap[d.id] = d.mobile
      if (d.place?.city) {
        this.donorPlaceMap[d.id] = { city: d.place.city, fullAddress: d.fullAddress, country: d.place.country } as any as Place
      }
    }

    this.recentDonors = recentDonorIds
      .map(id => donors.find(d => d.id === id))
      .filter((d): d is Donor => !!d)
  }

  onSearchChange() {
    this.searchSubject.next()
  }

  private async filterDonors() {
    const term = this.searchTerm.trim()
    if (!term) {
      this.filteredDonors = []
      return
    }

    this.searching = true
    try {
      // בלי שכבת ההמתנה על כל המסך: היא לקחה את הפוקוס משדה החיפוש, והמקלדת
      // נסגרה אחרי כל אות או שתיים (דיווח מהשטח, 16.11.2026).
      const data = await BusyService.singleInstance.donotWait(() => DonorController.getDonorsForSelectionPage({
        search: term,
        page: 1,
        pageSize: 20
      }))

      this.filteredDonors = data.donors

      for (const [id, phone] of Object.entries(data.donorPhoneMap)) {
        this.donorPhoneMap[id] = phone
      }
      for (const [id, mobile] of Object.entries(data.donorMobileMap || {})) {
        this.donorMobileMap[id] = mobile
      }
      for (const [id, place] of Object.entries(data.donorPlaceMap)) {
        this.donorPlaceMap[id] = place
      }
    } finally {
      this.searching = false
    }
  }

  getDonorPhone(donor: Donor): string {
    return this.donorPhoneMap[donor.id] || ''
  }

  getDonorMobile(donor: Donor): string {
    return this.donorMobileMap[donor.id] || ''
  }

  getDonorCity(donor: Donor): string {
    return this.donorPlaceMap[donor.id]?.city || ''
  }

  getDonorCountry(donor: Donor): string {
    // באנגלית - shared/utils/address-language
    return countryEnglishName(this.donorPlaceMap[donor.id]?.country)
  }

  getDonorFullName(donor: Donor): string {
    return `${donor.firstName} ${donor.lastName}`.trim()
  }
}
