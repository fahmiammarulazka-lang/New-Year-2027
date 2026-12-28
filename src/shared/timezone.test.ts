import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimezoneInfo, resolveTimezoneFromCoordinates } from './timezone.ts';

test('resolveTimezoneFromCoordinates maps Indonesia regions accurately to WIB, WITA, and WIT', () => {
  // Jakarta -> WIB
  const jakarta = resolveTimezoneFromCoordinates(-6.2088, 106.8456);
  assert.equal(jakarta.shortLabel, 'WIB');
  assert.equal(jakarta.timeZone, 'Asia/Jakarta');
  assert.equal(jakarta.offsetOption, '+07:00');

  // Semarang -> WIB
  const semarang = resolveTimezoneFromCoordinates(-6.9667, 110.4167);
  assert.equal(semarang.shortLabel, 'WIB');

  // Denpasar (Bali) -> WITA
  const bali = resolveTimezoneFromCoordinates(-8.6705, 115.2126);
  assert.equal(bali.shortLabel, 'WITA');
  assert.equal(bali.timeZone, 'Asia/Makassar');
  assert.equal(bali.offsetOption, '+08:00');

  // Makassar -> WITA
  const makassar = resolveTimezoneFromCoordinates(-5.1477, 119.4327);
  assert.equal(makassar.shortLabel, 'WITA');

  // Manado -> WITA
  const manado = resolveTimezoneFromCoordinates(1.4748, 124.8421);
  assert.equal(manado.shortLabel, 'WITA');

  // Jayapura -> WIT
  const jayapura = resolveTimezoneFromCoordinates(-2.5916, 140.669);
  assert.equal(jayapura.shortLabel, 'WIT');
  assert.equal(jayapura.timeZone, 'Asia/Jayapura');
  assert.equal(jayapura.offsetOption, '+09:00');

  // Ambon -> WIT
  const ambon = resolveTimezoneFromCoordinates(-3.6954, 128.1814);
  assert.equal(ambon.shortLabel, 'WIT');
});

test('resolveTimezoneFromCoordinates handles international coordinates cleanly', () => {
  const tokyoFallback = resolveTimezoneFromCoordinates(35.6762, 139.6503, 'Asia/Tokyo');
  assert.equal(tokyoFallback.timeZone, 'Asia/Tokyo');
  assert.equal(tokyoFallback.source, 'geolocation');

  const utc = resolveTimezoneFromCoordinates(51.5074, -0.1278);
  assert.equal(utc.shortLabel, 'UTC');
});

test('buildTimezoneInfo maps known IANA names cleanly', () => {
  assert.equal(buildTimezoneInfo('Asia/Jakarta', 'system').shortLabel, 'WIB');
  assert.equal(buildTimezoneInfo('Asia/Makassar', 'system').shortLabel, 'WITA');
  assert.equal(buildTimezoneInfo('Asia/Jayapura', 'system').shortLabel, 'WIT');
});
