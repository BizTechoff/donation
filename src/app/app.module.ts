import { UserSettingsService } from './services/user-settings.service'
import { APP_INITIALIZER, LOCALE_ID, NgModule } from '@angular/core'
import { BrowserModule } from '@angular/platform-browser'
import { CommonModule, registerLocaleData } from '@angular/common'
import { FormFieldDirective } from './common/directives/form-field.directive'
import { MailtoDirective } from './common/directives/mailto.directive'
import { FieldLangDirective } from './common/directives/field-lang.directive'
import { BilingualSearchComponent } from './common/bilingual-search/bilingual-search.component'
import { CommitmentLinkComponent } from './common/commitment-link/commitment-link.component'
import { CommitmentBannerComponent } from './common/commitment-banner/commitment-banner.component'
import { CommitmentDonationsButtonComponent } from './common/commitment-donations-button/commitment-donations-button.component'
import { AmountPipe } from './common/pipes/amount.pipe'
import { PhonePipe } from './common/pipes/phone.pipe'
import localeHe from '@angular/common/locales/he'
import { AppRoutingModule } from './app-routing.module'
import { AppComponent } from './app.component'
import { FormsModule, ReactiveFormsModule } from '@angular/forms'
import { MatSidenavModule } from '@angular/material/sidenav'
import { MatListModule } from '@angular/material/list'
import { MatToolbarModule } from '@angular/material/toolbar'
import { MatCheckboxModule } from '@angular/material/checkbox'
import { MatCardModule } from '@angular/material/card'
import { MatDialogModule } from '@angular/material/dialog'
import { MatSnackBarModule } from '@angular/material/snack-bar'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatInputModule } from '@angular/material/input'
import { MatButtonModule } from '@angular/material/button'
import { MatIconModule } from '@angular/material/icon'
import { MatMenuModule } from '@angular/material/menu'
import { MatSelectModule } from '@angular/material/select'
import { MatDatepickerModule } from '@angular/material/datepicker'
import { MatNativeDateModule } from '@angular/material/core'
import { MatChipsModule } from '@angular/material/chips'
import { MatTooltipModule } from '@angular/material/tooltip'
import { MatAutocompleteModule } from '@angular/material/autocomplete'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { MatTableModule } from '@angular/material/table'
import { MatSortModule } from '@angular/material/sort'
import { MatPaginatorModule } from '@angular/material/paginator'
import { MatProgressBarModule } from '@angular/material/progress-bar'
import { MatSlideToggleModule } from '@angular/material/slide-toggle'
import { MatTabsModule } from '@angular/material/tabs'
import { MatButtonToggleModule } from '@angular/material/button-toggle'
import { MatRadioModule } from '@angular/material/radio'
import { MatSliderModule } from '@angular/material/slider'
import { DragDropModule } from '@angular/cdk/drag-drop'
import { CommonUIElementsModule } from 'common-ui-elements'
import { UsersComponent } from './users/users.component'
import { YesNoQuestionComponent } from './common/yes-no-question/yes-no-question.component'
import { DataAreaDialogComponent } from './common/data-area-dialog/data-area-dialog.component'
import { UIToolsService } from './common/UIToolsService'
import { AdminGuard } from './users/AuthGuard'
import { remult } from 'remult'
import { SignInController } from './users/SignInController'
import { TextAreaDataControlComponent } from './common/textarea-data-control/textarea-data-control.component'
import { DotsMenuComponent } from './common/dot-menu.component'
import { AddressInputComponent } from './common/address-input/address-input.component'
import { MultiSelectListDialogComponent } from './common/multi-select-list-dialog/multi-select-list-dialog.component'
import { InputImageComponent } from './common/input-image/input-image.component';
import { DemoDataControlAndDataAreaComponent } from './demo-data-control-and-data-area/demo-data-control-and-data-area.component'
import { HomeComponent } from './route/home/home.component'
import { DonorListComponent } from './route/donor-list/donor-list.component'
import { DonationsListComponent } from './route/donations-list/donations-list.component'
import { ModalNavigationHeaderComponent } from './shared/modal-navigation-header/modal-navigation-header.component'
import { CampaignsListComponent } from './route/campaigns-list/campaigns-list.component'
import { CertificatesComponent } from './route/certificates/certificates.component'
import { RemindersComponent } from './route/reminders/reminders.component'
import { ReportsComponent } from './route/reports/reports.component'
import { LanguageSwitcherComponent } from './i18n/language-switcher.component'
import { DonorsMapComponent } from './route/donors-map/donors-map.component'
import { DonorDetailsModalComponent } from './routes/modals/donor-details-modal/donor-details-modal.component'
import { FamilyRelationDetailsModalComponent } from './routes/modals/family-relation-details-modal/family-relation-details-modal.component'
import { HebrewDatePickerModalComponent } from './routes/modals/hebrew-date-picker-modal/hebrew-date-picker-modal.component'
import { SharedComponentsModule } from './shared/shared-components.module'
import { HebrewDateService } from './services/hebrew-date.service'
import { GlobalFiltersComponent } from './components/global-filters/global-filters.component'
import { QuickActionsComponent } from './components/quick-actions/quick-actions.component'
import { SeedDataComponent } from './components/seed-data/seed-data.component'
import { EventSelectionModalComponent } from './routes/modals/event-selection-modal/event-selection-modal.component'
import { CatalogNameEditComponent } from './components/catalog-name-edit/catalog-name-edit.component'
import { CatalogSelectComponent } from './components/catalog-select/catalog-select.component'
import { LettersComponent } from './route/letters/letters.component'
import { NewVersionBarComponent } from './components/new-version-bar/new-version-bar.component'
import { AuditStampComponent } from './components/audit-stamp/audit-stamp.component'
import { HTTP_INTERCEPTORS } from '@angular/common/http'
import { EntityWriteInterceptor } from './common/http/entity-write.interceptor'
import { NotesSelectionModalComponent } from './routes/modals/notes-selection-modal/notes-selection-modal.component'
import { CircleSelectionModalComponent } from './routes/modals/circle-selection-modal/circle-selection-modal.component'
import { CatalogSelectionModalComponent } from './components/catalog-selection-modal/catalog-selection-modal.component'
import { ContactPersonSelectionModalComponent } from './routes/modals/contact-person-selection-modal/contact-person-selection-modal.component'
import { CompanySelectionModalComponent } from './routes/modals/company-selection-modal/company-selection-modal.component'
import { BankSelectionModalComponent } from './routes/modals/bank-selection-modal/bank-selection-modal.component'
import { OrganizationSelectionModalComponent } from './routes/modals/organization-selection-modal/organization-selection-modal.component'
import { DonorSelectionModalComponent } from './routes/modals/donor-selection-modal/donor-selection-modal.component'
import { DonationSelectionModalComponent } from './routes/modals/donation-selection-modal/donation-selection-modal.component'
import { DonorAddressTypeSelectionModalComponent } from './routes/modals/donor-address-type-selection-modal/donor-address-type-selection-modal.component'
import { CampaignSelectionModalComponent } from './routes/modals/campaign-selection-modal/campaign-selection-modal.component'
import { LetterPropertiesModalComponent } from './routes/modals/letter-properties-modal/letter-properties-modal.component'
import { LetterTitleSelectionModalComponent } from './routes/modals/letter-title-selection-modal/letter-title-selection-modal.component'
import { ReminderDetailsModalComponent } from './routes/modals/reminder-details-modal/reminder-details-modal.component'
import { RemindersListModalComponent } from './routes/modals/reminders-list-modal/reminders-list-modal.component'
import { DonationDetailsModalComponent } from './routes/modals/donation-details-modal/donation-details-modal.component'
import { ScanWaitingModalComponent } from './routes/modals/scan-waiting-modal/scan-waiting-modal.component'
import { DonationPrintModalComponent } from './routes/modals/donation-print-modal/donation-print-modal.component'
import { CampaignDetailsModalComponent } from './routes/modals/campaign-details-modal/campaign-details-modal.component'
import { CampaignInvitedListModalComponent } from './routes/modals/campaign-invited-list-modal/campaign-invited-list-modal.component'
import { CertificateDetailsModalComponent } from './routes/modals/certificate-details-modal/certificate-details-modal.component'
import { OrganizationDetailsModalComponent } from './routes/modals/organization-details-modal/organization-details-modal.component'
import { BankDetailsModalComponent } from './routes/modals/bank-details-modal/bank-details-modal.component'
import { CompanyDetailsModalComponent } from './routes/modals/company-details-modal/company-details-modal.component'
import { CircleDetailsModalComponent } from './routes/modals/circle-details-modal/circle-details-modal.component'
import { DonorDonationsModalComponent } from './routes/modals/donor-donations-modal/donor-donations-modal.component'
import { CampaignDonorsModalComponent } from './routes/modals/campaign-donors-modal/campaign-donors-modal.component'
import { CampaignBlessingBookModalComponent } from './routes/modals/campaign-blessing-book-modal/campaign-blessing-book-modal.component'
import { BlessingTypeSelectionModalComponent } from './routes/modals/blessing-type-selection-modal/blessing-type-selection-modal.component'
import { BlessingTextEditModalComponent } from './routes/modals/blessing-text-edit-modal/blessing-text-edit-modal.component'
import { SendEmailModalComponent } from './routes/modals/send-email-modal/send-email-modal.component'
import { ToggleSwitchComponent } from './shared/toggle-switch/toggle-switch.component'
import { GoogleSyncComponent } from './route/google-sync/google-sync.component'
import { FileUploadComponent } from './components/file-upload/file-upload.component'
import { PaymentListModalComponent } from './routes/modals/payment-list-modal/payment-list-modal.component'
import { PaymentDetailsModalComponent } from './routes/modals/payment-details-modal/payment-details-modal.component'
import { DonorGiftsListComponent } from './route/donor-gifts-list/donor-gifts-list.component'
import { DonorGiftDetailsModalComponent } from './routes/modals/donor-gift-details-modal/donor-gift-details-modal.component'
import { GiftDetailsModalComponent } from './routes/modals/gift-details-modal/gift-details-modal.component'
import { GiftCatalogModalComponent } from './routes/modals/gift-catalog-modal/gift-catalog-modal.component'
import { MapSelectedDonorsModalComponent } from './routes/modals/map-selected-donors-modal/map-selected-donors-modal.component'
import { SaveTargetAudienceModalComponent } from './routes/modals/save-target-audience-modal/save-target-audience-modal.component'
import { AudienceSelectionModalComponent } from './routes/modals/audience-selection-modal/audience-selection-modal.component'
import { TargetAudienceDetailsModalComponent } from './routes/modals/target-audience-details-modal/target-audience-details-modal.component'
import { CountrySelectionModalComponent } from './routes/modals/country-selection-modal/country-selection-modal.component'
import { CountryDetailsModalComponent } from './routes/modals/country-details-modal/country-details-modal.component'
import { CitySelectionModalComponent } from './routes/modals/city-selection-modal/city-selection-modal.component'
import { CityDetailsModalComponent } from './routes/modals/city-details-modal/city-details-modal.component'
import { NeighborhoodSelectionModalComponent } from './routes/modals/neighborhood-selection-modal/neighborhood-selection-modal.component'
import { NeighborhoodDetailsModalComponent } from './routes/modals/neighborhood-details-modal/neighborhood-details-modal.component'
import { ReminderSnoozeModalComponent } from './routes/modals/reminder-snooze-modal/reminder-snooze-modal.component'
import { ReminderCompleteModalComponent } from './routes/modals/reminder-complete-modal/reminder-complete-modal.component'
import { CampaignDonationsModalComponent } from './routes/modals/campaign-donations-modal/campaign-donations-modal.component'
import { GlobalSearchComponent } from './components/global-search/global-search.component'
import { ReasonSelectionModalComponent } from './routes/modals/reason-selection-modal/reason-selection-modal.component'
import { PrintOptionsModalComponent } from './routes/modals/print-options-modal/print-options-modal.component'
import { AutoYearDirective } from './shared/directives/auto-year.directive'
import { DateFastInputComponent } from './components/date-fast-input/date-fast-input.component'
import { DoneStatusComponent } from './common/done-status/done-status.component'
import { A11yModule } from "@angular/cdk/a11y";

