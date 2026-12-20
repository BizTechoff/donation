/** תזכורת שנוצרת יחד עם תרומה (יעקב, סעיף 5 - פעמון בשמירת תרומה) */
export interface DonationReminderRequest {
  donationId: string
  donorId: string
  /** לכותרת - "תזכורת - <שם>", כמו בכרטיס התזכורת במחשב */
  donorName: string
  dueDate: Date
  /** HH:mm */
  dueTime: string
}
