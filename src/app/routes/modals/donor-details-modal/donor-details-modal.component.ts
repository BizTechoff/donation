import { UserNameService } from '../../../services/user-name.service';
import { DonorLevelService } from '../../../services/donor-level.service';
import { applyNewDonorDefaults } from '../../../../shared/utils/donor-create';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { BusyService, DialogConfig, openDialog } from 'common-ui-elements';
import { remult } from 'remult';
import { DonorController, DonorDetailsData, ENGLISH_NAME_PAIRS, HebrewNameField } from '../../../../shared/controllers/donor.controller';
import { Circle, Company, Country, Donation, Donor, DonorAddressType, DonorContact, DonorEvent, DonorNote, DonorPlace, DonorReceptionHour, DonorRelation, Event, NoteType, Place, Reminder, User } from '../../../../shared/entity';
import { ContactPerson } from '../../../../shared/entity/contact-person';
import { AddressComponents } from '../../../common/osm-address-input/osm-address-input.component';
import { UIToolsService } from '../../../common/UIToolsService';
import { EntityChangedService } from '../../../services/entity-changed.service';
import { I18nService } from '../../../i18n/i18n.service';
import { CircleDetailsModalComponent } from '../circle-details-modal/circle-details-modal.component';
import { CatalogSelectionModalComponent } from '../../../components/catalog-selection-modal/catalog-selection-modal.component';
import { CircleSelectionModalComponent } from '../circle-selection-modal/circle-selection-modal.component';
import { ContactPersonSelectionModalComponent } from '../contact-person-selection-modal/contact-person-selection-modal.component';
import { CompanyDetailsModalComponent } from '../company-details-modal/company-details-modal.component';
import { CompanySelectionModalComponent } from '../company-selection-modal/company-selection-modal.component';
import { DonorAddressTypeSelectionModalComponent } from '../donor-address-type-selection-modal/donor-address-type-selection-modal.component';
import { DonorDonationsModalArgs, DonorDonationsModalComponent } from '../donor-donations-modal/donor-donations-modal.component';
import { FamilyRelationDetailsModalComponent } from '../family-relation-details-modal/family-relation-details-modal.component';
import { NotesSelectionModalArgs, NotesSelectionModalComponent } from '../notes-selection-modal/notes-selection-modal.component';
import { calculateEffectiveAmount } from '../../../../shared/utils/donation-utils';
import { getReverseRelationship } from '../../../../shared/utils/relationship-utils';
import { DONOR_TITLES_EN, DONOR_TITLES_HE } from '../../../../shared/constants/donor-titles';
import { PhoneType } from '../../../../shared/enum/phone-type';
import { PhoneCountryOption } from '../../../common/phone-input/phone-input.component';
import { CountryCode } from 'libphonenumber-js/max';
import { callingCodeForCountry, hasUnknownCallingCode, phoneCountryOfAddress } from '../../../../shared/utils/phone-format';
import { toPhoneCountryOptions } from '../../../common/phone-input/phone-country-options';

export interface DonorDetailsModalArgs {
  donorId: string; // Can be 'new' for new donor or donor ID
  initialPlace?: Place; // Optional saved Place to pre-fill for new donors
}

// PersonalEvent interface is no longer needed - using DonorEvent entity instead

@DialogConfig({
  hasBackdrop: true,
  maxWidth: '80vw',
  maxHeight: '80vh',
  panelClass: 'donor-details-dialog-panel'
})
@Component({
  selector: 'app-donor-details-modal',
  templateUrl: './donor-details-modal.component.html',
  styleUrls: ['./donor-details-modal.component.scss']
})
export class DonorDetailsModalComponent implements OnInit {
  args!: DonorDetailsModalArgs;
  changed = false;

  donor?: Donor;
  originalDonorData?: string; // To track changes
  donations: Donation[] = [];
  paymentTotals: Record<string, number> = {};
  donorRepo = remult.repo(Donor);
  donationRepo = remult.repo(Donation);
  countryRepo = remult.repo(Country);
  countries: Country[] = [];
  eventRepo = remult.repo(Event);
  donorEventRepo = remult.repo(DonorEvent);
  donorContactRepo = remult.repo(DonorContact);
  donorContacts: DonorContact[] = [];
  donorPlaceRepo = remult.repo(DonorPlace);
  placeRepo = remult.repo(Place);
  donorPlaces: DonorPlace[] = [];
  donorNoteRepo = remult.repo(DonorNote);
  donorNotes: DonorNote[] = [];
  donorReceptionHourRepo = remult.repo(DonorReceptionHour);
  donorReceptionHours: DonorReceptionHour[] = [];
  noteTypeRepo = remult.repo(NoteType);
  userRepo = remult.repo(User);
  donorRelationRepo = remult.repo(DonorRelation);
  donorRelations: DonorRelation[] = [];
  isNewDonor = false;

  // Fundraisers (users with donator=true)
  fundraisers: User[] = [];

  // Contact persons
  contactPersons: ContactPerson[] = [];

  // Family relationships
  allDonorsForFamily: Donor[] = [];
  selectedFamilyRelationships: Array<{
    donor: Donor;
    relationshipType: string;
    donorId: string;
    relationId: string; // ID of the DonorRelation record
    isReverse: boolean; // האם הקשר הזה מוצג בהיפוך (donor2->donor1)
  }> = [];
  newRelationshipType: string = '';

  // Companies
  companies: Company[] = [];
  selectedCompanies: Company[] = [];
  selectedCompanyIdForEdit: string = '';
  companyRepo = remult.repo(Company);

  // Circles
  circles: Circle[] = [];
  selectedCircles: Circle[] = [];
  circleRepo = remult.repo(Circle);

  // Phone prefix options (built once after loading countries)
  phonePrefixOptions: { value: string; label: string }[] = [];

  /**
   * סעיפים 1, 31 - רשימת המדינות לבוחר שב-app-phone-input. נבנית מיישות
   * Country, שכבר מחזיקה שם בעברית, קוד וקידומת. מדינה בלי קוד דו-אותי
   * מסוננת - בלעדיו אין דגל ואין פענוח.
   */
  phoneCountryOptions: PhoneCountryOption[] = [];

  // Note types (loaded from database)
  noteTypes: NoteType[] = [];

  // Events system
  availableEvents: Event[] = [];
  donorEvents: DonorEvent[] = [];

  // Custom personal dates (legacy - keeping for backward compatibility)
  customPersonalDates: { name: string; date: Date | null }[] = [];

  // Navigation header properties

  constructor(
    public i18n: I18nService,
    private ui: UIToolsService,
    private changeDetector: ChangeDetectorRef,
    public dialogRef: MatDialogRef<any>,
    private busyService: BusyService,
    private entityChanged: EntityChangedService,
    public userNames: UserNameService, // שלב ג׳ 9.1 - טולטיפ "הוזן / עודכן ע"י" בשורות הכרטיס
    private donorLevels: DonorLevelService
  ) { }

  /** דרגת התורם מהקטלוג - בחירה, דרגה חדשה ותיקון שם (ישראל 02.12.2026).
   *  הלוגיקה בקטלוג המשותף (DonorLevelService / CatalogService). */
  levelEditMode: 'add' | 'rename' | null = null;

  get levelLabel(): string {
    return this.donorLevels.label(this.donor?.level);
  }

  async pickLevel() {
    if (!this.donor) return;
    await this.donorLevels.load();
    const code = await openDialog(CatalogSelectionModalComponent, (m: CatalogSelectionModalComponent) => {
      m.args = {
        title: 'בחר דרגה',
        itemName: 'דרגה',
        icon: 'military_tech',
        options: this.donorLevels.options(),
        selected: this.donor!.level,
        add: async name => (await this.donorLevels.add(name)).code
      };
    });
    if (typeof code === 'string' && code) {
      this.donor.level = code;
      this.changeDetector.detectChanges();
    }
  }

  clearLevel(event: MouseEvent) {
    event.stopPropagation();
    if (this.donor) this.donor.level = '';
  }

  saveLevelName = async (name: string) => {
    if (!this.donor) return;
    if (this.levelEditMode === 'rename') {
      await this.donorLevels.rename(this.donor.level, name);
    } else {
      this.donor.level = (await this.donorLevels.add(name)).code;
    }
  };

  async ngOnInit() {
    void this.userNames.load();
    void this.donorLevels.load();
    await this.busyService.doWhileShowingBusy(async () => {
      if (!this.args?.donorId) return;

      // Load all data from server in a single call
      const data = await DonorController.getDonorDetailsData(this.args.donorId);

      // Set all data
      this.availableEvents = data.events;
      this.countries = data.countries;
      this.fundraisers = data.fundraisers;
      this.contactPersons = data.contactPersons;
      this.allDonorsForFamily = data.allDonorsForFamily;
      this.companies = data.companies;
      this.circles = data.circles;
      this.noteTypes = data.noteTypes;

      // Build phone prefix options from countries
      this.buildCountryOptions();

      // Set donor data
      if (this.args.donorId === 'new') {
        this.isNewDonor = true;
        this.donor = this.donorRepo.create();

        // Set initial values - shared/utils/donor-create (גם המובייל)
        applyNewDonorDefaults(this.donor);

        // Set initial place if provided - create DonorPlace
        if (this.args.initialPlace) {
          const homeDonorPlace = new DonorPlace();
          homeDonorPlace.donorId = '';
          homeDonorPlace.placeId = this.args.initialPlace.id;
          homeDonorPlace.place = this.args.initialPlace;
          // Don't set relation objects, only IDs to avoid Remult relation processing issues
          homeDonorPlace.addressTypeId = undefined;
          homeDonorPlace.isPrimary = true;
          homeDonorPlace.isActive = true;
          homeDonorPlace.description = 'בית';
          this.donorPlaces.push(homeDonorPlace);
        }

        // Create default birth date event
        // const birthDateEvent = this.availableEvents.find(e => e.description === 'יום הולדת');
        // if (birthDateEvent) {
        //   const donorEvent = this.donorEventRepo.create({
        //     donorId: '',
        //     eventId: birthDateEvent.id,
        //     date: undefined,
        //     isActive: true
        //   });
        //   donorEvent.event = birthDateEvent;
        //   this.donorEvents.push(donorEvent);
        // }

        // Create default contacts
        // this.createDefaultContacts();

        // Create default places
        // this.createDefaultPlaces();
      } else {
        await this.applyDonorDetailsData(data);
      }

      // Store original data for change detection
      this.originalDonorData = JSON.stringify(this.donor);
    });

    // Prevent accidental close for new donor
    if (this.isNewDonor) {
      this.dialogRef.disableClose = true;
    }
  }

