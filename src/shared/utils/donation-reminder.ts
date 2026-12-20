import { remult } from 'remult'
import { Reminder } from '../entity/reminder'
import { DonationReminderRequest } from '../type/donation-reminder.type'

/**
 * תזכורת לתרומה - המקום האחד שיוצר אותה מהמובייל (יעקב, סעיף 5), עם אותן
 * ברירות מחדל כמו בכרטיס התרומה במחשב (donation-details-modal +
 * reminder-details-modal): סוג donation_followup, בעוד שבוע ב-10:00,
 * כותרת "תזכורת - <שם>", מקושרת לתרומה (sourceEntityType/Id), התראה שעה
 * לפני. משויכת למשתמש שיצר אותה (assignedToId) - "תזכורת שלי" (מוטי).
 * שומר דרך remult.repo כמו ב-AGENTS.md; השדות העבריים והחזרתיות - ב-saving
 * של הישות, כמו במחשב.
 */

/** ימים עד התזכורת כברירת מחדל - כמו בכרטיס התרומה במחשב */
export const DONATION_REMINDER_DEFAULT_DAYS = 7
/** שעת ברירת המחדל - כמו ברירת המחדל של הישות */
export const DONATION_REMINDER_DEFAULT_TIME = '10:00'

/** תאריך ברירת המחדל - בעוד שבוע, תאריך בלבד */
export function defaultDonationReminderDate(from = new Date()): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  d.setDate(d.getDate() + DONATION_REMINDER_DEFAULT_DAYS)
  return d
}

/** רגע התזכורת - התאריך עם השעה (HH:mm) */
export function donationReminderMoment(dueDate: Date, dueTime: string): Date {
  const d = new Date(dueDate)
  const [h, m] = (dueTime || DONATION_REMINDER_DEFAULT_TIME).split(':').map(Number)
  d.setHours(h || 0, m || 0, 0, 0)
  return d
}

/** בדיקה לפני שמירת התרומה - ריק אם תקין */
export function donationReminderError(dueDate: Date | null | undefined, dueTime: string): string {
  if (!dueDate) return 'יש לבחור תאריך לתזכורת, או לכבות את הפעמון'
  if (donationReminderMoment(dueDate, dueTime) <= new Date()) return 'מועד התזכורת עבר - יש לבחור מועד עתידי'
  return ''
}

/**
 * תזכורת אחת לתרומה: אם כבר יש תזכורת פעילה שמקושרת לתרומה (למשל מעריכה
 * קודמת) - מעדכן את המועד שלה במקום ליצור עוד אחת, כמו שכרטיס התרומה במחשב
 * מציג תזכורת אחת לתרומה (checkReminder).
 */
export async function createDonationReminder(req: DonationReminderRequest): Promise<Reminder> {
  if (!req.donationId || !req.donorId) throw new Error('חסרים פרטי תרומה לתזכורת')
  const error = donationReminderError(req.dueDate, req.dueTime)
  if (error) throw new Error(error)
  const userId = remult.user?.id
  if (!userId) throw new Error('אין משתמש מחובר')

  const repo = remult.repo(Reminder)
  const existing = await repo.findFirst({
    sourceEntityType: 'donation', sourceEntityId: req.donationId, isActive: true, isCompleted: false
  })
  const reminder = existing ?? repo.create({
    title: `תזכורת - ${(req.donorName || '').trim() || 'תורם'}`,
    type: 'donation_followup',
    priority: 'normal',
    alertMethod: 'popup',
    sendAlert: true,
    isActive: true,
    status: 'pending',
    donorId: req.donorId,
    sourceEntityType: 'donation',
    sourceEntityId: req.donationId,
    assignedToId: userId
  })
  reminder.dueDate = req.dueDate
  reminder.dueTime = req.dueTime || DONATION_REMINDER_DEFAULT_TIME
  // התראה שעה לפני המועד עצמו (תאריך + שעה)
  const alertDate = donationReminderMoment(reminder.dueDate, reminder.dueTime)
  alertDate.setHours(alertDate.getHours() - 1)
  reminder.alertDate = alertDate
  return await repo.save(reminder)
}
