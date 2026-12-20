import { Injectable } from '@angular/core'
import { DonorTagLines } from '../../shared/type/donor-tag-lines.type'
import { hasHebrew } from '../../shared/utils/address-language'

/** מה לעשות בתמונה לפני ההעלאה */
export interface ImagePrepareOptions {
  /** תווית להטבעה (שם וכתובת התורם) - בלי שורות, בלי תווית */
  tag?: DonorTagLines
  /** הצלע הארוכה המקסימלית, בפיקסלים */
  maxSide?: number
  /** איכות JPEG */
  quality?: number
}

/**
 * עיבוד תמונה לפני העלאה - השירות האחד לחיתוך (סעיף 5, בהמשך), להקטנה
 * ולהטבעת התווית (סעיף 6). הסדר: חיתוך, הקטנה, הטבעה; ההעלאה אצל מי שקורא.
 *
 * התווית - כמו בסורק במחשב (tools/scanner-watcher/ImageTagger.cs), כדי
 * שצ'ק מהמובייל ייראה כמו צ'ק מהסורק: מלבן לבן כמעט אטום עם מסגרת כהה,
 * Segoe UI מודגש, גודל לפי מידות התמונה (10pt לכל 1000px, בין 8 ל-14pt),
 * במיקום ברירת המחדל של הסורק - 2% משמאל ו-2% מלמעלה.
 */
@Injectable({ providedIn: 'root' })
export class ImageService {
  // אותם ערכים כמו ב-ImageTagger.cs
  private static readonly TAG_FONT_PT = 10
  private static readonly TAG_FONT_MIN_PT = 8
  private static readonly TAG_FONT_MAX_PT = 14
  private static readonly TAG_PADDING = 6
  private static readonly TAG_LINE_SPACING = 2
  private static readonly TAG_POS_PERCENT = 2

  /**
   * מחזיר קובץ JPEG מוקטן, עם התווית אם ביקשו. קובץ שאינו תמונה (PDF, GIF)
   * חוזר כמו שהוא. אם הדפדפן לא מצליח לפענח את התמונה - חוזר המקור, כמו
   * shrinkImage; מי שקורא בודק את הגודל.
   */
  async prepareForUpload(file: File, options: ImagePrepareOptions = {}): Promise<File> {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
    const maxSide = options.maxSide ?? 1600
    const quality = options.quality ?? 0.85
    const lines = this.tagLines(options.tag)

    const url = URL.createObjectURL(file)
    try {
      const img = await this.loadImage(url)
      // הקטנה
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.naturalWidth * scale)
      canvas.height = Math.round(img.naturalHeight * scale)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      // הטבעה
      if (lines.length) this.drawTag(ctx, lines, canvas.width, canvas.height)

      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (!blob) return file
      // בלי תווית - כמו shrinkImage: אם לא קטן יותר, המקור. עם תווית - תמיד
      // הגרסה המוטבעת
      if (!lines.length && blob.size >= file.size) return file
      const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
      return new File([blob], name, { type: 'image/jpeg' })
    } catch {
      return file
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  /** השורות שיוצגו - בלי ריקות (כמו BuildLines בסורק) */
  private tagLines(tag?: DonorTagLines): string[] {
    if (!tag) return []
    return [tag.tagLine1, tag.tagLine2].map(l => (l || '').trim()).filter(l => !!l)
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
  }

  private drawTag(ctx: CanvasRenderingContext2D, lines: string[], width: number, height: number) {
    const fontPx = this.tagFontPt(width, height) * 96 / 72 // pt -> px, כמו GDI ב-96dpi
    const pad = ImageService.TAG_PADDING
    const spacing = ImageService.TAG_LINE_SPACING
    ctx.font = `bold ${fontPx}px "Segoe UI", Arial, sans-serif`
    ctx.textBaseline = 'top'

    const lineHeight = Math.ceil(fontPx * 1.25)
    const textWidth = Math.max(...lines.map(l => ctx.measureText(l).width))
    const tagWidth = textWidth + pad * 2
    const tagHeight = lineHeight * lines.length + spacing * (lines.length - 1) + pad * 2

    // מיקום באחוזים, בתוך גבולות התמונה
    const pos = ImageService.TAG_POS_PERCENT / 100
    const x = Math.max(0, Math.min(pos * width, width - tagWidth))
    const y = Math.max(0, Math.min(pos * height, height - tagHeight))

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
    ctx.fillRect(x, y, tagWidth, tagHeight)
    ctx.strokeStyle = 'rgb(60, 60, 60)'
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, tagWidth - 1, tagHeight - 1)

    ctx.fillStyle = 'rgb(40, 40, 40)'
    lines.forEach((line, i) => {
      const lineY = y + pad + i * (lineHeight + spacing)
      // שורה בעברית - מימין לשמאל, צמודה לימין התווית; אחרת משמאל
      const rtl = hasHebrew(line)
      ctx.direction = rtl ? 'rtl' : 'ltr'
      ctx.textAlign = rtl ? 'right' : 'left'
      ctx.fillText(line, rtl ? x + tagWidth - pad : x + pad, lineY)
    })
  }

  /** 10pt לכל 1000px של הצלע הקצרה, בין 8 ל-14 (CalculateFontSize בסורק) */
  private tagFontPt(width: number, height: number): number {
    const pt = ImageService.TAG_FONT_PT * Math.min(width, height) / 1000
    return Math.max(ImageService.TAG_FONT_MIN_PT, Math.min(ImageService.TAG_FONT_MAX_PT, pt))
  }
}
