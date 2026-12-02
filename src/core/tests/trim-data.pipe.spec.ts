import { TrimDataPipe } from '~/core/pipes/trim-data.pipe';

describe('TrimDataPipe', () => {
  const pipe = new TrimDataPipe();

  it('trims nested strings in arrays and plain objects without mutating the input', () => {
    const original = {
      name: '  Bench Press\n',
      entries: [' ', { ' notes ': '\t training  ' }, [' kg ']]
    };

    expect(pipe.transform(original)).toEqual({
      name: 'Bench Press',
      entries: ['', { ' notes ': 'training' }, ['kg']]
    });
    expect(original).toEqual({
      name: '  Bench Press\n',
      entries: [' ', { ' notes ': '\t training  ' }, [' kg ']]
    });
  });

  it('trims a string passed as the top-level payload', () => {
    expect(pipe.transform('  Bench Press\n')).toBe('Bench Press');
  });

  it('preserves dates, other class instances and non-string primitives', () => {
    class Exercise {
      name = '  Bench Press  ';
    }
    const exercise = new Exercise();
    const date = new Date('2024-02-29T00:00:00Z');
    const symbol = Symbol('value');

    expect(pipe.transform(exercise)).toBe(exercise);
    expect(pipe.transform(date)).toBe(date);
    expect(pipe.transform([null, undefined, true, 0, 1n, symbol])).toEqual([
      null,
      undefined,
      true,
      0,
      1n,
      symbol
    ]);
  });
});
