import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MUSIC_CONFIG,
  DEFAULT_SITE_CONTENT,
  DEFAULT_TARGET_MS,
  FINALE_DURATION_MS,
  WISH_SPOTLIGHT_INTERVAL_MS,
  applyYearToSiteContent,
  buildNewYearTargetMs,
  calculateOrbIntensity,
  determinePhase,
  getCountdownMilestone,
  getCountdownParts,
  getSpotlightWishRotation,
  parseCustomDateTimeToMs,
  parseSeparateDateTimeFields,
  replaceYearInText,
  sortWishesFeaturedFirst,
  timestampToInputParts,
  timestampToSeparateFields,
  upsertWishIdempotent,
  validateCelebrationYear,
  validateMusicConfig,
  validateSiteContent,
  validateWishInput,
} from './countdown';

test('getCountdownParts breaks remaining time accurately into H/J/M/D', () => {
  const target = Date.parse('2027-01-01T00:00:00Z');
  const now = target - (2 * 86_400_000 + 3 * 3_600_000 + 14 * 60_000 + 5_000);
  const parts = getCountdownParts(target, now);

  assert.equal(parts.isComplete, false);
  assert.equal(parts.days, 2);
  assert.equal(parts.hours, 3);
  assert.equal(parts.minutes, 14);
  assert.equal(parts.seconds, 5);
});

test('getCountdownParts clamps to zero when target has passed', () => {
  const target = DEFAULT_TARGET_MS;
  const parts = getCountdownParts(target, target + 1000);

  assert.equal(parts.isComplete, true);
  assert.equal(parts.days, 0);
  assert.equal(parts.hours, 0);
  assert.equal(parts.minutes, 0);
  assert.equal(parts.seconds, 0);
});

test('calculateOrbIntensity grows monotonically as countdown approaches zero', () => {
  const far = calculateOrbIntensity(10 * 86_400_000);
  const oneHour = calculateOrbIntensity(3_600_000);
  const oneMinute = calculateOrbIntensity(60_000);
  const tenSeconds = calculateOrbIntensity(10_000);
  const twoSeconds = calculateOrbIntensity(2_000);
  const zero = calculateOrbIntensity(0);

  assert.ok(far < oneHour);
  assert.ok(oneHour < oneMinute);
  assert.ok(oneMinute < tenSeconds);
  assert.ok(tenSeconds < twoSeconds);
  assert.ok(twoSeconds < zero);
  assert.equal(zero, 1);
});

test('determinePhase transitions from countdown -> finale -> celebration cleanly', () => {
  const target = 1_000_000;
  assert.equal(determinePhase(target - 1, target, null, FINALE_DURATION_MS), 'countdown');
  assert.equal(determinePhase(target, target, null, FINALE_DURATION_MS), 'finale');
  assert.equal(
    determinePhase(target + FINALE_DURATION_MS - 10, target, null, FINALE_DURATION_MS),
    'finale'
  );
  assert.equal(
    determinePhase(target + FINALE_DURATION_MS, target, null, FINALE_DURATION_MS),
    'celebration'
  );
});

test('determinePhase honors manual accelerated finale start time', () => {
  const futureTarget = 9_999_999_999;
  const manualStart = 500_000;
  assert.equal(determinePhase(500_000, futureTarget, manualStart, 10_000), 'finale');
  assert.equal(determinePhase(510_001, futureTarget, manualStart, 10_000), 'celebration');
});

test('validateWishInput enforces name and message lengths and trims whitespace', () => {
  assert.equal(validateWishInput('', 'Jakarta', 'Selamat!').ok, false);
  assert.equal(validateWishInput('A', 'Jakarta', 'Selamat!').ok, false);
  assert.equal(validateWishInput('Budi', 'Jakarta', 'Hi').ok, false);

  const valid = validateWishInput('  Raka   Pratama ', '  Bandung  ', '  Semoga 2027 penuh berkah!  ');
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.sanitized, {
    name: 'Raka Pratama',
    location: 'Bandung',
    message: 'Semoga 2027 penuh berkah!',
  });
});

