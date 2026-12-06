import { Component, OnInit, OnDestroy, ViewChild, HostListener, ElementRef, ChangeDetectorRef } from '@angular/core';
import { countryEnglishName } from '../../../shared/utils/address-language';
import { MatMenuTrigger } from '@angular/material/menu';
import { remult } from 'remult';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { openDialog } from 'common-ui-elements';
import { GlobalFilterService, GlobalFilters, hasGlobalFilters } from '../../services/global-filter.service';
import { Circle } from '../../../shared/entity/circle';
import { User } from '../../../shared/entity/user';
import { Donor } from '../../../shared/entity/donor';
import { DonorSelectionModalComponent } from '../../routes/modals/donor-selection-modal/donor-selection-modal.component';
import { DonorLevelService } from '../../services/donor-level.service';
import { Campaign } from '../../../shared/entity/campaign';
import { Country } from '../../../shared/entity/country';
import { TargetAudience } from '../../../shared/entity/target-audience';
import { I18nService } from '../../i18n/i18n.service';
import { PlaceController } from '../../../shared/controllers/place.controller';
import { UIToolsService } from '../../common/UIToolsService';
import { TriStateFilter } from '../../../shared/enum/tri-state-filter';

/** פילטרים גלובליים מרובי-ערכים מרשימה קבועה (חוג, דרגה, מתרים). */
type MultiFilterKey = 'circleIds' | 'donorLevels' | 'fundraiserIds' | 'extraDonorIds';

@Component({
  selector: 'app-global-filters',
  templateUrl: './global-filters.component.html',
  styleUrls: ['./global-filters.component.scss']
})
export class GlobalFiltersComponent implements OnInit, OnDestroy {

  @ViewChild(MatMenuTrigger) menuTrigger!: MatMenuTrigger;

  // הפילטרים שהוחלו (נשמרו ב-DB ונשלחו ל-subscribers)
  appliedFilters: GlobalFilters = { isAnash: TriStateFilter.All, isAlumni: TriStateFilter.All };
  // הפילטרים הנוכחיים ב-UI (טרם הוחלו)
  pendingFilters: GlobalFilters = { isAnash: TriStateFilter.All, isAlumni: TriStateFilter.All };

  // For backward compatibility - points to pendingFilters
  get currentFilters(): GlobalFilters {
    return this.pendingFilters;
  }

  campaigns: Campaign[] = [];
  countries: Country[] = [];
  cities: string[] = [];
  neighborhoods: string[] = [];
  targetAudiences: TargetAudience[] = [];

  campaignRepo = remult.repo(Campaign);
  countryRepo = remult.repo(Country);
  targetAudienceRepo = remult.repo(TargetAudience);
  circles: Circle[] = [];
  fundraisers: User[] = []; // שלב ג׳ 9.2

  private subscription = new Subscription();

  // Debounce subjects for amount inputs
  private amountMinSubject = new Subject<number | undefined>();
  private amountMaxSubject = new Subject<number | undefined>();

  constructor(
    private filterService: GlobalFilterService,
    public i18n: I18nService,
    private elementRef: ElementRef,
    private ui: UIToolsService,
    private cdr: ChangeDetectorRef,
    private donorLevels: DonorLevelService
  ) {}
  
  async ngOnInit() {
    // דרגות התורם מהקטלוג (ישראל 02.12.2026) - לשמות בתגיות הסינון
    void this.donorLevels.load().then(() => this.cdr.markForCheck());
    // Subscribe to filter changes - update both applied and pending
    this.subscription.add(
      this.filterService.filters$.subscribe(filters => {
        this.appliedFilters = { ...filters };
        this.pendingFilters = { ...filters };
        // Trigger change detection after filters update
        this.cdr.detectChanges();
      })
    );

    // Setup debounce for amount min input (800ms delay) - updates pending only
    this.subscription.add(
      this.amountMinSubject.pipe(debounceTime(800)).subscribe(value => {
        this.updatePendingFilter('amountMin', value);
      })
    );

    // Setup debounce for amount max input (800ms delay) - updates pending only
    this.subscription.add(
      this.amountMaxSubject.pipe(debounceTime(800)).subscribe(value => {
        this.updatePendingFilter('amountMax', value);
      })
    );

    // Load dropdown data
    await this.loadData();

    // Force change detection after data is loaded to update display
    this.cdr.detectChanges();
  }
  
