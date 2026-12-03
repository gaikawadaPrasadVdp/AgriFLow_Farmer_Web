import { z } from 'zod';
import { normalizeIndianPhone } from './utils';

const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z0-9]{2,}$/;
const HAS_LETTER_REGEX = /[A-Za-z\u0900-\u097F\u0C00-\u0C7F]/;
const DISALLOWED_NAME_CHARS_REGEX = /[0-9!@#$%^&*+=<>?/\\|~`{}[\]]/;

export function isValidIndianMobile(raw: string): boolean {
  return INDIAN_MOBILE_REGEX.test(normalizeIndianPhone(raw));
}

export function validateIndianMobileMessage(raw: string): string | null {
  const cleaned = normalizeIndianPhone(raw);
  if (!cleaned) return 'Mobile number is required';
  if (!INDIAN_MOBILE_REGEX.test(cleaned)) {
    return 'Enter a valid 10-digit mobile number (starting with 6–9).';
  }
  return null;
}

export function validateFullNameMessage(raw: string, label = 'Full name'): string | null {
  const v = (raw || '').trim();
  if (!v) return `${label} is required`;
  if (v.length < 2) return `${label} must be at least 2 characters`;
  if (v.length > 80) return `${label} must be under 80 characters`;
  if (DISALLOWED_NAME_CHARS_REGEX.test(v)) {
    return `${label} cannot contain numbers or special symbols`;
  }
  if (!HAS_LETTER_REGEX.test(v)) {
    return `Enter a valid ${label.toLowerCase()} with letters`;
  }
  return null;
}

export function validateCustomCropNameMessage(raw: string): string | null {
  const v = (raw || '').trim();
  if (!v) return 'Please enter the crop name';
  if (v.length < 2 || v.length > 60) {
    return 'Crop name must be between 2 and 60 characters';
  }
  if (!HAS_LETTER_REGEX.test(v)) {
    return 'Enter a valid crop name';
  }
  return null;
}

export function validateSowingDateMessage(raw: string): string | null {
  const v = (raw || '').trim();
  if (!v) return 'Sowing date is required';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return 'Enter valid date (YYYY-MM-DD)';
  }
  const parsed = new Date(`${v}T00:00:00`);
  if (isNaN(parsed.getTime())) {
    return 'Enter valid date (YYYY-MM-DD)';
  }
  const minDate = new Date(2000, 0, 1);
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 365);
  if (parsed < minDate || parsed > maxDate) {
    return 'Sowing date must be between year 2000 and 1 year from now';
  }
  return null;
}

