/**
 * Test double for apps that use this library under Jest (or any environment
 * without the native Turbo Module). It never touches native code.
 *
 * ```js
 * jest.mock('react-native-compass-heading', () =>
 *   require('react-native-compass-heading/mock')
 * );
 * ```
 */
import type {
  CompassHeadingModule,
  HeadingCallback,
  HeadingData,
  HeadingError,
  HeadingErrorCallback,
  StartOptions,
} from './index';

let headingCallback: HeadingCallback | undefined;
let errorCallback: HeadingErrorCallback | undefined;
let compassAvailable = true;

const CompassHeadingMock: CompassHeadingModule = {
  async start(
    degreeUpdateRate: number | null,
    callback: HeadingCallback,
    options: StartOptions = {}
  ): Promise<boolean> {
    const rate = degreeUpdateRate ?? 0;
    if (!Number.isFinite(rate) || rate < 0) {
      throw new RangeError(
        'degreeUpdateRate must be a finite, non-negative number'
      );
    }
    if (typeof callback !== 'function') {
      throw new TypeError('callback must be a function');
    }
    if (!compassAvailable) {
      throw Object.assign(new Error('Compass is not available'), {
        code: 'not_available',
      });
    }
    headingCallback = callback;
    errorCallback = options.onError;
    return true;
  },
  async stop(): Promise<void> {
    headingCallback = undefined;
    errorCallback = undefined;
  },
  async hasCompass(): Promise<boolean> {
    return compassAvailable;
  },
};

/** Delivers a reading to the active `start()` callback, if any. */
export function emitHeading(data: HeadingData): void {
  headingCallback?.(data);
}

/** Delivers a runtime error to the active `onError` callback, if any. */
export function emitError(error: HeadingError): void {
  errorCallback?.(error);
}

/** Controls what `hasCompass()` resolves to and whether `start()` succeeds. */
export function setCompassAvailable(available: boolean): void {
  compassAvailable = available;
}

/** Whether a `start()` subscription is active. */
export function isRunning(): boolean {
  return headingCallback !== undefined;
}

/** Restores the initial state; call between tests. */
export function reset(): void {
  headingCallback = undefined;
  errorCallback = undefined;
  compassAvailable = true;
}

export type {
  CompassHeadingModule,
  HeadingCallback,
  HeadingData,
  HeadingError,
  HeadingErrorCallback,
  StartOptions,
} from './index';

export default CompassHeadingMock;
