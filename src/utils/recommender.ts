import type { IndexEntry } from '../types';

export const PITCH_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'] as const;

export const KEY_LOCATIONS: Record<number, Array<{ area: string; note: string }>> = {
  0: [{ area: 'Home Space', note: 'Tông C mặc định, yên tĩnh.' }],
  1: [{ area: 'Harmony Hall / Music Sheet D♭', note: 'Mở Music Sheet D♭ để khóa tông.' }],
  2: [{ area: 'Aviary Village', note: 'Tông D sáng, hợp nhạc vui tươi.' }],
  3: [{ area: 'Hidden Forest (Tầng 2 / Brook)', note: 'Tông E♭ sâu lắng, hợp ballad.' }],
  4: [{ area: 'Harmony Hall / Music Sheet E', note: 'Dùng Music Sheet tông E để khóa tông.' }],
  5: [
    { area: 'Isle of Dawn (Phòng đền)', note: 'Tông F ấm áp, không gian vang.' },
    { area: 'Daylight Prairie (Butterfly Fields)', note: 'Thoáng, hợp Flute, Kalimba, Harp.' },
  ],
  6: [{ area: 'Harmony Hall / Music Sheet G♭', note: 'Dùng Music Sheet tông G♭ để khóa tông.' }],
  7: [{ area: 'Hidden Forest (Cửa vào — hết OST)', note: 'Tông G cân bằng sau khi hết nhạc nền.' }],
  8: [{ area: 'Valley (Village of Dreams — Stadium)', note: 'Tông A♭ trầm ấm, hợp Piano, Violin, Cello.' }],
  9: [{ area: 'Harmony Hall / Music Sheet A', note: 'Dùng Music Sheet tông A để khóa tông.' }],
  10: [
    { area: 'Hidden Forest (Rừng hồng cuối map)', note: 'Tông B♭ nhẹ nhàng, ít người qua lại.' },
    { area: 'Golden Wasteland (Phòng xanh cuối)', note: 'Không gian rộng, yên tĩnh.' },
  ],
  11: [{ area: 'Harmony Hall / Music Sheet B', note: 'Dùng Music Sheet tông B để khóa tông.' }],
};

export const FREESTYLE_SPOTS = [
  { spot: 'Home Space (C trưởng)', bestFor: 'Tập hợp âm mới, chơi tự do tông C chuẩn.' },
  { spot: 'Harmony Hall (Village of Triumph)', bestFor: 'Thử miễn phí mọi nhạc cụ, cách âm tốt.' },
  { spot: 'Aviary Village (D trưởng)', bestFor: 'Freestyle nhịp vui tươi trên Guitar, Piano.' },
  { spot: 'Butterfly Fields — Prairie (F trưởng)', bestFor: 'Ngẫu hứng nhẹ với Flute, Kalimba, Harp.' },
  { spot: 'Shared Space / Nest cá nhân', bestFor: 'Không gian riêng tư, không bị nhiễu.' },
];

export interface InstrumentRecommendation {
  instrument: string;
  score: number;
  playMode: string;
  reason: string;
}

export function suggestPlayMode(entry: IndexEntry): 'Quick Tap' | 'Short Hold' | 'Full Sustain' {
  if (entry.nps >= 6) return 'Quick Tap';
  if (entry.sus !== undefined && entry.sus >= 0.25) return 'Full Sustain';
  return 'Short Hold';
}

