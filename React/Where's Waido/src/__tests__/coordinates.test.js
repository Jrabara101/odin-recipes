// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { getDropdownPlacement, normalizeClickCoordinates } from '../utils/coordinates.js';
import { formatDuration } from '../utils/formatters.js';

describe('normalizeClickCoordinates', () => {
  it('produces identical normalized coordinates across desktop and mobile image sizes', () => {
    const desktopRect = { left: 100, top: 80, width: 1200, height: 670 };
    const mobileRect = { left: 12, top: 200, width: 360, height: 201 };

    const desktopClick = normalizeClickCoordinates(
      100 + 1200 * 0.338,
      80 + 670 * 0.62,
      desktopRect,
    );
    const mobileClick = normalizeClickCoordinates(
      12 + 360 * 0.338,
      200 + 201 * 0.62,
      mobileRect,
    );

    expect(desktopClick).toEqual({ x: 0.338, y: 0.62 });
    expect(mobileClick).toEqual({ x: 0.338, y: 0.62 });
  });

  it('clamps coordinates safely into [0, 1] and guards invalid rects', () => {
    const rect = { left: 50, top: 50, width: 500, height: 300 };
    expect(normalizeClickCoordinates(0, 0, rect)).toEqual({ x: 0, y: 0 });
    expect(normalizeClickCoordinates(900, 900, rect)).toEqual({ x: 1, y: 1 });
    expect(normalizeClickCoordinates(100, 100, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
  });
});

describe('getDropdownPlacement', () => {
  it('flips dropdown inward near right and bottom edges', () => {
    expect(getDropdownPlacement(0.2, 0.2)).toEqual({ horizontal: 'right', vertical: 'below' });
    expect(getDropdownPlacement(0.85, 0.2)).toEqual({ horizontal: 'left', vertical: 'below' });
    expect(getDropdownPlacement(0.2, 0.85)).toEqual({ horizontal: 'right', vertical: 'above' });
    expect(getDropdownPlacement(0.9, 0.9)).toEqual({ horizontal: 'left', vertical: 'above' });
  });
});

describe('formatDuration', () => {
  it('formats milliseconds into MM:SS.cc', () => {
    expect(formatDuration(0)).toBe('00:00.00');
    expect(formatDuration(14_520)).toBe('00:14.52');
    expect(formatDuration(65_090)).toBe('01:05.09');
    expect(formatDuration(null)).toBe('--:--.--');
  });
});