  ngOnDestroy() {
    this.subscription.unsubscribe();
  }
  
  async loadData() {
    try {
      // Load all campaigns (including inactive ones to display their names in filters)
      this.campaigns = await this.campaignRepo.find({
        orderBy: { name: 'asc' as 'asc' }
      });

      // Load cities, neighborhoods and countryIds from donor-linked places only
      const placeData = await PlaceController.loadBaseForDonors();
      this.cities = placeData.cities;
      this.neighborhoods = placeData.neighborhoods;

      // Load only countries that have donors linked
      const allCountries = await this.countryRepo.find({
        orderBy: { nameEn: 'asc' as 'asc' } // לפי השם באנגלית - זה השם שמוצג
      });
      this.countries = placeData.countryIds.length > 0
        ? allCountries.filter(c => placeData.countryIds.includes(c.id))
        : allCountries;

      // Load all target audiences (including inactive ones to display their names in filters)
      this.targetAudiences = await this.targetAudienceRepo.find({
        orderBy: { name: 'asc' as 'asc' }
      });

      this.circles = await remult.repo(Circle).find({ orderBy: { sortOrder: 'asc', name: 'asc' } });
      this.fundraisers = await remult.repo(User).find({ where: { donator: true }, orderBy: { name: 'asc' } });
    } catch (error) {
      console.error('Error loading filter data:', error);
    }
  }
  
  // עדכון פילטר ממתין (לא שולח ל-subscribers עדיין)
  /**
   * Z1 - filters apply the moment they change. The "סיים בחירה" gate was added
   * long ago at Israel's request and the client asked to undo it (Zoom א׳
   * 08:48-13:02). Applying immediately also closes Z19: the donor picker in
   * gifts filters by what the SERVER has, and a pending-but-unsaved filter
   * meant the server still knew nothing - the picker showed all 396 donors.
   * And it removes the pending/applied gap that let the panel show one filter
   * while the data obeyed another (one of the two W14 suspects).
   */
  updatePendingFilter(key: keyof GlobalFilters, value: any) {
    this.pendingFilters = { ...this.pendingFilters, [key]: value };
    this.cdr.detectChanges();
    void this.applyFilters();
  }

  // For backward compatibility
  async updateFilter(key: keyof GlobalFilters, value: any) {
    this.updatePendingFilter(key, value);
  }

  // בדיקה אם יש שינויים ממתינים
  get hasPendingChanges(): boolean {
    return JSON.stringify(this.pendingFilters) !== JSON.stringify(this.appliedFilters);
  }

  /**
   * החלת השינויים - שליחה ל-subscribers ושמירה ב-DB.
   *
   * Z1 - the panel must NOT close here. Removing the "סיים בחירה" gate made
   * every change call applyFilters, and applyFilters used to close the menu -
   * so picking one filter, or clearing one, shut the panel and the user could
   * not add a second filter without reopening it. The client reported exactly
   * that. Applying stays immediate; closing is the user's action.
   */
  async applyFilters() {
    await this.filterService.updateFilters(this.pendingFilters);
    this.appliedFilters = { ...this.pendingFilters };
  }

  // ביטול השינויים - חזרה לפילטרים שהוחלו
  cancelChanges() {
    this.pendingFilters = { ...this.appliedFilters };
    this.cdr.detectChanges();
  }

  async clearFilters() {
    await this.filterService.clearFilters();
    // ה-subscription ב-ngOnInit יעדכן אוטומטית את appliedFilters ו-pendingFilters
    //
    // ישראל, 03.11: "אני רוצה לעשות בחירה חדשה, אני מנקה את כולם בלחיצה אחת,
    // ואז זה נסגר לי, למה?". מי שמנקה סינון מתכוון לסנן מחדש, לא לצאת.
    // הסגירה שהיתה כאן הוסרה; מי שרוצה לצאת לוחץ על ה-X שבכותרת.
  }