export function scoreInstruments(entry: IndexEntry, allInstruments: string[]): InstrumentRecommendation[] {
  const { nps, mp: maxP, ap: avgP, lil, sus, i: mask } = entry;
  const out: InstrumentRecommendation[] = [];

  const add = (name: string, score: number, playMode: string, reason: string) => {
    const idx = allInstruments.indexOf(name);
    if (idx >= 0 && (mask & (1 << idx)) === 0 && !['Harp', 'Piano', 'Grand_Piano'].includes(name)) return;
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    if (clamped >= 50) out.push({ instrument: name, score: clamped, playMode, reason });
  };

  add('Harp', 91 - (sus !== undefined && sus >= 0.45 ? 8 : 0), 'Quick Tap / Short Hold', 'Đa năng, hợp rải hợp âm & nhịp nhanh');
  add('Piano', 90 - (nps > 18 ? 5 : 0), 'Short Hold', 'Cân bằng tốt giai điệu & hợp âm dày');
  add('Grand_Piano', 91 - (nps > 15 ? 10 : 0) + (avgP >= 2.0 ? 4 : 0), 'Short Hold', 'Cộng hưởng sâu, hợp solo & ballad');

  const guitarScore = 89 - Math.max(0, (avgP - 3.0) * 12) - lil * 15 - Math.max(0, (nps - 14) * 4);
  add('Guitar', guitarScore, 'Short Hold', 'Âm ấm (C3-C5), hợp đệm hát');
  add('Lute', guitarScore - 1, 'Short Hold', 'Âm sắc nét, hợp cổ phong / arpeggio');
  add('Kalimba', 88 - Math.max(0, (maxP - 4) * 10) - Math.max(0, (nps - 10) * 5), 'Quick Tap', 'Âm trong trẻo, hợp nhạc nhẹ');
  add('Ukulele', 85 - Math.max(0, (avgP - 2.3) * 15) - Math.max(0, (nps - 11) * 4), 'Quick Tap', 'Acoustic nhẹ nhàng');
  add('Electric_Guitar', 82 + (sus !== undefined && sus >= 0.2 ? 12 : 0) - Math.max(0, (nps - 13) * 4), sus !== undefined && sus >= 0.2 ? 'Full Sustain' : 'Short Hold', 'Hợp nốt ngân dài, rock/pop');

  add('Winter_Piano', 83 - Math.max(0, (nps - 14) * 4), 'Short Hold', 'Quãng cao sáng (C5-C7)');
  add('Lithophone', 82 + (sus !== undefined && sus < 0.1 ? 5 : 0) - Math.max(0, (nps - 15) * 4), 'Quick Tap', 'Âm gõ sáng (C5-C7), hợp staccato');

  const susBonus = sus !== undefined && sus >= 0.2 ? 16 : sus === undefined && nps <= 4.5 && maxP <= 2 ? 8 : 0;
  add('Violin', 80 + susBonus - Math.max(0, (maxP - 2) * 18) - Math.max(0, (nps - 9) * 5), 'Full Sustain', 'Kéo vĩ ngân mượt, hợp giai điệu');
  const fluteScore = 79 + susBonus - Math.max(0, (maxP - 2) * 20) - Math.max(0, (nps - 8) * 6);
  add('Flute', fluteScore, 'Full Sustain', 'Thổi hơi ngân êm, giai điệu đơn âm');
  add('Harmonica', fluteScore - 1, 'Full Sustain', 'Ballad nhẹ, ít hợp âm');
  const saxScore = 77 + susBonus - Math.max(0, (maxP - 1) * 24) - Math.max(0, (nps - 7) * 6);
  add('Saxophone', saxScore, 'Full Sustain', 'Solo đơn âm ngân dài, jazz/ballad');
  add('Horn', saxScore - 2 - lil * 20, 'Full Sustain', 'Kèn trầm ấm, đơn âm chậm');

  const bassScore = 76 - lil * 40 - Math.max(0, (maxP - 2) * 20) - Math.max(0, (nps - 6.5) * 8);
  add('Cello', bassScore + (sus !== undefined && sus >= 0.2 ? 10 : 0), 'Full Sustain', 'Bè trầm ngân sâu (C2-C4)');
  add('Bass', bassScore, 'Short Hold', 'Bè trầm nền (Open Voicing)');

  add('Handpan', 89 - Math.max(0, (maxP - 2) * 15), 'Quick Tap', 'Khớp thang 8 phím');
  add('AURORA_Voice', 84 + (sus !== undefined && sus >= 0.2 ? 10 : 0), 'Full Sustain', 'Giọng hát ngân 8 phím');
  add('Bells', 85 - Math.max(0, (maxP - 2) * 15), 'Quick Tap', 'Dải 8 phím thấp');

  out.sort((a, b) => b.score - a.score);
  return out;
}

export function getKeyDisplay(pitchLevel: number): string {
  const pl = ((pitchLevel % 12) + 12) % 12;
  const rel = (pl + 9) % 12;
  return `${PITCH_NAMES[pl]} Major / ${PITCH_NAMES[rel]}m`;
}
