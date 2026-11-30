import { HERO_DESCRIPTIONS } from '../../migrations/1788256800000-HeroDescriptions';
import { MOVEMENTS } from '../../migrations/1788170400000-PersonalRecords';

describe('hero descriptions migration', () => {
  it('fills exactly the Heroes the seed left without text', () => {
    const gaps = MOVEMENTS.filter(([, cat, , d]) => cat === 'heroes' && d === null).map(([n]) => n);
    expect(HERO_DESCRIPTIONS.map(([n]) => n).sort()).toEqual(gaps.sort());
  });

  it('writes a format line plus at least one movement line', () => {
    for (const [, d] of HERO_DESCRIPTIONS) expect(d.split('\n').length).toBeGreaterThan(1);
  });
});