@NgModule({
  declarations: [
    DoneStatusComponent,
    FormFieldDirective,
    MailtoDirective,
    FieldLangDirective,
    BilingualSearchComponent,
    CommitmentLinkComponent,
    CommitmentBannerComponent,
    CommitmentDonationsButtonComponent,
    AmountPipe,
    PhonePipe,
    AutoYearDirective,
    DateFastInputComponent,
    AppComponent,
    UsersComponent,
    HomeComponent,
    YesNoQuestionComponent,
    DataAreaDialogComponent,
    TextAreaDataControlComponent,
    AddressInputComponent,
    DotsMenuComponent,
    MultiSelectListDialogComponent,
    InputImageComponent,
    DemoDataControlAndDataAreaComponent,
    DonorListComponent,
    DonationsListComponent,
    CampaignsListComponent,
    CertificatesComponent,
    RemindersComponent,
    ReportsComponent,
    LanguageSwitcherComponent,
    DonorsMapComponent,
    EventSelectionModalComponent,
    CatalogNameEditComponent,
    CatalogSelectComponent,
    LettersComponent,
    NewVersionBarComponent,
    AuditStampComponent,
    NotesSelectionModalComponent,
    CircleSelectionModalComponent,
    CatalogSelectionModalComponent,
    ContactPersonSelectionModalComponent,
    CompanySelectionModalComponent,
    BankSelectionModalComponent,
    OrganizationSelectionModalComponent,
    DonorSelectionModalComponent,
    DonationSelectionModalComponent,
    DonorAddressTypeSelectionModalComponent,
    CampaignSelectionModalComponent,
    DonorDetailsModalComponent,
    FamilyRelationDetailsModalComponent,
    HebrewDatePickerModalComponent,
    LetterPropertiesModalComponent,
    LetterTitleSelectionModalComponent,
    ReminderDetailsModalComponent,
    RemindersListModalComponent,
    DonationDetailsModalComponent,
    ScanWaitingModalComponent,
    DonationPrintModalComponent,
    CampaignDetailsModalComponent,
    CampaignInvitedListModalComponent,
    CertificateDetailsModalComponent,
    OrganizationDetailsModalComponent,
    BankDetailsModalComponent,
    CompanyDetailsModalComponent,
    CircleDetailsModalComponent,
    DonorDonationsModalComponent,
    CampaignDonorsModalComponent,
    CampaignBlessingBookModalComponent,
    BlessingTypeSelectionModalComponent,
    BlessingTextEditModalComponent,
    SendEmailModalComponent,
    ModalNavigationHeaderComponent,
    GlobalFiltersComponent,
    QuickActionsComponent,
    SeedDataComponent,
    ToggleSwitchComponent,
    GoogleSyncComponent,
    // OsmAddressInputComponent - עבר ל-SharedComponentsModule (גם המובייל משתמש בו)
    FileUploadComponent,
    PaymentListModalComponent,
    PaymentDetailsModalComponent,
    DonorGiftsListComponent,
    DonorGiftDetailsModalComponent,
    GiftDetailsModalComponent,
    GiftCatalogModalComponent,
    MapSelectedDonorsModalComponent,
    SaveTargetAudienceModalComponent,
    AudienceSelectionModalComponent,
    TargetAudienceDetailsModalComponent,
    CountrySelectionModalComponent,
    CountryDetailsModalComponent,
    CitySelectionModalComponent,
    CityDetailsModalComponent,
    NeighborhoodSelectionModalComponent,
    NeighborhoodDetailsModalComponent,
    ReminderSnoozeModalComponent,
    ReminderCompleteModalComponent,
    CampaignDonationsModalComponent,
    GlobalSearchComponent,
    ReasonSelectionModalComponent,
    PrintOptionsModalComponent
  ],
  imports: [
    BrowserModule,
    CommonModule,
    SharedComponentsModule,
    AppRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    MatSidenavModule,
    MatListModule,
    MatToolbarModule,
    MatCheckboxModule,
    MatCardModule,
    MatDialogModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatChipsModule,
    MatTooltipModule,
    MatAutocompleteModule,
    MatProgressSpinnerModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    MatTabsModule,
    MatButtonToggleModule,
    MatRadioModule,
    MatSliderModule,
    DragDropModule,
    CommonUIElementsModule,
    A11yModule
],
  providers: [
    UIToolsService,
    AdminGuard,
    HebrewDateService,
    { provide: APP_INITIALIZER, useFactory: initApp, deps: [UserSettingsService], multi: true },
    { provide: LOCALE_ID, useValue: 'he' },
    // שלב ג׳ 9.4 - כל כתיבה מודיעה על עצמה, והרשימות מתרעננות (common/entity-changes)
    { provide: HTTP_INTERCEPTORS, useClass: EntityWriteInterceptor, multi: true }
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}

// Register Hebrew locale
registerLocaleData(localeHe, 'he')

export function initApp(userSettings: UserSettingsService) {
  const loadCurrentUserBeforeAppStarts = async () => {
    await remult.initUser()
    // user.settings is not in the session - load it so every screen finds its
    // saved preferences on remult.user after a page refresh
    try { await userSettings.load() } catch (err) { console.error('Failed to load user settings:', err) }
  }
  return loadCurrentUserBeforeAppStarts
}
