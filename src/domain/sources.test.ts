import { describe, expect, it } from 'vitest';
import { fromSources, skinKind } from './sources';

describe('fromSources', () => {
  it('lets everything through when no source is picked', () => {
    expect(fromSources(undefined, [])).toBe(true);
  });
  it('keeps entries from any picked source', () => {
    expect(fromSources('af', ['vendor', 'festival'])).toBe(true);
    expect(fromSources('ac', ['vendor'])).toBe(false);
    expect(fromSources(undefined, ['achievement'])).toBe(false);
  });
});

describe('skinKind', () => {
  it('reads the weight class, back or weapon from the tag', () => {
    expect(skinKind('Heavy helm')).toBe('heavy');
    expect(skinKind('Town coat')).toBe('town');
    expect(skinKind('Back')).toBe('back');
    expect(skinKind('Greatsword')).toBe('weapon');
  });
});
