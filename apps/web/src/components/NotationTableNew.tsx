import React, { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MdFullscreen, MdClose } from 'react-icons/md';
import { PiHandsClapping } from 'react-icons/pi';
import { getBeatMarker } from '../utils/taalStructure';
import { TABLA_BOL_GROUPS, PAKHAVAJ_BOL_GROUPS, MRIDANGAM_BOL_GROUPS } from '../utils/bolConstants';
import type { BolGroupForManage } from './BolManageModal';
import './NotationTable.css';
import { splitKanSuperscriptLetters } from '../utils/notationParser';

export type StaticCellToken =
  | string
  | {
    type: string;
    content: StaticCellToken[];
  };

export type StaticNotationCell = {
  phraseIndex: number;
  beatIndex: number;
  data: StaticCellToken[];
};

type NotationSystem = 'hindustani_bhatkhande' | 'paluskar' | 'carnatic';
const isCarnatic = (system: NotationSystem): boolean => system === 'carnatic';

const normalizeApostrophes = (input: string): string =>
  input.replace(/[\u2018\u2019\u02BC\u2032]/g, "'");

const capitalizeFirstLetter = (s: string) => {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const renderBolText = (raw: string): React.ReactNode => {
  if (!raw) return raw;
  const text = capitalizeFirstLetter(raw);
  const dottedMap: { [key: string]: string } = {
    'ṭ': 't', 'Ṭ': 'T', 'ḍ': 'd', 'Ḍ': 'D', 'ṇ': 'n', 'Ṇ': 'N', 'ṣ': 's', 'Ṣ': 'S', 'ḷ': 'l', 'Ḷ': 'L', 'ṛ': 'r', 'Ṛ': 'R'
  };
  
  const hasDotted = Object.keys(dottedMap).some(d => text.includes(d));
  if (!hasDotted) return text;

  const result: React.ReactNode[] = [];
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (dottedMap[char]) {
      result.push(
        <span key={i} className="phonetic-dot-char">{dottedMap[char]}</span>
      );
    } else {
      result.push(char);
    }
  }
  return result;
};