export function validateFutureOrTodayDateMessage(raw: string, label = 'Date'): string | null {
  const v = (raw || '').trim();
  if (!v) return `Please select a ${label.toLowerCase()}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    return 'Enter valid date (YYYY-MM-DD)';
  }
  const parsed = new Date(`${v}T00:00:00`);
  if (isNaN(parsed.getTime())) {
    return 'Enter valid date (YYYY-MM-DD)';
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (parsed < today) {
    return `${label} cannot be in the past`;
  }
  return null;
}

export function validateOptionalLocationMessage(raw: string, label = 'Location'): string | null {
  const v = (raw || '').trim();
  if (!v) return null;
  if (v.length < 2) return `${label} is too short`;
  if (v.length > 100) return `${label} cannot exceed 100 characters`;
  return null;
}

export function validateOptionalFullAddressMessage(raw: string): string | null {
  const v = (raw || '').trim();
  if (!v) return null;
  if (v.length < 5) return 'Address is too short (minimum 5 characters)';
  if (v.length > 250) return 'Address cannot exceed 250 characters';
  return null;
}

export function validateDeliveryOriginMessage(raw: string): string | null {
  const v = (raw || '').trim();
  if (!v) return 'Delivery / pickup origin address is required';
  if (v.length < 4) return 'Address is too short (minimum 4 characters)';
  if (v.length > 200) return 'Address cannot exceed 200 characters';
  return null;
}

export function validateAgriculturalCropMessage(raw: string, label = 'Crop'): string | null {
  const v = (raw || '').trim();
  if (!v) return null;
  if (v.length < 2 || v.length > 60) {
    return `${label} must be 2 to 60 characters`;
  }
  if (!HAS_LETTER_REGEX.test(v)) {
    return `Enter a valid ${label.toLowerCase()}`;
  }
  return null;
}

export function validateUploadFile(
  file: File,
  kind: 'avatar' | 'document'
): string | null {
  if (!file) return 'Please select a file';
  const maxBytes = kind === 'avatar' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
  const maxLabel = kind === 'avatar' ? '2 MB' : '5 MB';
  const allowedExts =
    kind === 'avatar'
      ? ['.jpg', '.jpeg', '.png', '.webp']
      : ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
  const allowedMimes =
    kind === 'avatar'
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  if (file.size <= 0) {
    return 'Selected file is empty.';
  }
  if (file.size > maxBytes) {
    return `File exceeds the ${maxLabel} size limit.`;
  }

  const lowerName = (file.name || '').toLowerCase();
  const hasAllowedExt = allowedExts.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = file.type ? allowedMimes.includes(file.type.toLowerCase()) : false;

  if (!hasAllowedExt && !hasAllowedMime) {
    return kind === 'avatar'
      ? 'Unsupported image type. Please upload JPEG, PNG, or WebP.'
      : 'Unsupported file type. Please upload PDF, JPEG, PNG, or WebP.';
  }
  return null;
}

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Mobile number is required')
    .refine((val) => isValidIndianMobile(val), {
      message: 'Enter a valid 10-digit mobile number (starting with 6–9).',
    }),
  password: z
    .string()
    .refine((val) => val.trim().length > 0, 'Password is required')
    .refine((val) => val.length >= 6, 'Password must be at least 6 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be under 80 characters')
      .refine((val) => !DISALLOWED_NAME_CHARS_REGEX.test(val) && HAS_LETTER_REGEX.test(val), {
        message: 'Full name cannot contain numbers or special symbols',
      }),
    phone: z
      .string()
      .trim()
      .refine((val) => isValidIndianMobile(val), {
        message: 'Enter a valid 10-digit mobile number (starting with 6–9).',
      }),
    email: z.string().email('Invalid email address').optional().or(z.literal('')),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .refine((val) => /(?=.*[A-Za-z])(?=.*\d)/.test(val), {
        message: 'Password must include both letters and numbers',
      }),
    confirmPassword: z.string().min(8, 'Please confirm your password'),
    otp: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const cropSchema = z.object({
  crop_name: z.string().max(100).optional().or(z.literal('')),
  crop_type: z.string().min(2, 'Crop type is required').max(80),
  acres: z
    .number({ invalid_type_error: 'Acres must be a number' })
    .positive('Acres must be greater than 0')
    .max(10000, 'Acres cannot exceed 10,000'),
  sowing_date: z
    .string()
    .min(1, 'Sowing date is required')
    .refine((val) => validateSowingDateMessage(val) === null, {
      message: 'Sowing date must be between year 2000 and 1 year from now',
    }),
  harvest_date: z.string().optional().or(z.literal('')),
  status: z.enum(['Sowing', 'Growing', 'Maturity', 'Harvest']).default('Sowing'),
  notes: z.string().optional().or(z.literal('')),
  location: z
    .string()
    .max(100, 'Location cannot exceed 100 characters')
    .optional()
    .or(z.literal('')),
});

export type CropFormValues = z.infer<typeof cropSchema>;

export const seedPurchaseSchema = z.object({
  seed_id: z.string().min(1, 'Seed selection is required'),
  quantity_kg: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0 kg')
    .max(50, 'Maximum 50 kg allowed per order'),
  grade: z.enum(['A', 'B', 'C']).default('A'),
  warehouse_id: z.string().optional().or(z.literal('')),
  pickup_date: z.string().optional().or(z.literal('')),
  payment_method: z.string().default('warehouse'),
});

export type SeedPurchaseFormValues = z.infer<typeof seedPurchaseSchema>;

export const bookSlotSchema = z.object({
  warehouse_id: z.string().min(1, 'Warehouse selection is required'),
  warehouse_slot_id: z.string().optional().or(z.literal('')),
  grain_type: z.string().min(2, 'Grain type is required').max(80),
  quantity_kg: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0 kg')
    .max(10000000, 'Quantity limit exceeded'),
  booking_date: z
    .string()
    .min(1, 'Booking date is required')
    .refine((val) => validateFutureOrTodayDateMessage(val, 'Booking date') === null, {
      message: 'Booking date cannot be in the past',
    }),
  delivery_address: z
    .string()
    .trim()
    .min(4, 'Origin / dispatch point must be at least 4 characters')
    .max(200, 'Address cannot exceed 200 characters'),
  vehicle_number: z.string().max(30, 'Vehicle number is too long').optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
});

export type BookSlotFormValues = z.infer<typeof bookSlotSchema>;

export const grainOfferSchema = z.object({
  crop_type: z.string().min(2, 'Crop type is required').max(80),
  grade: z.enum(['A', 'B', 'C']).default('A'),
  quantity_kg: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0 kg')
    .max(10000000, 'Quantity limit exceeded'),
  price_per_kg: z
    .number({ invalid_type_error: 'Price must be a number' })
    .positive('Price must be greater than 0')
    .optional()
    .nullable(),
  notes: z.string().optional().or(z.literal('')),
  crop_id: z.string().optional().or(z.literal('')),
});

export type GrainOfferFormValues = z.infer<typeof grainOfferSchema>;

export const bankChangeSchema = z.object({
  account_holder_name: z
    .string()
    .min(2, 'Account holder name must be at least 2 characters')
    .max(150)
    .optional()
    .or(z.literal('')),
  bank_name: z
    .string()
    .trim()
    .min(2, 'Bank name must be at least 2 characters')
    .max(80, 'Bank name cannot exceed 80 characters')
    .refine((val) => HAS_LETTER_REGEX.test(val), {
      message: 'Enter a valid bank name',
    }),
  account_number: z
    .string()
    .trim()
    .refine((val) => !val.includes('*'), {
      message: 'Please enter your full unmasked account number',
    })
    .refine((val) => /^\d{9,18}$/.test(val.replace(/[\s-]/g, '')), {
      message: 'Account number must be 9 to 18 digits',
    }),
  ifsc_code: z
    .string()
    .trim()
    .min(4, 'IFSC code is required')
    .regex(IFSC_REGEX, 'Please enter a valid IFSC code (e.g. SBIN0001234)'),
  branch_name: z.string().max(100).optional().or(z.literal('')),
  upi_id: z
    .string()
    .trim()
    .max(80, 'UPI ID is too long')
    .refine((val) => !val || UPI_REGEX.test(val), {
      message: 'Invalid UPI ID format (e.g., name@bank)',
    })
    .optional()
    .or(z.literal('')),
});

export type BankChangeFormValues = z.infer<typeof bankChangeSchema>;

export const farmerProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be under 80 characters')
    .refine((val) => !DISALLOWED_NAME_CHARS_REGEX.test(val) && HAS_LETTER_REGEX.test(val), {
      message: 'Full name cannot contain numbers or special symbols',
    }),
  alternate_phone: z
    .string()
    .max(20)
    .refine((val) => !val || isValidIndianMobile(val), {
      message: 'Enter a valid 10-digit alternate mobile number',
    })
    .optional()
    .or(z.literal('')),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  gender: z.string().max(20).optional().or(z.literal('')),
  date_of_birth: z.string().optional().or(z.literal('')),
  aadhaar_number: z
    .string()
    .regex(/^$|^\d{12}$/, 'Aadhaar number must be exactly 12 digits')
    .optional()
    .or(z.literal('')),
  farm_name: z.string().max(100).optional().or(z.literal('')),
  address: z
    .string()
    .refine((val) => !val || (val.trim().length >= 5 && val.trim().length <= 250), {
      message: 'Address must be 5 to 250 characters',
    })
    .optional()
    .or(z.literal('')),
  village: z
    .string()
    .max(100)
    .refine((val) => !val || val.trim().length >= 2, {
      message: 'Village name is too short',
    })
    .optional()
    .or(z.literal('')),
  mandal: z
    .string()
    .max(100)
    .refine((val) => !val || val.trim().length >= 2, {
      message: 'Mandal name is too short',
    })
    .optional()
    .or(z.literal('')),
  district: z
    .string()
    .max(100)
    .refine((val) => !val || val.trim().length >= 2, {
      message: 'District name is too short',
    })
    .optional()
    .or(z.literal('')),
  state: z.string().max(100).optional().or(z.literal('')),
  pincode: z
    .string()
    .regex(/^$|^\d{6}$/, 'Pincode must be a 6-digit postal code')
    .optional()
    .or(z.literal('')),
  crop_address: z.string().optional().or(z.literal('')),
  acres_of_land: z
    .number({ invalid_type_error: 'Acres must be a number' })
    .min(0, 'Acres cannot be negative')
    .max(10000, 'Acres cannot exceed 10,000')
    .optional()
    .nullable(),
  soil_type: z.string().max(80).optional().or(z.literal('')),
  irrigation_type: z.string().max(80).optional().or(z.literal('')),
  primary_crop: z.string().max(100).optional().or(z.literal('')),
  secondary_crop: z.string().max(100).optional().or(z.literal('')),
});

export type FarmerProfileFormValues = z.infer<typeof farmerProfileSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(6, 'Current password is required'),
    new_password: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .refine((val) => /(?=.*[A-Za-z])(?=.*\d)/.test(val), {
        message: 'New password must include both letters and numbers',
      }),
    confirm_password: z.string().min(8, 'Please confirm your new password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords don't match",
    path: ['confirm_password'],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const forgotPasswordStartSchema = z.object({
  phone: z
    .string()
    .trim()
    .refine((val) => isValidIndianMobile(val), {
      message: 'Enter a valid 10-digit mobile number (starting with 6–9).',
    }),
});

export const forgotPasswordResetSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .refine((val) => isValidIndianMobile(val), {
        message: 'Enter a valid 10-digit mobile number (starting with 6–9).',
      }),
    code: z.string().min(4, 'OTP code must be at least 4 digits').max(10),
    new_password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .refine((val) => /(?=.*[A-Za-z])(?=.*\d)/.test(val), {
        message: 'Password must include both letters and numbers',
      }),
    confirm_password: z.string().min(8, 'Please confirm your password'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords don't match",
    path: ['confirm_password'],
  });
