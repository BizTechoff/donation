import { remult } from 'remult'
import { Donor } from '../entity/donor'
import { DonorPlace } from '../entity/donor-place'
import { Company } from '../entity/company'
import { DonorEvent } from '../entity/donor-event'
import { DonorContact } from '../entity/donor-contact'
import { DonorNote } from '../entity/donor-note'
import { DonorReceptionHour } from '../entity/donor-reception-hour'
import { DonorRelation } from '../entity/donor-relation'
import { DonorCardRelated, DonorNames } from '../type/donor-save.type'
import { Place } from '../entity/place'
import { savePlaceEdits } from './place-from-geo'

/**
 * שמירת תורם - המודול האחד ששומר תורם, כתובות וחברות: הכרטיס המלא במחשב
 * (saveDonorCard) ועריכה קצרה במובייל (יעקב, סעיפים 4 ו-7). לצד
 * createDonorBasic (donor-create) שיוצר תורם חדש בסיסי.
 * שומר דרך remult.repo כמו ב-AGENTS.md וכמו כרטיס התורם במחשב (מוטי,
 * 17.12.2026), ולכן ההרשאות הן הרשאות הישויות - זהות למחשב. המסכים רק
 * קוראים לפונקציות כאן.
 * saveDonorCard שומר את מה שהכרטיס מחזיק בזיכרון. פונקציות העריכה הקצרה
 * טוענות את הרשומה הטרייה לפני השמירה, כדי לא לדרוס שדות אחרים בנתון ישן
 * שהגיע למסך.
 */

/**
 * שמירת הכרטיס המלא (כרטיס התורם במחשב) - התורם עצמו, כולל companyIds,
 * ואחריו כל הרשומות הקשורות, חדשות ומעודכנות (Unit of Work). הסדר
 * והכללים זהים למה שהיה ב-saveDonorCore:
 * - התורם נשמר על אותו מופע (repo.save מעדכן אותו, כולל id לתורם חדש)
 * - אחרי האירועים - סנכרון התזכורות שלהם (BackendMethod על התורם)
 * - שעות קבלה נשמרות רק כששתי השעות מלאות
 * הבדיקות (שם משפחה, קידומות, שעות קבלה) נשארות במסך, לפני הקריאה.
 */
export async function saveDonorCard(donor: Donor, related: DonorCardRelated): Promise<void> {
  await remult.repo(Donor).save(donor)
  if (!donor.id) return

  for (const donorEvent of related.events) {
    donorEvent.donorId = donor.id
    await remult.repo(DonorEvent).save(donorEvent)
  }

  // מופע טרי מהמסד - כדי לקרוא ל-BackendMethod של התורם
  const donorWithMethods = await remult.repo(Donor).findId(donor.id)
  if (donorWithMethods) {
    await donorWithMethods.syncDonorEventReminders()
  }

  for (const donorContact of related.contacts) {
    donorContact.donorId = donor.id
    await remult.repo(DonorContact).save(donorContact)
  }

  for (const donorPlace of related.places) {
    donorPlace.donorId = donor.id
    await remult.repo(DonorPlace).save(donorPlace)
  }

  for (const donorNote of related.notes) {
    donorNote.donorId = donor.id
    await remult.repo(DonorNote).save(donorNote)
  }

  for (const receptionHour of related.receptionHours) {
    if (receptionHour.startTime && receptionHour.endTime) {
      receptionHour.donorId = donor.id
      await remult.repo(DonorReceptionHour).save(receptionHour)
    }
  }

  for (const donorRelation of related.relations) {
    await remult.repo(DonorRelation).save(donorRelation)
  }
}

/** שם בעברית ובאנגלית. שם משפחה חובה - הבדיקה של הישות (Validators.required) */
export async function saveDonorNames(donorId: string, names: DonorNames): Promise<Donor> {
  const donor = await findDonor(donorId)
  donor.firstName = (names.firstName || '').trim()
  donor.lastName = (names.lastName || '').trim()
  donor.firstNameEnglish = (names.firstNameEnglish || '').trim()
  donor.lastNameEnglish = (names.lastNameEnglish || '').trim()
  return await remult.repo(Donor).save(donor)
}