const renderSwarWithSystem = (
  raw: string,
  key: string,
  notationSystem: NotationSystem,
  isSmall: boolean = false,
  hasKan: boolean = false,
  hasPhrases: boolean = false,
  hasMeend: boolean = false,
  hasMukri: boolean = false,
  hasGhasit: boolean = false
): React.ReactNode => {
  const swar = normalizeApostrophes(raw);
  const originalSwar = swar;
  const isKomal = /^[rgdn]$/.test(swar);
  const isTeevraMa = swar.toUpperCase() === "M'" || swar === "M'" || originalSwar.includes("'") || originalSwar.includes('\u030D');
  const upperSwar = swar.replace(/['\u030D]/g, '').toUpperCase();

  if (isKomal) {
    if (isCarnatic(notationSystem)) {
      return <span key={key}>{swar.toLowerCase()}</span>;
    }
    return (
      <span key={key} style={{ position: 'relative', display: 'inline-block' }}>
        {upperSwar}
        <span
          className="komal-underline"
          style={{
            position: 'absolute',
            bottom: (isSmall || hasKan) ? '-1px' : '3px',
            left: (hasGhasit || hasPhrases || hasMeend) ? '1px' : hasKan ? '-3px' : '-4px',
            width: 'calc(100% - 2px)',
            height: '1px',
            backgroundColor: '#000000',
          }}
        ></span>
      </span>
    );
  }

  if (isTeevraMa && upperSwar === 'M') {
    if (isCarnatic(notationSystem)) {
      return <span key={key}>M</span>;
    }
    const lineTop = isSmall ? '-5px' : '-7px';
    const lineHeight = isSmall ? '6px' : '8px';
    return (
      <span key={key} style={{ position: 'relative', display: 'inline-block' }}>
        <span
          className="teevra-ma-marker"
          style={{
            position: 'absolute',
            top: lineTop,
            left: hasGhasit ? '50%' : (hasPhrases || hasMeend)? (hasPhrases || hasMeend)? '50%' : '28%' : '28%',
            transform: 'translateX(-50%)',
            width: '2px',
            height: lineHeight,
            backgroundColor: '#000000',
            borderRadius: '1px',
            zIndex: 10,
          }}
        ></span>
        M
      </span>
    );
  }

  if (isCarnatic(notationSystem) && upperSwar === 'M') {
    return <span key={key}>m</span>;
  }

  return <span key={key}>{upperSwar}</span>;
};

const renderOctaveDot = (
  swarNode: React.ReactNode,
  octave: 'lower' | 'higher' | 'double-lower' | 'double-higher' | 'triple-lower' | 'triple-higher',
  key: string,
  hasMeend: boolean,
  hasKan: boolean = false,
  hasPhrases: boolean = false,
  isSmall: boolean = false,
  isTeevraMa: boolean = false,
  hasMukri: boolean = false,
  hasGhasit: boolean = false
) => {
  const isLower = octave.includes('lower');
  const dots = octave.startsWith('triple') ? '...' : octave.startsWith('double') ? '..' : '.';

  if (isLower) {
    return (
      <span key={key} className="notation-octave-lower" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
        {swarNode}
        <span className="notation-octave-dot-lower" style={{ position: 'absolute', bottom: (hasKan || hasPhrases) ? '-8px' : '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>{dots}</span>
      </span>
    );
  }

  const topPos = isTeevraMa ? (isSmall ? '-12px' : '-16px') : (isSmall ? '-8px' : '-11px');
  return (
    <span key={key} className="notation-octave-higher" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
      {swarNode}
      <span className="notation-octave-dot-higher" style={{ position: 'absolute', top: topPos, left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>{dots}</span>
    </span>
  );
};

const renderKan = (superscriptRaw: string, mainRaw: string, key: string, notationSystem: NotationSystem): React.ReactNode => {
  const supLetters = splitKanSuperscriptLetters(superscriptRaw);
  return (
    <span key={key} style={{ position: 'relative', display: 'inline-flex', alignItems: 'flex-start' }}>
      <span
        style={{
          fontSize: '0.65em',
          lineHeight: 1,
          position: 'relative',
          top: '-0.35em',
          marginRight: '1px',
          display: 'inline-flex',
          alignItems: 'flex-start',
          gap: 0,
          letterSpacing: '-0.12em',
        }}
      >
        {supLetters.map((letter, idx) => (
          <React.Fragment key={`${key}-sup-${idx}`}>
            {renderTextPiece(letter, `${key}-sup-${idx}`, notationSystem, false, false, true, true, false, false)}
          </React.Fragment>
        ))}
      </span>
      <span style={{ lineHeight: 1, position: 'relative', display: 'inline-block' }}>
        {renderTextPiece(mainRaw, `${key}-main`, notationSystem, false, false, false, true, false, false)}
      </span>
    </span>
  );
};

const hasTokenType = (tokens: StaticCellToken[], type: string): boolean => {
  for (const t of tokens) {
    if (typeof t !== 'string') {
      if (t.type === type) return true;
      if (t.content && hasTokenType(t.content, type)) return true;
    }
  }
  return false;
};

const countMeendNotes = (tokens: StaticCellToken[]): number => {
  let count = 0;
  for (const t of tokens) {
    if (typeof t === 'string') {
      const trimmed = t.trim();
      if (trimmed && trimmed !== '/') count += 1;
    } else if (t.content?.length) {
      count += countMeendNotes(t.content);
    }
  }
  return count;
};

const getMeendCurveClass = (noteCount: number, fullWidth: boolean): string => {
  if (fullWidth) return 'notation-meend-span-width';
  if (noteCount <= 2) return 'notation-meend-compact notation-meend-notes-2';
  if (noteCount === 3) return 'notation-meend-compact notation-meend-notes-3';
  return 'notation-meend-compact';
};

const parseSpanType = (type: string): number | null => {
  const m = type.trim().match(/^\/\s*(\d+)\s*$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n > 1 ? n : null;
};

const renderTextPiece = (
  pieceRaw: string,
  key: string,
  notationSystem: NotationSystem,
  hasMeend: boolean,
  hasPhrases: boolean = false,
  isSmall: boolean = false,
  hasKan: boolean = false,
  hasMukri: boolean = false,
  hasGhasit: boolean = false
): React.ReactNode => {
  let piece = normalizeApostrophes(pieceRaw).trim();
  if (!piece) return null;

  const isAsteriskPrefix = piece.startsWith('*');
  const isBold = hasMeend && isAsteriskPrefix;
  if (isAsteriskPrefix) {
    piece = piece.substring(1).trim();
  }
  if (!piece) return null;

  const wrapBold = (node: React.ReactNode) => {
    if (!isBold) return node;
    return <span key={key} style={{ fontWeight: 900 }}>{node}</span>;
  };

  // Octave markers: ".D" (lower), "R." (higher)
  const tripleLowerMatch = piece.match(/^\.\.\.\s*([A-Za-z]['’\u030D\u0304\u0305]?)$/);
  if (tripleLowerMatch) {
    const s = tripleLowerMatch[1];
    const isT = (s: string) => s.toUpperCase().includes('M') && (s.includes("'") || s.includes('\u030D'));
    const swarNode = renderSwarWithSystem(s, `${key}-swar`, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit);
    return wrapBold(renderOctaveDot(swarNode, 'triple-lower', key, hasMeend, hasKan, hasPhrases, isSmall, isT(s), hasMukri, hasGhasit));
  }

  const doubleLowerMatch = piece.match(/^\.\.\s*([A-Za-z]['’\u030D\u0304\u0305]?)$/);
  if (doubleLowerMatch) {
    const s = doubleLowerMatch[1];
    const isT = (s: string) => s.toUpperCase().includes('M') && (s.includes("'") || s.includes('\u030D'));
    const swarNode = renderSwarWithSystem(s, `${key}-swar`, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit);
    return wrapBold(renderOctaveDot(swarNode, 'double-lower', key, hasMeend, hasKan, hasPhrases, isSmall, isT(s), hasMukri, hasGhasit));
  }

  const lowerMatch = piece.match(/^\.\s*([A-Za-z]['’\u030D\u0304\u0305]?)$/);
  if (lowerMatch) {
    const s = lowerMatch[1];
    const isT = (s: string) => s.toUpperCase().includes('M') && (s.includes("'") || s.includes('\u030D'));
    const swarNode = renderSwarWithSystem(s, `${key}-swar`, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit);
    return wrapBold(renderOctaveDot(swarNode, 'lower', key, hasMeend, hasKan, hasPhrases, isSmall, isT(s), hasMukri, hasGhasit));
  }

  const tripleHigherMatch = piece.match(/^([A-Za-z]['’\u030D\u0304\u0305]?)\s*\.\.\.$/);
  if (tripleHigherMatch) {
    const s = tripleHigherMatch[1];
    const isT = (s: string) => s.toUpperCase().includes('M') && (s.includes("'") || s.includes('\u030D'));
    const swarNode = renderSwarWithSystem(s, `${key}-swar`, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit);
    return wrapBold(renderOctaveDot(swarNode, 'triple-higher', key, hasMeend, hasKan, hasPhrases, isSmall, isT(s), hasMukri, hasGhasit));
  }

  const doubleHigherMatch = piece.match(/^([A-Za-z]['’\u030D\u0304\u0305]?)\s*\.\.$/);
  if (doubleHigherMatch) {
    const s = doubleHigherMatch[1];
    const isT = (s: string) => s.toUpperCase().includes('M') && (s.includes("'") || s.includes('\u030D'));
    const swarNode = renderSwarWithSystem(s, `${key}-swar`, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit);
    return wrapBold(renderOctaveDot(swarNode, 'double-higher', key, hasMeend, hasKan, hasPhrases, isSmall, isT(s), hasMukri, hasGhasit));
  }

  const higherMatch = piece.match(/^([A-Za-z]['’\u030D\u0304\u0305]?)\s*\.$/);
  if (higherMatch) {
    const s = higherMatch[1];
    const isT = (s: string) => s.toUpperCase().includes('M') && (s.includes("'") || s.includes('\u030D'));
    const swarNode = renderSwarWithSystem(s, `${key}-swar`, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit);
    return wrapBold(renderOctaveDot(swarNode, 'higher', key, hasMeend, hasKan, hasPhrases, isSmall, isT(s), hasMukri, hasGhasit));
  }

  if (piece === '|') {
    return <div key={key} className="notation-note-separator" style={{ display: 'inline-block', margin: '0 4px', height: '20px', alignSelf: 'center' }} />;
  }

  if (/^[A-Za-z]['’\u030D\u0304\u0305]?$/.test(piece)) {
    return wrapBold(renderSwarWithSystem(piece, key, notationSystem, isSmall, hasKan, hasPhrases, hasMeend, hasMukri, hasGhasit));
  }

  return <span key={key} style={isBold ? { fontWeight: 900 } : undefined}>{piece}</span>;
};

const renderToken = (
  token: StaticCellToken,
  key: string,
  notationSystem: NotationSystem,
  hasMeend: boolean,
  hasPhrases: boolean,
  hasMukri: boolean = false,
  hasGhasit: boolean = false,
  meendFullWidth: boolean = false,
  phrasesFullWidth: boolean = false
): React.ReactNode => {
  if (typeof token === 'string') {
    const trimmed = token.trim();
    if (trimmed === '/' || !trimmed) return null;

    const parts = trimmed.split(/\s+/).filter(Boolean);
    const allSwars: string[] = [];

    parts.forEach(p => {
      const swarRegex = /(\.*[A-Za-z]['’\u030D\u0304\u0305]?\.*)/g;
      const matches = p.match(swarRegex);
      if (matches) {
        allSwars.push(...matches);
      } else {
        allSwars.push(p);
      }
    });

    if (allSwars.length <= 1) {
      return renderTextPiece(trimmed, key, notationSystem, hasMeend, hasPhrases, false, false, hasMukri, hasGhasit);
    }

    return (
      <React.Fragment key={key}>
        {allSwars.map((s, idx) => (
          <span 
            key={`${key}-s-${idx}`} 
            style={{ 
              display: 'inline-block', 
              margin: '0 8px',
              position: 'relative'
            }}
          >
            {renderTextPiece(s, `${key}-s-${idx}`, notationSystem, hasMeend, hasPhrases, false, false, hasMukri, hasGhasit)}
          </span>
        ))}
      </React.Fragment>
    );
  }

  const t = token.type;
  const content = token.content || [];

  // Meend
  if (t === '/md') {
    const meendNoteCount = countMeendNotes(content);
    const meendCurveClass = getMeendCurveClass(meendNoteCount, meendFullWidth);
    return (
      <span
        key={key}
        className={`notation-meend-style ${meendCurveClass}`}
        style={{
          display: meendFullWidth ? 'block' : 'inline-block',
          verticalAlign: 'middle',
          width: meendFullWidth ? '100%' : undefined,
        }}
      >
        <div>
          {content.map((c, idx) => (
            <React.Fragment key={`${key}-md-${idx}`}>
              {renderToken(c, `${key}-md-${idx}`, notationSystem, true, hasPhrases, hasMukri, hasGhasit)}
            </React.Fragment>
          ))}
        </div>
      </span>
    );
  }

  // Phrases group (Khatka)
  if (t === '(') {
    return (
      <span
        key={key}
        className={`notation-phrases-style${phrasesFullWidth ? ' notation-phrases-span-width' : ''}`}
        style={{
          display: phrasesFullWidth ? 'block' : 'inline-block',
          verticalAlign: 'middle',
          width: phrasesFullWidth ? '100%' : undefined,
        }}
      >
        <div>
          {content
            .filter((c) => !(typeof c === 'string' && c.trim() === ')'))
            .map((c, idx) => (
              <React.Fragment key={`${key}-m-${idx}`}>
                {renderToken(c, `${key}-m-${idx}`, notationSystem, hasMeend, true, hasMukri, hasGhasit, meendFullWidth, phrasesFullWidth)}
              </React.Fragment>
            ))}
        </div>
      </span>
    );
  }

  // Kan (/kn S R / or /k ...)
  if (t === '/kn' || t === '/k') {
    const swars = content
      .filter((c): c is string => typeof c === 'string')
      .map((s) => s.trim())
      .filter((s) => s && s !== '/' && s !== ')');
    if (swars.length >= 2) {
      const superscript = swars.slice(0, -1).join('');
      const main = swars[swars.length - 1];
      return renderKan(superscript, main, key, notationSystem);
    }
    if (swars.length === 1) {
      return renderTextPiece(swars[0], key, notationSystem, hasMeend, hasPhrases, false, true, hasMukri, hasGhasit);
    }
  }

  // Ghasit
  if (t === '/gh') {
    return (
      <span key={key} className="notation-ghasit-style" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
        <div>
          {content.map((c, idx) => (
            <React.Fragment key={`${key}-gh-${idx}`}>
              {renderToken(c, `${key}-gh-${idx}`, notationSystem, true, hasPhrases, hasMukri, true, meendFullWidth, phrasesFullWidth)}
            </React.Fragment>
          ))}
        </div>
      </span>
    );
  }

  // Murki
  if (t === '/mu') {
    return (
      <span key={key} className="notation-murki-style" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2px',
          }}
        >
          {content.map((c, idx) => (
            <React.Fragment key={`${key}-mu-${idx}`}>
              {renderToken(c, `${key}-mu-${idx}`, notationSystem, hasMeend, hasPhrases, true, hasGhasit, meendFullWidth, phrasesFullWidth)}
              {idx < content.length - 1 ? ' ' : null}
            </React.Fragment>
          ))}
        </div>
      </span>
    );
  }

  // Aandolan
  if (t === '/aa') {
    return (
      <span key={key} className="notation-aandolan-style" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
        <div>
          {content.map((c, idx) => (
            <React.Fragment key={`${key}-aa-${idx}`}>
              {renderToken(c, `${key}-aa-${idx}`, notationSystem, true, hasPhrases, hasMukri, hasGhasit, meendFullWidth, phrasesFullWidth)}
            </React.Fragment>
          ))}
        </div>
      </span>
    );
  }

  // Bracket (Curly)
  if (t === '{') {
    return (
      <span key={key} className="notation-curly-bracket-container" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', verticalAlign: 'middle', position: 'relative' }}>
        <span className="curly-bracket-char" style={{ fontSize: '1.2em', fontWeight: 500, color: '#333' }}>{'{'}</span>
        <span className="curly-bracket-content" style={{ display: 'inline-flex', alignItems: 'center' }}>
          {content
            .filter((c) => !(typeof c === 'string' && c.trim() === '}'))
            .map((c, idx) => (
              <React.Fragment key={`${key}-cb-${idx}`}>
                {renderToken(c, `${key}-cb-${idx}`, notationSystem, hasMeend, hasPhrases, false, false, meendFullWidth, phrasesFullWidth)}
              </React.Fragment>
            ))}
        </span>
        <span className="curly-bracket-char" style={{ fontSize: '1.2em', fontWeight: 500, color: '#333' }}>{'}'}</span>
      </span>
    );
  }

  return (
    <React.Fragment key={key}>
      {content.map((c, idx) => (
        <React.Fragment key={`${key}-g-${idx}`}>
          {renderToken(c, `${key}-g-${idx}`, notationSystem, hasMeend, hasPhrases, hasMukri, hasGhasit, meendFullWidth, phrasesFullWidth)}
          {idx < content.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </React.Fragment>
  );
};

const renderCellFromTokens = (
  tokens: StaticCellToken[],
  notationSystem: NotationSystem,
  showDottedNoteSeparators: boolean,
  meendFullWidth: boolean = false,
): { node: React.ReactNode; hasMeend: boolean; hasPhrases: boolean; isMultiNote: boolean } => {
  const cellHasMeend = hasTokenType(tokens, '/md') || hasTokenType(tokens, '/gh') || hasTokenType(tokens, '/aa');
  const cellHasPhrases = hasTokenType(tokens, '(');
  const cellHasMukri = hasTokenType(tokens, '/mu');
  const cellHasGhasit = hasTokenType(tokens, '/gh');
  const meendStretch = meendFullWidth;
  const phrasesStretch = meendFullWidth || cellHasPhrases;

  if (showDottedNoteSeparators) {
    const pieces: { node: React.ReactNode; isPipe: boolean }[] = [];

    tokens.forEach((t, tokenIdx) => {
      if (typeof t === 'string') {
        if (t.trim() === '/') return;
        const parts = t.split(/\s+/).filter(Boolean);
        parts.forEach((p, partIdx) => {
          const n = renderTextPiece(p, `p-${tokenIdx}-${partIdx}`, notationSystem, cellHasMeend, cellHasPhrases, false, false, cellHasMukri, cellHasGhasit);
          if (n !== null && n !== undefined) {
            pieces.push({ node: n, isPipe: p === '|' });
          }
        });
        return;
      }

      const n = renderToken(t, `t-${tokenIdx}`, notationSystem, cellHasMeend, cellHasPhrases, cellHasMukri, cellHasGhasit, meendStretch, phrasesStretch);
      if (n !== null && n !== undefined) {
        pieces.push({ node: n, isPipe: false });
      }
    });

    if (pieces.length > 1) {
      return {
        hasMeend: cellHasMeend,
        hasPhrases: cellHasPhrases,
        isMultiNote: true,
        node: (
          <div
            className="notation-multi-note-container"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              width: '100%',
              minWidth: 'fit-content',
              flexWrap: 'nowrap',
            }}
          >
            {pieces.map((piece, idx) => (
              <React.Fragment key={`mp-${idx}`}>
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{piece.node}</div>
                {idx < pieces.length - 1 && !piece.isPipe && !pieces[idx + 1].isPipe && (
                  <div className="notation-note-separator" style={{ alignSelf: 'center', margin: '0' }} />
                )}
              </React.Fragment>
            ))}
          </div>
        ),
      };
    }
  }

  const node = (
    <>
      {tokens.map((t, idx) => (
        <React.Fragment key={`t-${idx}`}>
          {renderToken(t, `t-${idx}`, notationSystem, cellHasMeend, cellHasPhrases, cellHasMukri, cellHasGhasit, meendStretch, phrasesStretch)}
          {idx < tokens.length - 1 ? ' ' : null}
        </React.Fragment>
      ))}
    </>
  );

  return { node, hasMeend: cellHasMeend, hasPhrases: cellHasPhrases, isMultiNote: false };
};



export interface NotationSection {
  label: string;
  rows: Array<{ key: string; cells: StaticNotationCell[] }>;
}

export interface NotationTableNewProps {
  cells?: StaticNotationCell[]; // Make optional as we might use sections
  beatsPerCycle?: number;
  sectionLabel?: string;
  rows?: Array<{ key: string; cells: StaticNotationCell[] }>;
  sections?: NotationSection[];
  notationSystem?: NotationSystem;
  showDottedNoteSeparators?: boolean;
  renderSectionAction?: (sectionLabel: string, sectionIndex: number) => React.ReactNode;
  hideHeader?: boolean;
  containerStyle?: React.CSSProperties;
  onSectionReorder?: (fromIndex: number, toIndex: number) => void;
  isFullscreenMode?: boolean;
  activeBeatIndex?: number;
  onBeatClick?: (beatIndex: number) => void;
  taalName?: string;
  isAalap?: boolean;
  percussionBolGroups?: BolGroupForManage[];
}


type RowKind = 'swar' | 'bol' | 'lyrics' | 'stroke' | 'finger' | 'other';

const getRowKind = (key: string): RowKind => {
  const k = key.trim().toLowerCase();
  if (k === 'swar' || k === 'notation' || k.startsWith('swar-')) return 'swar';
  const percussionKeys = [
    'bol', 'tabla', 'pakhawaj', 'mridangam',
    'pakhawajbol', 'mridangambol',
    'pakhawaj-bol', 'mridangam-bol', 'layakari',
    'kanjira', 'ghatam', 'thavil', 'konnakol'
  ];
  if (percussionKeys.some(pk => k === pk || k.startsWith(pk + '-') || k.startsWith(pk + 's'))) return 'bol';
  if (k === 'lyrics' || k === 'lyric' || k.startsWith('lyrics-') || k.startsWith('lyric-')) return 'lyrics';
  if (k === 'stroke' || k === 'strokes' || k.startsWith('stroke-')) return 'stroke';
  if (k === 'finger' || k === 'fingering' || k.startsWith('finger-')) return 'finger';
  return 'other';
};

const flattenTokensToText = (tokens: StaticCellToken[]): string => {
  const parts: string[] = [];

  const walk = (t: StaticCellToken) => {
    if (typeof t === 'string') {
      const trimmed = t.trim();
      if (trimmed === '/' || trimmed === '(' || trimmed === ')') return;
      const s = t.replace(/\s+/g, ' ').trim();
      if (s) parts.push(s);
      return;
    }
    (t.content || []).forEach(walk);
  };

  tokens.forEach(walk);
  return parts.join(' ').trim();
};

type BeatCell =
  | { kind: 'simple'; tokens: StaticCellToken[] }
  | { kind: 'span'; span: number; content: StaticCellToken[] };

const NotationTableNew: React.FC<NotationTableNewProps> = ({
  cells,
  beatsPerCycle = 16,
  sectionLabel = 'Sthayi',
  rows,
  sections,
  notationSystem = 'hindustani_bhatkhande',
  showDottedNoteSeparators = false,
  renderSectionAction,
  hideHeader = false,
  containerStyle,
  onSectionReorder,
  isFullscreenMode = false,
  activeBeatIndex,
  onBeatClick,
  taalName = '',
  isAalap = false,
  percussionBolGroups = [],
}) => {
  const [draggedSectionIndex, setDraggedSectionIndex] = useState<number | null>(null);
  const [dragOverSectionIndex, setDragOverSectionIndex] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  
  const beatColors = useMemo(() => {
    const colors = new Map<number, string>();
    let colorIndex = 0;
    for (let b = 1; b <= beatsPerCycle; b++) {
      const m = getBeatMarker(b, taalName);
      if (m && b > 1) {
        colorIndex = (colorIndex + 1) % 2;
      }
      colors.set(b, ['#9FA8DA', '#80CBC4'][colorIndex]);
    }
    return colors;
  }, [beatsPerCycle, taalName]);

  const getBeatColStyle = (beat: number) => {
    const color = beatColors.get(beat);
    if (!color) return {};
    
    let rgba = '';
    if (color === '#9FA8DA') rgba = 'rgba(159, 168, 218, 0.15)';
    else if (color === '#80CBC4') rgba = 'rgba(128, 203, 196, 0.15)';
    
    return rgba ? { backgroundColor: rgba } : {};
  };

  const bolMap = useMemo(() => {
    const map = new Map<string, { en: string; hi: string }>();
    const allGroups = [...TABLA_BOL_GROUPS, ...PAKHAVAJ_BOL_GROUPS, ...MRIDANGAM_BOL_GROUPS, ...percussionBolGroups];
    
    const add = (en: string, hi: string) => {
      if (!en || !hi) return;
      const dual = { en, hi };
      map.set(en.toLowerCase(), dual);
      map.set(hi, dual);
      const commonPhoneticEn = en.replace(/-/g, '').replace(/ṭ/g, 't').replace(/dh/g, 'd').toLowerCase();
      if (!map.has(commonPhoneticEn)) map.set(commonPhoneticEn, dual);
      
      const noSpecialEn = en.replace(/[-ṭ]/gi, '').toLowerCase();
      if (!map.has(noSpecialEn)) map.set(noSpecialEn, dual);
    };

    allGroups.forEach(g => {
      if (g && (g as any).mainBol) {
        add((g as any).mainBol.en, (g as any).mainBol.hi);
        (g as any).additionalBols?.forEach((a: any) => add(a.en, a.hi));
      }
    });

    return map;
  }, [percussionBolGroups]);

  const renderPercussionCellFromTokens = useCallback((
    tokens: StaticCellToken[],
    showDottedNoteSeparators: boolean,
  ): { node: React.ReactNode; isMultiNote: boolean } => {
    const pieces: { node: React.ReactNode; isPipe: boolean }[] = [];

    const walk = (t: StaticCellToken, key: string) => {
      if (typeof t === 'string') {
        const parts = t.split(/\s+/).filter(Boolean);
        parts.forEach((p, idx) => {
          if (p === '|') {
            pieces.push({
              node: <div key={`${key}-${idx}`} className="notation-note-separator" style={{ display: 'inline-block', margin: '0 4px', height: '20px', alignSelf: 'center' }} />,
              isPipe: true,
            });
            return;
          }
          const isBold = p.startsWith('*');
          const display = isBold ? p.substring(1) : p;
          
          if (display) {
            const translateBolNode = (bol: string): React.ReactNode => {
              if (bol === '.') return '\u2022';
              if (bol === '-') return (
                <>
                  <span>-</span>
                  <span>-</span>
                </>
              );
              
              if (/^[Sऽ]\s*\d*$/i.test(bol)) {
                return (
                  <>
                    <span style={{ fontSize: '0.85em' }}>{bol.replace(/ऽ/g, 'S')}</span>
                    <span style={{ fontSize: '0.85em' }}>{bol.replace(/S/gi, 'ऽ')}</span>
                  </>
                );
              }
              const lookupKey = bol.toLowerCase();
              const dual = bolMap.get(lookupKey);
              if (dual) {
                const isHiInput = bol === dual.hi;
                return (
                  <>
                    <span style={{ fontSize: '1rem' }}>{renderBolText(bol)}</span>
                    <span style={{ fontSize: '0.85rem' }}>
                      {isHiInput ? renderBolText(dual.en) : renderBolText(dual.hi)}
                    </span>
                  </>
                );
              }

              if (bol.includes('-')) {
                const subParts = bol.split('-');
                const translatedSubParts = subParts.map(p => {
                  if (!p.trim()) return { en: '', hi: '' };
                  const d = bolMap.get(p.toLowerCase().trim());
                  if (d) {
                    const isHi = p.trim() === d.hi;
                    return {
                      en: isHi ? d.en : p.trim(),
                      hi: isHi ? p.trim() : d.hi
                    };
                  }
                  return { en: p.trim(), hi: p.trim() };
                });

                const anyFound = translatedSubParts.some((p, i) => p.en !== subParts[i] || p.hi !== subParts[i]);
                if (anyFound) {
                  return (
                    <>
                      <span style={{ fontSize: '1rem' }}>
                        {translatedSubParts.map((p, pIdx) => (
                          <React.Fragment key={pIdx}>
                            {pIdx > 0 && '-'}
                            {renderBolText(p.en)}
                          </React.Fragment>
                        ))}
                      </span>
                      <span style={{ fontSize: '0.85rem' }}>
                        {translatedSubParts.map((p, pIdx) => (
                          <React.Fragment key={pIdx}>
                            {pIdx > 0 && '-'}
                            {renderBolText(p.hi)}
                          </React.Fragment>
                        ))}
                      </span>
                    </>
                  );
                }
              }

              return <span>{renderBolText(bol)}</span>;
            };

            pieces.push({
              node: (
                <span key={`${key}-${idx}`} style={{ 
                  fontWeight: isBold ? 900 : 500,
                  ...(display === '.' ? { 
                    fontSize: '1.4em',
                    display: 'inline-block',
                    transform: 'translateY(4px)',
                    margin: '0 -4px'
                  } : {}),
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  verticalAlign: 'middle',
                  gap: '2px'
                }}>
                  {translateBolNode(display)}
                </span>
              ),
              isPipe: false,
            });
          }
        });
        return;
      }
      if (t.content) {
        t.content.forEach((child, cidx) => walk(child, `${key}-${cidx}`));
      }
    };

    tokens.forEach((t, idx) => walk(t, `p-${idx}`));

    if (pieces.length === 0) return { node: null, isMultiNote: false };

    if (pieces.length > 1 && showDottedNoteSeparators) {
      return {
        isMultiNote: true,
        node: (
          <div
            className="notation-multi-note-container"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              width: '100%',
              minWidth: 'fit-content',
              flexWrap: 'nowrap',
            }}
          >
            {pieces.map((piece, idx) => (
              <React.Fragment key={`mp-${idx}`}>
                <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{piece.node}</div>
                {idx < pieces.length - 1 && !piece.isPipe && !pieces[idx + 1].isPipe && (
                  <div className="notation-note-separator" style={{ alignSelf: 'center', margin: '0' }} />
                )}
              </React.Fragment>
            ))}
          </div>
        ),
      };
    }

    return {
      isMultiNote: pieces.length > 1,
      node: (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'nowrap' }}>
          {pieces.map(p => p.node)}
        </div>
      ),
    };
  }, [bolMap]);

  React.useEffect(() => {
    if (activeBeatIndex === undefined || activeBeatIndex === null || !containerRef.current) return;

    const activeCell = containerRef.current.querySelector(`[data-absolute-beat="${activeBeatIndex}"]`);

    if (activeCell) {
      activeCell.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center'
      });
    }
  }, [activeBeatIndex]);

  const effectiveSections = useMemo(() => {
    if (sections && sections.length > 0) return sections;
    if (rows && rows.length > 0) return [{ label: sectionLabel, rows }];
    return [{ label: sectionLabel, rows: [{ key: 'default', cells: cells || [] }] }];
  }, [sections, rows, cells, sectionLabel]);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (!onSectionReorder) return;
    setDraggedSectionIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (!onSectionReorder || draggedSectionIndex === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverSectionIndex !== index) {
      setDragOverSectionIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (!onSectionReorder || draggedSectionIndex === null) return;

    if (draggedSectionIndex !== index) {
      onSectionReorder(draggedSectionIndex, index);
    }
    setDraggedSectionIndex(null);
    setDragOverSectionIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedSectionIndex(null);
    setDragOverSectionIndex(null);
  };

  const sectionData = useMemo(() => {
    return effectiveSections.map(section => {
      const rowMaps = new Map<string, Map<number, BeatCell>>();
      let maxBeatCoveredAcrossRows = 1;

      section.rows.forEach((row) => {
        const byBeat = new Map<number, BeatCell>();
        let maxBeatCovered = 1;

        row.cells.forEach((c) => {
          const tokens = c.data && c.data.length > 0 ? c.data : [];
          const firstToken = tokens.find((t) => t !== null && t !== undefined);
          if (firstToken && typeof firstToken !== 'string') {
            const span = parseSpanType(firstToken.type);
            if (span) {
              byBeat.set(c.beatIndex, { kind: 'span', span, content: firstToken.content || [] });
              maxBeatCovered = Math.max(maxBeatCovered, c.beatIndex + span - 1);
              return;
            }
          }
          byBeat.set(c.beatIndex, { kind: 'simple', tokens });
          maxBeatCovered = Math.max(maxBeatCovered, c.beatIndex);
        });

        maxBeatCoveredAcrossRows = Math.max(maxBeatCoveredAcrossRows, maxBeatCovered);
        rowMaps.set(row.key, byBeat);
      });

      const totalBeats = Math.max(beatsPerCycle, maxBeatCoveredAcrossRows);
      const beats = Array.from({ length: totalBeats }, (_, i) => i + 1);

      const normalizedRowMaps = new Map<string, Map<number, BeatCell>>();
      section.rows.forEach((row) => {
        const byBeat = rowMaps.get(row.key) ?? new Map<number, BeatCell>();
        const beatMap = new Map<number, BeatCell>();
        beats.forEach((beat) => {
          beatMap.set(beat, byBeat.get(beat) ?? { kind: 'simple', tokens: [] });
        });
        normalizedRowMaps.set(row.key, beatMap);
      });

      return {
        section,
        beatNumbers: beats,
        beatToCellByRow: normalizedRowMaps,
        maxBeat: maxBeatCoveredAcrossRows
      };
    });
  }, [effectiveSections, beatsPerCycle]);

  const rowHasAnyContent = (rowCells: StaticNotationCell[]): boolean => {
    return rowCells.some((c) => {
      const text = flattenTokensToText(c.data || []);
      return text.length > 0;
    });
  };

  const cycleBeatNumbers = Array.from({ length: beatsPerCycle }, (_, i) => i + 1);

  return (
    <div className="notation-table-container" style={containerStyle} ref={containerRef}>
      <table className="notation-table notation-grid-table" data-taal={taalName.toLowerCase()}>
        {!hideHeader && (
          <thead>
            <tr>
              <th className="notation-col-section-header" style={{ paddingLeft: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'space-around' }}>
                  {!isFullscreenMode && (
                    <button
                      className="notation-header-fullscreen-button"
                      onClick={() => setIsFullscreen(true)}
                      title="View in fullscreen"
                      type="button"
                    >
                      <MdFullscreen />
                    </button>
                  )}
                  {!isAalap && <span className="beat-number-text">Beat</span>}
                </div>
              </th>
              {cycleBeatNumbers.map((beat) => {
                const marker = getBeatMarker(beat, taalName);
                return (
                  <th 
                    key={beat} 
                    className="notation-col-beat-header" 
                    data-beat={beat}
                    style={{ backgroundColor: beatColors.get(beat) }}
                  >
                    <div className="beat-header-container">
                      {!isAalap && <span className="beat-number">{beat}</span>}
                      {!isAalap && (
                        <span className="beat-marker-small">
                          {marker === 'X' ? (beat === 1 ? <span style={{ fontWeight: 700, fontSize: '14px' }}>X</span> : <PiHandsClapping size={18} />) : (marker === 'O' ? <span style={{ fontWeight: 700, fontSize: '14px' }}>O</span> : (marker || '\u00A0'))}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
              {renderSectionAction && <th className="notation-col-actions-header" style={{ width: '40px' }}></th>}
            </tr>
          </thead>
        )}
        {sectionData.map((data, sectionIndex) => {
          const { section, beatNumbers, beatToCellByRow } = data;

          const contentfulRows = section.rows.filter((row) => rowHasAnyContent(row.cells));

          const swarRowKey = contentfulRows.find((row) => getRowKind(row.key) === 'swar')?.key ?? null;
          const bolRowKey = contentfulRows.find((row) => getRowKind(row.key) === 'bol')?.key ?? null;
          const primaryRowKey = swarRowKey || bolRowKey;

          const strokeRowKey = contentfulRows.find((row) => getRowKind(row.key) === 'stroke')?.key ?? null;
          const mergeStrokeIntoPrimary = Boolean(primaryRowKey && strokeRowKey);

          const rowsToRender = mergeStrokeIntoPrimary
            ? contentfulRows.filter((row) => row.key !== strokeRowKey)
            : contentfulRows;

          const getStrokeText = (beat: number): string | null => {
            if (!mergeStrokeIntoPrimary || !strokeRowKey) return null;
            const byBeat = beatToCellByRow.get(strokeRowKey);
            if (!byBeat) return null;
            const cell = byBeat.get(beat);
            if (!cell) return null;
            const tokens = cell.kind === 'span'
              ? (cell.content && cell.content.length > 0 ? cell.content : [])
              : (cell.tokens && cell.tokens.length > 0 ? cell.tokens : []);
            const text = flattenTokensToText(tokens);
            return text || null;
          };

          const numCycles = Math.ceil(Math.max(beatNumbers.length, 1) / beatsPerCycle);
          const cycleIndices = Array.from({ length: numCycles }, (_, i) => i);
          const totalRowSpan = numCycles * rowsToRender.length;

          const isDragging = draggedSectionIndex === sectionIndex;
          const isDragOver = dragOverSectionIndex === sectionIndex;

          return (
            <tbody
              key={sectionIndex}
              onDragOver={(e) => handleDragOver(e, sectionIndex)}
              onDrop={(e) => handleDrop(e, sectionIndex)}
              style={{
                opacity: isDragging ? 0.5 : 1,
                backgroundColor: isDragOver ? 'rgba(0, 0, 0, 0.05)' : undefined,
                borderTop: isDragOver ? '2px solid #000000' : undefined,
                transition: 'opacity 0.2s, background-color 0.2s',
                pageBreakInside: 'avoid'
              }}
            >
              {cycleIndices.map((cycleIndex) => (
                <React.Fragment key={`${sectionIndex}-${cycleIndex}`}>
                  {rowsToRender.map((row, rowIdx) => {
                    const beatToCell = beatToCellByRow.get(row.key) ?? new Map<number, BeatCell>();
                    const originalRowKind = getRowKind(row.key);
                    const isPrimary = row.key === primaryRowKey;
                    const rowKind = originalRowKind;

                    const rowClass =
                      rowKind === 'swar'
                        ? 'notation-row-notation'
                        : rowKind === 'bol'
                          ? 'notation-row-bol'
                          : rowKind === 'lyrics'
                            ? 'notation-row-lyric'
                            : rowKind === 'stroke'
                              ? 'notation-row-stroke'
                              : 'notation-row-notation';

                    return (
                      <tr 
                        key={`${sectionIndex}-${cycleIndex}-${row.key}`} 
                        className={rowClass}
                        style={{ pageBreakInside: 'avoid' }}
                      >
                        {cycleIndex === 0 && rowIdx === 0 && (
                          <td className="notation-col-section-label" rowSpan={totalRowSpan}>
                            <div style={{ display: 'flex', alignItems: 'center', height: '100%', gap: '8px' }}>
                              {onSectionReorder && (
                                <div
                                  draggable={true}
                                  onDragStart={(e) => handleDragStart(e, sectionIndex)}
                                  onDragEnd={handleDragEnd}
                                  style={{ cursor: 'move', color: '#9ca3af', display: 'flex', alignItems: 'center' }}
                                  title="Drag to reorder"
                                >
                                  <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
                                    <circle cx="3" cy="3" r="1.5" />
                                    <circle cx="3" cy="8" r="1.5" />
                                    <circle cx="7" cy="3" r="1.5" />
                                    <circle cx="7" cy="8" r="1.5" />
                                    <circle cx="3" cy="13" r="1.5" />
                                    <circle cx="7" cy="13" r="1.5" />
                                  </svg>
                                </div>
                              )}
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                                <div className="notation-section-label-text">{section.label}</div>
                              </div>
                            </div>
                          </td>
                        )}

                        {(() => {
                          const tds: React.ReactNode[] = [];
                          let i = 0;
                          while (i < beatsPerCycle) {
                            const relativeBeat = i + 1;
                            const absoluteBeat = cycleIndex * beatsPerCycle + relativeBeat;
                            const cell = beatToCell.get(absoluteBeat) ?? { kind: 'simple', tokens: [] };

                            if (cell.kind === 'span') {
                              const span = cell.span;
                              const effectiveSpan = Math.min(span, beatsPerCycle - i);
                              const spanTokens = cell.content && cell.content.length > 0 ? cell.content : [];
                              const text = flattenTokensToText(spanTokens);
                              const strokeText = rowKind === 'swar' ? getStrokeText(absoluteBeat) : null;
                              const hasStroke = Boolean(strokeText);
                              const renderedSwar = rowKind === 'swar'
                                ? renderCellFromTokens(spanTokens, notationSystem, showDottedNoteSeparators, effectiveSpan > 1)
                                : null;

                              tds.push(
                                <td
                                  key={`${row.key}-beat-${absoluteBeat}`}
                                  className={[
                                    rowKind === 'swar' ? 'notation-col-swar' :
                                      rowKind === 'bol' ? 'notation-col-tabla' :
                                        'notation-col-lyric',
                                    rowKind === 'swar' ? 'notation-cell-with-content' : '',
                                    rowKind === 'swar' && hasStroke ? 'notation-cell-with-stroke' : '',
                                    (activeBeatIndex !== undefined && activeBeatIndex >= absoluteBeat && activeBeatIndex < absoluteBeat + effectiveSpan) ? 'notation-active-beat' : '',
                                  ].filter(Boolean).join(' ')}
                                  colSpan={effectiveSpan}
                                  style={{
                                    ...(effectiveSpan > 1 ? { boxShadow: 'inset 0 0 0 0.5px #636363' } : {}),
                                    cursor: onBeatClick ? 'pointer' : undefined,
                                    ...getBeatColStyle(((absoluteBeat - 1) % beatsPerCycle) + 1),
                                  }}
                                  data-absolute-beat={absoluteBeat}
                                  onClick={() => onBeatClick?.(absoluteBeat)}
                                >
                                  {rowKind === 'swar' ? (
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                                      <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: ((renderedSwar?.hasMeend && effectiveSpan > 1) || renderedSwar?.hasPhrases) ? 'stretch' : 'center', gap: '10px' }}>
                                        {renderedSwar?.node}
                                      </div>
                                      {strokeText && (
                                        <div className="notation-stroke-container">
                                          <div className="notation-stroke-value">{strokeText}</div>
                                        </div>
                                      )}
                                    </div>
                                  ) : rowKind === 'stroke' ? (
                                    text ? (
                                      <div className="notation-stroke-container">
                                        <div className="notation-stroke-value">{text}</div>
                                      </div>
                                    ) : null
                                  ) : rowKind === 'lyrics' ? (
                                    <div style={{ whiteSpace: 'pre-line' }}>{text}</div>
                                  ) : rowKind === 'bol' ? (
                                    renderPercussionCellFromTokens(spanTokens, showDottedNoteSeparators).node
                                  ) : (
                                    text
                                  )}
                                </td>
                              );
                              i += effectiveSpan;
                              continue;
                            }

                            const tokens = cell.tokens && cell.tokens.length > 0 ? cell.tokens : [];
                            const text = flattenTokensToText(tokens);
                            const strokeText = rowKind === 'swar' ? getStrokeText(absoluteBeat) : null;
                            const hasStroke = Boolean(strokeText);
                            const renderedSwar = rowKind === 'swar' ? renderCellFromTokens(tokens, notationSystem, showDottedNoteSeparators) : null;

                            tds.push(
                              <td
                                key={`${row.key}-beat-${absoluteBeat}`}
                                className={[
                                  rowKind === 'swar' ? 'notation-col-swar' :
                                    rowKind === 'bol' ? 'notation-col-tabla' :
                                      'notation-col-lyric',
                                  rowKind === 'swar' ? 'notation-cell-with-content' : '',
                                  rowKind === 'swar' && hasStroke ? 'notation-cell-with-stroke' : '',
                                  activeBeatIndex === absoluteBeat ? 'notation-active-beat' : '',
                                ].filter(Boolean).join(' ')}
                                data-absolute-beat={absoluteBeat}
                                onClick={() => onBeatClick?.(absoluteBeat)}
                                style={{ 
                                  cursor: onBeatClick ? 'pointer' : undefined,
                                  ...getBeatColStyle(((absoluteBeat - 1) % beatsPerCycle) + 1),
                                }}
                              >
                                {rowKind === 'swar' ? (
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                                    <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: renderedSwar?.hasPhrases ? 'stretch' : 'center' }}>
                                      {renderedSwar?.node}
                                    </div>
                                    {strokeText && (
                                      <div className="notation-stroke-container">
                                        <div className="notation-stroke-value">{strokeText}</div>
                                      </div>
                                    )}
                                  </div>
                                ) : rowKind === 'stroke' ? (
                                  text ? (
                                    <div className="notation-stroke-container">
                                      <div className="notation-stroke-value">{text}</div>
                                    </div>
                                  ) : null
                                ) : rowKind === 'lyrics' ? (
                                  <div style={{ whiteSpace: 'pre-line' }}>{text}</div>
                                ) : rowKind === 'bol' ? (
                                  renderPercussionCellFromTokens(tokens, showDottedNoteSeparators).node
                                ) : (
                                  text
                                )}
                              </td>
                            );
                            i += 1;
                          }
                          return tds;
                        })()}

                        {cycleIndex === 0 && rowIdx === 0 && renderSectionAction && (
                          <td className="notation-col-actions" rowSpan={totalRowSpan}>
                            {renderSectionAction(section.label, sectionIndex)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          );
        })}
      </table>
      {isFullscreen && typeof document !== 'undefined' && createPortal(
        <div className="notation-fullscreen-modal">
          <div className="notation-fullscreen-header">
            <h2>Notation View</h2>
            <button
              className="notation-fullscreen-close"
              onClick={() => setIsFullscreen(false)}
              aria-label="Close fullscreen"
            >
              <MdClose />
            </button>
          </div>
          <div className="notation-fullscreen-content">
            <div className="notation-fullscreen-table">
              <NotationTableNew
                cells={cells}
                beatsPerCycle={beatsPerCycle}
                sectionLabel={sectionLabel}
                rows={rows}
                sections={sections}
                notationSystem={notationSystem}
                showDottedNoteSeparators={showDottedNoteSeparators}
                renderSectionAction={renderSectionAction}
                hideHeader={false}
                onSectionReorder={onSectionReorder}
                isFullscreenMode={true}
                activeBeatIndex={activeBeatIndex}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default NotationTableNew;
