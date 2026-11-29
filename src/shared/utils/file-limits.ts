/**
 * file-limits.ts - מגבלות קבצים מצורפים, מקום אחד ללקוח ולשרת.
 * הלקוח בודק כדי לתת הודעה מיידית (מחשב ומובייל), והשרת אוכף ב-getUploadUrl.
 */

/** גודל מקסימלי לקובץ מצורף (תרומה, תעודה, מכתב, מובייל) */
export const MAX_UPLOAD_FILE_SIZE = 10 * 1024 * 1024 // 10MB

/** הודעת "קובץ גדול מדי" - אותו נוסח בכל מקום */
export function fileTooLargeMessage(): string {
  return `הקובץ גדול מדי (מקסימום ${MAX_UPLOAD_FILE_SIZE / 1024 / 1024}MB)`
}
