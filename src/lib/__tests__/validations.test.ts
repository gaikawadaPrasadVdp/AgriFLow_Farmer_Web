import { describe, expect, it } from 'vitest';
import {
  bankChangeSchema,
  bookSlotSchema,
  changePasswordSchema,
  cropSchema,
  farmerProfileSchema,
  grainOfferSchema,
  seedPurchaseSchema,
  validateFullNameMessage,
  validateFutureOrTodayDateMessage,
  validateIndianMobileMessage,
  validateSowingDateMessage,
  validateUploadFile,
} from '@/lib/validations';

describe('Zod form schemas', () => {
  it('validates bank change schema and IFSC format', () => {
    const ok = bankChangeSchema.safeParse({
      account_holder_name: 'Ramesh Rao',
      bank_name: 'State Bank of India',
      account_number: '12345678901',
      ifsc_code: 'SBIN0001234',
      branch_name: 'Kurnool Main',
      upi_id: 'ramesh@sbi',
    });
    expect(ok.success).toBe(true);

    const badIfsc = bankChangeSchema.safeParse({
      bank_name: 'SBI',
      account_number: '12345678901',
      ifsc_code: 'INVALID',
    });
    expect(badIfsc.success).toBe(false);
  });

  it('validates farmer profile Aadhaar (12 digits) & Pincode (6 digits)', () => {
    const ok = farmerProfileSchema.safeParse({
      name: 'Suresh Reddy',
      aadhaar_number: '123456789012',
      pincode: '518004',
      acres_of_land: 6.5,
    });
    expect(ok.success).toBe(true);

    const badAadhaar = farmerProfileSchema.safeParse({
      name: 'Suresh Reddy',
      aadhaar_number: '12345',
    });
    expect(badAadhaar.success).toBe(false);

    const badPin = farmerProfileSchema.safeParse({
      name: 'Suresh Reddy',
      pincode: '5180',
    });
    expect(badPin.success).toBe(false);
  });

  it('validates crop, seed purchase, warehouse booking & grain offer schemas', () => {
    expect(
      cropSchema.safeParse({
        crop_type: 'Cotton',
        acres: 4.5,
        sowing_date: '2026-06-15',
        status: 'Growing',
      }).success
    ).toBe(true);

    expect(
      seedPurchaseSchema.safeParse({
        seed_id: 'seed-1',
        quantity_kg: 50,
        grade: 'A',
      }).success
    ).toBe(true);

    const futureDate = new Date(Date.now() + 86400000 * 14).toISOString().split('T')[0];

    expect(
      bookSlotSchema.safeParse({
        warehouse_id: 'wh-1',
        grain_type: 'Paddy',
        quantity_kg: 1200,
        booking_date: futureDate,
        delivery_address: 'Gudur Village Road',
        vehicle_number: 'AP21AB1234',
      }).success
    ).toBe(true);

    expect(
      grainOfferSchema.safeParse({
        crop_type: 'Paddy',
        grade: 'A',
        quantity_kg: 500,
        price_per_kg: 26.5,
      }).success
    ).toBe(true);
  });

  it('rejects mismatched password confirmation', () => {
    const mismatch = changePasswordSchema.safeParse({
      current_password: 'Password123',
      new_password: 'NewPassword123',
      confirm_password: 'DifferentPassword123',
    });
    expect(mismatch.success).toBe(false);
  });

  it('enforces Farmer App mobile [6-9], seed 50kg cap, and bank no-mask rules', () => {
    const maskedBank = bankChangeSchema.safeParse({
      bank_name: 'SBI',
      account_number: '****1234',
      ifsc_code: 'SBIN0001234',
    });
    expect(maskedBank.success).toBe(false);

    const overMaxSeed = seedPurchaseSchema.safeParse({
      seed_id: 'seed-1',
      quantity_kg: 55,
      grade: 'A',
    });
    expect(overMaxSeed.success).toBe(false);

    expect(validateIndianMobileMessage('5123456789')).toMatch(/starting with 6–9/);
    expect(validateIndianMobileMessage('+91 98765-43210')).toBeNull();
    expect(validateFullNameMessage('Ramesh123')).toMatch(/numbers or special symbols/);
    expect(validateSowingDateMessage('1995-01-01')).toMatch(/year 2000/);
    expect(validateFutureOrTodayDateMessage('2020-01-01', 'Pickup date')).toMatch(/past/);

    const oversizedAvatar = new File([new Uint8Array(3 * 1024 * 1024)], 'avatar.png', { type: 'image/png' });
    expect(validateUploadFile(oversizedAvatar, 'avatar')).toMatch(/2 MB/);
    const invalidTxt = new File(['bad'], 'notes.txt', { type: 'text/plain' });
    expect(validateUploadFile(invalidTxt, 'document')).toMatch(/Unsupported file type/);
  });
});
