import { DonorEvent } from '../entity/donor-event'
import { DonorContact } from '../entity/donor-contact'
import { DonorPlace } from '../entity/donor-place'
import { DonorNote } from '../entity/donor-note'
import { DonorReceptionHour } from '../entity/donor-reception-hour'
import { DonorRelation } from '../entity/donor-relation'

/** הרשומות הקשורות שכרטיס התורם במחשב מחזיק בזיכרון ושומר יחד עם התורם */
export interface DonorCardRelated {
  events: DonorEvent[]
  contacts: DonorContact[]
  places: DonorPlace[]
  notes: DonorNote[]
  receptionHours: DonorReceptionHour[]
  relations: DonorRelation[]
}

/** השמות שעורכים - עברית ואנגלית */
export interface DonorNames {
  firstName: string
  lastName: string
  firstNameEnglish: string
  lastNameEnglish: string
}