test('upsertWishIdempotent updates existing ID cleanly and sortWishesFeaturedFirst pins featured wishes', () => {
  const existing = [
    { id: 'w1', name: 'Sari', message: 'Sehat selalu!', createdAtMs: 100 },
  ];
  const updated = upsertWishIdempotent(existing, {
    id: 'w1',
    name: 'Sari',
    message: 'Sehat dan bahagia!',
    createdAtMs: 100,
    featured: true,
  });
  assert.equal(updated.length, 1);
  assert.equal(updated[0].message, 'Sehat dan bahagia!');

  const next = upsertWishIdempotent(updated, {
    id: 'w2',
    name: 'Adi',
    message: 'Sukses bersama!',
    createdAtMs: 200,
  });
  const sorted = sortWishesFeaturedFirst(next);
  assert.equal(sorted[0].id, 'w1');
  assert.equal(sorted[1].id, 'w2');
});

test('validateSiteContent enforces title length and falls back empty subtitles safely', () => {
  assert.equal(validateSiteContent({ heroTitle: 'A', celebrationTitle: 'B', footerTitle: 'C' }).ok, false);
  const okRes = validateSiteContent({
    ...DEFAULT_SITE_CONTENT,
    celebrationTitle: '  SELAMAT TAHUN BARU 2027!  ',
    heroSubtitle: '',
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.content?.celebrationTitle, 'SELAMAT TAHUN BARU 2027!');
  assert.equal(okRes.content?.heroSubtitle, DEFAULT_SITE_CONTENT.heroSubtitle);
});

test('parseCustomDateTimeToMs and timestampToInputParts roundtrip WIB accurately', () => {
  const ms = parseCustomDateTimeToMs('2027-01-01', '00:00:00', '+07:00');
  assert.equal(ms, Date.parse('2027-01-01T00:00:00+07:00'));

  const parts = timestampToInputParts(ms!, '+07:00');
  assert.equal(parts.date, '2027-01-01');
  assert.equal(parts.time, '00:00:00');
  assert.equal(parseCustomDateTimeToMs('invalid', '00:00:00', '+07:00'), null);
});

test('parseSeparateDateTimeFields validates ranges and calendar dates and roundtrips accurately', () => {
  const res = parseSeparateDateTimeFields(
    { day: '1', month: '1', year: '2027', hour: '0', minute: '0', second: '0' },
    '+07:00'
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.timestampMs, Date.parse('2027-01-01T00:00:00+07:00'));
    const roundtrip = timestampToSeparateFields(res.timestampMs, '+07:00');
    assert.deepEqual(roundtrip, {
      day: '01',
      month: '01',
      year: '2027',
      hour: '00',
      minute: '00',
      second: '00',
    });
  }

  assert.equal(
    parseSeparateDateTimeFields(
      { day: '30', month: '2', year: '2027', hour: '0', minute: '0', second: '0' },
      '+07:00'
    ).ok,
    false
  );
  assert.equal(
    parseSeparateDateTimeFields(
      { day: '1', month: '1', year: '2027', hour: '25', minute: '0', second: '0' },
      '+07:00'
    ).ok,
    false
  );
});

test('validateMusicConfig validates enabled flag and keeps trackId safe', () => {
  assert.equal(validateMusicConfig(null).ok, false);
  assert.equal(validateMusicConfig({ enabled: 'yes' }).ok, false);

  const disabled = validateMusicConfig({ enabled: false, trackId: 'cosmic_anthem' });
  assert.equal(disabled.ok, true);
  assert.deepEqual(disabled.config, { enabled: false, trackId: 'cosmic_anthem' });

  const fallbackTrack = validateMusicConfig({ enabled: true, trackId: 'unknown_track' });
  assert.equal(fallbackTrack.ok, true);
  assert.deepEqual(fallbackTrack.config, DEFAULT_MUSIC_CONFIG);
});

