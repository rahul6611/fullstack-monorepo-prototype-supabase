/**
 * SRP: Strict validation for individual tokens.
 */
class PatternValidator {
  // Letters s,r,g,m,p,d,n with modifiers and dots before OR after (not both), or hyphen.
  private static readonly NOTE_REGEX =
    /^(\*)?(\.{1,2})[srgmpdnSRGMPDN]['’\u030D\u0304\u0305]?$|^(\*)?[srgmpdnSRGMPDN]['’\u030D\u0304\u0305]?(\.{1,2})$|^(\*)?[srgmpdnSRGMPDN]['’\u030D\u0304\u0305]?$|^-$/;
  private static readonly OPEN_SLASH_MODIFIER = /^\/(\d+|md|kn|gh|mu|aa)$/;

  static isNote(val: string): boolean {
    return this.NOTE_REGEX.test(val);
  }

  static isOpenSlash(val: string): boolean {
    return this.OPEN_SLASH_MODIFIER.test(val);
  }
}

interface PhraseRow {
  type: string;
  content: (string | PhraseRow)[];
}

type ParsedPhraseCell = {
  phraseIndex: number;
  beatIndex: number;
  data: (string | PhraseRow)[];
};

/**
 * SRP: Manages the hierarchical grouping and symmetry logic.
 */
class NestedMusicParser {
  // Regex identifies: /modifier, standalone /, (, ), notes with dots/modifiers, or hyphens.
  private static readonly TOKEN_EXTRACTOR =
    /\/(\d+|md|kn|gh|mu|aa)|\/|\(|\)|\{|\}|\||(\*)?(\.{1,2})?[srgmpdnSRGMPDN]['’\u030D\u0304\u0305]?(\.{1,2})?|-/gi;

  public parseInput(input: string): string {
    const rawPhrases = input
      .split(',')
      .map((p) => p.trim());
    const currentBeatIndexStack: number[] = [];

    const result = rawPhrases.map((phrase, index) => {
      const tokens = this.extractAndValidate(phrase);
      if (
        typeof this.buildHierarchy(tokens)[0] === 'object' &&
        Number.isInteger(parseInt((this.buildHierarchy(tokens)[0] as any)['type'].replace('/', '')))
      ) {
        currentBeatIndexStack.push(parseInt((this.buildHierarchy(tokens)[0] as any)['type'].replace('/', '')));
      } else {
        currentBeatIndexStack.push(1);
      }
      let sum = 0;
      for (let i = 0; i < index; i++) {
        sum += currentBeatIndexStack[i];
      }
      sum = sum + 1;
      return {
        phraseIndex: index + 1,
        beatIndex: sum,
        data: this.buildHierarchy(tokens),
      };
    });

    return JSON.stringify(result, null, 2);
  }

  private extractAndValidate(phrase: string): string[] {
    const matches = Array.from(phrase.matchAll(NestedMusicParser.TOKEN_EXTRACTOR));
    const tokens: string[] = [];

    for (const match of matches) {
      const t = match[0];
      // If it's not a syntax char (/, (, ), {, }), validate it as a music note/hyphen
      if (!['/', '(', ')', '{', '}', '|'].includes(t) && !PatternValidator.isOpenSlash(t)) {
        if (!PatternValidator.isNote(t)) {
          throw new Error(`Validation Error: "${t}" violates the dot or letter rules.`);
        }
      }
      tokens.push(t);
    }
    return tokens;
  }

  private buildHierarchy(tokens: string[]): (string | PhraseRow)[] {
    const root: (string | PhraseRow)[] = [];
    const stack: { content: (string | PhraseRow)[]; type: string }[] = [{ content: root, type: 'root' }];
    let isInsideParen = false;
    let isInsideCurly = false;

    for (const token of tokens) {
      const currentLevel = stack[stack.length - 1];

      if (PatternValidator.isOpenSlash(token)) {
        const newRow: PhraseRow = { type: token, content: [] };
        currentLevel.content.push(newRow);
        stack.push(newRow);
      } else if (token === '(') {
        if (isInsideParen) throw new Error('Rule Violation: Nested parentheses are not allowed.');
        isInsideParen = true;
        const newRow: PhraseRow = { type: token, content: [] };
        currentLevel.content.push(newRow);
        stack.push(newRow);
      } else if (token === '{') {
        if (isInsideCurly) throw new Error('Rule Violation: Nested curly brackets are not allowed.');
        isInsideCurly = true;
        const newRow: PhraseRow = { type: token, content: [] };
        currentLevel.content.push(newRow);
        stack.push(newRow);
      } else if (token === '/') {
        if (stack.length <= 1 || !PatternValidator.isOpenSlash(stack[stack.length - 1].type)) {
          throw new Error("Symmetry Error: Found '/' without a matching /modifier.");
        }
        stack[stack.length - 1].content.push(token);
        stack.pop();
      } else if (token === ')') {
        if (!isInsideParen) throw new Error("Symmetry Error: Found ')' without an opening '('.");
        isInsideParen = false;
        stack[stack.length - 1].content.push(token);
        stack.pop();
      } else if (token === '}') {
        if (!isInsideCurly) throw new Error("Symmetry Error: Found '}' without an opening '{'.");
        isInsideCurly = false;
        stack[stack.length - 1].content.push(token);
        stack.pop();
      } else {
        currentLevel.content.push(token);
      }
    }

    if (stack.length > 1) throw new Error('Symmetry Error: A section was left unclosed.');
    if (isInsideParen) throw new Error('Symmetry Error: Parentheses left open.');
    if (isInsideCurly) throw new Error('Symmetry Error: Curly brackets left open.');

    return root;
  }
}

export function parseNestedMusicInput(input: string): ParsedPhraseCell[] {
  const parser = new NestedMusicParser();
  const json = parser.parseInput(input);
  return JSON.parse(json) as ParsedPhraseCell[];
}

