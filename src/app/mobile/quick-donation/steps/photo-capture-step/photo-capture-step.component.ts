import { Component, EventEmitter, Input, Output } from '@angular/core'
import { Donation } from '../../../../../shared/entity'
import { FileUploadService, UploadProgress } from '../../../../services/file-upload.service'
import { shrinkImage } from '../../../../common/file-utils'

/** הודעה למשתמש כשההעלאה נכשלה - במקום השגיאה הטכנית (כתובת S3 ארוכה). */
const UPLOAD_FAILED_MESSAGE = 'שמירת התמונה נכשלה - כנראה בעיית חיבור לאינטרנט. לחץ "צלם שוב" ונסה שוב.'

@Component({
  selector: 'app-photo-capture-step',
  templateUrl: './photo-capture-step.component.html',
  styleUrls: ['./photo-capture-step.component.scss']
})
export class PhotoCaptureStepComponent {
  @Input() donation!: Donation
  @Output() photoComplete = new EventEmitter<void>()
  @Output() photoSkipped = new EventEmitter<void>()
  @Output() back = new EventEmitter<void>()

  previewUrl: string | null = null
  uploading = false
  uploadProgress = 0
  uploaded = false
  errorMessage = ''

  constructor(private fileUploadService: FileUploadService) { }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement
    if (!input.files?.length) return

    const file = input.files[0]
    this.errorMessage = ''

    // Show preview
    const reader = new FileReader()
    reader.onload = () => {
      this.previewUrl = reader.result as string
    }
    reader.readAsDataURL(file)

    this.uploadFile(file)
  }

  private async uploadFile(file: File) {
    this.uploading = true
    this.uploadProgress = 0
    this.uploaded = false

    try {
      const small = await shrinkImage(file)
      // ניסיון חוזר אחד אוטומטי - תקלת חיבור רגעית לא מגיעה למשתמש
      const ok = await this.tryUpload(small) || await this.tryUpload(small)
      if (ok) this.uploaded = true
      else this.errorMessage = UPLOAD_FAILED_MESSAGE
    } finally {
      this.uploading = false
    }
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
    this.uploaded = false
    this.uploadProgress = 0
    this.errorMessage = ''
  }
}