  private async applyDonorDetailsData(data: DonorDetailsData) {
    this.availableEvents = data.events;
    this.countries = data.countries;
    this.fundraisers = data.fundraisers;
    this.contactPersons = data.contactPersons;
    this.allDonorsForFamily = data.allDonorsForFamily;
    this.companies = data.companies;
    this.circles = data.circles;
    this.noteTypes = data.noteTypes;
    this.buildCountryOptions();

    this.isNewDonor = false;
    // A BackendMethod returns JSON, not a tracked entity - `data.donor` arrived
    // as a plain object with no `_` ref, so remult could not tell which fields
    // changed and built `update "donors" set  where "id" = $1`, an UPDATE with
    // an empty SET, which Postgres rejects (42601). Saving a donor after a
    // change that touched only a child row - adding an email, say - hit exactly
    // that. fromJson rehydrates it into a real, tracked Donor.
    this.donor = data.donor ? this.donorRepo.fromJson(data.donor) : undefined;
    // Same reason as the donor above: every child collection crosses the wire
    // as plain JSON, so each one is rehydrated through its own repo.
    this.donorEvents = this.donorEventRepo.fromJson(data.donorEvents);
    this.donorNotes = this.donorNoteRepo.fromJson(data.donorNotes);
    this.donorPlaces = this.donorPlaceRepo.fromJson(data.donorPlaces);
    this.donorReceptionHours = this.donorReceptionHourRepo.fromJson(data.donorReceptionHours);
    this.donorContacts = this.donorContactRepo.fromJson(data.donorContacts);
    this.donorRelations = this.donorRelationRepo.fromJson(data.donorRelations);
    this.selectedCompanies = [];
    this.selectedCircles = [];

    this.buildSelectedFamilyRelationships();
    await this.loadSelectedCompanies();
    await this.loadSelectedCircles();

    this.originalDonorData = JSON.stringify(this.donor);
    this.changed = false;
  }

  // Contact Person methods
  getContactPersonName(): string {
    if (!this.donor?.contactPersonId) return '';
    const contactPerson = this.contactPersons.find(cp => cp.id === this.donor?.contactPersonId);
    return contactPerson?.name || '';
  }

  async openContactPersonSelection() {
    const result = await openDialog(
      ContactPersonSelectionModalComponent,
      (modal: ContactPersonSelectionModalComponent) => {
        modal.args = {
          availableContactPersons: this.contactPersons
        };
      }
    ) as ContactPerson | { newContactPerson: ContactPerson } | null;

    if (result) {
      if (result && typeof result === 'object' && 'newContactPerson' in result) {
        // A new contact person was created
        const newContactPerson = result.newContactPerson;
        this.contactPersons.push(newContactPerson);
        if (this.donor) {
          this.donor.contactPersonId = newContactPerson.id;
          this.onFieldChange();
        }
      } else if (result && 'id' in result) {
        // An existing contact person was selected
        if (this.donor) {
          this.donor.contactPersonId = result.id;
          this.onFieldChange();
        }
      }
    }
  }


  private async createDefaultBirthDateEvent() {
    // Find the "יום הולדת" event
    const birthDateEvent = this.availableEvents.find(e => e.description === 'יום הולדת');

    if (birthDateEvent) {
      // Create a new DonorEvent (not saved to DB yet, just in memory)
      const donorEvent = this.donorEventRepo.create({
        id: '',
        donorId: '', // Will be set when donor is saved
        eventId: birthDateEvent.id,
        date: undefined,
        isActive: true
      });

      // Set the event relation manually
      donorEvent.event = birthDateEvent;

      // Add to the donorEvents array
      this.donorEvents.push(donorEvent);

      console.log('Created default birth date event for new donor');
    } else {
      console.warn('Birth date event not found in available events');
    }
  }

  private createDefaultContacts() {
    // Create default empty phone contact
    // סעיפים 1, 31 - הקידומת של מדינת התורם, לא '+972' קבוע. רשומה חדשה
    // נפתחת עם הקידומת כבר בפנים, כך שהדגל נכון מהרגע הראשון ומי שמקליד
    // ממשיך מהמספר המקומי ולא מתחיל מהקידומת.
    const defaultPrefix = callingCodeForCountry(this.donorPhoneCountry as CountryCode);
    const phoneContact = this.donorContactRepo.create({
      donorId: '', // Will be set when donor is saved
      type: 'phone',
      phoneNumber: defaultPrefix,
      prefix: defaultPrefix,
      description: PhoneType.mobile.id,
      isPrimary: true,
      isActive: true
    });
    // ברירת המחדל - הסוג יתוקן אוטומטית לפי המספר שיוקלד.
    this.autoTypedContacts.add(phoneContact);
    this.donorContacts.push(phoneContact);

    // Create default empty email contact
    const emailContact = this.donorContactRepo.create({
      donorId: '', // Will be set when donor is saved
      type: 'email',
      email: '',
      description: 'אישי',
      isPrimary: true,
      isActive: true
    });
    this.donorContacts.push(emailContact);

    console.log('Created default contacts for new donor');
  }

  private createDefaultPlaces() {
    // Skip creating default place if initialPlace was already added
    if (this.donorPlaces.length > 0) {
      console.log('Skipping default place creation - initialPlace already set');
      return;
    }

    if (this.args?.initialPlace) {// Create default "כתובת מגורים" place
      const homePlace = this.donorPlaceRepo.create({
        donorId: '', // Will be set when donor is saved
        description: 'בית',
        isPrimary: true,
        isActive: true,
        place: this.args.initialPlace
      });
      this.donorPlaces.push(homePlace);
    }

    console.log('Created default place for new donor');
  }

  private hasChanges(): boolean {
    if (!this.donor || !this.originalDonorData) return false;
    return JSON.stringify(this.donor) !== this.originalDonorData;
  }

  private validateReceptionHours(): { valid: boolean; error?: string } {
    // Filter out reception hours with empty times (don't validate them)
    const filledReceptionHours = this.donorReceptionHours.filter(
      rh => rh.startTime && rh.endTime
    );

    // Check each reception hour for validity
    for (const receptionHour of filledReceptionHours) {
      // Convert times to comparable format (HH:MM)
      const start = receptionHour.startTime;
      const end = receptionHour.endTime;

      // Check if start time is before end time
      if (start >= end) {
        return {
          valid: false,
          error: `שעת הקבלה ${start} - ${end} אינה תקינה. שעת ההתחלה חייבת להיות לפני שעת הסיום.`
        };
      }
    }

    // Check for overlaps between reception hours
    for (let i = 0; i < filledReceptionHours.length; i++) {
      const hour1 = filledReceptionHours[i];

      for (let j = i + 1; j < filledReceptionHours.length; j++) {
        const hour2 = filledReceptionHours[j];

        // Check if times overlap
        const start1 = hour1.startTime;
        const end1 = hour1.endTime;
        const start2 = hour2.startTime;
        const end2 = hour2.endTime;

        // Two time ranges overlap if: start1 < end2 AND start2 < end1
        if (start1 < end2 && start2 < end1) {
          return {
            valid: false,
            error: `קיימת חפיפה בין שעות הקבלה: ${start1}-${end1} ו-${start2}-${end2}`
          };
        }
      }
    }

    return { valid: true };
  }

