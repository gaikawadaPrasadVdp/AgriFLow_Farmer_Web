import { z } from 'zod';

export const loginSchema = z.object({
  phone: z
    .string()
    .min(8, 'Phone number must be at least 8 digits')
    .max(20, 'Phone number is too long')
    .regex(/^[0-9+]+$/, 'Phone number must contain only numbers'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(255),
  phone: z
    .string()
    .min(8, 'Phone number must be at least 8 digits')
    .max(20, 'Phone number is too long')
    .regex(/^[0-9+]+$/, 'Phone number must contain only numbers'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(8, 'Please confirm your password'),
  otp: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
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
    .max(100000, 'Acres cannot exceed 100,000'),
  sowing_date: z.string().min(1, 'Sowing date is required'),
  harvest_date: z.string().optional().or(z.literal('')),
  status: z.enum(['Sowing', 'Growing', 'Maturity', 'Harvest']).default('Sowing'),
  notes: z.string().optional().or(z.literal('')),
  location: z.string().optional().or(z.literal('')),
});

export type CropFormValues = z.infer<typeof cropSchema>;

export const seedPurchaseSchema = z.object({
  seed_id: z.string().min(1, 'Seed selection is required'),
  quantity_kg: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .positive('Quantity must be greater than 0 kg')
    .max(100000, 'Quantity cannot exceed 100,000 kg'),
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
  booking_date: z.string().min(1, 'Booking date is required'),
  delivery_address: z.string().min(4, 'Origin / dispatch point must be at least 4 characters'),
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
  account_holder_name: z.string().min(2, 'Account holder name must be at least 2 characters').max(150).optional().or(z.literal('')),
  bank_name: z.string().min(2, 'Bank name must be at least 2 characters').max(100),
  account_number: z
    .string()
    .regex(/^\d{9,18}$/, 'Account number must be 9 to 18 digits'),
  ifsc_code: z
    .string()
    .min(4, 'IFSC code is required')
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/i, 'Please enter a valid IFSC code (e.g. SBIN0001234)'),
  branch_name: z.string().max(100).optional().or(z.literal('')),
  upi_id: z.string().max(100).optional().or(z.literal('')),
});

export type BankChangeFormValues = z.infer<typeof bankChangeSchema>;

export const farmerProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  alternate_phone: z.string().max(20).optional().or(z.literal('')),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  gender: z.string().max(20).optional().or(z.literal('')),
  date_of_birth: z.string().optional().or(z.literal('')),
  aadhaar_number: z
    .string()
    .regex(/^$|^\d{12}$/, 'Aadhaar number must be exactly 12 digits')
    .optional()
    .or(z.literal('')),
  farm_name: z.string().max(100).optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  village: z.string().max(100).optional().or(z.literal('')),
  mandal: z.string().max(100).optional().or(z.literal('')),
  district: z.string().max(100).optional().or(z.literal('')),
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
    .max(100000, 'Acres cannot exceed 100,000')
    .optional()
    .nullable(),
  soil_type: z.string().max(80).optional().or(z.literal('')),
  irrigation_type: z.string().max(80).optional().or(z.literal('')),
  primary_crop: z.string().max(100).optional().or(z.literal('')),
  secondary_crop: z.string().max(100).optional().or(z.literal('')),
});

export type FarmerProfileFormValues = z.infer<typeof farmerProfileSchema>;

export const changePasswordSchema = z.object({
  current_password: z.string().min(6, 'Current password is required'),
  new_password: z.string().min(8, 'New password must be at least 8 characters'),
  confirm_password: z.string().min(8, 'Please confirm your new password'),
}).refine((data) => data.new_password === data.confirm_password, {
  message: "Passwords don't match",
  path: ['confirm_password'],
});

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const forgotPasswordStartSchema = z.object({
  phone: z
    .string()
    .min(8, 'Phone number must be at least 8 digits')
    .max(20, 'Phone number is too long')
    .regex(/^[0-9+]+$/, 'Phone number must contain only numbers'),
});

export const forgotPasswordResetSchema = z.object({
  phone: z
    .string()
    .min(8, 'Phone number must be at least 8 digits')
    .max(20, 'Phone number is too long')
    .regex(/^[0-9+]+$/, 'Phone number must contain only numbers'),
  code: z.string().min(4, 'OTP code must be at least 4 digits').max(10),
  new_password: z.string().min(8, 'Password must be at least 8 characters'),
  confirm_password: z.string().min(8, 'Please confirm your password'),
}).refine((data) => data.new_password === data.confirm_password, {
  message: "Passwords don't match",
  path: ['confirm_password'],
});
