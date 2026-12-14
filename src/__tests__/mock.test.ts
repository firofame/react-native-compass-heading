import { afterEach, describe, expect, it, jest } from '@jest/globals';
import CompassHeading, {
  emitError,
  emitHeading,
  isRunning,
  reset,
  setCompassAvailable,
} from '../mock';

jest.mock('../NativeCompassHeading', () => {
  throw new Error('The mock must not load the native module');
});

afterEach(() => {
  reset();
});

describe('CompassHeading mock', () => {
  it('delivers emitted headings to the active callback', async () => {
    const callback = jest.fn();
    await expect(CompassHeading.start(3, callback)).resolves.toBe(true);
    expect(isRunning()).toBe(true);

    emitHeading({ heading: 90, accuracy: 2 });
    expect(callback).toHaveBeenCalledWith({ heading: 90, accuracy: 2 });
  });

  it('delivers emitted errors to onError', async () => {
    const onError = jest.fn();
    await CompassHeading.start(0, jest.fn(), { onError });
    const error = { code: 'location_unavailable', message: 'No fix' };
    emitError(error);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('stops delivering after stop and replaces callbacks on restart', async () => {
    const first = jest.fn();
    const second = jest.fn();
    await CompassHeading.start(null, first);
    await CompassHeading.start(null, second);
    emitHeading({ heading: 1, accuracy: 1 });
    await CompassHeading.stop();
    emitHeading({ heading: 2, accuracy: 1 });

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(isRunning()).toBe(false);
  });

  it('simulates missing hardware', async () => {
    setCompassAvailable(false);
    await expect(CompassHeading.hasCompass()).resolves.toBe(false);
    await expect(CompassHeading.start(3, jest.fn())).rejects.toMatchObject({
      code: 'not_available',
    });
    expect(isRunning()).toBe(false);

    reset();
    await expect(CompassHeading.hasCompass()).resolves.toBe(true);
  });

  it.each([-1, NaN, Infinity])('rejects invalid rate %s', async (rate) => {
    await expect(CompassHeading.start(rate, jest.fn())).rejects.toThrow(
      RangeError
    );
  });

  it('rejects a missing callback', async () => {
    // @ts-expect-error Verify the runtime guard for JavaScript callers.
    await expect(CompassHeading.start(3)).rejects.toThrow(TypeError);
  });

  it('clears the previous callback when a restart fails', async () => {
    const first = jest.fn();
    await CompassHeading.start(0, first);
    setCompassAvailable(false);
    await expect(CompassHeading.start(0, jest.fn())).rejects.toMatchObject({
      code: 'not_available',
    });
    emitHeading({ heading: 1, accuracy: 1 });
    expect(first).not.toHaveBeenCalled();
    expect(isRunning()).toBe(false);
  });

  it.each([{ useTrueNorth: 'yes' }, { onError: 1 }, null])(
    'rejects invalid options %p',
    async (options) => {
      await expect(
        // @ts-expect-error Verify the runtime guard for JavaScript callers.
        CompassHeading.start(0, jest.fn(), options)
      ).rejects.toThrow(TypeError);
      expect(isRunning()).toBe(false);
    }
  );

  it('ignores emits while stopped', () => {
    expect(() => {
      emitHeading({ heading: 1, accuracy: 1 });
      emitError({ code: 'x', message: 'y' });
    }).not.toThrow();
  });
});
