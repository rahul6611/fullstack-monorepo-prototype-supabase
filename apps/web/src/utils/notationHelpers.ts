import type { StaticNotationCell, StaticCellToken } from '../components/NotationTableNew';
import { parseNestedMusicInput } from './NestedMusicParser';
import { parseStrokeMusicInput } from './StrokeMusicParser';
import { parseLyricsMusicInput } from './LyricsMusicParser';
import { parsePercussionBolInput } from './PercussionBolParser';

export const parseContent = (text: string, parser: (t: string) => any): StaticCellToken[] => {
    if (!text) return [];
    try {
        const res = parser(text);
        if (Array.isArray(res) && res.length > 0) {
            return res[0].data || [];
        }
        return [];
    } catch (e) {
        return [];
    }
};

export const getUniqueSectionLabels = (notationRows: any[] = []): string[] => {
    const labels = new Set<string>();
    notationRows.forEach((row) => {
        labels.add(row.sectionLabel || 'Sthayi');
    });
    if (labels.size === 0 && notationRows.length > 0) return ['Sthayi'];
    return Array.from(labels);
};

export const convertNotationDataToTableProps = (
    notationRows: any[],
    sectionLabel: string
): { rows: Array<{ key: string; cells: StaticNotationCell[] }> } => {
    const normalizedSectionLabel = (sectionLabel || 'Sthayi').trim();
    const relevantRows = (notationRows || []).filter(
        (r) => (String(r?.sectionLabel || 'Sthayi').trim()) === normalizedSectionLabel
    );

    const swarLayers: StaticNotationCell[][] = [[]];
    const bolLayers: StaticNotationCell[][] = [[]];
    const pakhawajBolLayers: StaticNotationCell[][] = [[]];
    const mridangamBolLayers: StaticNotationCell[][] = [[]];
    const lyricLayers: StaticNotationCell[][] = [[]];
    const strokeLayers: StaticNotationCell[][] = [[]];
    const layakariLayers: StaticNotationCell[][] = [[]];
    const fingerLayers: StaticNotationCell[][] = [[]];

    const addCellToLayer = (layers: StaticNotationCell[][], cell: StaticNotationCell) => {
        if (cell.beatIndex == null || (typeof cell.beatIndex === 'number' && cell.beatIndex < 1)) return;
        let targetLayer = layers.find(layer => !layer.some(c => c.beatIndex === cell.beatIndex));

        if (!targetLayer) {
            targetLayer = [];
            layers.push(targetLayer);
        }
        targetLayer.push(cell);
    };

    const sortedRows = [...relevantRows].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

    sortedRows.forEach((row) => {
        const entries = row?.entries;
        if (!Array.isArray(entries)) return;
        entries.forEach((entry: any) => {
            const beatIndex = entry.absoluteBeat ?? entry.beat;
            if (beatIndex == null || (typeof beatIndex === 'number' && beatIndex < 1)) return;
            const safeBeatIndex = typeof beatIndex === 'number' ? beatIndex : parseInt(String(beatIndex), 10) || 1;

            if (entry.swar != null && String(entry.swar).trim() !== '') {
                const data = parseContent(String(entry.swar).trim(), parseNestedMusicInput);
                if (data.length > 0) addCellToLayer(swarLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            if (entry.tabla != null && String(entry.tabla).trim() !== '') {
                const data = parseContent(String(entry.tabla).trim(), parsePercussionBolInput);
                if (data.length > 0) addCellToLayer(bolLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            if (entry.pakhawaj != null && String(entry.pakhawaj).trim() !== '') {
                const data = parseContent(String(entry.pakhawaj).trim(), parsePercussionBolInput);
                if (data.length > 0) addCellToLayer(pakhawajBolLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            if (entry.mridangam != null && String(entry.mridangam).trim() !== '') {
                const data = parseContent(String(entry.mridangam).trim(), parsePercussionBolInput);
                if (data.length > 0) addCellToLayer(mridangamBolLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            const lyricVal = entry.lyric ?? entry.lyrics;
            if (lyricVal != null && String(lyricVal).trim() !== '') {
                const data = parseContent(String(lyricVal).trim(), parseLyricsMusicInput);
                if (data.length > 0) addCellToLayer(lyricLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            if (entry.stroke != null && String(entry.stroke).trim() !== '') {
                const data = parseContent(String(entry.stroke).trim(), parseStrokeMusicInput);
                if (data.length > 0) addCellToLayer(strokeLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            if (entry.layakari != null && String(entry.layakari).trim() !== '') {
                const data = parseContent(String(entry.layakari).trim(), parsePercussionBolInput);
                if (data.length > 0) addCellToLayer(layakariLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
            if (entry.finger != null && String(entry.finger).trim() !== '') {
                const data = parseContent(String(entry.finger).trim(), parsePercussionBolInput);
                if (data.length > 0) addCellToLayer(fingerLayers, { beatIndex: safeBeatIndex, phraseIndex: 0, data });
            }
        });
    });

    const rowConfigs: Array<{ key: string; cells: StaticNotationCell[] }> = [];

    const pushLayers = (keyPrefix: string, layers: StaticNotationCell[][]) => {
        layers.forEach((layer, idx) => {
            if (layer.length > 0) {
                const key = idx === 0 ? keyPrefix : `${keyPrefix}-${idx}`;
                rowConfigs.push({ key, cells: layer });
            }
        });
    };

    pushLayers('swar', swarLayers);
    pushLayers('stroke', strokeLayers);
    pushLayers('bol', bolLayers);
    pushLayers('pakhawajBol', pakhawajBolLayers);
    pushLayers('mridangamBol', mridangamBolLayers);
    pushLayers('lyrics', lyricLayers);
    pushLayers('layakari', layakariLayers);
    pushLayers('finger', fingerLayers);

    if (rowConfigs.length === 0 && notationRows.length > 0) {
    } else if (rowConfigs.length === 0) {
        rowConfigs.push({ key: 'swar', cells: [] });
    }

    return { rows: rowConfigs };
};