  /**
   * סגירה מפורשת של החלונית.
   *
   * X ולא V: הסינון חל מיד בכל בחירה, ולכן לחצן "אישור" היה מבטיח פעולה שלא
   * קיימת - המשתמש היה חושב שעד שלא לחץ עליו שום דבר לא קרה, בזמן שהתוצאות
   * כבר התעדכנו. סוכם כך עם ישראל ב-03.11.
   */
  closePanel() {
    this.menuTrigger?.closeMenu();
  }

  async clearFilter(key: keyof GlobalFilters) {
    const { [key]: _, ...rest } = this.pendingFilters;
    this.pendingFilters = { ...rest, isAnash: this.pendingFilters.isAnash || TriStateFilter.All, isAlumni: this.pendingFilters.isAlumni || TriStateFilter.All } as GlobalFilters;
    this.cdr.detectChanges();
  }
  
  // בודק אם יש פילטרים פעילים ב-pending (לתצוגה בתוך הדיאלוג)
  get hasActiveFilters(): boolean {
    return this.hasFiltersInObject(this.pendingFilters);
  }

  // בודק אם יש פילטרים שהוחלו (לבועה על האייקון)
  get hasAppliedFilters(): boolean {
    return this.hasFiltersInObject(this.appliedFilters);
  }

  private hasFiltersInObject(filters: GlobalFilters): boolean {
    return hasGlobalFilters(filters);
  }

  // סופר פילטרים ב-pending (לתצוגה בתוך הדיאלוג)
  get activeFiltersCount(): number {
    return this.countFiltersInObject(this.pendingFilters);
  }

  // סופר פילטרים שהוחלו (לבועה על האייקון)
  get appliedFiltersCount(): number {
    return this.countFiltersInObject(this.appliedFilters);
  }

  private countFiltersInObject(filters: GlobalFilters): number {
    let count = 0;
    if (filters.campaignIds && filters.campaignIds.length > 0) count += filters.campaignIds.length;
    if (filters.countryIds && filters.countryIds.length > 0) count += filters.countryIds.length;
    if (filters.cityIds && filters.cityIds.length > 0) count += filters.cityIds.length;
    if (filters.neighborhoodIds && filters.neighborhoodIds.length > 0) count += filters.neighborhoodIds.length;
    if (filters.targetAudienceIds && filters.targetAudienceIds.length > 0) count += filters.targetAudienceIds.length;
    count += (filters.circleIds?.length || 0) + (filters.donorLevels?.length || 0) + (filters.fundraiserIds?.length || 0);
    if (filters.extraDonorIds?.length) count++;
    if (filters.dateFrom) count++;
    if (filters.dateTo) count++;
    if (filters.amountMin !== undefined) count++;
    if (filters.amountMax !== undefined) count++;
    if (filters.isAnash && filters.isAnash !== TriStateFilter.All) count++;
    if (filters.isAlumni && filters.isAlumni !== TriStateFilter.All) count++;
    return count;
  }
  
  getCampaignName(campaignId: string): string {
    const campaign = this.campaigns.find(c => c.id === campaignId);
    return campaign?.name || campaignId;
  }

  getCountryDisplayName(countryId: string): string {
    const country = this.countries.find(c => c.id === countryId);
    return countryEnglishName(country) || countryId;
  }

  getTargetAudienceName(targetAudienceId: string): string {
    const targetAudience = this.targetAudiences.find(ta => ta.id === targetAudienceId);
    return targetAudience?.name || this.i18n.terms.targetAudienceNotFound;
  }

  getCircleName(circleId: string): string {
    return this.circles.find(c => c.id === circleId)?.name || circleId;
  }

  levelLabel = (code: string) => this.donorLevels.label(code);

  getFundraiserName(id: string): string {
    return this.fundraisers.find(f => f.id === id)?.name || id;
  }

  /** הסרת ערך אחד מפילטר מרובה-ערכים; האחרון שהוסר מבטל את הפילטר. */
  async removeFromFilter(key: MultiFilterKey, value: string) {
    const rest = (this.currentFilters[key] || []).filter(v => v !== value);
    await this.updateFilter(key, rest.length ? rest : undefined);
  }

