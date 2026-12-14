/**
 * The fourth number of the version shown in the app ("1.0.0.1"). `npm run publish:update` raises it by one before it
 * publishes an over-the-air update. The first three numbers come from app.json and must NOT change for an update:
 * phones only take updates made for the version they were installed with.
 */
export const UPDATE_NUMBER = 16;

/**
 * The installed app version followed by the update number, counted like an odometer: each number after the first goes
 * from 0 to 9 and then carries to the one before it. So update 9 is "1.0.0.9", update 10 is "1.0.1.0" and update 15 is
 * "1.0.1.5". UPDATE_NUMBER itself keeps counting 1, 2, 3 ... 10, 11.
 */
export function versionText(base: string, updateNumber: number = UPDATE_NUMBER): string {
  const [major = 0, minor = 0, patch = 0] = base.split('.').map(Number);
  const total = minor * 100 + patch * 10 + updateNumber;
  return `${major + Math.floor(total / 1000)}.${Math.floor(total / 100) % 10}.${Math.floor(total / 10) % 10}.${total % 10}`;
}
