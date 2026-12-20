import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { Donation } from '../../../../../shared/entity'
import { FileUploadService, UploadProgress } from '../../../../services/file-upload.service'
import { ImageService } from '../../../../services/image.service'
import { DonorService } from '../../../../services/donor.service'
import { DonorTagLines } from '../../../../../shared/type/donor-tag-lines.type'
import { MAX_UPLOAD_FILE_SIZE, fileTooLargeMessage } from '../../../../../shared/utils/file-limits'

/** הודעה למשתמש כשההעלאה נכשלה - במקום השגיאה הטכנית (כתובת S3 ארוכה). */
const UPLOAD_FAILED_MESSAGE = 'שמירת הקובץ נכשלה - כנראה בעיית חיבור לאינטרנט. לחץ "צלם / בחר שוב" ונסה שוב.'

/** כמה לחכות לשורות התווית לפני שמעלים בלי תווית - שחיבור חלש לא יתקע העלאה */
const TAG_WAIT_MS = 4000

@Component({
  selector: 'app-photo-capture-step',
  templateUrl: './photo-capture-step.component.html',
  styleUrls: ['./photo-capture-step.component.scss']
})
export class PhotoCaptureStepComponent implements OnInit {
  @Input() donation!: Donation
  @Output() photoComplete = new EventEmitter<void>()
  @Output() photoSkipped = new EventEmitter<void>()
  @Output() back = new EventEmitter<void>()

  previewUrl: string | null = null
  /** קובץ שאינו תמונה (PDF) - מוצג שמו במקום תצוגה מקדימה */
  fileName = ''
  uploading = false
  uploadProgress = 0
  uploaded = false
  errorMessage = ''

  /** שורות התווית של התורם - נטענות כשהמסך נפתח, פעם אחת לתרומה */
  private tag?: DonorTagLines
  private tagLoading?: Promise<void>
  /** מונה תצוגה מקדימה - קריאה ישנה (התמונה המקורית) לא דורסת חדשה */
  private previewSeq = 0

  constructor(
    private fileUploadService: FileUploadService,
    private imageService: ImageService,
    private donorService: DonorService
  ) { }

  ngOnInit() {
    this.startTagLoad()
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement
    if (!input.files?.length) return

    const file = input.files[0]
    this.errorMessage = ''

    // Show preview - image only; other files (PDF) show their name
    if (file.type.startsWith('image/')) {
      this.showPreview(file)
    } else {
      this.fileName = file.name
    }
    input.value = ''

    this.uploadFile(file)
  }

  private async uploadFile(file: File) {
    this.uploading = true
    this.uploadProgress = 0
    this.uploaded = false

    try {
      // יעקב, סעיף 6 - הקטנה והטבעת שם התורם בתמונה, כמו בסורק במחשב
      // (ImageService). התצוגה המקדימה מתחלפת לתמונה עם התווית
      const tag = file.type.startsWith('image/') ? await this.waitForTag() : undefined
      const small = await this.imageService.prepareForUpload(file, { tag })
      if (small !== file && small.type.startsWith('image/')) this.showPreview(small)
      // אותה מגבלה כמו במחשב - נבדקת אחרי ההקטנה, על כל קובץ: PDF כבד, או תמונה
      // שההקטנה שלה נכשלה (prepareForUpload מחזירה אז את המקור)
      if (small.size > MAX_UPLOAD_FILE_SIZE) {
        this.errorMessage = fileTooLargeMessage()
        return
      }
      // ניסיון חוזר אחד אוטומטי - תקלת חיבור רגעית לא מגיעה למשתמש
      const ok = await this.tryUpload(small) || await this.tryUpload(small)
      if (ok) this.uploaded = true
      else this.errorMessage = UPLOAD_FAILED_MESSAGE
    } finally {
      this.uploading = false
    }
  }

  private showPreview(file: File) {
    const seq = ++this.previewSeq
    const reader = new FileReader()
    reader.onload = () => {
      if (seq === this.previewSeq) this.previewUrl = reader.result as string
    }
    reader.readAsDataURL(file)
  }

  /** טעינת שורות התווית ברקע. אם נכשלה - תנוסה שוב בצילום הבא */
  private startTagLoad() {
    if (this.tag || this.tagLoading || !this.donation?.donorId) return
    this.tagLoading = this.donorService.getTagLines(this.donation.donorId)
      .then(tag => { this.tag = tag })
      .catch(err => console.warn('Tag lines failed - uploading without tag:', err?.message || err))
      .finally(() => { this.tagLoading = undefined })
  }

  /**
   * שורות התווית, עד TAG_WAIT_MS - אחרי זה התמונה עולה בלי תווית (עדיף
   * מצ'ק שלא נשמר)
   */
  private async waitForTag(): Promise<DonorTagLines | undefined> {
    this.startTagLoad()
    if (this.tagLoading) {
      await Promise.race([this.tagLoading, new Promise(resolve => setTimeout(resolve, TAG_WAIT_MS))])
    }
    return this.tag
  }

  private async tryUpload(file: File): Promise<boolean> {
    this.uploadProgress = 0
    try {
      const result = await this.fileUploadService.uploadFile(
        file,
        this.donation.id,
        '',
        'check photo',
        (progress: UploadProgress) => {
          this.uploadProgress = progress.progress
        }
      )
      if (!result.success) console.error('Check photo upload failed:', result.error)
      return result.success
    } catch (err: any) {
      console.error('Check photo upload failed:', err?.message || err)
      return false
    }
  }

  retake() {
    this.previewUrl = null
    this.fileName = ''
    this.uploaded = false
    this.uploadProgress = 0
    this.errorMessage = ''
  }
}
