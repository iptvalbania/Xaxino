import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatEur(amount: number): string {
  return new Intl.NumberFormat('en-EU', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(num: number, decimals = 2): string {
  return num.toFixed(decimals);
}

export function generateClientSeed(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getMultiplierColor(multiplier: number): string {
  if (multiplier >= 10) return 'text-casino-gold';
  if (multiplier >= 5) return 'text-casino-purple';
  if (multiplier >= 2) return 'text-casino-green';
  return 'text-white';
}

export function getCrashColor(multiplier: number): string {
  if (multiplier >= 10) return '#f5c518';
  if (multiplier >= 5) return '#a855f7';
  if (multiplier >= 2) return '#00d4aa';
  return '#6c47ff';
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
