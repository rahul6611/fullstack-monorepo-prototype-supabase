/**
 * PercussionBolParser.ts
 * A hierarchical parser for percussion bols, similar to NestedMusicParser but for strings.
 * Supports /n ( ... ) structures.
 */

interface PhraseRow {
    type: string;
    content: (string | PhraseRow)[];
}

export type ParsedPhraseCell = {
    phraseIndex: number;
    beatIndex: number;
    data: (string | PhraseRow)[];
};

class PercussionBolParser {
    // Regex identifies: /modifier, standalone /, (, ), or any sequence of non-syntax characters (Bols).
    // Atoms can start with * for bold.
    private static readonly TOKEN_EXTRACTOR =
        /\/(\d+|md|kn|gh|mu|aa)|\/|\(|\)|\||(\*)?[^\s,/\(\)\|]+|-/g;

    public parseInput(input: string): ParsedPhraseCell[] {
        const rawPhrases = input
            .split(',')
            .map((p) => p.trim());

        let currentBeatIndex = 1;

        const result = rawPhrases.map((phrase, index) => {
            const tokens = this.extractTokens(phrase);
            const hierarchy = this.buildHierarchy(tokens);

            const phraseBeatIndex = currentBeatIndex;

            // Calculate span for this beat segment
            let segmentSpan = 1;
            if (hierarchy.length > 0) {
                const first = hierarchy[0];
                if (typeof first === 'object' && first.type.startsWith('/')) {
                    const s = parseInt(first.type.substring(1), 10);
                    if (!isNaN(s) && s > 0) segmentSpan = s;
                }
            }

            currentBeatIndex += segmentSpan;

            return {
                phraseIndex: index + 1,
                beatIndex: phraseBeatIndex,
                data: hierarchy,
            };
        });

        return result;
    }

    private extractTokens(phrase: string): string[] {
        const matches = Array.from(phrase.matchAll(PercussionBolParser.TOKEN_EXTRACTOR));
        return matches.map(m => m[0]);
    }

    private buildHierarchy(tokens: string[]): (string | PhraseRow)[] {
        const root: (string | PhraseRow)[] = [];
        const stack: { content: (string | PhraseRow)[]; type: string }[] = [{ content: root, type: 'root' }];
        let isInsideParen = false;

        for (const token of tokens) {
            const currentLevel = stack[stack.length - 1];

            if (token.startsWith('/') && token.length > 1) {
                // /modifier like /4
                const newRow: PhraseRow = { type: token, content: [] };
                currentLevel.content.push(newRow);
                stack.push(newRow);
            } else if (token === '(') {
                if (isInsideParen) throw new Error('Nested parentheses not allowed');
                isInsideParen = true;
                const newRow: PhraseRow = { type: token, content: [] };
                currentLevel.content.push(newRow);
                stack.push(newRow);
            } else if (token === '/') {
                if (stack.length > 1 && stack[stack.length - 1].type.startsWith('/')) {
                    stack.pop();
                } else {
                    // Ignore or throw? For now ignore standalone / if not closing a modifier
                }
            } else if (token === ')') {
                if (isInsideParen) {
                    isInsideParen = false;
                    stack.pop();
                }
            } else {
                currentLevel.content.push(token);
            }
        }

        return root;
    }
}

export function parsePercussionBolInput(input: string): ParsedPhraseCell[] {
    const parser = new PercussionBolParser();
    return parser.parseInput(input);
}