test('getSpotlightWishRotation cycles through all wishes every 30 seconds and loops', () => {
  assert.equal(getSpotlightWishRotation(0, 1000, 5000), null);

  const start = 100_000;
  const first = getSpotlightWishRotation(3, start, start);
  assert.deepEqual(first, {
    index: 0,
    nextIndex: 1,
    remainingSeconds: 30,
    progressRatio: 1,
    hasMultiple: true,
  });

  const midFirst = getSpotlightWishRotation(3, start, start + 12_000);
  assert.equal(midFirst?.index, 0);
  assert.equal(midFirst?.remainingSeconds, 18);

  const second = getSpotlightWishRotation(3, start, start + WISH_SPOTLIGHT_INTERVAL_MS);
  assert.equal(second?.index, 1);
  assert.equal(second?.nextIndex, 2);
  assert.equal(second?.remainingSeconds, 30);

  const looped = getSpotlightWishRotation(3, start, start + WISH_SPOTLIGHT_INTERVAL_MS * 3 + 1_000);
  assert.equal(looped?.index, 0);
  assert.equal(looped?.remainingSeconds, 29);

  const single = getSpotlightWishRotation(1, start, start + 5_000);
  assert.equal(single?.hasMultiple, false);
  assert.equal(single?.index, 0);
  assert.equal(single?.nextIndex, 0);
});

test('getCountdownMilestone resolves all escalating stages accurately', () => {
  assert.equal(getCountdownMilestone(2 * 3_600_000, 'countdown'), 'normal');
  assert.equal(getCountdownMilestone(60 * 60_000, 'countdown'), 'hour_1');
  assert.equal(getCountdownMilestone(45 * 60_000, 'countdown'), 'hour_1');
  assert.equal(getCountdownMilestone(30 * 60_000, 'countdown'), 'min_30');
  assert.equal(getCountdownMilestone(10 * 60_000, 'countdown'), 'min_10');
  assert.equal(getCountdownMilestone(5 * 60_000, 'countdown'), 'min_5');
  assert.equal(getCountdownMilestone(60_000, 'countdown'), 'min_1');
  assert.equal(getCountdownMilestone(10_000, 'countdown'), 'final_10');
  assert.equal(getCountdownMilestone(1_000, 'countdown'), 'final_10');
  assert.equal(getCountdownMilestone(0, 'countdown'), 'finale');
  assert.equal(getCountdownMilestone(50_000, 'finale'), 'finale');
  assert.equal(getCountdownMilestone(0, 'celebration'), 'celebration');
});

test('validateCelebrationYear validates integer bounds between 2025 and 2100', () => {
  assert.deepEqual(validateCelebrationYear(2028), { ok: true, year: 2028 });
  assert.deepEqual(validateCelebrationYear('2035'), { ok: true, year: 2035 });
  assert.equal(validateCelebrationYear(2024).ok, false);
  assert.equal(validateCelebrationYear(2101).ok, false);
  assert.equal(validateCelebrationYear('abc').ok, false);
  assert.equal(validateCelebrationYear(2027.5).ok, false);
});

test('replaceYearInText and applyYearToSiteContent replace only 4-digit years safely', () => {
  assert.equal(
    replaceYearInText('Menyambut Tahun Baru 2027 · 30 detik · 00:00:00 · 514 kota', 2029),
    'Menyambut Tahun Baru 2029 · 30 detik · 00:00:00 · 514 kota'
  );
  const updated = applyYearToSiteContent(DEFAULT_SITE_CONTENT, 2030);
  assert.equal(updated.heroTitle, 'Menyambut Tahun Baru 2030');
  assert.equal(updated.celebrationTitle, 'SELAMAT TAHUN BARU 2030!');
  assert.equal(updated.footerTitle, 'Doa & Harapan untuk Tahun 2030');
  assert.equal(buildNewYearTargetMs(2030, '+07:00'), Date.parse('2030-01-01T00:00:00+07:00'));
});

