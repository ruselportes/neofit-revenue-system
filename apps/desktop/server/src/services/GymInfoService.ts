import { ValidationError } from '@neofit/core';
import type { GymInfo, ICloudGymInfo } from '../cloud/ports';
import { Body, contactProblem } from '../util/validate';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Checks the gym information the administrator typed. The hours are seven days, Sunday first; a day is either closed or
 * has an opening time before its closing time. The Facebook link must be an https address, because the members' phones
 * open it.
 */
export function parseGymInfo(raw: unknown): Omit<GymInfo, 'updatedAt'> {
  const body = new Body(raw);
  const list = body.array('hours');
  if (list.length !== 0 && list.length !== 7) throw new ValidationError('Give the hours for all seven days.');
  const hours = list.map((item, day) => {
    if (item === null || typeof item !== 'object') throw new ValidationError(`${DAY_NAMES[day]}: invalid hours.`);
    const h = item as Record<string, unknown>;
    if (h.closed === true) return { day, closed: true, open: null, close: null };
    const open = String(h.open ?? '');
    const close = String(h.close ?? '');
    if (!TIME.test(open) || !TIME.test(close)) throw new ValidationError(`${DAY_NAMES[day]}: enter the opening and closing times.`);
    if (close <= open) throw new ValidationError(`${DAY_NAMES[day]}: the closing time must be after the opening time.`);
    return { day, closed: false, open, close };
  });

  const phone = body.optionalString('phone', 20) ?? '';
  if (phone) {
    const problem = contactProblem(phone);
    if (problem) throw new ValidationError(problem);
  }
  const facebookUrl = body.optionalString('facebookUrl', 255) ?? '';
  if (facebookUrl && !/^https:\/\/[^\s]+$/i.test(facebookUrl)) throw new ValidationError('The Facebook link must start with https://');

  return {
    hours,
    address: body.optionalString('address', 150) ?? '',
    phone,
    email: body.optionalEmail('email') ?? '',
    facebookUrl,
    note: body.optionalString('note', 200) ?? '',
  };
}

/** The gym's opening hours and contact details, kept in the cloud for the member screens. */
export class GymInfoService {
  constructor(private readonly cloud: ICloudGymInfo) {}

  get(): Promise<GymInfo> {
    return this.cloud.get();
  }

  save(raw: unknown): Promise<GymInfo> {
    return this.cloud.save(parseGymInfo(raw));
  }
}
