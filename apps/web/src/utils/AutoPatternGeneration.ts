export interface PatternRowWithSection {
    row: string[];
    section: 'arohan' | 'avarohan';
}

const arohan: { [key: number]: string } = {
    1: '.S', 2: '.R', 3: '.G', 4: '.M', 5: '.P', 6: '.D', 7: '.N',
    8: 'S', 9: 'R', 10: 'G', 11: 'M', 12: 'P', 13: 'D', 14: 'N',
    15: "S.", 16: "R.", 17: "G.", 18: "M.", 19: "P.", 20: "D.", 21: "N.",
    22: "S.."
};

const avrohan: { [key: number]: string } = {
    1: "S..", 2: "N.", 3: "D.", 4: "P.", 5: "M.", 6: "G.", 7: "R.",
    8: "S.", 9: "N", 10: "D", 11: "P", 12: "M", 13: "G", 14: "R",
    15: "S", 16: ".N", 17: ".D", 18: ".P", 19: ".M", 20: ".G", 21: ".R",
    22: ".S"
};

const getNumberFromSwar = (swar: string): number => {
    let clean = swar.trim().toUpperCase();

    for (const [key, val] of Object.entries(arohan)) {
        if (val.toUpperCase() === clean) return parseInt(key);
    }

    if (clean.endsWith("'")) {
        let alternated = clean;
        if (clean.endsWith("''")) {
            alternated = clean.slice(0, -2) + "..";
        } else {
            alternated = clean.slice(0, -1) + ".";
        }

        for (const [key, val] of Object.entries(arohan)) {
            if (val.toUpperCase() === alternated) return parseInt(key);
        }
    }
    return 0;
};

export const generateAutoPatterns = (swaras: string[], beats: number
): PatternRowWithSection[] => {
    const clean = swaras.map(s => s.trim()).filter(s => s.length > 0);
    if (!clean.length) return [];
    const hyphenPositions = clean
        .map((s, i) => (s === '-' ? i : -1))
        .filter(i => i !== -1);
    const swarsOnly = clean.filter(s => s !== '-');

    const inputNumbers = swarsOnly.map(getNumberFromSwar).filter(n => n > 0);
    if (!inputNumbers.length) return [];

    const minNote = Math.min(...inputNumbers);
    const maxNote = Math.max(...inputNumbers);
    const isFullOctave = (maxNote - minNote) >= 7;

    const baseNote = inputNumbers[0];
    console.log("baseNote>>", baseNote);
    const offsets = inputNumbers.map(n => n - baseNote);

    console.log("offsets>>", offsets);
    
    const MAP_LIMIT = 22;

    const arohanRows: PatternRowWithSection[] = [];
    const avarohanRows: PatternRowWithSection[] = [];

    const buildRow = (numbers: number[], map: any) => {
        const swars = numbers.map(n => map[n] || String(n));
        const row: string[] = [];
        let swarIndex = 0;
        for (let i = 0; i < clean.length; i++) {
            if (hyphenPositions.includes(i)) {
                row.push('-');
            } else {
                row.push(swars[swarIndex++] || '');
            }
        }

        return row;
    };
    const tonics = [1, 8, 15, 22];
    const lastNoteInput = inputNumbers[inputNumbers.length - 1];
    const baseTonic = [...tonics].reverse().find(t => t <= lastNoteInput) || tonics[0];
    const targetTonic = baseTonic + 7;

    // For Arohan
    let start = baseNote; 
    while (start <= MAP_LIMIT) {
        const fullSequence = offsets.map(o => start + o);
        const lastNote = fullSequence[fullSequence.length - 1];

        if (fullSequence.some(n => n < 1 || n > MAP_LIMIT)) break;

        for (let i = 0; i < fullSequence.length; i += beats) {
            const chunk = fullSequence.slice(i, i + beats);
            arohanRows.push({
                row: buildRow(chunk, arohan),
                section: 'arohan'
            });
        }

        if (isFullOctave) break;
        if (lastNote >= targetTonic) break;
        start++;
    }

    // For Avrohan 
    start = baseNote;
    while (start <= MAP_LIMIT) {
        const fullSequence = offsets.map(o => start + o);
        const lastNote = fullSequence[fullSequence.length - 1];

        if (fullSequence.some(n => n < 1 || n > MAP_LIMIT)) break;

        for (let i = 0; i < fullSequence.length; i += beats) {
            const chunk = fullSequence.slice(i, i + beats);
            avarohanRows.push({
                row: buildRow(chunk, avrohan),
                section: 'avarohan'
            });
        }

        if (isFullOctave) break;
        if (lastNote >= targetTonic) break;
        start++;
    }

    console.log("arohanRows>>", arohanRows);
    

    console.log("avarohanRows>>", avarohanRows);
    

    return [...arohanRows, ...avarohanRows];
};
