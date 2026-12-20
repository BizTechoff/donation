/**
 * שתי שורות התווית שמוטבעת על תמונת צ'ק/שובר - בסורק במחשב ובמובייל.
 * line1 = שם באנגלית (Donor.getNameForTag, עם fallback לעברית)
 * line2 = הכתובת הראשית בשורה אחת - ריק אם אין כתובת
 */
export interface DonorTagLines {
  tagLine1: string
  tagLine2: string
}
