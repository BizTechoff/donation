import { NgModule } from '@angular/core'
import { CommonModule } from '@angular/common'
import { FormsModule } from '@angular/forms'
import { MatToolbarModule } from '@angular/material/toolbar'
import { MatButtonModule } from '@angular/material/button'
import { MatIconModule } from '@angular/material/icon'
import { MatFormFieldModule } from '@angular/material/form-field'
import { MatInputModule } from '@angular/material/input'
import { MatSelectModule } from '@angular/material/select'
import { MatCardModule } from '@angular/material/card'
import { MatProgressBarModule } from '@angular/material/progress-bar'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner'
import { MatDialogModule } from '@angular/material/dialog'
import { MatButtonToggleModule } from '@angular/material/button-toggle'

import { SharedComponentsModule } from '../shared/shared-components.module'
import { DonationReminderFieldComponent } from './donation-reminder-field/donation-reminder-field.component'
import { MobileRoutingModule } from './mobile-routing.module'
import { MobileShellComponent } from './mobile-shell/mobile-shell.component'
import { QuickDonationComponent } from './quick-donation/quick-donation.component'
import { DonorSelectStepComponent } from './quick-donation/steps/donor-select-step/donor-select-step.component'
import { DonationFormStepComponent } from './quick-donation/steps/donation-form-step/donation-form-step.component'
import { PhotoCaptureStepComponent } from './quick-donation/steps/photo-capture-step/photo-capture-step.component'
import { DoneStepComponent } from './quick-donation/steps/done-step/done-step.component'
import { DonorDetailsStepComponent } from './quick-donation/steps/donor-details-step/donor-details-step.component'
import { DonorDonationsStepComponent } from './quick-donation/steps/donor-donations-step/donor-donations-step.component'
import { DonorNewStepComponent } from './quick-donation/steps/donor-new-step/donor-new-step.component'
import { SearchSelectComponent } from './search-select/search-select.component'
import { RoutePlannerComponent } from './route-planner/route-planner.component'
import { DonorNamesEditComponent } from './donor-edit/donor-names-edit/donor-names-edit.component'
import { DonorAddressEditComponent } from './donor-edit/donor-address-edit/donor-address-edit.component'
import { DonorCompanyFieldComponent } from './donor-edit/donor-company-field/donor-company-field.component'

@NgModule({
  declarations: [
    DonationReminderFieldComponent,
    MobileShellComponent,
    QuickDonationComponent,
    DonorSelectStepComponent,
    DonationFormStepComponent,
    PhotoCaptureStepComponent,
    DoneStepComponent,
    DonorDetailsStepComponent,
    DonorDonationsStepComponent,
    DonorNewStepComponent,
    SearchSelectComponent,
    RoutePlannerComponent,
    DonorNamesEditComponent,
    DonorAddressEditComponent,
    DonorCompanyFieldComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    MobileRoutingModule,
    // בוחר התאריכים (עברי/לועזי) של המחשב - שדה התאריך בטופס התרומה
    SharedComponentsModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCardModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatButtonToggleModule
  ]
})
export class MobileModule { }
