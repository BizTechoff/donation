import { Injectable } from '@angular/core';
import { remult } from 'remult';
import { Place } from '../../shared/entity/place';
import { I18nService } from '../i18n/i18n.service';

interface GooglePlacePrediction {
  description: string;
  place_id: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
  terms: Array<{
    offset: number;
    value: string;
  }>;
  types: string[];
}

interface GooglePlacesResponse {
  predictions: GooglePlacePrediction[];
  status: string;
}

// Declare google as global
declare const google: any;

@Injectable({
  providedIn: 'root'
})
export class GeoService {
  private key = 'bto-donation-wapp-api-key'
  private debounceTimer?: number;
  public suggestions: GooglePlacePrediction[] = [];

  // Google Maps API loading state
  private googleMapsLoaded = false;
  private googleMapsLoadingPromise: Promise<void> | null = null;

  constructor(private i18n: I18nService) { }

  /**
   * Get current user language preference from i18n service
   * @returns 'he' for Hebrew or 'en' for English
   */
  private getUserLanguage(): string {
    return this.i18n.currentLanguage;
  }

  /**
   * שפת המפה (שמות רחובות וערים על המפה) - תמיד אנגלית, כמו הכתובות במערכת,
   * בלי קשר לשפת הממשק (יעקב 02.12.2026)
   */
  private readonly mapLanguage = 'en';

  /**
   * Get autocomplete suggestions for address input
   * @param input - The search input string
   * @param callback - Optional callback function to handle results
   * @returns Promise with the suggestions
   */
  getPlacesSuggestions(input: string, callback?: (suggestions: GooglePlacePrediction[]) => void): Promise<GooglePlacePrediction[]> {
    return new Promise((resolve, reject) => {
      // Clear previous timer
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }

      // Debounce the request
      this.debounceTimer = window.setTimeout(() => {
        const url = ''; // 'http://localhost:3007'

        const lang = this.getUserLanguage();
        fetch(`${url}/api/geo/places?key=${encodeURIComponent(this.key)}&input=${encodeURIComponent(input)}&lang=${lang}`)
          .then((response) => {
            if (!response.ok) {
              throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
          })
          .then((data: GooglePlacesResponse) => {
            // console.log('Autocomplete Suggestions:', data);
            this.suggestions = data.predictions || []; // Update suggestions list

            // Execute callback if provided
            if (callback) {
              callback(this.suggestions);
            }

            resolve(this.suggestions);
          })
          .catch((error) => {
            console.error('Error fetching suggestions:', error);
            this.suggestions = [];

            if (callback) {
              callback([]);
            }

            reject(error);
          });
      }, 300); // Wait 300ms before making the request
    });
  }

