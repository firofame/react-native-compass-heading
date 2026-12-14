/* eslint-disable no-void -- values are only referenced for type checks */
// Compiled against the built declarations in lib/ (run `yarn prepare` first)
// via the package's "exports" map, as an app would see them.
import CompassHeading, {
  type CompassHeadingModule,
  type HeadingCallback,
  type HeadingData,
  type HeadingError,
  type HeadingErrorCode,
  type StartOptions,
} from 'react-native-compass-heading';
import CompassHeadingMock, {
  emitError,
  emitHeading,
  isRunning,
  reset,
  setCompassAvailable,
} from 'react-native-compass-heading/mock';

const module: CompassHeadingModule = CompassHeading;
const mock: CompassHeadingModule = CompassHeadingMock;

const onHeading: HeadingCallback = ({ heading, accuracy }: HeadingData) => {
  const sum: number = heading + accuracy;
  void sum;
};
const options: StartOptions = {
  useTrueNorth: true,
  onError: ({ code, message }: HeadingError) => {
    const known: HeadingErrorCode = code;
    const text: string = message;
    void known;
    void text;
  },
};

export async function usage(): Promise<void> {
  const started: boolean = await module.start(3, onHeading, options);
  await module.start(null, onHeading);
  const available: boolean = await module.hasCompass();
  const stopped: void = await module.stop();
  void started;
  void available;
  void stopped;

  // @ts-expect-error The update rate is required (use 0 or null for unfiltered).
  await module.start(onHeading);
  // @ts-expect-error The rate is in degrees, not a string.
  await module.start('3', onHeading);
  // @ts-expect-error useTrueNorth must be a boolean.
  await module.start(3, onHeading, { useTrueNorth: 'yes' });
  // @ts-expect-error Unknown options are rejected.
  await module.start(3, onHeading, { interval: 100 });
  // @ts-expect-error Callbacks receive HeadingData, not a number.
  await module.start(3, (heading: string) => heading);

  setCompassAvailable(false);
  emitHeading({ heading: 1, accuracy: 1 });
  emitError({ code: 'location_unavailable', message: 'x' });
  const running: boolean = isRunning();
  void running;
  reset();
  await mock.stop();
  // @ts-expect-error emitHeading needs both fields.
  emitHeading({ heading: 1 });
}
