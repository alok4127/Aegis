import { homedir } from 'node:os'
import { join } from 'node:path'

// Keep large, disposable toolchains out of the synced Desktop.
export const cache = process.env.AEGIS_BUILD_CACHE || join(homedir(), 'AppData', 'Local', 'Aegis', 'build-cache')
export const androidCache = join(cache, 'android') + '/'
export const testChrome = process.env.AEGIS_TEST_CHROME || join(cache, 'chrome-win64', 'chrome.exe')
