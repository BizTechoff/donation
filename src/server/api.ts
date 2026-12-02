import cron from 'node-cron'
import { createPostgresConnection } from 'remult/postgres'
import { remultExpress } from 'remult/remult-express'
import { SignInController, getUser } from '../app/users/SignInController'
import { UpdatePasswordController } from '../app/users/UpdatePasswordController'
import { CampaignController } from '../shared/controllers/campaign.controller'
import { CertificateController } from '../shared/controllers/certificate.controller'
import { CountryController } from '../shared/controllers/country.controller'
import { DonationController } from '../shared/controllers/donation.controller'
import { DonorGiftController } from '../shared/controllers/donor-gift.controller'
import { DonorMapController } from '../shared/controllers/donor-map.controller'
import { DonorController } from '../shared/controllers/donor.controller'
import { EmailController } from '../shared/controllers/email.controller'
import { FileController } from '../shared/controllers/file.controller'
import { HebrewDateController } from '../shared/controllers/hebrew-date.controller'
import { LetterController } from '../shared/controllers/letter.controller'
import { PayerController } from '../shared/controllers/payer.controller'
import { PaymentController } from '../shared/controllers/payment.controller'
import { PlaceController } from '../shared/controllers/place.controller'
import { ReminderController } from '../shared/controllers/reminder.controller'
import { ReportController } from '../shared/controllers/report.controller'
import { TargetAudienceController } from '../shared/controllers/target-audience.controller'
import { Bank, Circle, Company, DonationBank, DonationOrganization, DonorAddressType, DonorContact, DonorGift, DonorNote, DonorPlace, DonorReceptionHour, DonorRelation, Gift, LetterTitle, LetterTitleDefault, NoteType, Organization, Payment, TargetAudience, GoogleAuth, GoogleContactMapping, GoogleSyncLog, AppSettings } from '../shared/entity'
import { Blessing } from '../shared/entity/blessing'
import { ReminderType } from '../shared/entity/reminder-type'
import { DonorLevelType } from '../shared/entity/donor-level-type'
import { CustomLetter } from '../shared/entity/custom-letter'
import { ensureSystemReminderTypes } from './reminder-types'
import { ensureSystemDonorLevels } from './donor-levels'
import { ensureDbIndexes } from './db-indexes'
import { BlessingBookType } from '../shared/entity/blessing-book-type'
import { Campaign } from '../shared/entity/campaign'
import { Certificate } from '../shared/entity/certificate'
import { Country } from '../shared/entity/country'
import { Donation } from '../shared/entity/donation'
import { DonationMethod } from '../shared/entity/donation-method'
import { DonationPartner } from '../shared/entity/donation-partner'
import { Donor } from '../shared/entity/donor'
import { DonorEvent } from '../shared/entity/donor-event'
import { Event } from '../shared/entity/event'
import { DonationFile } from '../shared/entity/file'
import { Place } from '../shared/entity/place'
import { Reminder } from '../shared/entity/reminder'
import { User } from '../shared/entity/user'
import { ContactPerson } from '../shared/entity/contact-person'
import { checkAndSendReminders } from './scheduler'
import { AppSettingsController } from '../shared/controllers/app-settings.controller'
import { GlobalFilterController } from '../shared/controllers/global-filter.controller'
import { GoogleContactsController } from '../shared/controllers/google-contacts.controller'
import { UserSettingsController } from '../shared/controllers/user-settings.controller'
import { DonorPhoneController } from '../shared/controllers/donor-phone.controller'
import { CommitmentController } from '../shared/controllers/commitment.controller'
import { geocodeMissingPlaces } from './geocode-places'
import { SqlDatabase } from 'remult'
import { scheduleGoogleContactsSync } from './google-contacts-cron'

// SqlDatabase.LogToConsole = true
// Root dataProvider for background tasks (not request-scoped)
export let rootDataProvider: any = null

export const entities = [
  User, Donor, Donation, Campaign, DonationMethod, Reminder,
  Certificate, Event, DonorEvent, Blessing, Country, Place, DonationPartner,
  DonationFile, Bank, Organization, Company, Circle, DonorRelation, DonorContact,
  DonorPlace, DonorNote, DonorReceptionHour, NoteType, DonationBank, DonationOrganization,
  Payment, DonorAddressType, BlessingBookType, LetterTitle, LetterTitleDefault, Gift, DonorGift, TargetAudience,
  GoogleAuth, GoogleContactMapping, GoogleSyncLog, AppSettings, ContactPerson, ReminderType, DonorLevelType, CustomLetter]
