/**
 * file-utils.ts - קבצים שהשרת מחזיר כ-data URL (base64): המרה ל-Blob והורדה.
 * מקום אחד - מכתבים, דוחות וכל מה שמוריד קובץ שנוצר בשרת.
 */

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** "data:<mime>;base64,<data>" -> Blob. mime ברירת מחדל - מתוך ה-URL עצמו. */
export function dataUrlToBlob(dataUrl: string, mime?: string): Blob {
  const [head, data] = dataUrl.split(',')
  const type = mime || head.match(/^data:([^;]+)/)?.[1] || 'application/octet-stream'
  const bytes = atob(data)
  const arr = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i)
  return new Blob([arr], { type })
}

/** הורדת Blob כקובץ בשם הנתון. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 100)
}

/**
 * הקטנת תמונה לפני העלאה - צילום מהמצלמה הוא כ-3.5MB; אחרי הקטנה לצלע ארוכה
 * של maxSide הוא כ-300KB והצ'ק נשאר קריא. העלאה קצרה = פחות כישלונות בחיבור
 * סלולרי חלש. לא תמונה, כבר קטנה, או כל תקלה - מחזיר את הקובץ המקורי.
 */
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.85): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob || blob.size >= file.size) return file
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(url)
  }
}