  /**
   * Get place details by place ID
   * @param placeId - Google Place ID
   * @returns Promise with place details
   */
  getPlaceDetails(placeId: string): Promise<any> {
    const url = ''; // 'http://localhost:3007'

    const lang = this.getUserLanguage();
    return fetch(`${url}/api/geo/place-details?key=${encodeURIComponent(this.key)}&placeId=${encodeURIComponent(placeId)}&lang=${lang}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        console.log('Place Details:', data);
        return data;
      })
      .catch((error) => {
        console.error('Error fetching place details:', error);
        throw error;
      });
  }

  /**
   * Clear suggestions and debounce timer
   */
  clearSuggestions(): void {
    this.suggestions = [];

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = undefined;
    }
  }

  /**
   * Format suggestion for display
   * @param prediction - Google place prediction
   * @returns Formatted string for display
   */
  formatSuggestion(prediction: GooglePlacePrediction): string {
    return prediction.description;
  }

  /**
   * Get main text from prediction (street name, business name, etc.)
   * @param prediction - Google place prediction
   * @returns Main text
   */
  getMainText(prediction: GooglePlacePrediction): string {
    return prediction.structured_formatting?.main_text || prediction.description;
  }

  /**
   * Get secondary text from prediction (city, country, etc.)
   * @param prediction - Google place prediction
   * @returns Secondary text
   */
  getSecondaryText(prediction: GooglePlacePrediction): string {
    return prediction.structured_formatting?.secondary_text || '';
  }

  /**
   * Search for existing places in the database
   * @param query - Search query string
   * @returns Promise with matching places
   */
  async searchSavedPlaces(query: string): Promise<any[]> {
    if (!query || query.length < 3) {
      return [];
    }

    try {
      const places = await remult.repo(Place).find({
        where: {
          $or: [
            { fullAddress: { $contains: query } },
            { street: { $contains: query } },
            { city: { $contains: query } },
            { placeName: { $contains: query } }
          ]
        },
        limit: 5,
        orderBy: { updatedAt: 'desc' },
        include: { country: true }
      });

      return places.map(place => ({
        description: place.fullAddress,
        place_id: place.placeId,
        structured_formatting: {
          main_text: place.placeName || place.street || place.fullAddress,
          secondary_text: [place.city, place.country].filter(Boolean).join(', ')
        },
        isFromDatabase: true,
        placeRecordId: place.id,
        savedPlace: place
      }));
    } catch (error) {
      console.error('Error searching saved places:', error);
      return [];
    }
  }

  /**
   * Combined search: first search saved places, then Google Places
   * @param query - Search query string
   * @returns Promise with combined suggestions
   */
  async getCombinedSuggestions(query: string): Promise<any[]> {
    if (!query || query.length < 3) {
      return [];
    }

    try {
      const savedPlaces = await this.searchSavedPlaces(query);
      const googlePlaces = await this.getPlacesSuggestions(query);

      const allSuggestions = [...savedPlaces, ...googlePlaces];

      const uniqueSuggestions = allSuggestions.filter((suggestion, index, self) =>
        index === self.findIndex(s => s.place_id === suggestion.place_id)
      );

      return uniqueSuggestions;
    } catch (error) {
      console.error('Error getting combined suggestions:', error);
      return [];
    }
  }

  /**
   * Reverse geocode coordinates to get address
   * @param latitude - Latitude coordinate
   * @param longitude - Longitude coordinate
   * @returns Promise with place details
   */
  async reverseGeocode(latitude: number, longitude: number): Promise<any> {
    const url = ''; // 'http://localhost:3007'
    const lang = this.getUserLanguage();

    try {
      const response = await fetch(`${url}/api/geo/reverse-geocode?key=${encodeURIComponent(this.key)}&lat=${latitude}&lng=${longitude}&lang=${lang}`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('Reverse Geocode Result:', data);
      return data;
    } catch (error) {
      console.error('Error in reverse geocoding:', error);
      throw error;
    }
  }

  /**
   * Load Google Maps JavaScript API dynamically
   * @returns Promise that resolves when Google Maps API is loaded
   */
  async loadGoogleMapsApi(): Promise<void> {
    // If already loaded, return immediately
    if (this.googleMapsLoaded && typeof google !== 'undefined' && google.maps) {
      return Promise.resolve();
    }

    // If loading is in progress, return the existing promise
    if (this.googleMapsLoadingPromise) {
      return this.googleMapsLoadingPromise;
    }

    // Start loading
    this.googleMapsLoadingPromise = new Promise(async (resolve, reject) => {
      try {
        // Get API key from server
        const response = await fetch(`/api/geo/maps-api-key?key=${encodeURIComponent(this.key)}`);

        if (!response.ok) {
          throw new Error(`Failed to get Google Maps API key: ${response.status}`);
        }

        const data = await response.json();
        const apiKey = data.apiKey;

        if (!apiKey) {
          throw new Error('Google Maps API key not returned from server');
        }

        // Check if script already exists with correct language
        const currentLang = this.mapLanguage;
        const existingScript = document.querySelector('script[src*="maps.googleapis.com"]') as HTMLScriptElement;

        if (existingScript) {
          const scriptHasCorrectLang = existingScript.src.includes(`language=${currentLang}`);

          if (scriptHasCorrectLang) {
            this.googleMapsLoaded = true;
            resolve();
            return;
          } else {
            // Language changed - remove old script and reload
            console.log(`Google Maps language changed to ${currentLang}, reloading API...`);
            existingScript.remove();
            // Clear google maps object
            if (typeof google !== 'undefined') {
              (window as any).google = undefined;
            }
            this.googleMapsLoaded = false;
          }
        }

        // Create and load the script
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&language=${this.mapLanguage}`;
        script.async = true;
        script.defer = true;

        script.onload = () => {
          console.log('Google Maps API loaded successfully');
          this.googleMapsLoaded = true;
          resolve();
        };

        script.onerror = (error) => {
          console.error('Error loading Google Maps API:', error);
          this.googleMapsLoadingPromise = null;
          reject(new Error('Failed to load Google Maps API'));
        };

        document.head.appendChild(script);
      } catch (error) {
        console.error('Error loading Google Maps API:', error);
        this.googleMapsLoadingPromise = null;
        reject(error);
      }
    });

    return this.googleMapsLoadingPromise;
  }

  /**
   * Check if Google Maps API is loaded
   */
  isGoogleMapsLoaded(): boolean {
    return this.googleMapsLoaded && typeof google !== 'undefined' && google.maps;
  }

  /**
   * Get Google Maps object (after loading)
   */
  getGoogleMaps(): any {
    if (!this.isGoogleMapsLoaded()) {
      throw new Error('Google Maps API not loaded. Call loadGoogleMapsApi() first.');
    }
    return google.maps;
  }
}