  /**
   * Save without closing. Client decision (Zoom 24.08.2026, W13/W16): "שמור
   * תורם" keeps the card open and refreshes, and any action that needs an ID
   * (family relation, files) saves automatically first. After the first save
   * of a new donor the card reloads as an existing donor, so every section
   * that was hidden behind isNewDonor appears - no reopen needed.
   */
  private async saveDonorCore(): Promise<boolean> {
    // סעיפים 1, 31 - ראה firstUnknownPhonePrefix. קידומת שלא קיימת בעולם
    // נחסמת בשמירה, להבדיל ממספר שאינו תקין שנשמר ומסומן בלבד.
    const badPrefix = this.firstUnknownPhonePrefix();
    if (badPrefix) {
      this.ui.error(`הקידומת במספר "${badPrefix}" אינה של מדינה מוכרת. יש לתקן לפני שמירה.`);
      return false;
    }

    if (!this.donor) return false;

    try {

      const familyName = this.donor.lastName
      if (!familyName) {
        this.ui.error('שם משפחה: שדה חובה');
        return false;
      }

      // Validate reception hours before saving
      const validationResult = this.validateReceptionHours();
      if (!validationResult.valid) {
        this.ui.error(validationResult.error || 'שגיאה בשעות הקבלה');
        return false;
      }

      const wasNew = this.isNewDonor;
      await remult.repo(Donor).save(this.donor);

      // Save all related entities (new and modified) - Unit of Work Pattern
      if (this.donor.id) {
        // Save donor events
        for (const donorEvent of this.donorEvents) {
          donorEvent.donorId = this.donor.id;
          await this.donorEventRepo.save(donorEvent);
          // No need to update ID back as donorEvent is saved directly
        }

        // Sync reminders for all donor events
        // Reload donor to get instance with BackendMethod
        const donorWithMethods = await remult.repo(Donor).findId(this.donor.id);
        if (donorWithMethods) {
          await donorWithMethods.syncDonorEventReminders();
        }


        // Save donor contacts
        for (const donorContact of this.donorContacts) {
          donorContact.donorId = this.donor.id;
          await this.donorContactRepo.save(donorContact);
          // No need to update ID back as donorContact is saved directly
        }

        // Save donor places
        for (const donorPlace of this.donorPlaces) {
          donorPlace.donorId = this.donor.id;
          await this.donorPlaceRepo.save(donorPlace);
        }

        // Save donor notes
        for (const donorNote of this.donorNotes) {
          donorNote.donorId = this.donor.id;
          await this.donorNoteRepo.save(donorNote);
        }

        // Save reception hours (only if both times are filled)
        for (const receptionHour of this.donorReceptionHours) {
          if (receptionHour.startTime && receptionHour.endTime) {
            receptionHour.donorId = this.donor.id;
            await this.donorReceptionHourRepo.save(receptionHour);
          }
        }

        // Save donor relations (family relationships)
        for (const donorRelation of this.donorRelations) {
          await this.donorRelationRepo.save(donorRelation);
        }

        console.log('Saved all donor relations using Unit of Work pattern');
      }

      this.changed = this.changed || wasNew || this.hasChanges();

      if (wasNew && this.donor.id) {
        // First save of a new donor: reload as an existing donor so the
        // sections gated by isNewDonor (navigation, relations, actions) show.
        const data = await DonorController.getDonorDetailsData(this.donor.id);
        await this.applyDonorDetailsData(data);
        this.dialogRef.disableClose = false;
      }
      this.originalDonorData = JSON.stringify(this.donor);

      // Lists behind the card refresh now, not only on close.
      this.entityChanged.notify('donor', this.donor.id);
      return true;
    } catch (error) {
      const msg = `Error saving donor: ${error}`
      console.error(msg);
      this.ui.error(msg)
      return false;
    }
  }

  /** The "שמור תורם" button - saves and STAYS OPEN (client decision). */
  async saveDonor() {
    const ok = await this.saveDonorCore();
    if (ok) this.ui.info(this.i18n.currentTerms.donorSaved || 'התורם נשמר');
  }

  async onHomePlaceSelected(place: Place | undefined) {
    if (!this.donor) return;

    console.log('onHomePlaceSelected', place?.id || 'NULL', place?.placeId || 'NULL')

    // Find or create DonorPlace for home address
    // Look for existing DonorPlace with addressType matching home options
    const homeAddressTypes = ['בית', 'מגורים', 'בית מגורים', 'כתובת מגורים'];
    let homeDonorPlace = this.donorPlaces.find(dp =>
      dp.addressType?.description && homeAddressTypes.includes(dp.addressType.description) ||
      dp.description && homeAddressTypes.includes(dp.description)
    );

    if (!homeDonorPlace && place) {
      // Create new DonorPlace for home
      homeDonorPlace = new DonorPlace();
      homeDonorPlace.donorId = this.donor.id;
      homeDonorPlace.isPrimary = true;
      homeDonorPlace.isActive = true;
      homeDonorPlace.description = 'בית';
      // Don't set relation objects, only IDs to avoid Remult relation processing issues
      homeDonorPlace.addressTypeId = undefined;
      this.donorPlaces.push(homeDonorPlace);
    }

    if (homeDonorPlace) {
      if (place) {
        // Only set ID, not the relation object
        homeDonorPlace.placeId = place.id;
      } else {
        // Remove home place if undefined
        const index = this.donorPlaces.indexOf(homeDonorPlace);
        if (index > -1) {
          this.donorPlaces.splice(index, 1);
        }
      }
    }

    this.changed = true;

    // Force UI update
    this.changeDetector.detectChanges();
  }

  async onVacationPlaceSelected(place: Place | undefined) {
    if (!this.donor) return;

    // Find or create DonorPlace for vacation address
    let vacationDonorPlace = this.donorPlaces.find(dp =>
      dp.description === 'קיץ' || dp.addressType?.description === 'קיץ'
    );

    if (!vacationDonorPlace && place) {
      // Create new DonorPlace for vacation
      vacationDonorPlace = new DonorPlace();
      vacationDonorPlace.donorId = this.donor.id;
      vacationDonorPlace.isPrimary = false;
      vacationDonorPlace.isActive = true;
      vacationDonorPlace.description = 'קיץ';
      // Don't set relation objects, only IDs to avoid Remult relation processing issues
      vacationDonorPlace.addressTypeId = undefined;
      this.donorPlaces.push(vacationDonorPlace);
    }

    if (vacationDonorPlace) {
      if (place) {
        // Only set ID, not the relation object
        vacationDonorPlace.placeId = place.id;
      } else {
        // Remove vacation place if undefined
        const index = this.donorPlaces.indexOf(vacationDonorPlace);
        if (index > -1) {
          this.donorPlaces.splice(index, 1);
        }
      }
    }

    this.changed = true;

    // Force UI update
    this.changeDetector.detectChanges();
  }

  onDateChange(field: string, value: Date | null) {
    if (this.donor && field in this.donor) {
      (this.donor as any)[field] = value;

      // Note: Birth date handling is now done through DonorEvent entities
    }
  }

  async deleteDonor() {
    if (!this.donor) return;

    const confirmMessage = this.i18n.currentTerms.confirmDeleteDonor?.replace('{name}', this.donor.fullName || '') || '';
    const yes = await this.ui.yesNoQuestion(confirmMessage);
    if (yes) {
      try {
        await remult.repo(Donor).delete(this.donor);
        this.dialogRef.close(true);
      } catch (error) {
        console.error('Error deleting donor:', error);
      }
    }
  }

  async deactivateDonor() {
    if (!this.donor) return;

    try {
      await this.donor.deactivate();
      this.changed = true;
    } catch (error) {
      console.error('Error deactivating donor:', error);
    }
  }

  async activateDonor() {
    if (!this.donor) return;

    try {
      await this.donor.activate();
      this.changed = true;
    } catch (error) {
      console.error('Error activating donor:', error);
    }
  }

  get totalDonations(): number {
    return this.donations.reduce((sum, donation) => sum + calculateEffectiveAmount(donation, this.paymentTotals[donation.id]), 0);
  }

  get donationCount(): number {
    return this.donations.length;
  }

  get lastDonationDate(): Date | undefined {
    return this.donations.length > 0 ? this.donations[0].donationDate : undefined;
  }

  // Custom personal dates methods
  addCustomDate() {
    // This method is now handled by the UIToolsService dialog
  }

  removeCustomDate(index: number) {
    this.customPersonalDates.splice(index, 1);
    this.changed = true;
  }

  onCustomDateChange(index: number, value: Date | null) {
    if (this.customPersonalDates[index]) {
      this.customPersonalDates[index].date = value;
      this.changed = true;
    }
  }

  onFieldChange() {
    this.changed = true;
  }

  async openAddDateDialog(event: MouseEvent) {
    const availableEvents = this.getAvailableEvents();

    if (availableEvents.length === 0) {
      this.ui.info('אין אירועים זמינים להוספה');
      return;
    }

    if (this.donorEvents.length === 0) {
      // Create default birth date event for new donor
      await this.createDefaultBirthDateEvent();
    }
    else {
      try {
        const selectedEvent = await this.ui.selectEventDialog(availableEvents, 'בחר אירוע להוספה');
        if (selectedEvent) {
          await this.addEventFromDialog(selectedEvent);
        }
      } catch (error) {
        console.error('Error in openAddDateDialog:', error);
      }
    }
  }


  // Events Management
  async addEventFromDialog(event: Event) {
    // Check if event already exists for this donor
    const existsAlready = this.donorEvents.find(de => de.eventId === event.id);
    if (existsAlready) {
      alert('האירוע כבר קיים עבור תורם זה');
      return;
    }

    try {
      const donorEvent = this.donorEventRepo.create({
        donorId: this.donor?.id || '',
        eventId: event.id,
        date: undefined,
        isActive: true
      });

      // Set the event relation manually
      donorEvent.event = event;

      // Add to local array - will be saved when donor is saved
      this.donorEvents.push(donorEvent);

      this.changed = true;
    } catch (error) {
      console.error('Error adding event:', error);
      alert('שגיאה בהוספת האירוע');
    }
  }

  async removeDonorEvent(donorEvent: DonorEvent) {
    // Don't allow removing required events
    if (donorEvent.event?.isRequired) {
      alert('לא ניתן להסיר אירוע חובה');
      return;
    }

    const yes = await this.ui.yesNoQuestion('האם אתה בטוח שברצונך להסיר את האירוע?');
    if (yes) {
      try {
        // If the event has an ID, it was already saved to DB and needs to be deleted
        if (donorEvent?.id?.length) {
          // Delete associated reminder if exists (find by sourceEntityId)
          try {
            const reminder = await remult.repo(Reminder).findFirst({
              sourceEntityType: 'donor_event',
              sourceEntityId: donorEvent.id
            });
            if (reminder) {
              await remult.repo(Reminder).delete(reminder);
            }
          } catch (reminderError) {
            console.error('Error deleting associated reminder:', reminderError);
            // Continue with event deletion even if reminder deletion fails
          }

          await this.donorEventRepo.delete(donorEvent);
        }

        // Remove from local array
        const index = this.donorEvents.findIndex(de => de === donorEvent);
        if (index > -1) {
          this.donorEvents.splice(index, 1);
        }

        this.changed = true;
      } catch (error) {
        console.error('Error removing event:', error);
        alert('שגיאה בהסרת האירוע');
      }
    }
  }