export const api = remultExpress({
  admin: true,
  controllers: [SignInController, UpdatePasswordController, DonorController,
    DonationController, LetterController, FileController, PaymentController,
    DonorMapController, ReminderController, HebrewDateController, TargetAudienceController,
    CertificateController, EmailController, ReportController, CountryController, PlaceController,
    CampaignController, DonorGiftController, PayerController, GlobalFilterController,
    GoogleContactsController, AppSettingsController, UserSettingsController, DonorPhoneController,
    CommitmentController],
  entities,
  getUser,
  dataProvider: async () => {
        const STARTING_DONATION_NUM = 1001;
        const provider = await createPostgresConnection({ 
          configuration: "heroku", 
          sslInDev:  !(process.env['DEV_MODE'] === 'DEV')
         })

        // Related-table indexes. Donor lists resolve phone / email / address /
        // last donation per donor on every page (raw queries and the Donor
        // sqlExpression fields alike); without these every lookup is a full
        // scan. IF NOT EXISTS keeps startup idempotent.
        await provider.execute('create index if not exists "idx_donor_contacts_donor_type_active" on "donor_contacts" ("donorId", "type", "isActive")')
        await provider.execute('create index if not exists "idx_donor_places_donor_active" on "donor_places" ("donorId", "isActive")')
        await provider.execute('create index if not exists "idx_donations_donor_date" on "donations" ("donorId", "donationDate" desc)')
        // Expression GIN index - "partnerIds" is a json column; every partner
        // lookup (and the lastDonationDate sqlExpression) casts it to jsonb.
        await provider.execute('create index if not exists "idx_donations_partner_ids" on "donations" using gin (("partnerIds"::jsonb))')
        // W7 - Donor.defaultOrderBy is now (lastName, firstName), so every
        // unordered donor query sorts by this pair. Without the index that is a
        // sort over the whole table on each one.
        await provider.execute('create index if not exists "idx_donors_last_first_name" on "donors" ("lastName", "firstName")')

        /*
                let seq = `
                CREATE SEQUENCE IF NOT EXISTS public.donations_donationnum_seq
                INCREMENT 1
                START 1001
                MINVALUE 1001
                MAXVALUE 2147483647
                CACHE 1
                OWNED BY donations.donationnum;
            `
        
                // findorcreate donationNum serial restart at 1001.
                await provider.execute("alter table donations add column if not exists donationnum serial");
                let result = await provider.execute("SELECT last_value FROM donations_donationnum_seq");
                if (result && result.rows && result.rows.length > 0) {
                    let count = parseInt(result.rows[0].last_value);
                    console.log('donations_donationnum_seq', count)
                    if (count < STARTING_DONATION_NUM) {
                        await provider.execute(`SELECT setval('donations_donationnum_seq'::regclass, ${STARTING_DONATION_NUM}, false)`);
                    }
                }
        */

        rootDataProvider = provider
        return provider
  },
  initApi: async r => {
    // שלב ג׳ 7.4 - סוגי התזכורת של המערכת קיימים בקטלוג (מוסיף רק חסרים)
    await ensureSystemReminderTypes()
    // דרגות התורם של המערכת קיימות בקטלוג (ישראל 02.12.2026)
    await ensureSystemDonorLevels()

    // אינדקסים במסד (server/db-indexes) - ברקע, לא מעכב את עליית השרת
    void ensureDbIndexes()

    // ── הפעלת geocoding ברקע (לא awaited) כדי לא לעכב את עליית השרת.
    // geocodeMissingPlaces()
    //   .then(result => console.log('[Geocode] Completed:', result))
    //   .catch(err => console.error('[Geocode] Error:', err));

    // ── הרצת seed מלא ברקע אם RUN_SEED=1 (משתנה סביבה ב-Railway/Heroku).
    //    מריץ במחזור: seed-infrastructure → seed-data → seed-fine-tuning.
    //    מומלץ: להגדיר ל-1, לעקוב אחרי הלוגים, ואז להחזיר ל-0 ולהפעיל restart.
    console.log('RUN_SEED',process.env['RUN_SEED'],process.env['RUN_SEED'] === '1')
    if (process.env['RUN_SEED'] === '1') {
      console.log('[RUN_SEED=1] Starting full seed in background...')
      ;(async () => {
        try {
          console.log('[RUN_SEED] Step 1/3: seed-infrastructure...')
          const { seedInfrastructure } = await import('./seed-infrastructure')
          await seedInfrastructure()
          console.log('[RUN_SEED] Step 1/3 done.')

          console.log('[RUN_SEED] Step 2/3: seed-data (legacy donors+donations)...')
          const { seedLegacyData } = await import('./seed-data')
          await seedLegacyData()
          console.log('[RUN_SEED] Step 2/3 done.')

          console.log('[RUN_SEED] Step 3/3: seed-fine-tuning...')
          const { fineTuning } = await import('./seed-fine-tuning')
          await fineTuning()
          console.log('[RUN_SEED] Step 3/3 done.')

          console.log('[RUN_SEED] ALL DONE. Set RUN_SEED=0 (or remove) and restart to avoid running again.')
        } catch (err) {
          console.error('[RUN_SEED] ERROR:', err)
        }
      })()
    }

    // Setup cron job to check reminders every 5 minutes
    console.log('[Server] Setting up reminder scheduler (every 5 minutes)...')
    cron.schedule('*/5 * * * *', async () => {
      // cron.schedule('*/1 * * * *', async () => {
      console.log('[Cron] Running reminder check at:', new Date().toISOString())
      await checkAndSendReminders()
    })

    // Run once on startup
    console.log('[Server] Running initial reminder check...')
    await checkAndSendReminders()

    // Setup Google Contacts sync cron (every 6 hours)
    scheduleGoogleContactsSync()

    // const countries = [] as string[]
    // for await (const c of r.repo(Country).query()) {
    //   countries.push(c.displayName)
    //   countries.push(c.code)
    //   countries.push(c.phonePrefix)
    //   countries.push(c.currencyId)
    // }
    // console.table(countries)
  }

})
