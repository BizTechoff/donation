import { Component } from '@angular/core'
import {
  DONATION_REMINDER_DEFAULT_TIME, defaultDonationReminderDate, donationReminderError
} from '../../../shared/utils/donation-reminder'

/**
 * פעמון תזכורת בטופס התרומה במובייל (יעקב, סעיף 5). לחיצה מדליקה תזכורת עם
 * ברירת מחדל אוטומטית (בעוד שבוע, 10:00) בלי חלון שאלה; אפשר לשנות תאריך
 * (עברי/לועזי) ושעה. הרכיב רק מחזיק את הבחירה - הטופס קורא את value אחרי
 * שהתרומה נשמרה, והיצירה במודול המשותף shared/utils/donation-reminder.
 */
@Component({
  selector: 'app-donation-reminder-field',
  templateUrl: './donation-reminder-field.component.html',
  styleUrls: ['./donation-reminder-field.component.scss']
})
export class DonationReminderFieldComponent {
  enabled = false
  dueDate: Date = defaultDonationReminderDate()
  dueTime = DONATION_REMINDER_DEFAULT_TIME

  toggle() {
    this.enabled = !this.enabled
  }

  /** שגיאה בבחירה (אין תאריך, מועד שעבר) - נבדק לפני שמירת התרומה */
  get error(): string {
    return this.enabled ? donationReminderError(this.dueDate, this.dueTime) : ''
  }

  /** הבחירה, או null כשהפעמון כבוי */
  get value(): { dueDate: Date, dueTime: string } | null {
    if (!this.enabled || this.error) return null
    return { dueDate: this.dueDate, dueTime: this.dueTime || DONATION_REMINDER_DEFAULT_TIME }
  }
}
