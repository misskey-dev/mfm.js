import { isMfmBlock, MfmInline, MfmNode, MfmText, TEXT } from '../node';

type ArrayRecursive<T> = T | Array<ArrayRecursive<T>>;

export function mergeText<T extends MfmNode>(nodes: ArrayRecursive<((T extends MfmInline ? MfmInline : MfmNode) | string)>[]): (T | MfmText)[] {
	const dest: (T | MfmText)[] = [];
	// the text of the adjacent strings and text nodes that are not pushed yet
	let stored = '';

	function add(node: string | T): void {
		if (typeof node === 'string') {
			// Store the char.
			stored += node;
		} else if (!Array.isArray(node) && node.type === 'text') {
			stored += (node as MfmText).props.text;
		} else {
			// Generate a text node from the stored chars, And push it.
			if (stored.length > 0) {
				dest.push(TEXT(stored));
				stored = '';
			}
			dest.push(node);
		}
	}

	// same as iterating `nodes.flat(1)`, which is slow
	for (const node of nodes) {
		if (Array.isArray(node)) {
			for (const child of node) {
				add(child as string | T);
			}
		} else {
			add(node as string | T);
		}
	}
	if (stored.length > 0) {
		dest.push(TEXT(stored));
	}

	return dest;
}

export function stringifyNode(node: MfmNode, padPlain = false): string {
	switch (node.type) {
		// block
		case 'quote': {
			return stringifyTree(node.children).split('\n').map(line => `> ${line}`).join('\n');
		}
		case 'search': {
			return node.props.content;
		}
		case 'blockCode': {
			return `\`\`\`${ node.props.lang ?? '' }\n${ node.props.code }\n\`\`\``;
		}
		case 'mathBlock': {
			return `\\[\n${ node.props.formula }\n\\]`;
		}
		case 'center': {
			return `<center>\n${ stringifyTree(node.children) }\n</center>`;
		}
		// inline
		case 'emojiCode': {
			return `:${ node.props.name }:`;
		}
		case 'unicodeEmoji': {
			return node.props.emoji;
		}
		case 'bold': {
			return `**${ stringifyTree(node.children) }**`;
		}
		case 'small': {
			return `<small>${ stringifyTree(node.children) }</small>`;
		}
		case 'italic': {
			return `<i>${ stringifyTree(node.children) }</i>`;
		}
		case 'strike': {
			return `~~${ stringifyTree(node.children) }~~`;
		}
		case 'inlineCode': {
			return `\`${ node.props.code }\``;
		}
		case 'mathInline': {
			return `\\(${ node.props.formula }\\)`;
		}
		case 'mention': {
			return node.props.acct;
		}
		case 'hashtag': {
			return `#${ node.props.hashtag }`;
		}
		case 'url': {
			if (node.props.brackets) {
				return `<${ node.props.url }>`;
			} else {
				return node.props.url;
			}
		}
		case 'link': {
			const prefix = node.props.silent ? '?' : '';
			return `${ prefix }[${ stringifyTree(node.children) }](${ node.props.url })`;
		}
		case 'fn': {
			const argFields = Object.keys(node.props.args).map(key => {
				const value = node.props.args[key];
				if (value === true) {
					return key;
				} else {
					return `${ key }=${ value }`;
				}
			});
			const args = (argFields.length > 0) ? '.' + argFields.join(',') : '';
			return `$[${ node.props.name }${ args } ${ stringifyTree(node.children) }]`;
		}
		case 'plain': {
			const inner = stringifyTree(node.children);
			const lead = padPlain || inner.startsWith('\n') ? '\n' : inner.startsWith('\r\n') ? '\r\n' : inner.startsWith('\r') ? '\r' : '';
			const trail = inner.endsWith('\r\n') ? '\r\n' : inner.endsWith('\n') ? '\n' : inner.endsWith('\r') ? '\r' : '';
			return `<plain>${ lead }${ inner }${ trail }</plain>`;
		}
		case 'text': {
			return node.props.text;
		}
	}
	throw new Error('unknown mfm node');
}

enum StringifyState {
	none = 0,
	inline,
	block,
}

export function stringifyTree(nodes: MfmNode[]): string {
	const dest: MfmNode[] = [];
	let state: StringifyState = StringifyState.none;

	for (const node of nodes) {
		// 文脈に合わせて改行を追加する。
		// none -> inline   : No
		// none -> block    : No
		// inline -> inline : No
		// inline -> block  : Yes
		// block -> inline  : Yes
		// block -> block   : Yes

		let pushLf = true;
		if (isMfmBlock(node)) {
			if (state === StringifyState.none) {
				pushLf = false;
			}
			state = StringifyState.block;
		} else {
			if (state === StringifyState.none || state === StringifyState.inline) {
				pushLf = false;
			}
			state = StringifyState.inline;
		}
		if (pushLf) {
			dest.push(TEXT('\n'));
		}

		dest.push(node);
	}

	const parts = dest.map(n => stringifyNode(n));
	for (let i = 0; i < dest.length; i++) {
		if (dest[i].type !== 'plain') continue;
		// A compact plain node on a line ending in a search button would be
		// reparsed as a search node, so keep the newline padding there.
		const restOfLine = parts.slice(i + 1).join('').split(/\r\n|\r|\n/)[0];
		if (/\s(?:検索|search|\[(?:検索|search)\])\s*$/i.test(restOfLine)) {
			parts[i] = stringifyNode(dest[i], true);
		}
	}
	return parts.join('');
}

export function inspectOne(node: MfmNode, action: (node: MfmNode) => void): void {
	action(node);
	if (node.children != null) {
		for (const child of node.children) {
			inspectOne(child, action);
		}
	}
}