  /**
   * שלב ג׳ 6.2 - בחירה מרובה מרשימה קבועה (חוגים, דרגות) בדיאלוג הכללי.
   * החלונית נסגרת בזמן הבחירה ונפתחת אחריה, כמו בשאר הפילטרים.
   */
  private async pickMany<T>(key: MultiFilterKey, title: string, values: T[],
                            idOf: (v: T) => string, caption: (v: T) => string) {
    this.menuTrigger?.closeMenu();
    const current = new Set(this.currentFilters[key] || []);
    await this.ui.multiSelectValueDialog<T>({
      title,
      values,
      selected: values.filter(v => current.has(idOf(v))),
      getCaption: caption,
      onSelect: selected => {
        const ids = selected.map(idOf);
        void this.updateFilter(key, ids.length ? ids : undefined);
      }
    });
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  async openCircleSelection(event: Event) {
    event.stopPropagation();
    await this.pickMany('circleIds', this.i18n.terms.byCircle, this.circles, c => c.id, c => c.name);
  }

  /** שלב ג׳ 9.2 - סינון לפי מתרים, כמו חוג ודרגה. */
  async openFundraiserSelection(event: Event) {
    event.stopPropagation();
    await this.pickMany('fundraiserIds', this.i18n.terms.byFundraiser, this.fundraisers, f => f.id, f => f.name);
  }

  /**
   * "לפי תורם" (ישראל 06.12.2026) - חלון בחירת התורמים הקיים (כמו בדוחות), מכל
   * התורמים בלי הסינון הגלובלי. הנבחרים מתווספים לתוצאה - הכלל בשרת (getDonorIds).
   */
  async openExtraDonorsSelection(event: Event) {
    event.stopPropagation();
    this.menuTrigger?.closeMenu();
    const selected = await openDialog(DonorSelectionModalComponent, (modal: DonorSelectionModalComponent) => {
      modal.args = {
        title: this.i18n.terms.byDonor,
        multiSelect: true,
        selectedIds: this.currentFilters.extraDonorIds || [],
        ignoreGlobalFilters: true
      };
    });
    if (Array.isArray(selected)) {
      const ids = (selected as Donor[]).map(d => d.id);
      await this.updateFilter('extraDonorIds', ids.length ? ids : undefined);
    }
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  async clearExtraDonors(event?: Event) {
    event?.stopPropagation();
    await this.updateFilter('extraDonorIds', undefined);
  }

  async openDonorLevelSelection(event: Event) {
    event.stopPropagation();
    const levels = await this.donorLevels.load();
    await this.pickMany('donorLevels', this.i18n.terms.byDonorLevel, [...levels], l => l.code, l => l.name);
  }

  async removeCampaignFilter(campaignId: string) {
    const currentIds = this.currentFilters.campaignIds || [];
    const updatedIds = currentIds.filter(id => id !== campaignId);
    await this.updateFilter('campaignIds', updatedIds.length > 0 ? updatedIds : undefined);
  }

  async removeCountryFilter(countryId: string) {
    const currentIds = this.currentFilters.countryIds || [];
    const updatedIds = currentIds.filter(id => id !== countryId);
    await this.updateFilter('countryIds', updatedIds.length > 0 ? updatedIds : undefined);
  }

  async removeTargetAudienceFilter(targetAudienceId: string) {
    const currentIds = this.currentFilters.targetAudienceIds || [];
    const updatedIds = currentIds.filter(id => id !== targetAudienceId);
    await this.updateFilter('targetAudienceIds', updatedIds.length > 0 ? updatedIds : undefined);
  }

  async removeCityFilter(city: string) {
    const currentIds = this.currentFilters.cityIds || [];
    const updatedIds = currentIds.filter(id => id !== city);
    await this.updateFilter('cityIds', updatedIds.length > 0 ? updatedIds : undefined);
  }

  async removeNeighborhoodFilter(neighborhood: string) {
    const currentIds = this.currentFilters.neighborhoodIds || [];
    const updatedIds = currentIds.filter(id => id !== neighborhood);
    await this.updateFilter('neighborhoodIds', updatedIds.length > 0 ? updatedIds : undefined);
  }
  
  async onDateFromChange(date: Date | null) {
    await this.updateFilter('dateFrom', date);
  }

  async onDateToChange(date: Date | null) {
    await this.updateFilter('dateTo', date);
  }

  onAmountMinInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const value = input.value ? +input.value : undefined;
    this.amountMinSubject.next(value);
  }

  onAmountMaxInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const value = input.value ? +input.value : undefined;
    this.amountMaxSubject.next(value);
  }