  async onDonorEventDateChange(donorEvent: DonorEvent, value: Date | null) {
    try {
      donorEvent.date = value || undefined;
      this.changed = true;
      // Changes will be saved when donor is saved
    } catch (error) {
      console.error('Error updating event date:', error);
    }
  }

  async addNewContact(type: 'phone' | 'email') {
    try {
      var description = ''
      if (type === 'phone') {
        if (this.donorContacts.filter(c => c.type === type).length === 0) {
          description = PhoneType.mobile.id
        }
      }
      else if (type === 'email') {
        if (this.donorContacts.filter(c => c.type === type).length === 0) {
          description = 'אישי'
        }
      }

      // סעיפים 1, 31 - אותה קידומת של מדינת התורם גם כאן.
      const defaultPrefix = callingCodeForCountry(this.donorPhoneCountry as CountryCode);

      const newContact = this.donorContactRepo.create({
        id: '',
        donorId: this.donor?.id || '',
        type: type,
        phoneNumber: type === 'phone' ? defaultPrefix : undefined,
        email: type === 'email' ? '' : undefined,
        prefix: type === 'phone' ? defaultPrefix : undefined,
        isPrimary: this.donorContacts.filter(c => c.type === type).length === 0,
        description: description,
        isActive: true
      });

      // סעיף 6 - סוג ברירת מחדל, לא בחירה של המשתמש: יתוקן לפי המספר שיוקלד.
      if (type === 'phone') this.autoTypedContacts.add(newContact);
      // Add to local array - will be saved when donor is saved
      this.donorContacts.push(newContact);
      this.changed = true;
    } catch (error) {
      console.error('Error adding contact:', error);
      alert('שגיאה בהוספת איש הקשר');
    }
  }

  async removeDonorContact(donorContact: DonorContact) {
    const yes = await this.ui.yesNoQuestion('האם אתה בטוח שברצונך להסיר את איש הקשר?');
    if (yes) {
      try {
        // Delete from DB if saved (has ID)
        if (donorContact?.id?.length) {
          await this.donorContactRepo.delete(donorContact.id);
        }

        // Remove from local array
        const index = this.donorContacts.findIndex(dc => dc.id === donorContact.id);
        if (index > -1) {
          this.donorContacts.splice(index, 1);
        }

        this.changed = true;
      } catch (error) {
        console.error('Error removing contact:', error);
        alert('שגיאה בהסרת איש הקשר');
      }
    }
  }

  async onContactChange(donorContact: DonorContact) {
    this.changed = true;

    // If this is an existing contact, save it immediately
    if (donorContact.id) {
      try {
        await this.donorContactRepo.save(donorContact);
      } catch (error) {
        console.error('Error saving donor contact:', error);
      }
    }
  }

  getPhoneContacts(): DonorContact[] {
    return this.donorContacts.filter(c => c.type === 'phone');
  }

  getEmailContacts(): DonorContact[] {
    return this.donorContacts.filter(c => c.type === 'email');
  }

  // DonorPlace methods
  async addNewPlace() {
    try {
      if (this.donorPlaces.length === 0) {
        const homeDonorPlace = new DonorPlace();
        homeDonorPlace.donorId = this.donor?.id || '';
        homeDonorPlace.donor = this.donor
        homeDonorPlace.isPrimary = true;
        homeDonorPlace.isActive = true;
        homeDonorPlace.description = 'בית';
        this.donorPlaces.push(homeDonorPlace);
      }
      else {
        // Open address type selection modal
        const selectedAddressType: DonorAddressType | undefined = await openDialog(
          DonorAddressTypeSelectionModalComponent,
          (modal: DonorAddressTypeSelectionModalComponent) => {
            modal.args = { title: 'בחר סוג כתובת' };
          }
        );

        if (!selectedAddressType) {
          return; // User cancelled
        }

        const newPlace = this.donorPlaceRepo.create({
          donorId: this.donor?.id || '',
          addressTypeId: selectedAddressType.id,
          addressType: selectedAddressType,
          description: selectedAddressType.name, // For backwards compatibility
          isPrimary: this.donorPlaces.length === 0,
          isActive: true
        });

        // Add to local array - will be saved when donor is saved
        this.donorPlaces.push(newPlace);
      }

      this.changed = true;
    } catch (error) {
      console.error('Error adding place:', error);
      alert('שגיאה בהוספת כתובת');
    }
  }

  async removeDonorPlace(donorPlace: DonorPlace) {
    const yes = await this.ui.yesNoQuestion('האם אתה בטוח שברצונך להסיר את הכתובת?');
    if (yes) {
      try {
        // Delete from DB if saved (has ID)
        if (donorPlace?.id?.length) {
          await this.donorPlaceRepo.delete(donorPlace.id);
        }

        // Remove from local array
        const index = this.donorPlaces.findIndex(dp => dp === donorPlace);
        if (index > -1) {
          this.donorPlaces.splice(index, 1);
        }

        this.changed = true;
      } catch (error) {
        console.error('Error removing place:', error);
        alert('שגיאה בהסרת כתובת');
      }
    }
  }

  // Toggle primary address - set one as primary, unset others
  togglePrimaryAddress(donorPlace: DonorPlace) {
    // If already primary, do nothing (must have at least one primary)
    if (donorPlace.isPrimary && this.donorPlaces.filter(dp => dp.isPrimary).length === 1) {
      return;
    }

    // Set all addresses to non-primary
    this.donorPlaces.forEach(dp => dp.isPrimary = false);

    // Set selected address as primary
    donorPlace.isPrimary = true;

    this.changed = true;
    console.log('Set primary address:', donorPlace.addressType?.name || donorPlace.description);
  }