/**
 * כתובת - הכתובת עצמה (Place) נוצרה בשדה הכתובת של הפלטפורמה כשנבחרה;
 * עריכת הפרטים שלה (רחוב, מספר...) נשמרת רק כאן, בלחיצה על "שמור".
 * עם donorPlaceId - מחליף את הכתובת בשורה הקיימת של אותו תורם; בלי - מוסיף
 * כתובת. רק כשאין לתורם אף כתובת פעילה היא נשמרת ככתובת "בית" ראשית, כמו
 * תורם חדש (createDonorBasic) - כי DonorPlace.getPrimaryFromList רואה גם
 * כתובת "בית" או הכתובת הפעילה הראשונה כראשית, גם בלי הסימון.
 */
export async function saveDonorAddress(donorId: string, place: Place, donorPlaceId?: string): Promise<DonorPlace> {
  if (!place?.id) throw new Error('יש לבחור כתובת מהרשימה')
  const placeId = place.id
  const repo = remult.repo(DonorPlace)
  if (donorPlaceId) {
    const donorPlace = await repo.findId(donorPlaceId)
    if (!donorPlace || donorPlace.donorId !== donorId) throw new Error('הכתובת לא נמצאה')
    await savePlaceEdits(place)
    donorPlace.placeId = placeId
    return await repo.save(donorPlace)
  }
  await savePlaceEdits(place)
  const isFirst = (await repo.count({ donorId, isActive: true })) === 0
  return await repo.save(repo.create({
    donorId,
    placeId,
    description: isFirst ? 'בית' : '',
    isPrimary: isFirst,
    isActive: true
  }))
}

/** משייך חברה קיימת לתורם (companyIds, כמו בכרטיס במחשב). מחזיר את התורם */
export async function addDonorCompany(donorId: string, companyId: string): Promise<Donor> {
  const donor = await findDonor(donorId)
  const ids = donor.companyIds || []
  if (ids.includes(companyId)) return donor
  donor.companyIds = [...ids, companyId]
  return await remult.repo(Donor).save(donor)
}

/**
 * חברה לפי שם - אם כבר קיימת חברה באותו שם (גם לא פעילה, בלי תלות ברישיות
 * וברווחים) מחזיר אותה, ואחרת יוצר חדשה לפי שם בלבד (שאר הפרטים בכרטיס
 * החברה במחשב). כך אין כפילות, גם בניסיון חוזר אחרי שיוך שנכשל.
 * $contains של remult הוא lower(..) like - מצמצם את המועמדים לפי המילה
 * הארוכה בשם (כך גם שם במסד עם רווחים כפולים נמצא), וההשוואה המדויקת כאן.
 */
export async function findOrCreateCompany(name: string): Promise<Company> {
  const clean = normalizeName(name)
  if (!clean) throw new Error('שם החברה ריק')
  const repo = remult.repo(Company)
  const key = clean.split(' ').reduce((a, b) => (b.length > a.length ? b : a), '')
  const candidates = await repo.find({ where: { name: { $contains: key } } })
  const existing = candidates.find(c => normalizeName(c.name).toLowerCase() === clean.toLowerCase())
  if (existing) return existing
  return await repo.save(repo.create({ name: clean, isActive: true }))
}

/** שם בלי רווחים בקצוות ובלי רווחים כפולים */
function normalizeName(name: string): string {
  return (name || '').trim().replace(/\s+/g, ' ')
}

/** החברות לפי מזהים - גם לא פעילות, כמו בכרטיס במחשב (loadSelectedCompanies) */
export async function findCompaniesByIds(companyIds: string[]): Promise<Company[]> {
  if (!companyIds.length) return []
  return await remult.repo(Company).find({ where: { id: companyIds } })
}

async function findDonor(donorId: string): Promise<Donor> {
  const donor = await remult.repo(Donor).findId(donorId)
  if (!donor) throw new Error('התורם לא נמצא')
  return donor
}