  async clearAmountFilter() {
    await this.filterService.updateFilters({
      amountMin: undefined,
      amountMax: undefined
    });
  }

  async onIsAnashToggle(value: 'yes' | 'no', checked: boolean) {
    // If checked, set the filter; if unchecked, reset to 'all'
    await this.updateFilter('isAnash', checked ? value as TriStateFilter : TriStateFilter.All);
  }

  async onIsAlumniToggle(value: 'yes' | 'no', checked: boolean) {
    // If checked, set the filter; if unchecked, reset to 'all'
    await this.updateFilter('isAlumni', checked ? value as TriStateFilter : TriStateFilter.All);
  }

  getAmountFilterDisplay(): string {
    const min = this.currentFilters.amountMin;
    const max = this.currentFilters.amountMax;

    if (min !== undefined && max !== undefined) {
      return `${min.toLocaleString()} - ${max.toLocaleString()}`;
    } else if (min !== undefined) {
      return `מ-${min.toLocaleString()}`;
    } else if (max !== undefined) {
      return `עד ${max.toLocaleString()}`;
    }
    return '';
  }

  async openCampaignSelectionModal(event: Event) {
    event.stopPropagation();
    // סוגרים זמנית את התפריט כדי שהדיאלוג יהיה למעלה
    this.menuTrigger?.closeMenu();

    const result = await openDialog(
      (await import('../../routes/modals/campaign-selection-modal/campaign-selection-modal.component')).CampaignSelectionModalComponent,
      (modal: any) => {
        modal.args = {
          title: this.i18n.terms.selectCampaignTitle,
          multiSelect: true,
          selectedIds: this.currentFilters.campaignIds || []
        };
      }
    );

    // Only update if user actually made a selection (not null/undefined from cancel)
    if (result !== null && result !== undefined) {
      if (Array.isArray(result) && result.length > 0) {
        const selectedIds = result.map((c: Campaign) => c.id);
        this.updateFilter('campaignIds', selectedIds.length > 0 ? selectedIds : undefined);
      } else if (Array.isArray(result) && result.length === 0) {
        // User explicitly cleared all selections
        this.updateFilter('campaignIds', undefined);
      }
    }

    // Reload data after filter update (in case new items were created in the modal)
    await this.loadData();

    // פותחים מחדש את התפריט כדי שהמשתמש יוכל להמשיך לבחור פילטרים
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  async openCountrySelectionModal(event: Event) {
    event.stopPropagation();
    // סוגרים זמנית את התפריט כדי שהדיאלוג יהיה למעלה
    this.menuTrigger?.closeMenu();

    const result = await openDialog(
      (await import('../../routes/modals/country-selection-modal/country-selection-modal.component')).CountrySelectionModalComponent,
      (modal: any) => {
        modal.args = {
          title: this.i18n.terms.selectCountryTitle,
          multiSelect: true,
          selectedIds: this.currentFilters.countryIds || []
        };
      }
    );

    // Only update if user actually made a selection (not null/undefined from cancel)
    if (result !== null && result !== undefined) {
      if (Array.isArray(result) && result.length > 0) {
        const selectedIds = result.map((c: Country) => c.id);
        this.updateFilter('countryIds', selectedIds.length > 0 ? selectedIds : undefined);
      } else if (Array.isArray(result) && result.length === 0) {
        // User explicitly cleared all selections
        this.updateFilter('countryIds', undefined);
      }
    }

    // Reload data after filter update (in case new items were created in the modal)
    await this.loadData();

    // פותחים מחדש את התפריט כדי שהמשתמש יוכל להמשיך לבחור פילטרים
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  async openCitySelectionModal(event: Event) {
    event.stopPropagation();
    // סוגרים זמנית את התפריט כדי שהדיאלוג יהיה למעלה
    this.menuTrigger?.closeMenu();

    const result = await openDialog(
      (await import('../../routes/modals/city-selection-modal/city-selection-modal.component')).CitySelectionModalComponent,
      (modal: any) => {
        modal.args = {
          title: this.i18n.terms.selectCityTitle,
          multiSelect: true,
          selectedCities: this.currentFilters.cityIds || [],
          countryId: this.currentFilters.countryIds && this.currentFilters.countryIds.length === 1
            ? this.currentFilters.countryIds[0]
            : undefined
        };
      }
    );

    // Only update if user actually made a selection (not null/undefined from cancel)
    if (result !== null && result !== undefined) {
      if (Array.isArray(result) && result.length > 0) {
        this.updateFilter('cityIds', result);
      } else if (Array.isArray(result) && result.length === 0) {
        // User explicitly cleared all selections
        this.updateFilter('cityIds', undefined);
      }
    }

    // Reload data after filter update (in case new items were created in the modal)
    await this.loadData();

    // פותחים מחדש את התפריט כדי שהמשתמש יוכל להמשיך לבחור פילטרים
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  async openNeighborhoodSelectionModal(event: Event) {
    event.stopPropagation();
    // סוגרים זמנית את התפריט כדי שהדיאלוג יהיה למעלה
    this.menuTrigger?.closeMenu();

    const result = await openDialog(
      (await import('../../routes/modals/neighborhood-selection-modal/neighborhood-selection-modal.component')).NeighborhoodSelectionModalComponent,
      (modal: any) => {
        modal.args = {
          title: this.i18n.terms.selectNeighborhoodTitle,
          multiSelect: true,
          selectedNeighborhoods: this.currentFilters.neighborhoodIds || [],
          city: this.currentFilters.cityIds && this.currentFilters.cityIds.length === 1
            ? this.currentFilters.cityIds[0]
            : undefined,
          countryId: this.currentFilters.countryIds && this.currentFilters.countryIds.length === 1
            ? this.currentFilters.countryIds[0]
            : undefined
        };
      }
    );

    // Only update if user actually made a selection (not null/undefined from cancel)
    if (result !== null && result !== undefined) {
      if (Array.isArray(result) && result.length > 0) {
        this.updateFilter('neighborhoodIds', result);
      } else if (Array.isArray(result) && result.length === 0) {
        // User explicitly cleared all selections
        this.updateFilter('neighborhoodIds', undefined);
      }
    }

    // Reload data after filter update (in case new items were created in the modal)
    await this.loadData();

    // פותחים מחדש את התפריט כדי שהמשתמש יוכל להמשיך לבחור פילטרים
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  async openAudienceSelectionModal(event: Event) {
    event.stopPropagation();
    // סוגרים זמנית את התפריט כדי שהדיאלוג יהיה למעלה
    this.menuTrigger?.closeMenu();

    const result = await this.ui.openAudienceSelection({
      title: this.i18n.terms.manageTargetAudiences,
      multiSelect: true,
      selectedIds: this.currentFilters.targetAudienceIds || []
    });

    // Always reload audiences list to reflect any changes (even if cancelled)
    await this.loadData();

    if (result) {
      // Update filter with selected audiences
      const selectedIds = Array.isArray(result) ? result.map((a: TargetAudience) => a.id) : [result.id];
      this.updateFilter('targetAudienceIds', selectedIds.length > 0 ? selectedIds : undefined);
    }

    // פותחים מחדש את התפריט כדי שהמשתמש יוכל להמשיך לבחור פילטרים
    setTimeout(() => this.menuTrigger?.openMenu(), 100);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (!this.menuTrigger || !this.menuTrigger.menuOpen) {
      return;
    }

    const clickedInside = this.elementRef.nativeElement.contains(event.target);
    const clickedOnOverlay = (event.target as HTMLElement).closest('.cdk-overlay-pane');

    if (!clickedInside && !clickedOnOverlay) {
      this.menuTrigger.closeMenu();
    }
  }
}