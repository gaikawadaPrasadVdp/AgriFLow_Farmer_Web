import { describe, expect, it } from 'vitest';
import {
  calculateAvailableAcres,
  calculateCultivatedAcres,
  calculateHarvestedAcres,
  formatAcres,
  isCropUnderCultivation,
  validateCropAcreage,
  validateTotalLandUpdate,
} from '@/lib/landValidation';
import type { CropOut } from '@/types';

const makeCrop = (overrides: Partial<CropOut>): CropOut => ({
  id: 'c-1',
  farmer_id: 'f-1',
  crop_type: 'Cotton',
  acres: 3,
  sowing_date: '2026-06-15',
  status: 'Growing',
  lifecycle_status: 'growing',
  stage_progress_percent: 50,
  created_at: '2026-06-15T00:00:00Z',
  ...overrides,
});

describe('landValidation (parity with Farmer App)', () => {
  it('excludes harvested, sold, closed, deleted, and 100%-stage crops from active cultivation', () => {
    const active = makeCrop({ id: '1', acres: 4, status: 'Growing', lifecycle_status: 'growing', stage_progress_percent: 50 });
    const harvestedLifecycle = makeCrop({ id: '2', acres: 2, status: 'Harvest', lifecycle_status: 'harvested', stage_progress_percent: 100 });
    const sold = makeCrop({ id: '3', acres: 1.5, status: 'Maturity', lifecycle_status: 'sold', stage_progress_percent: 75 });
    const deleted = makeCrop({ id: '4', acres: 2, is_deleted: true });

    expect(isCropUnderCultivation(active)).toBe(true);
    expect(isCropUnderCultivation(harvestedLifecycle)).toBe(false);
    expect(isCropUnderCultivation(sold)).toBe(false);
    expect(isCropUnderCultivation(deleted)).toBe(false);

    const crops = [active, harvestedLifecycle, sold, deleted];
    expect(calculateCultivatedAcres(crops)).toBe(4);
    expect(calculateHarvestedAcres(crops)).toBe(3.5);
    expect(calculateAvailableAcres(10, crops)).toBe(6);
    expect(formatAcres(6.50)).toBe('6.5');
    expect(formatAcres(4)).toBe('4');
  });

  it('prevents reducing total land below active cultivated acres', () => {
    const crops = [makeCrop({ id: '1', acres: 6 }), makeCrop({ id: '2', acres: 2, lifecycle_status: 'harvested', status: 'Harvest', stage_progress_percent: 100 })];

    expect(validateTotalLandUpdate('5', crops, 'en')).toMatch(/6 acres/);
    expect(validateTotalLandUpdate('6', crops, 'en')).toBeNull();
    expect(validateTotalLandUpdate('12000', crops, 'en')).toMatch(/10,000/);
  });

  it('prevents registering a crop exceeding remaining available acres', () => {
    const crops = [makeCrop({ id: '1', acres: 7 })];

    expect(validateCropAcreage('4', 10, crops, 'en')).toMatch(/3 acres available/);
    expect(validateCropAcreage('3', 10, crops, 'en')).toBeNull();
    expect(validateCropAcreage('1', 7, crops, 'en')).toMatch(/No available land remaining/);
  });
});