  // Getter to return addresses sorted with primary first
  get sortedDonorPlaces(): DonorPlace[] {
    return [...this.donorPlaces].sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return 0;
    });
  }

  async onDonorPlaceSelected(donorPlace: DonorPlace, place: Place | undefined) {
    donorPlace.placeId = place?.id || '';
    donorPlace.place = place;
    this.changed = true;

    // If this is a home address, auto-populate phone prefixes from country
    if (place?.country?.phonePrefix) {
      // Update all phone contacts with the country's phone prefix
      const phonePrefix = place.country.phonePrefix;
      const phoneContacts = this.donorContacts.filter(c => c.type === 'phone');

      for (const contact of phoneContacts) {
        // Only update if prefix is empty or default
        contact.prefix = phonePrefix;
      }

      console.log(`Updated phone prefixes to ${phonePrefix} for home address`);
    }

    // Changes will be saved when donor is saved

    // Force UI update
    this.changeDetector.detectChanges();
  }

  // DonorNote methods
  async addNewNote() {
    try {
      // Open notes selection modal
      const args: NotesSelectionModalArgs = {
        noteTypes: this.noteTypes,
        title: 'בחר סוג הערה'
      };

      const result: any = await openDialog(
        NotesSelectionModalComponent,
        (modal: NotesSelectionModalComponent) => {
          modal.args = args;
        }
      );

      if (!result) {
        return;
      }

      // Update noteTypes if they were modified
      if (result.updatedNoteTypes) {
        this.noteTypes = result.updatedNoteTypes;
      }

      // Create new note with selected type
      const newNote = this.donorNoteRepo.create({
        id: '',
        donorId: this.donor?.id || '',
        noteType: result.noteType,
        noteTypeId: result.noteTypeId,
        content: '',
        isActive: true
      });

      // Add to local array - will be saved when donor is saved
      this.donorNotes.push(newNote);
      this.changed = true;
    } catch (error) {
      console.error('Error adding note:', error);
      alert('שגיאה בהוספת הערה');
    }
  }

  async removeDonorNote(donorNote: DonorNote) {
    const yes = await this.ui.yesNoQuestion('האם אתה בטוח שברצונך להסיר את ההערה?');
    if (yes) {
      try {
        if (donorNote?.id?.length) {// Soft delete by setting isActive to false
          donorNote.isActive = false;
          await remult.repo(DonorNote).delete(donorNote);
        }

        // Remove from local array
        const index = this.donorNotes.findIndex(dn => dn.id === donorNote.id);
        if (index > -1) {
          this.donorNotes.splice(index, 1);
        }

        this.changed = true;
      } catch (error) {
        console.error('Error removing note:', error);
        alert('שגיאה בהסרת הערה');
      }
    }
  }

  async onNoteChange(donorNote: DonorNote) {
    this.changed = true;

    // If this is an existing note, save it immediately
    if (donorNote.id) {
      try {
        await this.donorNoteRepo.save(donorNote);
        console.log('Saved donor note:', donorNote.noteType);
      } catch (error) {
        console.error('Error saving donor note:', error);
      }
    }
  }

  // DonorReceptionHour methods
  async addNewReceptionHour() {
    try {
      const newReceptionHour = this.donorReceptionHourRepo.create({
        id: '',
        donorId: this.donor?.id || '',
        startTime: '',
        endTime: '',
        description: '',
        sortOrder: this.donorReceptionHours.length,
        isActive: true
      });

      // Don't save immediately - let user fill in the times
      // It will be saved when they change the times or when saving the donor
      this.donorReceptionHours.push(newReceptionHour);
      this.changed = true;
    } catch (error) {
      console.error('Error adding reception hour:', error);
      alert('שגיאה בהוספת טווח שעות');
    }
  }

  async removeDonorReceptionHour(receptionHour: DonorReceptionHour) {
    const yes = await this.ui.yesNoQuestion('האם אתה בטוח שברצונך להסיר את טווח השעות?');
    if (yes) {
      try {
        // Check if it has an ID (was already saved to DB)
        if (receptionHour?.id?.length) {
          await this.donorReceptionHourRepo.delete(receptionHour);
        }

        // Remove from local array
        const index = this.donorReceptionHours.findIndex(rh => rh === receptionHour);
        if (index > -1) {
          this.donorReceptionHours.splice(index, 1);
        }

        this.changed = true;
      } catch (error) {
        console.error('Error removing reception hour:', error);
        alert('שגיאה בהסרת טווח שעות');
      }
    }
  }

  async onReceptionHourChange(receptionHour: DonorReceptionHour) {
    // Validate the time range
    const validationError = this.validateReceptionHour(receptionHour);
    if (validationError) {
      alert(validationError);
      return;
    }

    this.sortReceptionHours();
    this.changed = true;

    // Changes will be saved when donor is saved
  }

  // Validation function for reception hours
  validateReceptionHour(receptionHour: DonorReceptionHour): string | null {
    // Skip validation if times are empty
    if (!receptionHour.startTime || !receptionHour.endTime) {
      return null;
    }

    // Check if startTime < endTime
    if (receptionHour.startTime >= receptionHour.endTime) {
      return 'שעת הסיום חייבת להיות גדולה משעת ההתחלה';
    }

    // Check for overlaps with other reception hours (only with filled ones)
    for (const other of this.donorReceptionHours) {
      if (other.id === receptionHour.id) continue;

      // Skip checking against empty reception hours
      if (!other.startTime || !other.endTime) continue;

      // Check if there's an overlap
      if (
        (receptionHour.startTime >= other.startTime && receptionHour.startTime < other.endTime) ||
        (receptionHour.endTime > other.startTime && receptionHour.endTime <= other.endTime) ||
        (receptionHour.startTime <= other.startTime && receptionHour.endTime >= other.endTime)
      ) {
        return `קיימת חפיפה עם טווח שעות אחר (${other.startTime} - ${other.endTime})`;
      }
    }

    return null;
  }

  // Sort reception hours chronologically
  sortReceptionHours() {
    this.donorReceptionHours.sort((a, b) => {
      return a.startTime.localeCompare(b.startTime);
    });

    // Update sortOrder after sorting
    this.donorReceptionHours.forEach((rh, index) => {
      rh.sortOrder = index;
    });
  }

  getAvailableEvents() {
    return this.availableEvents.filter(event =>
      !this.donorEvents.find(donorEvent => donorEvent.eventId === event.id)
    );
  }

  trackDonorEventById(index: number, donorEvent: DonorEvent): string {
    return donorEvent.id;
  }

  getEventCategories(): string[] {
    const categories = new Set<string>();
    this.getAvailableEvents().forEach(event => {
      categories.add(event.category || 'אחר');
    });
    return Array.from(categories).sort();
  }

  getEventsByCategory(category: string): Event[] {
    return this.getAvailableEvents().filter(event =>
      (event.category || 'אחר') === category
    );
  }


  // Action button methods
  async openGifts() {
    if (!this.donor?.id) return;

    const args: DonorDonationsModalArgs = {
      donorId: this.donor.id,
      donationType: 'gifts',
      donorName: this.donor.fullName
    };

    await openDialog(DonorDonationsModalComponent, (dlg) => dlg.args = args);
  }

  async openDonations() {
    if (!this.donor?.id) return;

    const args: DonorDonationsModalArgs = {
      donorId: this.donor.id,
      donationType: 'donations',
      donorName: this.donor.fullName
    };

    await openDialog(DonorDonationsModalComponent, (dlg) => dlg.args = args);
  }

  async openReceipts() {
    if (!this.donor?.id) return;

    const args: DonorDonationsModalArgs = {
      donorId: this.donor.id,
      donationType: 'receipts',
      donorName: this.donor.fullName
    };

    await openDialog(DonorDonationsModalComponent, (dlg) => dlg.args = args);
  }

  closeModal(event?: MouseEvent) {
    // If clicking on overlay or direct close button click
    if ((event && event.target === event.currentTarget) || !event) {
      this.dialogRef.close(this.changed);
    }
  }

  // Convert Place to AddressComponents for the address input component
  /**
   * F1 - the one line shown under the donor name in the card header.
   *
   * סעיף 9: השורה הזו נבנתה כאן ביד - [street, houseNumber, city] - ולכן
   * כתובת באנגליה יצאה "Downing Street 10" במקום "10 Downing Street".
   *
   * קוראת ל-getDisplayAddress() המלאה, כמו כל 17 הקריאות האחרות בפלטפורמה.
   * בגרסה ראשונה הרכבתי כאן getStreetLine + getCityLine כדי לקצר את השורה,
   * והתוצאה היתה שהכותרת והרשימה הציגו כתובות שונות לאותו תורם. הרכבה
   * מקוצרת שמורה למי שיבקש אותה במפורש - לא לכותרת בודדת.
   *
   * בנוסף - נבחר ה-place הראשי ולא הראשון שנמצא, באותו סדר עדיפות שכבר קיים
   * ב-primaryCityStreet: isPrimary, ואחריו כתובת מסוג "בית".
   *
   * ה-guard על typeof הוא הדפוס שכבר בשימוש בקומפוננטה (שורות 1264, 1296):
   * place לא תמיד מגיע כמופע ישות מהודר.
   */
  getHeaderAddress(): string {
    const withPlace = (this.donorPlaces || []).filter(dp => dp.place);
    const raw = (
      withPlace.find(dp => dp.isPrimary) ||
      withPlace.find(dp => dp.addressType?.name === 'בית') ||
      withPlace[0]
    )?.place;

    // Place.from - ה-place מגיע מ-BackendMethod כאובייקט JSON בלי מתודות.
    // קודם היה כאן fallback שכתב את הכתובת ביד, והוא תמיד הציג "רחוב מספר"
    // גם בארה"ב ובבריטניה - בדיוק מה שסעיף 9 בא לתקן.
    const place = Place.from(raw);
    if (!place) return '';

    return place.getDisplayAddress();
  }

  getHomeAddressComponents(): AddressComponents | undefined {
    console.log('getHomeAddressComponents called - looking in donorPlaces');

    // Find home place from donorPlaces
    const homeAddressTypes = ['בית', 'מגורים', 'בית מגורים', 'כתובת מגורים'];
    const homeDonorPlace = this.donorPlaces.find(dp =>
      dp.addressType?.description && homeAddressTypes.includes(dp.addressType.description) ||
      dp.description && homeAddressTypes.includes(dp.description)
    );

    if (!homeDonorPlace?.place) {
      console.log('No homePlace found, returning undefined');
      return undefined;
    }

    const place = homeDonorPlace.place;
    const addressComponents = {
      fullAddress: Place.from(place)?.getDisplayAddress() || place.fullAddress || '',
      placeId: place.placeId || '',
      placeRecordId: place.id, // החשוב - המזהה שלנו ב-DB
      street: place.street || '',
      houseNumber: place.houseNumber || '',
      neighborhood: place.neighborhood || '',
      city: place.city || '',
      state: place.state || '',
      postcode: place.postcode || '',
      country: place.country! || '',
      countryCode: place.country?.code || '',
      latitude: place.latitude,
      longitude: place.longitude,
      placeName: place.placeName || ''
    };

    console.log('getHomeAddressComponents - returning address components:', addressComponents);
    return addressComponents;
  }

  getVacationAddressComponents(): AddressComponents | undefined {
    // Find vacation place from donorPlaces (if exists)
    const vacationDonorPlace = this.donorPlaces.find(dp =>
      dp.description === 'קיץ' || dp.addressType?.description === 'קיץ'
    );

    if (!vacationDonorPlace?.place) {
      return undefined;
    }

    const place = vacationDonorPlace.place;
    return {
      fullAddress: Place.from(place)?.getDisplayAddress() || place.fullAddress || '',
      placeId: place.placeId || '',
      placeRecordId: place.id, // החשוב - המזהה שלנו ב-DB
      street: place.street || '',
      houseNumber: place.houseNumber || '',
      neighborhood: place.neighborhood || '',
      city: place.city || '',
      state: place.state || '',
      postcode: place.postcode || '',
      country: place.country,
      countryCode: place.country?.code || '',
      latitude: place.latitude,
      longitude: place.longitude,
      placeName: place.placeName || ''
    };
  }

  getCompanyAddressComponents(company: any): AddressComponents | undefined {
    console.log('getCompanyAddressComponents called with company:', company);

    // אם יש כתובת או נתונים, צור AddressComponents
    if (!company.address && !company.neighborhood && !company.location && !company.placeRecordId) {
      console.log('No address data found for company');
      return undefined;
    }

    // בנה כתובת מלאה מהשדות הקיימים
    const addressParts = [];
    if (company.address) addressParts.push(company.address);
    if (company.neighborhood) addressParts.push(company.neighborhood);
    if (company.location) addressParts.push(company.location);

    const fullAddress = addressParts.join(', ');

    const addressComponents = {
      fullAddress: fullAddress,
      placeId: company.placeId || '',
      placeRecordId: company.placeRecordId,
      street: company.address || '', // השדה address מכיל את הרחוב
      houseNumber: '',
      neighborhood: company.neighborhood || '',
      city: company.location || '', // השדה location מכיל את העיר
      state: '',
      postcode: '',
      country: undefined,
      countryCode: '',
      latitude: undefined,
      longitude: undefined,
      placeName: company.name || ''
    };

    console.log('getCompanyAddressComponents returning:', addressComponents);
    return addressComponents;
  }

  /**
   * סעיף 36 - הרשימה היתה כתובה כאן במלואה וגם ב-valueList של Donor.title.
   * מקור אחד: shared/constants/donor-titles.
   */
  getTitleOptions(): string[] {
    return this.i18n.lang.language === 'en' ? DONOR_TITLES_EN : DONOR_TITLES_HE;
  }

  /**
   * סעיפים 1, 31 - רשימות המדינות, במקום אחד. קודם הן נבנו בשני מקומות
   * בקומפוננטה (טעינה ראשונה וטעינה חוזרת), וכל תוספת היתה צריכה להיכתב
   * פעמיים. מדינה בלי קוד דו-אותי מסוננת מהבוחר - בלעדיו אין דגל ואין פענוח.
   */
  private buildCountryOptions() {
    this.phonePrefixOptions = this.countries.map(c => ({
      value: c.phonePrefix,
      label: `${c.phonePrefix}`
    }));

    this.phoneCountryOptions = toPhoneCountryOptions(this.countries);
  }

  /**
   * סעיפים 1, 31 - מדינת ברירת המחדל לפענוח טלפון: מדינת הכתובת הראשית של
   * התורם. זה נתון אמיתי ולא ניחוש, ועדיף על ברירת מחדל גלובלית - תורם
   * בלונדון מקליד "07977932665" ומצפה שזה יזוהה כבריטי.
   * בלי כתובת, נופל ל-DEFAULT_PHONE_COUNTRY.
   */
  get donorPhoneCountry(): string {
    const withPlace = (this.donorPlaces || []).filter(dp => dp.place);
    const place = (
      withPlace.find(dp => dp.isPrimary) ||
      withPlace.find(dp => dp.addressType?.name === 'בית') ||
      withPlace[0]
    )?.place;
    return phoneCountryOfAddress(place?.country?.code);
  }

  /**
   * סעיפים 1, 31 - חסימת שמירה על קידומת שאינה של אף מדינה.
   *
   * חריג מכוון לכלל "ולידציה = סימון בלבד": מספר לא תקין נשמר, כי בנתונים
   * ההיסטוריים יש הרבה כאלה וחסימה היתה מונעת שמירת תורם שלם. אבל קידומת
   * שלא קיימת בעולם היא טעות הקלדה ודאית שנוצרת עכשיו, ואין סיבה לקלוט
   * אותה. זה גם מה שהמשתמש כבר רואה - ה-? האדום במקום הדגל.
   *
   * @returns שם השדה הבעייתי, או '' כשהכל תקין.
   */
  private firstUnknownPhonePrefix(): string {
    const bad = (this.donorContacts || []).find(c =>
      c.type === 'phone' && hasUnknownCallingCode(c.phoneNumber));
    return bad?.phoneNumber || '';
  }

  /**
   * סעיפים 1, 31 - סוג הקו שהקונטרול זיהה נכתב אל שדה התיאור.
   *
   * למה לתיאור ולא לשדה חדש: phone-utils/sqlIsMobile מסווג נייד בתוך פוסטגרס,
   * שם אי אפשר להריץ libphonenumber, והתיאור הוא השדה היחיד ששני הצדדים
   * קוראים. סעיף 18 כבר קבע "נייד = התיאור מכיל נייד".
   *
   * תיאור שהמשתמש כתב בעצמו לא נדרס - רק תיאור ריק, או תיאור שהקונטרול עצמו
   * כתב בפעם קודמת (נייד / נייח). 'unknown' לא כותב דבר: בארה"ב ובקנדה
   * הספרות לא נושאות את התשובה, והסיווג שם ידני.
   */
  onPhoneLineTypeDetected(contact: DonorContact, lineType: 'mobile' | 'landline' | 'unknown') {
    if (lineType === 'unknown') return;

    // סעיף 6 - הסוג הוא רשימה סגורה שהמשתמש בוחר, ובחירה שלו לא נדרסת.
    // הקונטרול ממלא רק סוג ריק, ערך ישן שהוא עצמו כתב ("נייח"), או סוג שהוא
    // עצמו מילא קודם באותה עריכה (המשתמש עדיין מקליד את המספר).
    const current = (contact.description || '').trim();
    if (current && current !== 'נייח' && !this.autoTypedContacts.has(contact)) return;

    const label = (lineType === 'mobile' ? PhoneType.mobile : PhoneType.phone).id;
    this.autoTypedContacts.add(contact);
    if (current !== label) {
      contact.description = label;
      this.changed = true;
    }
  }

  /** סעיף 6 - מספרים שהסוג שלהם מולא אוטומטית בעריכה הנוכחית. */
  private autoTypedContacts = new WeakSet<DonorContact>();

  /** סעיף 6 - בחירה ידנית של סוג מהרשימה עוצרת את המילוי האוטומטי. */
  onPhoneTypeSelected(contact: DonorContact) {
    this.autoTypedContacts.delete(contact);
    this.changed = true;
  }

  /** סעיף 6 - הרשימה הסגורה, ועוד ערך ישן שעדיין לא הומר, כדי שלא ייעלם מהתצוגה. */
  phoneTypeOptions(contact: DonorContact): string[] {
    const ids = PhoneType.all().map(t => t.id);
    const current = (contact.description || '').trim();
    return current && !ids.includes(current) ? [...ids, current] : ids;
  }


  /**
   * סעיף 36 - הסימון "תלמידנו" והתואר הולכים ביחד, בשני הכיוונים, בלי לדרוס
   * שום דבר שהמשתמש קבע (סוכם עם יעקב, שיחה 20.10; הניקוי - מוטי, 20.10):
   *
   *   סימון   + תואר ריק            -> התואר נקבע ל"תלמידנו הרה"ח ר'"
   *   סימון   + תואר אחר כלשהו      -> לא נוגעים. התואר של המשתמש.
   *   הסרה    + התואר הוא "תלמידנו" -> מתנקה, כי הוא נקבע על ידי הסימון
   *   הסרה    + תואר אחר כלשהו      -> לא נוגעים.
   *
   * התואר בעברית גם כשהממשק באנגלית, כי הוא מקור הנוסח למכתבים - ולכן במצב
   * אנגלית הוא לא יופיע ברשימה הנפתחת (שמציגה תוארים אנגליים בלבד), אף
   * שהערך תקף ביישות.
   */
  /**
   * שלב ג׳ 2.4 - ביציאה משם עברי, אם השם באנגלית עדיין ריק, הוא מושלם מתוך
   * המאגר. שם באנגלית שכבר קיים - של המשתמש או שהושלם קודם - לא נדרס.
   */
  async fillEnglishName(field: HebrewNameField) {
    if (!this.donor) return;
    const englishField = ENGLISH_NAME_PAIRS[field];
    if ((this.donor[englishField] || '').trim()) return;
    const suggestion = await DonorController.suggestEnglishName(field, this.donor[field] || '');
    if (suggestion && !(this.donor[englishField] || '').trim()) {
      this.donor[englishField] = suggestion;
      this.changed = true;
    }
  }

  onAlumniChange() {
    // הסימון אינו נוגע בשדה התואר.
    //
    // עד 03.11 הוא מילא את התואר כשהיה ריק, וניקה אותו בהסרה. ישראל הסביר
    // בזום שזו לא הדרישה: "כשאני מגדיר תלמידנו, הוא לא נוגע בכלל בשורת
    // התואר, הוא מתווסף לפני שורת התואר". התואר שהמשתמש בחר הוא שלו,
    // והקידומת מולבשת עליו בהפקת המכתב בלבד - titleForLetter().
    //
    // המתודה נשארת מחוברת לתיבה כדי שלא לשנות את התבנית, ומסמנת שינוי כדי
    // שהסימון עצמו יישמר.
    if (!this.donor) return;
    this.changed = true;
  }

  getTitlePlaceholder(): string {
    if (this.i18n.lang.language === 'en') {
      return '-- Select Title --';
    } else {
      return '-- בחר תואר --';
    }
  }

  // Suffix options - primarily Hebrew religious suffixes
  getSuffixOptions(): string[] {
    return [
      'הי"ד',
      'הי"ו',
      'ז"ל',
      'זי"ע',
      'זצ"ל',
      'זצוק"ל',
      'זצוקללה"ה',
      'נ"י',
      'ע"ה',
      'שיחי\'',
      'שליט"א',
      'תחי\''
    ];
  }

  getSuffixPlaceholder(): string {
    if (this.i18n.lang.language === 'en') {
      return '-- Select Suffix --';
    } else {
      return '-- בחר סיומת --';
    }
  }

  // Update country based on country code from address
  // Note: Country is now managed through DonorPlace, not directly on Donor
  private updateCountryByCode(countryCode: string) {
    if (!this.donor || !countryCode) return;

    // Country information is now stored in Place entity linked through DonorPlace
    console.log(`Country code ${countryCode} will be part of the Place in DonorPlace`);
  }


  // Circle options (חוג)
  getCircleOptions(): { value: string; label: string }[] {
    return [
      { value: 'platinum', label: this.i18n.terms.platinum },
      { value: 'gold', label: this.i18n.terms.gold },
      { value: 'silver', label: this.i18n.terms.silver },
      { value: 'regular', label: this.i18n.terms.regular }
    ];
  }

  // Level options (רמה)
  getLevelOptions(): { value: string; label: string; icon: string }[] {
    return [
      { value: 'quarter', label: 'רבע', icon: '🔸' },
      { value: 'half', label: 'חצי', icon: '🔹' },
      { value: 'full', label: 'שלם', icon: '⭕' },
      { value: 'bronze_lords', label: 'אדני נחושת', icon: '🥉' },
      { value: 'silver_stones', label: 'אבני כסף', icon: '🥈' },
      { value: 'gold_pillars', label: 'עמודי זהב', icon: '🥇' },
      { value: 'sapphire_diamond', label: 'ספיר ויהלום', icon: '💎' },
      { value: 'platinum', label: 'פלטיניום', icon: '👑' },
      { value: 'patron', label: 'פטרון', icon: '🏆' },
      { value: 'torah_holder', label: 'מחזיק תורה', icon: '📜' },
      { value: 'supreme_level_1', label: 'עץ חיים', icon: '🌳' },
      { value: 'supreme_level_2', label: 'כתר תורה', icon: '👑' }
    ];
  }

  // Company Management Functions
  private async loadCompanies() {
    try {
      this.companies = await this.companyRepo.find({
        where: { isActive: true },
        orderBy: { name: 'asc' }
      });
      console.log(`Loaded ${this.companies.length} companies`);
    } catch (error) {
      console.error('Error loading companies:', error);
    }
  }

  async loadSelectedCompanies() {
    if (!this.donor?.companyIds || this.donor.companyIds.length === 0) {
      this.selectedCompanies = [];
      return;
    }

    try {
      this.selectedCompanies = [];
      for (const companyId of this.donor.companyIds) {
        const company = await this.companyRepo.findId(companyId);
        if (company) {
          this.selectedCompanies.push(company);
        }
      }
      console.log('Loaded selected companies:', this.selectedCompanies);
    } catch (error) {
      console.error('Error loading selected companies:', error);
    }
  }

  async addSelectedCompany() {
    if (!this.selectedCompanyIdForEdit || !this.donor) return;

    const company = this.companies.find(c => c.id === this.selectedCompanyIdForEdit);
    if (!company) return;

    // Check if already exists
    if (this.donor.companyIds?.includes(this.selectedCompanyIdForEdit)) {
      this.ui.info('חברה זו כבר נבחרה');
      return;
    }

    // Add to donor's companyIds
    if (!this.donor.companyIds) {
      this.donor.companyIds = [];
    }

    this.donor.companyIds.push(this.selectedCompanyIdForEdit);
    this.selectedCompanies.push(company);

    console.log('Added company:', company.name);
    this.changed = true;
    this.selectedCompanyIdForEdit = ''; // Reset selection
  }

  async editSelectedCompany() {
    if (!this.selectedCompanyIdForEdit) return;

    const company = this.companies.find(c => c.id === this.selectedCompanyIdForEdit);
    if (!company) return;

    try {
      const dialogResult = await openDialog(
        CompanyDetailsModalComponent,
        (modal: CompanyDetailsModalComponent) => {
          modal.args = { companyId: company.id };
        }
      );

      if (dialogResult) {
        // Reload the company
        const updatedCompany = await this.companyRepo.findId(company.id);
        if (updatedCompany) {
          // Update in selectedCompanies if it's already there
          const index = this.selectedCompanies.findIndex(c => c.id === company.id);
          if (index > -1) {
            this.selectedCompanies[index] = updatedCompany;
          }
        }
        await this.loadCompanies();
      }
    } catch (error) {
      console.error('Error editing company:', error);
    }
  }

  async addNewCompany() {
    if (!this.donor) return;

    try {
      // Get available companies that are not already selected
      const availableCompanies = this.companies.filter(
        c => !this.donor!.companyIds?.includes(c.id)
      );

      // Open company selection modal (with option to create new inside)
      const dialogResult = await openDialog(
        CompanySelectionModalComponent,
        (modal: CompanySelectionModalComponent) => {
          modal.args = {
            availableCompanies: availableCompanies,
            title: 'בחר חברה או צור חדשה'
          };
        }
      );

      if (dialogResult) {
        // Check if a new company was created
        if (typeof dialogResult === 'object' && 'newCompany' in dialogResult) {
          // A new company was created - reload companies and add it
          await this.loadCompanies();
          const newCompany = (dialogResult as any).newCompany as Company;

          if (!this.donor.companyIds) {
            this.donor.companyIds = [];
          }
          this.donor.companyIds.push(newCompany.id);
          this.selectedCompanies.push(newCompany);
          this.changed = true;
          console.log('Added newly created company:', newCompany.name);
        } else {
          // An existing company was selected
          const selectedCompany = dialogResult as Company;

          // Add to donor's companyIds
          if (!this.donor.companyIds) {
            this.donor.companyIds = [];
          }
          this.donor.companyIds.push(selectedCompany.id);
          this.selectedCompanies.push(selectedCompany);
          this.changed = true;
          console.log('Added existing company:', selectedCompany.name);
        }
      }
    } catch (error) {
      console.error('Error in addNewCompany:', error);
    }
  }

  async editCompany(company: Company) {
    try {
      const dialogResult = await openDialog(
        CompanyDetailsModalComponent,
        (modal: CompanyDetailsModalComponent) => {
          modal.args = { companyId: company.id };
        }
      );

      if (dialogResult) {
        // Reload the company
        const updatedCompany = await this.companyRepo.findId(company.id);
        if (updatedCompany) {
          const index = this.selectedCompanies.findIndex(c => c.id === company.id);
          if (index > -1) {
            this.selectedCompanies[index] = updatedCompany;
          }
        }
        await this.loadCompanies();
      }
    } catch (error) {
      console.error('Error editing company:', error);
    }
  }

  removeCompany(company: Company) {
    if (!this.donor?.companyIds) return;

    // Remove from donor's companyIds
    const index = this.donor.companyIds.indexOf(company.id);
    if (index > -1) {
      this.donor.companyIds.splice(index, 1);
    }

    // Remove from selectedCompanies
    const selectedIndex = this.selectedCompanies.findIndex(c => c.id === company.id);
    if (selectedIndex > -1) {
      this.selectedCompanies.splice(selectedIndex, 1);
    }

    console.log('Removed company:', company.name);
    this.changed = true;
  }

  getAvailableCompaniesForSelection(): Company[] {
    if (!this.donor || !this.donor.companyIds) {
      return this.companies;
    }
    return this.companies.filter(company => !this.donor!.companyIds!.includes(company.id));
  }

  // Circle Management Functions
  private async loadCircles() {
    try {
      this.circles = await this.circleRepo.find({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc', name: 'asc' }
      });
      console.log('Loaded circles:', this.circles.length);
    } catch (error) {
      console.error('Error loading circles:', error);
    }
  }

  async loadSelectedCircles() {
    if (!this.donor?.circleIds || this.donor.circleIds.length === 0) {
      this.selectedCircles = [];
      return;
    }

    try {
      this.selectedCircles = [];
      for (const circleId of this.donor.circleIds) {
        const circle = await this.circleRepo.findId(circleId);
        if (circle) {
          this.selectedCircles.push(circle);
        }
      }

      // Sort circles by sortOrder then by name
      this.selectedCircles.sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) {
          return (a.sortOrder || 0) - (b.sortOrder || 0);
        }
        return (a.name || '').localeCompare(b.name || '', 'he');
      });

      console.log('Loaded selected circles:', this.selectedCircles);
    } catch (error) {
      console.error('Error loading selected circles:', error);
    }
  }

  async addNewCircle() {
    if (!this.donor) return;

    try {
      // Get available circles (not already selected)
      const availableCircles = this.circles.filter(
        c => !this.donor!.circleIds?.includes(c.id)
      );

      // Open circle selection modal
      const dialogResult = await openDialog(
        CircleSelectionModalComponent,
        (modal: CircleSelectionModalComponent) => {
          modal.args = {
            availableCircles: availableCircles,
            title: 'בחר חוג או צור חדש'
          };
        }
      );

      if (dialogResult) {
        console.log('-1-1', typeof dialogResult, dialogResult instanceof Circle)
        let circleToAdd: Circle | undefined;

        // Check if it's a new circle that was created
        if (typeof dialogResult === 'object') {
          if ('newCircle' in dialogResult) {
            // Reload circles list to include the new circle
            await this.loadCircles();
            circleToAdd = (dialogResult as any).newCircle;
          }
          else {
            circleToAdd = (dialogResult as Circle);
          }
        }


        // if (typeof dialogResult === 'object' && 'newCircle' in dialogResult) {
        //   console.log('00')
        //   // Reload circles list to include the new circle
        //   await this.loadCircles();
        //   circleToAdd = (dialogResult as any).newCircle;
        // } else if (dialogResult instanceof Circle) {
        //   console.log('11')
        //   // An existing circle was selected
        //   circleToAdd = dialogResult;
        // } else if (typeof dialogResult === 'object') {
        //   console.log('33')
        //   // An existing circle was selected
        //   circleToAdd = (dialogResult as Circle);
        // }

        console.log('dialogResult', dialogResult, circleToAdd)
        // Add the circle to donor's circleIds
        if (circleToAdd && !this.donor.circleIds?.includes(circleToAdd.id)) {
          if (!this.donor.circleIds) {
            this.donor.circleIds = [];
          }
          this.donor.circleIds.push(circleToAdd.id);
          // Create new array to trigger Angular change detection
          this.selectedCircles = [...this.selectedCircles, circleToAdd];

          // Save the updated circleIds to database only if this is an existing donor
          // if (!this.isNewDonor && this.donor.id) {
          //   await remult.repo(Donor).save(this.donor);
          // }

          this.changed = true;
          console.log('Added circle:', circleToAdd.name);
        }
      }
    } catch (error) {
      console.error('Error in addNewCircle:', error);
    }
  }

  async editCircle(circle: Circle) {
    try {
      const dialogResult = await openDialog(
        CircleDetailsModalComponent,
        (modal: CircleDetailsModalComponent) => {
          modal.args = { circleId: circle.id };
        }
      );

      if (dialogResult) {
        // Reload the circle
        const updatedCircle = await this.circleRepo.findId(circle.id);
        if (updatedCircle) {
          const index = this.selectedCircles.findIndex(c => c.id === circle.id);
          if (index > -1) {
            this.selectedCircles[index] = updatedCircle;
          }
        }
        await this.loadCircles();
      }
    } catch (error) {
      console.error('Error editing circle:', error);
    }
  }

  async removeCircle(circle: Circle, event?: MouseEvent) {
    if (event) {
      event.stopPropagation(); // Prevent triggering edit on tag click
    }

    if (!this.donor) return;

    // Remove from donor's circleIds
    if (this.donor.circleIds) {
      const index = this.donor.circleIds.indexOf(circle.id);
      if (index > -1) {
        this.donor.circleIds.splice(index, 1);
      }
    }

    // Save the updated circleIds to database only if this is an existing donor
    // if (!this.isNewDonor && this.donor.id) {
    //   await remult.repo(Donor).save(this.donor);
    // }

    // Remove from selectedCircles
    const selectedIndex = this.selectedCircles.findIndex(c => c.id === circle.id);
    if (selectedIndex > -1) {
      this.selectedCircles.splice(selectedIndex, 1);
    }

    console.log('Removed circle:', circle.name);
    this.changed = true;
  }

  // Family Relationships Functions
  private buildSelectedFamilyRelationships() {
    if (!this.donor?.id) {
      this.selectedFamilyRelationships = [];
      return;
    }

    this.selectedFamilyRelationships = [];

    // Build from already loaded donorRelations
    for (const relation of this.donorRelations) {
      let donor: Donor | undefined;
      let relationshipType: string = '';
      let isReverse = false;

      // אם התורם הנוכחי הוא donor1, אזי נשתמש ב-relationshipType1
      if (relation.donor1Id === this.donor.id) {
        donor = relation.donor2;
        relationshipType = relation.relationshipType1;
        isReverse = false;
      }
      // אם התורם הנוכחי הוא donor2, אזי נחשב דינמית את הקשר ההופכי
      else if (relation.donor2Id === this.donor.id) {
        donor = relation.donor1;
        // חישוב דינמי של הקשר ההופכי לפי מגדר donor1
        relationshipType = getReverseRelationship(relation.relationshipType1, relation.donor1?.gender || '');
        isReverse = true;
      }

      if (donor && relationshipType) {
        this.selectedFamilyRelationships.push({
          donor: donor,
          relationshipType: relationshipType,
          donorId: donor.id,
          relationId: relation.id,
          isReverse: isReverse
        });
      }
    }

    console.log('Built selected family relationships from data:', this.selectedFamilyRelationships);
  }


  async onFamilyMemberSelect(event: any) {
    const donorId = event.target.value;
    event.target.value = ''; // Reset selection

    if (!donorId || !this.newRelationshipType || !this.donor?.id) return;

    const selectedDonor = this.allDonorsForFamily.find(d => d.id === donorId);
    if (!selectedDonor) return;

    // Check if already exists
    const exists = this.selectedFamilyRelationships.some(r => r.donorId === donorId);
    if (exists) {
      this.ui.info('תורם זה כבר ברשימת הקשרים המשפחתיים');
      return;
    }

    try {
      // צור רשומת DonorRelation חדשה
      // relationshipType2 will be calculated dynamically when loading
      const newRelation = this.donorRelationRepo.create({
        donor1Id: this.donor.id,
        donor2Id: selectedDonor.id,
        relationshipType1: this.newRelationshipType
      });

      // await this.donorRelationRepo.save(newRelation);
      console.log(' newRelation.id', newRelation.id)
      // Add to selectedFamilyRelationships for display
      this.selectedFamilyRelationships.push({
        donor: selectedDonor,
        relationshipType: this.newRelationshipType,
        donorId: selectedDonor.id,
        relationId: newRelation.id,
        isReverse: false
      });

      console.log('Added family relationship:', { donor: selectedDonor.fullName, type: this.newRelationshipType });
      this.changed = true;

      // Reset relationship type
      this.newRelationshipType = '';
    } catch (error) {
      console.error('Error adding family relationship:', error);
      this.ui.info('שגיאה בהוספת קשר משפחתי');
    }
  }

  async removeFamilyRelationship(relationship: { donor: Donor; relationshipType: string; donorId: string; relationId: string; isReverse: boolean }) {
    if (!confirm(`האם למחוק את הקשר המשפחתי עם ${relationship.donor.fullName}?`)) {
      return;
    }

    try {
      // מחק את רשומת ה-DonorRelation
      const relation = await this.donorRelationRepo.findId(relationship.relationId);
      if (relation) {
        await this.donorRelationRepo.delete(relation);
      }

      // Remove from selectedFamilyRelationships
      const selectedIndex = this.selectedFamilyRelationships.findIndex(r => r.relationId === relationship.relationId);
      if (selectedIndex > -1) {
        this.selectedFamilyRelationships.splice(selectedIndex, 1);
      }

      console.log('Removed family relationship:', relationship.donor.fullName);
      this.changed = true;
    } catch (error) {
      console.error('Error removing family relationship:', error);
      this.ui.info('שגיאה במחיקת קשר משפחתי');
    }
  }

  getAvailableDonorsForFamily(): Donor[] {
    if (!this.donor) return this.allDonorsForFamily;

    // Filter out current donor and already selected family members
    return this.allDonorsForFamily.filter(donor => {
      // Don't show current donor
      if (donor.id === this.donor?.id) return false;

      // Don't show already selected family members
      const alreadySelected = this.selectedFamilyRelationships.some(r => r.donorId === donor.id);
      return !alreadySelected;
    });
  }

  async addNewFamilyRelation() {
    if (!this.donor?.id) {
      // New donor: save first (client decision), then continue as usual.
      const saved = await this.saveDonorCore();
      if (!saved || !this.donor?.id) return;
    }

    const result = await openDialog(FamilyRelationDetailsModalComponent, (dlg) => {
      dlg.args = {
        currentDonorId: this.donor!.id,
        allDonors: this.allDonorsForFamily,
        existingRelationDonorIds: this.selectedFamilyRelationships.map(r => r.donorId)
      };
    });

    if (result && result !== false) {
      // Add the new relation to local array - will be saved when donor is saved
      const newRelation = result as DonorRelation;

      // Load the related donor data if not already included
      if (!newRelation.donor2) {
        newRelation.donor2 = this.allDonorsForFamily.find(d => d.id === newRelation.donor2Id);
      }

      this.donorRelations.push(newRelation);

      // Rebuild the display list from local array
      this.buildSelectedFamilyRelationships();
      this.changed = true;
    }
  }

  async editFamilyRelation(relationship: { donor: Donor; relationshipType: string; donorId: string; relationId: string; isReverse: boolean }) {
    if (!this.donor?.id) return;

    const result = await openDialog(FamilyRelationDetailsModalComponent, (dlg) => {
      dlg.args = {
        relationId: relationship.relationId,
        currentDonorId: this.donor!.id,
        allDonors: this.allDonorsForFamily,
        existingRelationDonorIds: this.selectedFamilyRelationships
          .filter(r => r.relationId !== relationship.relationId)
          .map(r => r.donorId)
      };
    });

    if (result && result !== false) {
      // Update the relation in local array - will be saved when donor is saved
      const updatedRelation = result as DonorRelation;

      // Find and update the relation in local array
      const index = this.donorRelations.findIndex(r => r.id === updatedRelation.id);
      if (index > -1) {
        // Load the related donor data if not already included
        if (!updatedRelation.donor2) {
          updatedRelation.donor2 = this.allDonorsForFamily.find(d => d.id === updatedRelation.donor2Id);
        }

        this.donorRelations[index] = updatedRelation;
      }

      // Rebuild the display list from local array
      this.buildSelectedFamilyRelationships();
      this.changed = true;
    }
  }

  async openFamilyMemberDetails(donor: Donor, event: MouseEvent) {
    event.stopPropagation();
    event.preventDefault();

    try {
      const dialogResult = await openDialog(
        DonorDetailsModalComponent,
        (modal: DonorDetailsModalComponent) => {
          modal.args = { donorId: donor.id };
        }
      );

      if (dialogResult) {
        // Reload the family member if it was modified
        const updatedDonor = await this.donorRepo.findId(donor.id);
        if (updatedDonor) {
          // Update in selectedFamilyRelationships
          const index = this.selectedFamilyRelationships.findIndex(r => r.donorId === donor.id);
          if (index > -1) {
            this.selectedFamilyRelationships[index].donor = updatedDonor;
          }
        }
      }
    } catch (error) {
      console.error('Error opening family member details:', error);
    }
  }

  // Scroll to specific section
  scrollToSection(sectionId: string) {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  formatDate(date: Date | undefined): string {
    if (!date) return '';
    return new Date(date).toLocaleDateString('he-IL');
  }
}