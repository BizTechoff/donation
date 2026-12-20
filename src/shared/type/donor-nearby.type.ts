/** "תורמים סביבי" - מצב במסך המסלול (סעיף 6) */
export interface DonorNearbyRequest {
  lat: number
  lng: number
  radiusKm: number
}

/** רדיוס ברירת מחדל, והאפשרויות להגדלה */
export const NEARBY_DEFAULT_RADIUS_KM = 5
export const NEARBY_RADIUS_OPTIONS_KM = [5, 10, 20, 50, 100]
/** תקרה בשרת - בקשה עם רדיוס גדול יותר מוגבלת אליה */
export const NEARBY_MAX_RADIUS_KM = 100
