export function getCropAssetPath(nameOrType?: string | null, preferSeedImage = false): string {
  const t = (nameOrType || '').toLowerCase();
  if (t.includes('cotton') || t.includes('kapas') || t.includes('kapus')) {
    return preferSeedImage ? '/images/cotton-seeds.png' : '/images/cotton.png';
  }
  if (t.includes('paddy') || t.includes('rice') || t.includes('samba') || t.includes('dhan')) {
    return '/images/paddy-seeds.jpg';
  }
  if (t.includes('sweet corn') || (t.includes('corn') && !t.includes('maize'))) {
    return '/images/sweet-corn-seeds.jpg';
  }
  if (t.includes('maize') || t.includes('makka')) {
    return '/images/maize.png';
  }
  if (t.includes('groundnut') || t.includes('peanut')) {
    return '/images/groundnut.png';
  }
  if (t.includes('wheat') || t.includes('gehun')) {
    return '/images/wheat-seeds.jpg';
  }
  if (t.includes('soybean') || t.includes('soya') || t.includes('pulses') || t.includes('gram') || t.includes('dal')) {
    return '/images/soybean-seeds.png';
  }
  if (t.includes('bajra') || t.includes('millet')) {
    return '/images/bajra.png';
  }
  if (t.includes('barley')) {
    return '/images/barley-seeds.jpg';
  }
  if (t.includes('sugarcane') || t.includes('cane')) {
    return '/images/sugarcane.jpg';
  }
  return preferSeedImage ? '/images/paddy-seeds.jpg' : '/images/cotton.png';
}

export function formatQuintals(kg?: number | string | null): string {
  const val = Number(kg || 0);
  if (!Number.isFinite(val)) return '0 Qtl';
  const qtl = val / 100;
  return `${qtl >= 10 ? Math.round(qtl) : qtl.toFixed(1)} Qtl`;
}
