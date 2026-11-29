import { Injectable } from '@angular/core'
import { remult } from 'remult'
import {
  UserSettings,
  UserSettingsController,
  UserSettingsKey
} from '../../shared/controllers/user-settings.controller'
import { User } from '../../shared/entity/user'

/**
 * Client entry point for user.settings (item 33). Every screen saves its own
 * preference through here, never by loading and saving the User row itself -
 * see UserSettingsController for why.
 *
 * After each save the returned settings are cached on remult.user, for the
 * screens that read their preference from there (sidebar mode, map, route
 * planner).
 */
@Injectable({ providedIn: 'root' })
export class UserSettingsService {

  /**
   * Load all settings fresh from the DB onto remult.user. remult.user comes
   * from the session and carries no settings, so after a page refresh every
   * screen that reads remult.user.settings got nothing (route planner reopened
   * at the default position, sidebar mode reset). Called once after the user
   * is known - app start (initApp) and sign-in.
   */
  async load(): Promise<UserSettings> {
    if (!remult.user?.id) return {} as UserSettings
    const user = await remult.repo(User).findId(remult.user.id, { useCache: false })
    return this.cache((user?.settings || {}) as UserSettings)
  }

  /** Read one key fresh from the DB (also refreshes the remult.user cache). */
  async get<K extends UserSettingsKey>(key: K): Promise<UserSettings[K] | undefined> {
    return (await this.load())[key]
  }

  /** Replace one key. null removes it. */
  async set<K extends UserSettingsKey>(key: K, value: UserSettings[K] | null): Promise<UserSettings> {
    return this.cache(await UserSettingsController.set(key, value))
  }

  /** Shallow-merge into one object key. A null field removes that field. */
  async merge<K extends UserSettingsKey>(key: K, partial: Partial<UserSettings[K]> | Record<string, unknown>): Promise<UserSettings> {
    return this.cache(await UserSettingsController.merge(key, partial as Partial<UserSettings[K]>))
  }

  private cache(settings: UserSettings): UserSettings {
    if (remult.user) (remult.user as any).settings = settings
    return settings
  }
}
