import type { CropOut } from '@/types';
import type { LocaleCode } from '@/locales';

export const APP_STANDARD_CROPS = [
  'Cotton',
  'Rice',
  'Paddy',
  'Maize',
  'Groundnut',
  'Wheat',
  'Pulses',
  'Sugarcane',
  'Chilli',
  'Turmeric',
  'Other',
] as const;

/**
 * Matches SriSivaSaiSeeds-FarmerApp LandValidation.isCropUnderCultivation:
 * active crops not marked harvested/sold/completed/closed/failed/cancelled
 * and progress < 100%.
 */
export function isCropUnderCultivation(crop: CropOut): boolean {
  if (crop.is_deleted) return false;
  const lifecycle = (crop.lifecycle_status || '').trim().toLowerCase();
  if (
    lifecycle === 'harvested' ||
    lifecycle === 'sold' ||
    lifecycle === 'completed' ||
    lifecycle === 'closed' ||
    lifecycle === 'failed' ||
    lifecycle === 'cancelled'
  ) {
    return false;
  }

  const stage = (crop.status || '').trim().toLowerCase();
  if (stage === 'harvest' || stage === 'harvested') {
    return false;
  }

  const progress = Number(crop.stage_progress_percent ?? 0);
  return progress < 100;
}

export function calculateCultivatedAcres(crops: CropOut[]): number {
  return crops.reduce((sum, crop) => {
    if (!isCropUnderCultivation(crop)) return sum;
    return sum + (Number(crop.acres) || 0);
  }, 0);
}

export function calculateHarvestedAcres(crops: CropOut[]): number {
  return crops.reduce((sum, crop) => {
    if (crop.is_deleted || isCropUnderCultivation(crop)) return sum;
    return sum + (Number(crop.acres) || 0);
  }, 0);
}

export function calculateAvailableAcres(totalLand: number, crops: CropOut[]): number {
  const safeTotal = Number.isFinite(totalLand) ? totalLand : 0;
  const cultivated = calculateCultivatedAcres(crops);
  const avail = safeTotal - cultivated;
  if (avail <= 0) return 0;
  return Number(avail.toFixed(2));
}

export function formatAcres(acres: number): string {
  if (!Number.isFinite(acres)) return '0';
  return Number(acres.toFixed(2)).toString();
}

export function validateTotalLandUpdate(
  rawValue: string | number,
  existingCrops: CropOut[],
  locale: LocaleCode = 'en'
): string | null {
  const str = String(rawValue ?? '').trim();
  if (!str) {
    if (locale === 'te') return 'మొత్తం భూమి విస్తీర్ణం నమోదు చేయండి';
    if (locale === 'hi') return 'कृपया कुल भूमि का क्षेत्रफल दर्ज करें';
    return 'Please enter total land size';
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    if (locale === 'te') return 'భూమి విస్తీర్ణం 0 ఎకరాల కంటే ఎక్కువ ఉండాలి';
    if (locale === 'hi') return 'कुल भूमि 0 एकड़ से अधिक होनी चाहिए';
    return 'Land size must be greater than 0 acres';
  }

  if (parsed > 10000) {
    if (locale === 'te') return 'విలువ 10,000 ఎకరాలకు మించకూడదు';
    if (locale === 'hi') return 'मान 10,000 एकड़ से अधिक नहीं हो सकता';
    return 'Land size cannot exceed 10,000 acres';
  }

  const cultivated = calculateCultivatedAcres(existingCrops);
  if (parsed < cultivated - 0.001) {
    const cStr = formatAcres(cultivated);
    if (locale === 'te') {
      return `ప్రస్తుత సాగు భూమి (${cStr} ఎకరాలు) కంటే తగ్గించలేరు`;
    }
    if (locale === 'hi') {
      return `कुल भूमि सक्रिय खेती (${cStr} एकड़) से कम नहीं हो सकती`;
    }
    return `Cannot reduce total land below currently cultivated crops (${cStr} acres)`;
  }

  return null;
}

export function validateCropAcreage(
  rawValue: string | number,
  totalLand: number,
  existingCrops: CropOut[],
  locale: LocaleCode = 'en'
): string | null {
  const str = String(rawValue ?? '').trim();
  if (!str) {
    if (locale === 'te') return 'ఎకరాల సంఖ్య నమోదు చేయండి';
    if (locale === 'hi') return 'कृपया एकड़ दर्ज करें';
    return 'Please enter acreage';
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    if (locale === 'te') return 'సరైన ఎకరాల సంఖ్యను (> 0) నమోదు చేయండి';
    if (locale === 'hi') return 'मान्य एकड़ संख्या (> 0) दर्ज करें';
    return 'Please enter a valid number of acres (> 0)';
  }

  if (parsed > 10000) {
    if (locale === 'te') return 'విలువ 10,000 ఎకరాలకు మించకూడదు';
    if (locale === 'hi') return 'मान 10,000 एकड़ से अधिक नहीं हो सकता';
    return 'Acres cannot exceed 10,000';
  }

  if (totalLand > 0) {
    const available = calculateAvailableAcres(totalLand, existingCrops);
    if (available <= 0) {
      if (locale === 'te') {
        return 'ఖాళీ భూమి అందుబాటులో లేదు. కొత్త పంటలు జోడించడానికి భూమి విస్తీర్ణం పెంచండి.';
      }
      if (locale === 'hi') {
        return 'कोई भूमि उपलब्ध नहीं है। कृपया अधिक फसल जोड़ने के लिए भूमि आकार बढ़ाएं।';
      }
      return 'No available land remaining. Please update total land size to add more crops.';
    }

    if (parsed > available + 0.001) {
      const aStr = formatAcres(available);
      if (locale === 'te') {
        return `అందుబాటులో ఉన్న ${aStr} ఎకరాల కంటే ఎక్కువ నమోదు చేయబడింది`;
      }
      if (locale === 'hi') {
        return `बची हुई उपलब्ध भूमि (${aStr} एकड़) से अधिक है`;
      }
      return `Exceeds remaining available land (${aStr} acres available)`;
    }
  }

  return null;
}
