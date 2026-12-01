/**
 * Unit testing TypeScript types.
 * with https://vitest.dev/guide/testing-types
 */

import { describe, expectTypeOf, test } from 'vitest';
import { NodeType, MfmUrl } from '../src';
import * as P from '../src/internal/core';

describe('#NodeType', () => {
	test('returns node that has sprcified type', () => {
		expectTypeOf<NodeType<'url'>>().toEqualTypeOf<MfmUrl>();
	});
});

describe('parser internals', () => {
	test('seq', () => {
		const first = null as unknown as P.Parser<'first'>;
		const second = null as unknown as P.Parser<'second'>;
		const third = null as unknown as P.Parser<'third' | 'third-second'>;
		expectTypeOf(P.seq(first, second, third)).toEqualTypeOf<P.Parser<['first', 'second', 'third' | 'third-second']>>();
	});
	test('alt', () => {
		const first = null as unknown as P.Parser<'first'>;
		const second = null as unknown as P.Parser<'second'>;
		const third = null as unknown as P.Parser<'third' | 'third-second'>;
		expectTypeOf(P.alt([first, second, third])).toEqualTypeOf<P.Parser<'first' | 'second' | 'third' | 'third-second'>>();
	});
});
