import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { sessionDirName, buildSessionPath } from '../constants.js';

describe('sessionDirName', () => {
  it('formats date as YYYY-MM-DD_HHMM', () => {
    const date = new Date('2025-03-15T14:30:00Z');
    const result = sessionDirName(date);
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}_\d{4}$/);
  });

  it('pads single-digit months and days', () => {
    const date = new Date('2025-01-05T09:05:00Z');
    const result = sessionDirName(date);
    expect(result).toContain('01-05');
  });

  it('pads single-digit hours and minutes', () => {
    const date = new Date('2025-06-10T02:03:00Z');
    const result = sessionDirName(date);
    expect(result).toMatch(/_\d{4}$/);
  });
});

describe('buildSessionPath', () => {
  it('constructs correct path using path.join', () => {
    const result = buildSessionPath('/data', 'myproject', '2025-03-15_1430');
    const expected = join('/data', 'projects', 'myproject', 'sessions', '2025-03-15_1430');
    expect(result).toBe(expected);
  });

  it('handles relative data dir', () => {
    const result = buildSessionPath('./data', 'test', '2025-01-01_0000');
    const expected = join('./data', 'projects', 'test', 'sessions', '2025-01-01_0000');
    expect(result).toBe(expected);
  });

  it('handles project names with hyphens', () => {
    const result = buildSessionPath('/data', 'my-project', '2025-01-01_0000');
    expect(result).toContain('my-project');
  });
});
