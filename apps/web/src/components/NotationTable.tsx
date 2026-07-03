import React, { useCallback, useState, useMemo, useRef, useEffect, useImperativeHandle, forwardRef } from 'react';
import { createPortal } from 'react-dom';
import { MdInfoOutline, MdFullscreen, MdFullscreenExit } from 'react-icons/md';
import { PiHandsClapping } from 'react-icons/pi';
import { FiMoreVertical, FiEdit2, FiCopy, FiTrash2 } from 'react-icons/fi';
import { MdDragIndicator } from 'react-icons/md';
import type { IndianClassicalNotation, NotationEntry, NotationRow } from '../utils/indianClassicalNotation';
import type { NotationSystem } from '../utils/notationSystemConfig';
import { reorderRaagNotationRows } from '../services/raagService';
import { getBeatMarker } from '../utils/taalStructure';
import './NotationTable.css';


const isCarnatic = (system: NotationSystem): boolean => system === 'carnatic';

const isHindustani = (system: NotationSystem): boolean =>
  system === 'hindustani_bhatkhande' || system === 'paluskar';

const KOMAL_SWARS = ['R', 'G', 'D', 'N'];

const isKomalSwar = (swar: string): boolean => {
  const upperSwar = swar.toUpperCase().replace(/[.'_]/g, '');
  return KOMAL_SWARS.includes(upperSwar);
};

const formatSwarForSystem = (
  swar: string,
  isKomal: boolean,
  notationSystem: NotationSystem
): { displaySwar: string; showUnderscore: boolean; showTeevraMaLine: boolean } => {
  const cleanSwar = swar.replace(/[.'_]/g, '').toUpperCase();
  const isTeevraMa = swar.includes("'") && cleanSwar === 'M';
  const isShuddMa = cleanSwar === 'M' && !isTeevraMa;

  if (isCarnatic(notationSystem)) {
    if (isKomal && KOMAL_SWARS.includes(cleanSwar)) {
      return { displaySwar: cleanSwar.toLowerCase(), showUnderscore: false, showTeevraMaLine: false };
    }
    if (isShuddMa) {
      return { displaySwar: 'm', showUnderscore: false, showTeevraMaLine: false };
    }
    if (isTeevraMa) {
      return { displaySwar: 'M', showUnderscore: false, showTeevraMaLine: false };
    }
    return { displaySwar: cleanSwar, showUnderscore: false, showTeevraMaLine: false };
  } else {
    if (isKomal && KOMAL_SWARS.includes(cleanSwar)) {
      return { displaySwar: cleanSwar, showUnderscore: true, showTeevraMaLine: false };
    }
    if (isTeevraMa) {
      return { displaySwar: 'M', showUnderscore: false, showTeevraMaLine: true };
    }
    return { displaySwar: cleanSwar, showUnderscore: false, showTeevraMaLine: false };
  }
};

interface NotationTableProps {
  notation: IndianClassicalNotation;
  showBeat?: boolean;
  showLyric?: boolean;
  showSwar?: boolean;
  showTabla?: boolean;
  showSitar?: boolean;
  showSarod?: boolean;
  showSantoor?: boolean;
  instrumentType?: 'vocal' | 'sitar' | 'sarod' | 'santoor';
  beatsPerCycle?: number;
  notationEntryId?: string;
  isInstructor?: boolean;
  onActionMenuToggle?: (entryId: string | null) => void;
  isActionMenuOpen?: boolean;
  onEdit?: (rowIndex?: number, row?: NotationRow) => void;
  onDuplicate?: (rowIndex?: number) => void;
  onDelete?: (rowIndex?: number) => void;
  onRowsReordered?: () => void;
  raagId?: string;
  notationSystem?: NotationSystem;
  taalName?: string;
}

export interface NotationTableRef {
  toggleFullscreen: () => void;
  scrollToBeat?: (beat: number) => void;
}

const NotationTable = forwardRef(function NotationTableComponent(
  props: NotationTableProps,
  ref: React.Ref<NotationTableRef>
) {
  const notation = props.notation;
  const showLyric = props.showLyric ?? true;
  const showSwar = props.showSwar ?? true;
  const showTabla = props.showTabla ?? true;
  const showSitar = props.showSitar ?? false;
  const showSarod = props.showSarod ?? false;
  const showSantoor = props.showSantoor ?? false;
  const instrumentType = props.instrumentType ?? 'vocal';
  const beatsPerCycle = props.beatsPerCycle;
  const notationEntryId = props.notationEntryId;
  const isInstructor = props.isInstructor ?? false;
  const onActionMenuToggle = props.onActionMenuToggle;
  const isActionMenuOpen = props.isActionMenuOpen ?? false;
  const onEdit = props.onEdit;
  const onDuplicate = props.onDuplicate;
  const onDelete = props.onDelete;
  const onRowsReordered = props.onRowsReordered;
  const raagId = props.raagId;
  const notationSystem = props.notationSystem ?? 'hindustani_bhatkhande';
  const taalName = props.taalName ?? '';
  const [popupInfo, setPopupInfo] = useState<{ text: string; x: number; y: number; showAbove?: boolean } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fullscreenButtonWrapperRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number; showAbove?: boolean } | null>(null);
  const [clickedButtonRect, setClickedButtonRect] = useState<DOMRect | null>(null);
  const [activeMenuRowIndex, setActiveMenuRowIndex] = useState<number | null>(null);
  const [activeMenuRow, setActiveMenuRow] = useState<NotationRow | undefined>(undefined);
  const [draggedRowIndex, setDraggedRowIndex] = useState<number | null>(null);
  const [dragOverRowIndex, setDragOverRowIndex] = useState<number | null>(null);
  const [localNotationRows, setLocalNotationRows] = useState<NotationRow[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useImperativeHandle(ref, () => ({
    toggleFullscreen: () => {
      setIsFullscreen(true);
    },
    scrollToBeat: (beat: number) => {
      const container = containerRef.current;
      if (!container || !Number.isFinite(beat)) return;

      const header = container.querySelector<HTMLTableCellElement>(
        `.notation-grid-table th[data-beat="${beat}"]`
      );

      if (!header) return;

      const containerRect = container.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();

      const currentScrollLeft = container.scrollLeft;
      const offsetWithinContainer = headerRect.left - containerRect.left;
      const targetCenter =
        currentScrollLeft + offsetWithinContainer - container.clientWidth / 2 + headerRect.width / 2;

      container.scrollTo({
        left: Math.max(0, targetCenter),
        behavior: 'smooth',
      });
    },
  }));


  useEffect(() => {
    if (isActionMenuOpen && clickedButtonRect) {
      const calculateMenuPosition = (rect: DOMRect) => {
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        const menuHeight = 120;
        const menuWidth = 140;
        const offset = 4;

        const spaceBelow = viewportHeight - rect.bottom;
        const spaceAbove = rect.top;
        const showAbove = spaceBelow < menuHeight && spaceAbove > spaceBelow;

        let top: number;
        if (showAbove) {
          top = rect.top - menuHeight - offset;
        } else {
          top = rect.bottom + offset;
        }

        top = Math.max(10, Math.min(top, viewportHeight - menuHeight - 10));

        let left = rect.right - menuWidth;
        if (left < 10) {
          left = Math.max(10, rect.left);
        }

        if (left + menuWidth > viewportWidth - 10) {
          left = Math.max(10, viewportWidth - menuWidth - 10);
        }

        return { top, left, showAbove };
      };

      setMenuPosition(calculateMenuPosition(clickedButtonRect));

      const handleScrollOrResize = () => {
        if (clickedButtonRect) {
          setMenuPosition(calculateMenuPosition(clickedButtonRect));
        }
      };

      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);

      return () => {
        window.removeEventListener('scroll', handleScrollOrResize, true);
        window.removeEventListener('resize', handleScrollOrResize);
      };
    } else {
      setMenuPosition(null);
    }
  }, [isActionMenuOpen, clickedButtonRect]);


  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const element = target as Element;
      if (menuRef.current && menuRef.current.contains(target)) {
        const menuItem = element.closest('.notation-actions-menu-item');
        if (menuItem) {
          return;
        }
        return;
      }

      if (isActionMenuOpen && onActionMenuToggle) {
        setClickedButtonRect(null);
        setActiveMenuRowIndex(null);
        setActiveMenuRow(undefined);
        onActionMenuToggle(null);
      }
    };

    if (isActionMenuOpen) {
      const timeoutId = setTimeout(() => {
        document.addEventListener('click', handleClickOutside);
        document.addEventListener('touchend', handleClickOutside);
      }, 100);

      return () => {
        clearTimeout(timeoutId);
        document.removeEventListener('click', handleClickOutside);
        document.removeEventListener('touchend', handleClickOutside);
      };
    }
  }, [isActionMenuOpen, onActionMenuToggle]);


  useEffect(() => {
    if (isFullscreen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreen]);


  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    if (isFullscreen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (isFullscreen) return;

    const updateButtonPosition = () => {
      if (containerRef.current && fullscreenButtonWrapperRef.current) {
        const containerRect = containerRef.current.getBoundingClientRect();
        fullscreenButtonWrapperRef.current.style.top = `${containerRect.top + 8}px`;
        fullscreenButtonWrapperRef.current.style.right = `${window.innerWidth - containerRect.right + 8}px`;
      }
    };

    updateButtonPosition();


    window.addEventListener('scroll', updateButtonPosition, true);
    window.addEventListener('resize', updateButtonPosition);


    const container = containerRef.current;
    if (container) {
      container.addEventListener('scroll', updateButtonPosition);
    }

    return () => {
      window.removeEventListener('scroll', updateButtonPosition, true);
      window.removeEventListener('resize', updateButtonPosition);
      if (container) {
        container.removeEventListener('scroll', updateButtonPosition);
      }
    };
  }, [isFullscreen]);

  const useNotationRows = notation.notationRows && Array.isArray(notation.notationRows) && notation.notationRows.length > 0;

  const notationRows = useMemo(() => {
    if (useNotationRows) {
      return [...notation.notationRows!].sort((a, b) => (a.index || 0) - (b.index || 0));
    }
    return [];
  }, [useNotationRows, notation.notationRows]);

  // Initialize local notation rows when notation changes
  useEffect(() => {
    if (useNotationRows && notationRows.length > 0) {
      setLocalNotationRows(notationRows);
    }
  }, [useNotationRows, notationRows]);

  const notationEntries = (notation.notation && typeof notation.notation === 'object'
    ? Object.entries(notation.notation)
    : [])
    .map(([key, value]) => ({
      order: parseInt(key, 10),
      ...value
    }))
    .sort((a, b) => a.order - b.order);


  const maxAbsoluteBeat = notationEntries.length > 0
    ? Math.max(
      ...notationEntries.map(entry => {
        if (entry.absoluteBeat !== undefined) {
          return entry.absoluteBeat;
        }

        return entry.beat !== undefined ? entry.beat : entry.order;
      }),
      0
    )
    : 0;

  const beatToEntryMap = new Map<number, NotationEntry & { order: number }>();
  notationEntries.forEach(entry => {
    const beatNumber = entry.beat !== undefined ? entry.beat : entry.order;
    beatToEntryMap.set(beatNumber, entry);
  });


  let phraseGroups = new Map<string, Map<number, NotationEntry & { order: number }>>();

  notationEntries.forEach(entry => {
    const beatNumber = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat !== undefined ? entry.beat : entry.order);

    if (entry.phraseId) {
      const phraseId = entry.phraseId;

      if (!phraseGroups.has(phraseId)) {
        phraseGroups.set(phraseId, new Map());
      }
      phraseGroups.get(phraseId)!.set(beatNumber, entry);
    }
  });

  const phraseOrder: Record<string, number> = {
    'sthayi1': 1,
    'sthayi2': 2,
    'manjha': 3,
    'psthayi1': 4,
    'taan1': 5,
    'psthayi2': 6,
    'taan2': 7,
    'psthayi3': 8,
    'taan3': 9,
    'sthayi3': 10,
    'antara1': 11,
    'antara2': 12,
    'psthayi4': 13,
    'ltaan1': 14,
    'ltaan2': 15,
    'ltaan3': 16,
    'ltaan4': 17,
    'ltaan5': 18,
    'ltaan6': 19,
    'psthayi5': 20,
    'jhala1': 21,
    'jhala2': 22,
    'jhala3': 23,
    'jhala4': 24,
    'jhala5': 25,
    'jhala6': 26,
    'jhala7': 27,
    'jhala8': 28,
    'jhala9': 29
  };

  const phraseIds = Array.from(phraseGroups.keys()).sort((a, b) => {
    const orderA = phraseOrder[a] !== undefined ? phraseOrder[a] : 999;
    const orderB = phraseOrder[b] !== undefined ? phraseOrder[b] : 999;
    return orderA - orderB;
  });

  const hasPhrases = phraseIds.length > 0;

  const cycleLength = beatsPerCycle && beatsPerCycle > 0 ? beatsPerCycle : 16;


  const beatNumbers = Array.from({ length: cycleLength }, (_, i) => i + 1);

  const getCellValue = (beat: number, field: keyof NotationEntry): string => {
    const entry = beatToEntryMap.get(beat);
    if (!entry) return '';
    const value = entry[field];
    return value !== undefined && value !== '' ? String(value) : '';
  };


  const getPhraseCellValue = (phraseId: string, absoluteBeat: number, field: keyof NotationEntry): string => {
    const phraseMap = phraseGroups.get(phraseId);
    if (!phraseMap) return '';
    const entry = phraseMap.get(absoluteBeat);
    if (!entry) return '';

    if (entry.chikari === true && field === 'swar') {
      return 'C';
    }

    const value = entry[field];
    if (value === undefined || value === '') return '';
    const strValue = String(value);
    // Allow standalone dashes to display (only filter if it's chikari and not explicitly a dash)
    if (strValue === '-' && entry.chikari === true) return '-';
    return strValue;
  };


  const splitTwoNotes = (value: string): { left: string; right: string } | null => {
    if (value.startsWith(':')) {
      return { left: '', right: value.substring(1) };
    }

    const hyphenLetterMatch = value.match(/^-\s*(\.[A-Z]|[A-Z]\.?)$/);
    if (hyphenLetterMatch) {
      return { left: '-', right: hyphenLetterMatch[1] };
    }

    const letterHyphenMatch = value.match(/^(\.[A-Z]|[A-Z]\.?)\s*-\s*$/);
    if (letterHyphenMatch) {
      return { left: letterHyphenMatch[1], right: '-' };
    }

    const spaceHyphenMatch = value.match(/^([A-Z])\s+-\s*$/);
    if (spaceHyphenMatch) {
      return { left: spaceHyphenMatch[1], right: '-' };
    }

    const lowerFirstRest = value.match(/^\.([A-Z])(\.?)\s*([A-Z]\.?)$/);
    if (lowerFirstRest) {
      return { left: '.' + lowerFirstRest[1] + lowerFirstRest[2], right: lowerFirstRest[3] };
    }
    const lowerFirstNoSpace = value.match(/^\.([A-Z])([A-Z]\.?)$/);
    if (lowerFirstNoSpace) {
      return { left: '.' + lowerFirstNoSpace[1], right: lowerFirstNoSpace[2] };
    }

    const upperFirstDotBetween = value.match(/^([A-Z])\.\s*([A-Z]\.?)$/);
    if (upperFirstDotBetween) {
      return { left: upperFirstDotBetween[1] + '.', right: upperFirstDotBetween[2] };
    }
    const upperFirstDotBetweenNoSpace = value.match(/^([A-Z])\.([A-Z]\.?)$/);
    if (upperFirstDotBetweenNoSpace) {
      return { left: upperFirstDotBetweenNoSpace[1] + '.', right: upperFirstDotBetweenNoSpace[2] };
    }

    const upperSecond = value.match(/^([A-Z]\.?)\s*([A-Z])\.$/);
    if (upperSecond) {
      return { left: upperSecond[1], right: upperSecond[2] + '.' };
    }
    const upperSecondNoSpace = value.match(/^([A-Z])([A-Z])\.$/);
    if (upperSecondNoSpace) {
      return { left: upperSecondNoSpace[1], right: upperSecondNoSpace[2] + '.' };
    }

    if (value.length === 2 && /^[A-Z]{2}$/.test(value) && !value.includes('[') && !value.includes(']')) {
      return { left: value[0], right: value[1] };
    }

    return null;
  };


  const PhraseMark = () => (
    <span
      className="notation-phrase-mark"
      aria-hidden
      style={{
        position: 'absolute',
        left: '50%',
        bottom: '-2px',
        transform: 'translateX(-50%)',
        width: '100%',
        maxWidth: '48px',
        height: '6px',
        pointerEvents: 'none',
        display: 'block'
      }}
    >
      <svg viewBox="0 -1 2 1" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }}>
        <path d="M 0,0 A 1 1 0 0 1 2 0" fill="none" stroke="#000000" strokeWidth="0.15" strokeLinecap="round" />
      </svg>
    </span>
  );

  const normalizeApostrophes = (input: string): string =>
    input.replace(/[\u2018\u2019\u02BC\u2032]/g, "'");

  const formatCellValue = (
    phraseId: string,
    beat: number,
    value: string,
    skipBrackets: boolean = false,
    entryOverride?: NotationEntry
  ): React.ReactNode => {
    if (!value || value === '') return '';
    value = normalizeApostrophes(value);


    const renderSwarWithSystem = (swar: string, key: string, isSmall: boolean = false): React.ReactNode => {
      const originalSwar = swar;
      const isKomal = /^[rgdn]$/.test(swar);
      const isTeevraMa = swar.toUpperCase() === "M'" || swar === "M'" || originalSwar.includes("'");
      const upperSwar = swar.replace(/'/g, '').toUpperCase();

      if (isKomal) {
        if (isCarnatic(notationSystem)) {
          return <span key={key}>{swar.toLowerCase()}</span>;
        } else {
          return (
            <span key={key} style={{ position: 'relative', display: 'inline-block' }}>
              {upperSwar}
              <span style={{
                position: 'absolute',
                bottom: isSmall ? '-1px' : '0px',
                left: '0px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          );
        }
      }

      if (isTeevraMa && upperSwar === 'M') {
        if (isCarnatic(notationSystem)) {
          return <span key={key}>M</span>;
        } else {
          const lineTop = isSmall ? '-5px' : '-7px';
          const lineHeight = isSmall ? '6px' : '8px';
          return (
            <span key={key} style={{ position: 'relative', display: 'inline-block' }}>
              <span style={{
                position: 'absolute',
                top: lineTop,
                left: '50%',
                transform: 'translateX(-50%)',
                width: '2px',
                height: lineHeight,
                backgroundColor: '#000000',
                borderRadius: '1px',
                zIndex: 10
              }}></span>
              M
            </span>
          );
        }
      }

      if (isCarnatic(notationSystem) && upperSwar === 'M') {
        return <span key={key}>m</span>;
      }

      return <span key={key}>{upperSwar}</span>;
    };

    const phraseMap = entryOverride ? undefined : phraseGroups.get(phraseId);
    const entry = entryOverride ?? phraseMap?.get(beat);
    const hasEntryUnderscore =
      (entry as any)?.underscore === true || (entry as any)?.underscore === 'true' || (entry as any)?.underscore === 1;
    const hasUnderscore =
      hasEntryUnderscore &&
      (!entry?.underscorePositions || entry.underscorePositions.length === 0);

    const recur = (nextValue: string, nextSkipBrackets: boolean = false) =>
      formatCellValue(phraseId, beat, nextValue, nextSkipBrackets, entry);

    if (entry?.murkiStyle === true) {
      return <span>{value}</span>;
    }

    if (value.trim().toUpperCase() === "M'") {
      if (isCarnatic(notationSystem)) {
        if (hasUnderscore) {
          return (
            <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
              <span style={{ position: 'relative', display: 'inline-block' }}>
                {'M'}
                <span style={{
                  position: 'absolute',
                  bottom: '0px',
                  left: '-4px',
                  width: '100%',
                  height: '1px',
                  backgroundColor: '#000000'
                }}></span>
              </span>
            </span>
          );
        }
        return <span>{'M'}</span>;
      }


      const hasMeend = entry?.meendStyle === true;
      const lineTop = hasMeend ? '-7px' : '-7px';
      const content = (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          <span
            style={{
              position: 'absolute',
              top: lineTop,
              left: '28%',
              transform: 'translateX(-50%)',
              width: '2px',
              height: '10px',
              backgroundColor: '#000000',
              borderRadius: '1px',
              zIndex: 10
            }}
          ></span>
          {'M'}
        </span>
      );

      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '-4px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }

      return content;
    }

    const kanParenMatch = value.trim().match(/^\(\s*\/\s*k(?:n)?\s*([A-Za-z]'{0,1})\s*([A-Za-z]'{0,1})\s*\)$/i);
    if (kanParenMatch) {
      const firstRaw = kanParenMatch[1]; // Keep original case to detect komal
      const secondRaw = kanParenMatch[2];
      const content = (
        <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'flex-start' }}>
          <span style={{ fontSize: '0.65em', lineHeight: 1, position: 'relative', top: '-0.35em', marginRight: '1px' }}>
            {renderSwarWithSystem(firstRaw, 'kan-paren-first', true)}
          </span>
          <span style={{ lineHeight: 1, position: 'relative', display: 'inline-block' }}>
            {renderSwarWithSystem(secondRaw, 'kan-paren-second', false)}
          </span>
        </span>
      );

      return content;
    }


    if (!skipBrackets && value.includes('(') && value.includes(')')) {
      const parenPattern = /\s*\(\s*([^)]+?)\s*\)\s*/g;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      let match;
      let keyIndex = 0;

      while ((match = parenPattern.exec(value)) !== null) {
        if (match.index > lastIndex) {
          const textBefore = value.substring(lastIndex, match.index);
          const formattedBefore = recur(textBefore, true);
          parts.push(<span key={`text-${keyIndex++}`}>{formattedBefore}</span>);
        }

        const bracketContent = match[1].trim();
        const formattedContent = recur(bracketContent, true);
        parts.push(
          <span key={`bracket-${keyIndex++}`} className="notation-bracket-group">
            {formattedContent}
          </span>
        );

        lastIndex = match.index + match[0].length;
      }

      if (lastIndex < value.length) {
        const textAfter = value.substring(lastIndex);
        const formattedAfter = recur(textAfter, true);
        parts.push(<span key={`text-${keyIndex++}`}>{formattedAfter}</span>);
      }

      if (parts.length > 0) {
        return <>{parts}</>;
      }
    }

    if (!skipBrackets && (value.includes('(') || value.includes(')'))) {
      const cleanedValue = value.replace(/[()]/g, '').trim();
      if (cleanedValue !== value) {
        return recur(cleanedValue, true);
      }
    }

    if (!skipBrackets && value.includes('[') && value.includes(']')) {
      const bracketPattern = /\[([^\]]+)\]/g;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      let match;
      let keyIndex = 0;

      while ((match = bracketPattern.exec(value)) !== null) {
        if (match.index > lastIndex) {
          const textBefore = value.substring(lastIndex, match.index);
          const formattedBefore = recur(textBefore, true);
          parts.push(<span key={`text-${keyIndex++}`}>{formattedBefore}</span>);
        }


        const bracketContent = match[1];

        const formattedContent = recur(bracketContent, true);


        parts.push(
          <span key={`bracket-${keyIndex++}`} className="notation-bracket-group">
            {formattedContent}
          </span>
        );

        lastIndex = match.index + match[0].length;
      }

      if (lastIndex < value.length) {
        const textAfter = value.substring(lastIndex);
        const formattedAfter = recur(textAfter, true);
        parts.push(<span key={`text-${keyIndex++}`}>{formattedAfter}</span>);
      }

      if (parts.length > 0) {
        return <>{parts}</>;
      }
    }

    const lowerOctavePositions = entry?.lowerOctavePositions || [];
    const higherOctavePositions = entry?.higherOctavePositions || [];
    const lowerOctaveChars = entry?.lowerOctaveChars || [];
    const higherOctaveChars = entry?.higherOctaveChars || [];

    const hasPositionBased = lowerOctavePositions.length > 0 || higherOctavePositions.length > 0;
    const hasCharBased = lowerOctaveChars.length > 0 || higherOctaveChars.length > 0;

    if (hasPositionBased || hasCharBased) {
      const parts: React.ReactNode[] = [];
      let keyIndex = 0;
      let skipNext = false;
      let letterIndex = 0;

      for (let i = 0; i < value.length; i++) {
        if (skipNext) {
          skipNext = false;
          continue;
        }

        const char = value[i];
        const isLetter = /[A-Z]/.test(char);

        if (char === '.' && i + 1 < value.length && /[A-Z]/.test(value[i + 1])) {
          skipNext = true;
          continue;
        }

        if (hasPositionBased && isLetter) {
          if (lowerOctavePositions.includes(letterIndex)) {
            parts.push(
              <span key={`lower-pos-${keyIndex++}`} className="notation-octave-lower" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                {char}
                <span className="notation-octave-dot-lower" style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>.</span>
              </span>
            );
            letterIndex++;
            continue;
          }
          else if (higherOctavePositions.includes(letterIndex)) {
            const hasMeend = entry?.meendStyle === true;
            const dotTop = hasMeend ? '-12px' : '-14px';
            parts.push(
              <span key={`higher-pos-${keyIndex++}`} className="notation-octave-higher" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                <span className="notation-octave-dot-higher" style={{ position: 'absolute', top: dotTop, left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 10 }}>.</span>
                {char}
              </span>
            );
            letterIndex++;
            continue;
          }
        }

        if (hasCharBased && !hasPositionBased && isLetter) {
          if (lowerOctaveChars.includes(char)) {
            parts.push(
              <span key={`lower-char-${keyIndex++}`} className="notation-octave-lower" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                {char}
                <span className="notation-octave-dot-lower" style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>.</span>
              </span>
            );
            letterIndex++;
            continue;
          }
          else if (higherOctaveChars.includes(char)) {
            const hasMeend = entry?.meendStyle === true;
            const dotTop = hasMeend ? '-12px' : '-14px';
            parts.push(
              <span key={`higher-char-${keyIndex++}`} className="notation-octave-higher" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                <span className="notation-octave-dot-higher" style={{ position: 'absolute', top: dotTop, left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 10 }}>.</span>
                {char}
              </span>
            );
            letterIndex++;
            continue;
          }
        }


        if (isLetter && i + 2 < value.length && value[i + 1] === ' ' && value[i + 2] === '-') {
          parts.push(<span key={`char-${keyIndex++}`}>{char}</span>);
          parts.push(
            <span key={`line-separator-${keyIndex++}`} style={{
              display: 'inline-block',
              width: '12px',
              height: '1px',
              margin: '0 4px',
              verticalAlign: 'middle',
              background: 'repeating-linear-gradient(to right, #000000 0px, #000000 2px, transparent 2px, transparent 4px)',
              border: 'none'
            }}></span>
          );

          parts.push(<span key={`char-${keyIndex++}`}>{value[i + 1]}{value[i + 2]}</span>);
          i += 2;
          letterIndex++;
        } else {
          parts.push(<span key={`char-${keyIndex++}`}>{char}</span>);
          if (isLetter) {
            letterIndex++;
          }
        }
      }

      if (parts.length > 0) {
        return <>{parts}</>;
      }
    }


    const processTextWithDashedLine = (text: string, startKeyIndex: number): React.ReactNode[] => {
      const parts: React.ReactNode[] = [];
      let keyIndex = startKeyIndex;
      let i = 0;

      while (i < text.length) {
        const char = text[i];
        const isLetter = /[A-Z]/.test(char);


        if (isLetter && i + 2 < text.length && text[i + 1] === ' ' && text[i + 2] === '-') {
          parts.push(<span key={`char-${keyIndex++}`}>{char}</span>);

          parts.push(
            <span key={`line-separator-${keyIndex++}`} style={{
              display: 'inline-block',
              width: '12px',
              height: '1px',
              margin: '0 4px',
              verticalAlign: 'middle',
              background: 'repeating-linear-gradient(to right, #000000 0px, #000000 2px, transparent 2px, transparent 4px)',
              border: 'none'
            }}></span>
          );
          parts.push(<span key={`char-${keyIndex++}`}>{text[i + 1]}{text[i + 2]}</span>);
          i += 3;
        } else {
          parts.push(<span key={`char-${keyIndex++}`}>{char}</span>);
          i++;
        }
      }

      return parts;
    };


    if (value.startsWith('.')) {
      const teevraDotMatch = value.trim().match(/^(\.+)\s*M'\s*$/i);
      if (teevraDotMatch) {
        const dotBottom = hasUnderscore ? '-12px' : '-5px';
        const hasMeend = entry?.meendStyle === true;
        const lineTop = hasMeend ? '-7px' : '-7px';

        const mContent = (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
            <span
              style={{
                position: 'absolute',
                top: lineTop,
                left: '28%',
                transform: 'translateX(-50%)',
                width: '2px',
                height: '10px',
                backgroundColor: '#000000',
                borderRadius: '1px',
                zIndex: 10
              }}
            ></span>
            {'M'}
          </span>
        );

        if (hasUnderscore) {
          return (
            <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '4px' }}>
              <span style={{ position: 'relative', display: 'inline-block' }}>
                {mContent}
                <span style={{
                  position: 'absolute',
                  bottom: '0px',
                  left: '-4px',
                  width: '100%',
                  height: '1px',
                  backgroundColor: '#000000'
                }}></span>
              </span>
              <span style={{ position: 'absolute', bottom: dotBottom, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 0 }}>.</span>
            </span>
          );
        }

        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
            {mContent}
            <span style={{ position: 'absolute', bottom: dotBottom, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 'auto' }}>.</span>
          </span>
        );
      }

      const dotMatch = value.match(/^(\.+)([A-Z])(.*)$/);
      if (dotMatch) {
        const note = dotMatch[2];
        const rest = dotMatch[3];

        if (rest.startsWith(' -')) {
          const parts: React.ReactNode[] = [];
          let keyIndex = 0;

          const dotBottom = hasUnderscore ? '-12px' : '-10px';

          if (hasUnderscore) {
            parts.push(
              <span key={`note-${keyIndex++}`} style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '4px' }}>
                <span style={{ position: 'relative', display: 'inline-block' }}>
                  {note}
                  <span style={{
                    position: 'absolute',
                    bottom: '0px',
                    left: '-4px',
                    width: '100%',
                    height: '1px',
                    backgroundColor: '#000000'
                  }}></span>
                </span>
                <span style={{ position: 'absolute', bottom: dotBottom, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 0 }}>.</span>
              </span>
            );
          } else {
            parts.push(
              <span key={`note-${keyIndex++}`} style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                {note}
                <span style={{ position: 'absolute', bottom: dotBottom, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 'auto' }}>.</span>
              </span>
            );
          }

          parts.push(
            <span key={`line-separator-${keyIndex++}`} style={{
              display: 'inline-block',
              width: '12px',
              height: '1px',
              margin: '0 4px',
              verticalAlign: 'middle',
              background: 'repeating-linear-gradient(to right, #000000 0px, #000000 2px, transparent 2px, transparent 4px)',
              border: 'none'
            }}></span>
          );
          parts.push(<span key={`char-${keyIndex++}`}>{rest}</span>);

          return <>{parts}</>;
        }
      }

      const note = value.replace(/^\.+/, '');
      const dotBottom = hasUnderscore ? '-12px' : '-5px';

      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '4px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {note}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '-4px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
            <span style={{ position: 'absolute', bottom: dotBottom, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 0 }}>.</span>
          </span>
        );
      }

      const content = (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          {note}
          <span style={{ position: 'absolute', bottom: dotBottom, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 'auto' }}>.</span>
        </span>
      );

      return content;
    }


    const teevraDotAfterMatch = value.trim().match(/^M'(\.+)$/i);
    if (teevraDotAfterMatch) {
      const hasMeend = entry?.meendStyle === true;
      const dotTop = hasUnderscore ? '-16px' : (hasMeend ? '-12px' : '-14px');
      const lineTop = '-14px';

      const content = (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          <span style={{ position: 'absolute', top: dotTop, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 10 }}>.</span>
          <span
            style={{
              position: 'absolute',
              top: lineTop,
              left: '28%',
              transform: 'translateX(-50%)',
              width: '2px',
              height: '10px',
              backgroundColor: '#000000',
              borderRadius: '1px',
              zIndex: 10
            }}
          ></span>
          {'M'}
        </span>
      );

      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '-4px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }

      return content;
    }

    const dotAfterMatch = value.match(/([A-Z])(\.+)$/);
    if (dotAfterMatch) {
      const note = value.replace(/\.+$/, '');
      const hasMeend = entry?.meendStyle === true;
      const dotTop = hasUnderscore ? '-16px' : (hasMeend ? '-12px' : '-14px');

      const content = (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          <span style={{ position: 'absolute', top: dotTop, left: '50%', transform: 'translateX(-50%)', fontSize: '1.3em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 10 }}>.</span>
          {note}
        </span>
      );

      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '-4px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }

      return content;
    }

    if (value.includes('.') && !value.startsWith('.')) {
      const dotPattern = /\.([A-Z])/g;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      let match;
      let keyIndex = 0;

      while ((match = dotPattern.exec(value)) !== null) {
        if (match.index > lastIndex) {
          const textBefore = value.substring(lastIndex, match.index);
          parts.push(...processTextWithDashedLine(textBefore, keyIndex));
          keyIndex += textBefore.length;
        }

        const note = match[1];
        const noteIndex = match.index + match[0].length;
        if (noteIndex + 2 <= value.length && value[noteIndex] === ' ' && value[noteIndex + 1] === '-') {
          parts.push(
            <span key={`note-${keyIndex++}`} style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
              {note}
              <span style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold' }}>.</span>
            </span>
          );
          parts.push(
            <span key={`line-separator-${keyIndex++}`} style={{
              display: 'inline-block',
              width: '12px',
              height: '1px',
              margin: '0 4px',
              verticalAlign: 'middle',
              background: 'repeating-linear-gradient(to right, #000000 0px, #000000 2px, transparent 2px, transparent 4px)',
              border: 'none'
            }}></span>
          );
          parts.push(<span key={`char-${keyIndex++}`}>{value[noteIndex]}{value[noteIndex + 1]}</span>);
          lastIndex = noteIndex + 2;
        } else {
          parts.push(
            <span key={`note-${keyIndex++}`} style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
              {note}
              <span style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold' }}>.</span>
            </span>
          );
          lastIndex = match.index + match[0].length;
        }
      }

      if (lastIndex < value.length) {
        const textAfter = value.substring(lastIndex);
        parts.push(...processTextWithDashedLine(textAfter, keyIndex));
      }

      if (parts.length > 0) {
        return <>{parts}</>;
      }
    }



    if (entry?.meendStyle === true) {
      let displayText = value.trim();
      let hasParentheses = false;

      if (displayText.startsWith('(') && displayText.endsWith(')')) {
        const match = displayText.match(/^\(([^)]+)\)$/);
        if (match) {
          displayText = match[1];
          hasParentheses = true;
        }
      }

      const parseKanInMeend = (text: string): React.ReactNode[] => {
        const parts: React.ReactNode[] = [];
        const kanPattern = /<([A-Za-z])([A-Za-z])>/g;
        let lastIndex = 0;
        let match: RegExpExecArray | null;
        let key = 0;

        while ((match = kanPattern.exec(text)) !== null) {
          if (match.index > lastIndex) {
            const textBefore = text.slice(lastIndex, match.index);
            textBefore.split('').forEach((char) => {
              if (/[a-zA-Z]/.test(char)) {
                parts.push(renderSwarWithSystem(char, `swar-${key++}`, false));
              } else if (char.trim()) {
                parts.push(<span key={`char-${key++}`}>{char}</span>);
              }
            });
          }

          const first = match[1];
          const second = match[2];
          parts.push(
            <span key={`kan-${key++}`} style={{ display: 'inline-flex', alignItems: 'flex-start' }}>
              <span style={{ fontSize: '0.65em', lineHeight: 1, position: 'relative', top: '-0.35em', marginRight: '1px' }}>
                {renderSwarWithSystem(first, `kan-first-${key}`, true)}
              </span>
              <span style={{ lineHeight: 1 }}>{renderSwarWithSystem(second, `kan-second-${key}`, false)}</span>
            </span>
          );

          lastIndex = match.index + match[0].length;
        }

        if (lastIndex < text.length) {
          const remainingText = text.slice(lastIndex);
          remainingText.split('').forEach((char) => {
            if (/[a-zA-Z]/.test(char)) {
              parts.push(renderSwarWithSystem(char, `swar-end-${key++}`, false));
            } else if (char.trim()) {
              parts.push(<span key={`char-end-${key++}`}>{char}</span>);
            }
          });
        }

        return parts.length > 0 ? parts : [<span key="text-0">{text}</span>];
      };

      const renderedContent = parseKanInMeend(displayText);

      const meendContent = (
        <span style={{ display: 'inline-block', position: 'relative' }}>
          {renderedContent}
        </span>
      );

      return meendContent;
    }

    if (entry?.octave === 'higher') {
      const hasMeend = !!entry?.meendStyle;
      const dotTop = hasMeend ? '-10px' : '-14px';
      const content = (
        <span className="notation-octave-higher" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          <span className="notation-octave-dot-higher" style={{ position: 'absolute', top: dotTop, left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 10 }}>.</span>
          {value}
        </span>
      );
      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '0px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }
      return content;
    }

    if (entry?.octave === 'lower') {
      const content = (
        <span className="notation-octave-lower" style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          {value}
          <span className="notation-octave-dot-lower" style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>.</span>
        </span>
      );
      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '0px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }
      return content;
    }

    if (entry?.octave === 'lower-old') {
      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {value}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '0px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
            <span style={{ position: 'absolute', bottom: '-8px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold', color: '#000000' }}>.</span>
          </span>
        );
      }
      return (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          {value}
          <span style={{ position: 'absolute', bottom: '-3px', left: '50%', transform: 'translateX(-50%)', fontSize: '1.2em', lineHeight: '1', fontWeight: 'bold' }}>.</span>
        </span>
      );
    }


    if (value.includes("'")) {
      const note = value.replace(/'/g, '');
      const hasMeend = !!entry?.meendStyle;
      const dotTop = hasMeend ? '-10px' : '-10px';
      const content = (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
          <span style={{ position: 'absolute', top: dotTop, left: '50%', transform: 'translateX(-50%)', fontSize: '1.1em', lineHeight: '1', fontWeight: 'bold', color: '#000000', zIndex: 10 }}>.</span>
          {note}
        </span>
      );
      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '0px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }
      return content;
    }

    if (/[A-Z]\s+-/.test(value)) {
      const parts = processTextWithDashedLine(value, 0);
      const content = <>{parts}</>;

      if (hasUnderscore) {
        return (
          <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {content}
              <span style={{
                position: 'absolute',
                bottom: '0px',
                left: '0px',
                width: '100%',
                height: '1px',
                backgroundColor: '#000000'
              }}></span>
            </span>
          </span>
        );
      }

      return content;
    }

    if (hasUnderscore) {
      if (isCarnatic(notationSystem)) {
        const cleanValue = value.replace(/[.'_]/g, '').toUpperCase();
        if (KOMAL_SWARS.includes(cleanValue)) {
          return <span>{cleanValue.toLowerCase()}</span>;
        }
      }
      return (
        <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginBottom: '0px' }}>
          <span style={{ position: 'relative', display: 'inline-block' }}>
            {value}
            <span style={{
              position: 'absolute',
              bottom: '0px',
              left: '-4px',
              width: '100%',
              height: '1px',
              backgroundColor: '#000000'
            }}></span>
          </span>
        </span>
      );
    }

    if (isCarnatic(notationSystem) && value.trim().toUpperCase() === 'M' && !value.includes("'")) {
      return <span>{'m'}</span>;
    }

    // Fallback: Check if it looks like a plain swar (e.g. "S", "r", "G", "M'") and render it properly formatted
    const trimmedValue = value.trim();
    if (/^[A-Za-z]'{0,1}$/.test(trimmedValue)) {
      return renderSwarWithSystem(trimmedValue, 'swar-fallback');
    }

    return value;
  };

  const getRowClass = (index: number): string => {
    return index % 2 === 0 ? 'notation-row-even' : 'notation-row-odd';
  };

  const handleDragStart = (e: React.DragEvent, rowIndex: number) => {
    if (!isInstructor || !useNotationRows) return;
    setDraggedRowIndex(rowIndex);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', rowIndex.toString());
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = '0.5';
    }
  };

  const handleDragEnd = (e: React.DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = '1';
    }
    setDraggedRowIndex(null);
    setDragOverRowIndex(null);
  };

  const handleDragOver = (e: React.DragEvent, rowIndex: number) => {
    if (!isInstructor || !useNotationRows || draggedRowIndex === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverRowIndex !== rowIndex) {
      setDragOverRowIndex(rowIndex);
    }
  };

  const handleDragLeave = () => {
    setDragOverRowIndex(null);
  };

  const handleDrop = async (e: React.DragEvent, dropRowIndex: number) => {
    if (!isInstructor || !useNotationRows || draggedRowIndex === null || !notationEntryId || !raagId) return;

    e.preventDefault();
    e.stopPropagation();

    if (draggedRowIndex === dropRowIndex) {
      setDraggedRowIndex(null);
      setDragOverRowIndex(null);
      return;
    }

    try {

      const originalIndices = localNotationRows.map((_, idx) => idx);

      originalIndices.splice(draggedRowIndex, 1);

      originalIndices.splice(dropRowIndex, 0, draggedRowIndex);

      const newOrder = originalIndices;

      const rows = [...localNotationRows];
      const [movedRow] = rows.splice(draggedRowIndex, 1);
      rows.splice(dropRowIndex, 0, movedRow);

      const reorderedRows = rows.map((row, idx) => ({
        ...row,
        index: idx
      }));

      setLocalNotationRows(reorderedRows);

      await reorderRaagNotationRows(raagId, notationEntryId, newOrder);

      if (onRowsReordered) {
        onRowsReordered();
      }
    } catch (error) {
      console.error('Error reordering rows:', error);
      setLocalNotationRows(notationRows);
      alert('Failed to reorder rows. Please try again.');
    } finally {
      setDraggedRowIndex(null);
      setDragOverRowIndex(null);
    }
  };

  const closeActionMenu = useCallback(() => {
    setClickedButtonRect(null);
    setActiveMenuRowIndex(null);
    setActiveMenuRow(undefined);
    if (onActionMenuToggle) {
      onActionMenuToggle(null);
    }
  }, [onActionMenuToggle]);

  const actionMenuContent = isActionMenuOpen && menuPosition ? (
    createPortal(
      <div
        ref={menuRef}
        className="notation-actions-menu"
        style={{
          position: 'fixed',
          top: `${menuPosition.top}px`,
          left: `${menuPosition.left}px`,
          zIndex: 99999
        }}
      >
        {onEdit && (
          <button
            className="notation-actions-menu-item"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(activeMenuRowIndex ?? undefined, activeMenuRow);
              closeActionMenu();
            }}
          >
            <FiEdit2 /> Edit
          </button>
        )}
        {onDuplicate && (
          <button
            className="notation-actions-menu-item"
            onClick={(e) => {
              e.stopPropagation();
              onDuplicate(activeMenuRowIndex ?? undefined);
              closeActionMenu();
            }}
          >
            <FiCopy /> Duplicate
          </button>
        )}
        {onDelete && (
          <button
            className="notation-actions-menu-item"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(activeMenuRowIndex ?? undefined);
              closeActionMenu();
            }}
          >
            <FiTrash2 /> Delete
          </button>
        )}
      </div>,
      document.body
    )
  ) : null;

  const renderActionsCell = (rowIndex?: number, row?: NotationRow, rowSpan?: number) => {
    if (!isInstructor || (!onEdit && !onDuplicate && !onDelete)) {
      return null;
    }

    return (
      <td className="notation-col-actions" style={{ position: 'relative' }} rowSpan={rowSpan}>
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
          <button
            ref={buttonRef}
            className="notation-actions-button"
            onClick={(e) => {
              e.stopPropagation();
              if (onActionMenuToggle && notationEntryId) {
                const buttonRect = e.currentTarget.getBoundingClientRect();
                const nextRowIndex = rowIndex ?? null;
                if (isActionMenuOpen) {
                  if (activeMenuRowIndex === nextRowIndex) {
                    closeActionMenu();
                    return;
                  }
                  setClickedButtonRect(buttonRect);
                  setActiveMenuRowIndex(nextRowIndex);
                  setActiveMenuRow(row);
                  return;
                }

                setClickedButtonRect(buttonRect);
                setActiveMenuRowIndex(nextRowIndex);
                setActiveMenuRow(row);
                onActionMenuToggle(notationEntryId);
              }
            }}
            aria-label="Actions"
          >
            <FiMoreVertical />
          </button>
        </div>
      </td>
    );
  };

  const renderTable = () => (
    <table className={`notation-table notation-grid-table ${isInstructor && useNotationRows ? 'notation-table-with-drag' : ''}`}>
      <thead>
        <tr>
          {(useNotationRows || (hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0)) && (
            <th className="notation-col-section-header" style={{ paddingLeft: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'space-around' }}>
                {/* <button
                  className="notation-header-fullscreen-button"
                  onClick={() => setIsFullscreen(true)}
                  title="View in fullscreen"
                  aria-label="View in fullscreen"
                >
                  <MdFullscreen />
                </button> */}
                <span className="beat-number-text">Beat</span>
              </div>
            </th>
          )}
          {/* <th className="notation-col-label">Beat No.</th> */}
          {beatNumbers.map(beat => {
            const marker = getBeatMarker(beat, taalName);
            return (
              <th key={beat} className="notation-col-beat-header" data-beat={beat}>
                <div className="beat-header-container">
                  <span className="beat-number">{beat}</span>
                  <span className="beat-marker-small">
                    {marker === 'X' ? (beat === 1 ? <span style={{ fontWeight: 700, fontSize: '14px' }}>X</span> : <PiHandsClapping size={18} />) : (marker === 'O' ? <span style={{ fontWeight: 700, fontSize: '14px' }}>O</span> : (marker || '\u00A0'))}
                  </span>
                </div>
              </th>
            );
          })}
          {isInstructor && (onEdit || onDuplicate || onDelete) && (
            <th className="notation-col-actions-header"></th>
          )}
        </tr>
      </thead>
      <tbody>
        {/* {showTabla && (
            <tr className={`notation-row-bol ${getRowClass(0)}`}>
              {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                <td></td>
              )}
              <td className="notation-col-label">Bol</td>
              {beatNumbers.map(beat => (
                <td key={beat} className="notation-col-tabla">
                  {getCellValue(beat, 'tabla') || ''}
                </td>
              ))}
            </tr>
          )} */}

        {useNotationRows ? (
          (() => {
            const rowsToRender = localNotationRows.length > 0 ? localNotationRows : notationRows;
            const notationRowsPhraseGroups = new Map<string, Map<number, NotationEntry & { order: number }>>();
            rowsToRender.forEach((row: NotationRow) => {
              row.entries.forEach((entry: NotationEntry) => {
                const phraseId = entry.phraseId || row.phraseId || 'default';
                const beatNumber = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);

                if (!notationRowsPhraseGroups.has(phraseId)) {
                  notationRowsPhraseGroups.set(phraseId, new Map());
                }
                notationRowsPhraseGroups.get(phraseId)!.set(beatNumber, {
                  ...entry,
                  phraseId: entry.phraseId || phraseId,
                  order: beatNumber
                });
              });
            });

            const originalPhraseGroups = phraseGroups;
            phraseGroups = notationRowsPhraseGroups;
            const rowTypesByRowIndex: Array<{ sectionLabel: string; rowSpan: number }> = rowsToRender.map((row) => {
              const sectionLabel = row.sectionLabel || row.phraseId;
              const hasAnyBol = row.entries.some((e) => (e.tabla || '').trim() !== '');
              const hasAnyLyric = row.entries.some((e) => (e.lyric || '').trim() !== '');
              const showBolRow = showTabla && hasAnyBol;
              const showLyricRow = showLyric && hasAnyLyric;
              const rowTypes: Array<'bol' | 'lyric' | 'swar'> = [];
              if (showBolRow) rowTypes.push('bol');
              if (showLyricRow) rowTypes.push('lyric');
              rowTypes.push('swar');
              return { sectionLabel, rowSpan: rowTypes.length };
            });

            const sectionCellMetaByRowIndex = new Map<number, { isStart: boolean; span: number }>();
            for (let i = 0; i < rowTypesByRowIndex.length;) {
              const label = rowTypesByRowIndex[i].sectionLabel;
              let span = 0;
              let j = i;
              while (j < rowTypesByRowIndex.length && rowTypesByRowIndex[j].sectionLabel === label) {
                span += rowTypesByRowIndex[j].rowSpan;
                j++;
              }
              for (let k = i; k < j; k++) {
                sectionCellMetaByRowIndex.set(k, { isStart: k === i, span });
              }
              i = j;
            }

            const result = rowsToRender.map((row: NotationRow, rowIndex: number) => {

              const rowEntryMap = new Map<number, NotationEntry>();
              row.entries.forEach((entry: NotationEntry) => {
                const beat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);

                const cycleBeat = ((beat - 1) % cycleLength) + 1;
                rowEntryMap.set(cycleBeat, entry);
              });

              const getRowCellValue = (beat: number, field: keyof NotationEntry): string => {
                const entry = rowEntryMap.get(beat);
                if (!entry) return '';
                if (field === 'swar' && entry.chikari === true) return 'C';
                const value = entry[field];
                return value !== undefined && value !== '' ? String(value) : '';
              };

              const renderRowCell = (beat: number) => {
                const entry = rowEntryMap.get(beat);
                if (!entry) {
                  return (
                    <td key={beat} className="notation-col-swar"></td>
                  );
                }

                const cellValue = getRowCellValue(beat, 'swar');
                const hasMeendStyle = entry.meendStyle === true;
                const hasChandoTaalStyle = entry.chandoTaalStyle === true;
                const colspan = entry.colspan && entry.colspan > 1 ? entry.colspan : undefined;
                const hasInfoIcon = entry.infoIcon && entry.infoIcon.trim() !== '';
                const hasStroke = entry.stroke && entry.stroke.trim() !== '';
                const hasStrokes =
                  entry.strokes && entry.strokes.length > 0 && entry.strokes.some((s) => s && s.trim() !== '');
                const strokeValue = entry.stroke || '';
                const strokesArray = entry.strokes || [];
                const hasContent = (cellValue && cellValue !== '') || cellValue === '-' || entry.chikari === true;


                if (entry.colspan === 0) {
                  return null;
                }


                const splitNotes = splitTwoNotes(cellValue);
                const isSplitCell = splitNotes !== null;


                const NOTE_SEPARATOR = '\u0001';
                let noteArray: string[] | null = null;
                let multipleNotes = false;

                if (!isSplitCell && cellValue && cellValue.includes(NOTE_SEPARATOR)) {
                  noteArray = cellValue.split(NOTE_SEPARATOR).map(note => note.trim()).filter(note => note !== '');
                  multipleNotes = noteArray.length > 1;
                }


                else if (!isSplitCell && cellValue && cellValue.includes(',')) {
                  noteArray = cellValue.split(',').map(note => note.trim()).filter(note => note !== '');
                  multipleNotes = noteArray.length > 1;
                  if (!multipleNotes) {
                    noteArray = null;
                  }
                }

                else if (!isSplitCell && cellValue && cellValue.trim() !== '' && cellValue.trim() !== '-') {
                  if (entry.murkiStyle === true) {
                    noteArray = null;
                    multipleNotes = false;
                  } else {
                    const spaceSeparated = cellValue.trim().split(/\s+/).filter((n) => n.trim() !== '');
                    if (spaceSeparated.length > 1) {
                      noteArray = spaceSeparated;
                      multipleNotes = true;
                    }
                  }
                }

                const cellClasses = [
                  'notation-col-swar',
                  hasMeendStyle ? 'notation-meend-style' : '',
                  hasChandoTaalStyle ? 'notation-chando-taal-style' : '',
                  hasContent ? 'notation-cell-with-content' : '',
                  multipleNotes ? 'notation-multi-note-cell' : '',
                  (hasStroke || hasStrokes) ? 'notation-cell-with-stroke' : ''
                ].filter(Boolean).join(' ');


                const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || beat);

                const showPhraseMark = (isSplitCell || (multipleNotes && (noteArray?.length ?? 0) > 1)) && cellValue;

                return (
                  <td
                    key={beat}
                    className={cellClasses}
                    colSpan={colspan}
                  >
                    {cellValue && (
                      <div className="notation-cell-inner" style={{ position: 'relative', display: 'inline-block', minWidth: '100%' }}>
                        {(isSplitCell ? (
                          <div className="notation-split-cell">
                            <div className="notation-split-cell-left">
                              {formatCellValue(row.phraseId, absoluteBeat, splitNotes.left, false, entry)}
                            </div>
                            <div className="notation-split-cell-divider"></div>
                            <div className="notation-split-cell-right">
                              {formatCellValue(row.phraseId, absoluteBeat, splitNotes.right, false, entry)}
                            </div>
                          </div>
                        ) : multipleNotes && noteArray ? (
                          colspan ? (
                            <div
                              className="notation-multi-note-container"
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '12px',
                                width: hasMeendStyle ? 'auto' : '100%',
                                paddingLeft: hasMeendStyle ? '4px' : '0',
                                paddingRight: hasMeendStyle ? '4px' : '0',
                                paddingTop: hasMeendStyle ? '0' : '0',
                                flexWrap: 'nowrap'
                              }}
                            >
                              {noteArray.map((note, noteIndex) => {
                                const noteStroke =
                                  hasStrokes && strokesArray[noteIndex] && strokesArray[noteIndex].trim() !== ''
                                    ? strokesArray[noteIndex]
                                    : '';
                                const noteNeedsKomalStyle = entry?.underscorePositions?.includes(noteIndex) ?? false;
                                const cleanNote = note.trim().replace(/[.'_]/g, '').toUpperCase();
                                const isKomalNote = noteNeedsKomalStyle && KOMAL_SWARS.includes(cleanNote);

                                return (
                                  <React.Fragment key={noteIndex}>
                                    <div
                                      style={{
                                        display: 'inline-flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                      }}
                                    >
                                      {noteNeedsKomalStyle ? (
                                        isCarnatic(notationSystem) && isKomalNote ? (
                                          <div>{cleanNote.toLowerCase()}</div>
                                        ) : (
                                          <div style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                                            <span style={{ position: 'relative', display: 'inline-block' }}>
                                              {formatCellValue(row.phraseId, absoluteBeat, note.trim(), false, entry)}
                                              <span style={{
                                                position: 'absolute',
                                                bottom: '0px',
                                                left: '0px',
                                                width: '100%',
                                                height: '1px',
                                                backgroundColor: '#000000'
                                              }}></span>
                                            </span>
                                          </div>
                                        )
                                      ) : (
                                        <div>{formatCellValue(row.phraseId, absoluteBeat, note.trim(), false, entry)}</div>
                                      )}
                                      {noteStroke && (
                                        <div className="notation-stroke-container">
                                          <div className="notation-stroke-value">{noteStroke}</div>
                                        </div>
                                      )}
                                    </div>
                                    {noteIndex < noteArray.length - 1 && (
                                      (entry?.groupBreakPositions
                                        ? entry.groupBreakPositions.includes(noteIndex)
                                        : true) && (
                                        <div className="notation-note-separator" style={{ alignSelf: 'center', margin: '0' }} />
                                      )
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="notation-multi-note-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', width: '100%', minWidth: 'fit-content' }}>
                              {noteArray.map((note, noteIndex) => {
                                const noteStroke =
                                  hasStrokes && strokesArray[noteIndex] && strokesArray[noteIndex].trim() !== ''
                                    ? strokesArray[noteIndex]
                                    : '';

                                const noteNeedsKomalStyle = entry?.underscorePositions?.includes(noteIndex) ?? false;
                                const cleanNote = note.trim().replace(/[.'_]/g, '').toUpperCase();
                                const isKomalNote = noteNeedsKomalStyle && KOMAL_SWARS.includes(cleanNote);

                                return (
                                  <React.Fragment key={noteIndex}>
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                      {noteNeedsKomalStyle ? (
                                        isCarnatic(notationSystem) && isKomalNote ? (
                                          <div>{cleanNote.toLowerCase()}</div>
                                        ) : (
                                          <div style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                                            <span style={{ position: 'relative', display: 'inline-block' }}>
                                              {formatCellValue(row.phraseId, absoluteBeat, note.trim(), false, entry)}
                                              <span style={{
                                                position: 'absolute',
                                                bottom: '0px',
                                                left: '0px',
                                                width: '100%',
                                                height: '1px',
                                                backgroundColor: '#000000'
                                              }}></span>
                                            </span>
                                          </div>
                                        )
                                      ) : (
                                        <div>{formatCellValue(row.phraseId, absoluteBeat, note.trim(), false, entry)}</div>
                                      )}
                                      {noteStroke && (
                                        <div className="notation-stroke-container">
                                          <div className="notation-stroke-value">{noteStroke}</div>
                                        </div>
                                      )}
                                    </div>
                                    {noteIndex < noteArray.length - 1 && (
                                      (entry?.groupBreakPositions
                                        ? entry.groupBreakPositions.includes(noteIndex)
                                        : true) && (
                                        <div className="notation-note-separator" style={{ alignSelf: 'center', margin: '0' }} />
                                      )
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          )
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: hasMeendStyle ? 'auto' : '100%' }}>
                            <div>{formatCellValue(row.phraseId, absoluteBeat, cellValue, false, entry)}</div>
                            {hasStroke && !hasStrokes && strokeValue && strokeValue.trim() !== '' && (
                              <div className="notation-stroke-container">
                                <div className="notation-stroke-value">{strokeValue}</div>
                              </div>
                            )}
                          </div>
                        ))}
                        {showPhraseMark && <PhraseMark />}
                      </div>
                    )}
                    {hasInfoIcon && (
                      <button
                        className="notation-info-icon"
                        style={{ zIndex: 15 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const viewportHeight = window.innerHeight;
                          const viewportWidth = window.innerWidth;
                          const popupMaxWidth = 300;
                          const popupHeight = 100;
                          const offset = 20;

                          let x = rect.left + rect.width / 2;
                          const popupHalfWidth = popupMaxWidth / 2;
                          if (x - popupHalfWidth < 10) {
                            x = popupHalfWidth + 10;
                          } else if (x + popupHalfWidth > viewportWidth - 10) {
                            x = viewportWidth - popupHalfWidth - 10;
                          }

                          const spaceBelow = viewportHeight - rect.bottom;
                          const spaceAbove = rect.top;
                          let y: number;
                          let showAbove = false;

                          if (spaceBelow >= popupHeight + offset) {
                            y = rect.bottom + offset;
                          } else if (spaceAbove >= popupHeight + offset) {
                            y = rect.top;
                            showAbove = true;
                          } else {
                            y = Math.max(10, (viewportHeight - popupHeight) / 2);
                          }

                          setPopupInfo({
                            text: entry.infoIcon || '',
                            x: x,
                            y: y,
                            showAbove: showAbove
                          });
                        }}
                        title="Info"
                      >
                        <MdInfoOutline />
                      </button>
                    )}
                  </td>
                );
              };

              const renderSimpleRowCell = (beat: number, field: keyof NotationEntry, cellClassName: string) => {
                const value = getRowCellValue(beat, field);
                return (
                  <td key={beat} className={cellClassName}>
                    {field === 'lyric' ? <div style={{ whiteSpace: 'pre-line' }}>{value}</div> : value}
                  </td>
                );
              };

              const isDragging = draggedRowIndex === rowIndex;
              const isDragOver = dragOverRowIndex === rowIndex;
              const sectionLabel = row.sectionLabel || row.phraseId;
              const hasDragHandle = isInstructor && useNotationRows;
              const hasActions = isInstructor && (onEdit || onDuplicate || onDelete);
              const mobileRowColspan = beatNumbers.length + 1 + (hasActions ? 1 : 0);

              const hasAnyBol = row.entries.some((e) => (e.tabla || '').trim() !== '');
              const hasAnyLyric = row.entries.some((e) => (e.lyric || '').trim() !== '');
              const showBolRow = showTabla && hasAnyBol;
              const showLyricRow = showLyric && hasAnyLyric;
              const rowTypes: Array<'bol' | 'lyric' | 'swar'> = [];
              if (showBolRow) rowTypes.push('bol');
              if (showLyricRow) rowTypes.push('lyric');
              rowTypes.push('swar');
              const rowSpan = rowTypes.length;

              return (
                <React.Fragment key={rowIndex}>
                  {/* {sectionLabel && (
                    <tr className="notation-section-label-mobile-row">
                      <td colSpan={mobileRowColspan} className="notation-section-label-mobile">
                        {sectionLabel}
                      </td>
                    </tr>
                  )} */}

                  {rowTypes.map((rowType, rowTypeIndex) => {
                    const isFirst = rowTypeIndex === 0;
                    const rowClass =
                      rowType === 'swar'
                        ? 'notation-row-notation'
                        : rowType === 'bol'
                          ? 'notation-row-bol'
                          : 'notation-row-lyric';

                    const dragProps =
                      rowType === 'swar'
                        ? {
                          draggable: isInstructor && useNotationRows,
                          onDragStart: (e: React.DragEvent) => handleDragStart(e, rowIndex),
                          onDragEnd: handleDragEnd,
                          onDragOver: (e: React.DragEvent) => handleDragOver(e, rowIndex),
                          onDragLeave: handleDragLeave,
                          onDrop: (e: React.DragEvent) => handleDrop(e, rowIndex)
                        }
                        : {};

                    return (
                      <tr
                        key={`${rowIndex}-${rowType}`}
                        className={`${rowClass} ${getRowClass(rowIndex)} ${isDragging ? 'notation-row-dragging' : ''} ${isDragOver ? 'notation-row-drag-over' : ''}`}
                        {...dragProps}
                      >
                        {(() => {
                          const meta = sectionCellMetaByRowIndex.get(rowIndex);
                          const shouldRenderSectionCell = isFirst && meta?.isStart;
                          if (!shouldRenderSectionCell) return null;
                          return (
                            <td className="notation-col-section-label" rowSpan={meta?.span}>
                              <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
                                {hasDragHandle && (
                                  <div
                                    className="drag-handle"
                                    style={{
                                      cursor: 'grab',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: '8px',
                                      color: '#666',
                                      marginRight: '4px'
                                    }}
                                  >
                                    <MdDragIndicator size={20} />
                                  </div>
                                )}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                                  <div style={{ fontWeight: 600 }}>{sectionLabel}</div>
                                </div>
                              </div>
                            </td>
                          );
                        })()}

                        {rowType === 'swar'
                          ? beatNumbers.map((beat) => renderRowCell(beat))
                          : rowType === 'lyric'
                            ? beatNumbers.map((beat) => renderSimpleRowCell(beat, 'lyric', 'notation-col-lyric'))
                            : beatNumbers.map((beat) => renderSimpleRowCell(beat, 'tabla', 'notation-col-tabla'))}

                        {hasActions && isFirst && (() => {
                          const meta = sectionCellMetaByRowIndex.get(rowIndex);
                          if (meta) {
                            return meta.isStart ? renderActionsCell(row.index, row, meta.span) : null;
                          }
                          return renderActionsCell(row.index, row, rowSpan);
                        })()}
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            });


            phraseGroups = originalPhraseGroups;

            return result;
          })()
        ) : hasPhrases ? (() => {
          const sectionGroups = new Map<string, string[]>();
          phraseIds.forEach(phraseId => {
            const label = notation.sectionLabels && notation.sectionLabels[phraseId]
              ? notation.sectionLabels[phraseId]
              : null;
            if (label) {
              if (!sectionGroups.has(label)) {
                sectionGroups.set(label, []);
              }
              sectionGroups.get(label)!.push(phraseId);
            }
          });

          const sectionLabelRendered = new Map<string, boolean>();

          return phraseIds.map((phraseId, phraseIndex) => {
            const sectionLabel = notation.sectionLabels && notation.sectionLabels[phraseId]
              ? notation.sectionLabels[phraseId]
              : null;
            const prevPhraseId = phraseIndex > 0 ? phraseIds[phraseIndex - 1] : null;
            const prevSectionLabel = prevPhraseId && notation.sectionLabels
              ? notation.sectionLabels[prevPhraseId]
              : null;

            const needsSeparator = prevSectionLabel && sectionLabel && prevSectionLabel !== sectionLabel;


            const isLongTaanOrJhala = phraseId.startsWith('ltaan') || phraseId.startsWith('jhala');


            const isPartialSthayi = phraseId.startsWith('psthayi');


            const isSthayi = phraseId.startsWith('sthayi');


            let sectionLabelRowSpan: number | undefined = undefined;
            let shouldRenderSectionLabel = false;
            if (sectionLabel && isLongTaanOrJhala) {
              const phrasesInSection = sectionGroups.get(sectionLabel) || [];
              const isFirstPhraseInSection = !sectionLabelRendered.has(sectionLabel);
              if (isFirstPhraseInSection) {
                sectionLabelRowSpan = phrasesInSection.length;
                sectionLabelRendered.set(sectionLabel, true);
                shouldRenderSectionLabel = true;
              }
            } else if (sectionLabel && isPartialSthayi) {
              sectionLabelRowSpan = 2;
              shouldRenderSectionLabel = true;
            } else if (sectionLabel && isSthayi) {

              sectionLabelRowSpan = 2;
              shouldRenderSectionLabel = true;
            } else if (sectionLabel && !isLongTaanOrJhala) {
              const isFirstPhraseInSection = !sectionLabelRendered.has(sectionLabel);
              if (isFirstPhraseInSection) {
                sectionLabelRowSpan = 2;
                sectionLabelRendered.set(sectionLabel, true);
                shouldRenderSectionLabel = true;
              }
            }



            const phraseEntries = phraseGroups.get(phraseId);


            let minAbsoluteBeat = Infinity;
            let maxAbsoluteBeatForPhrase = 0;

            if (phraseEntries && phraseEntries.size > 0) {
              const absoluteBeats = Array.from(phraseEntries.keys());
              minAbsoluteBeat = Math.min(...absoluteBeats);
              maxAbsoluteBeatForPhrase = Math.max(...absoluteBeats);
            }

            const minRow = minAbsoluteBeat !== Infinity ? Math.floor((minAbsoluteBeat - 1) / cycleLength) : 0;
            const maxRow = maxAbsoluteBeatForPhrase > 0 ? Math.floor((maxAbsoluteBeatForPhrase - 1) / cycleLength) : 0;

            const rowsWithContent: number[] = [];
            if (phraseEntries && phraseEntries.size > 0) {
              for (let row = minRow; row <= maxRow; row++) {
                let hasContent = false;
                for (let beat = 1; beat <= cycleLength; beat++) {
                  const absoluteBeat = row * cycleLength + beat;
                  const entry = phraseEntries.get(absoluteBeat);
                  if (entry && entry.colspan === 0) {
                    continue;
                  }
                  const cellValue = getPhraseCellValue(phraseId, absoluteBeat, 'swar');
                  if (cellValue && cellValue.trim() !== '' && cellValue.trim() !== '-') {
                    hasContent = true;
                    break;
                  }
                }
                if (hasContent) {
                  rowsWithContent.push(row);
                }
              }
            }

            const finalRows = rowsWithContent.length > 0 ? rowsWithContent : (minRow <= maxRow ? [minRow] : [0]);

            const cycles: number[][] = [];
            const rowIndexMap = new Map<number, number>();
            finalRows.forEach((actualRow, idx) => {
              rowIndexMap.set(actualRow, idx);
              cycles.push([...beatNumbers]);
            });


            const renderCell = (beat: number, cycleIndex: number) => {
              const actualRow = finalRows[cycleIndex] ?? minRow;
              const absoluteBeat = actualRow * cycleLength + beat;
              const phraseMap = phraseGroups.get(phraseId);
              const entry = phraseMap?.get(absoluteBeat);
              if (entry?.colspan === 0) {
                return null;
              }

              const cellValue = getPhraseCellValue(phraseId, absoluteBeat, 'swar');
              const hasMeendStyle = entry?.meendStyle === true;
              const hasChandoTaalStyle = entry?.chandoTaalStyle === true;
              const colspan = entry?.colspan && entry.colspan > 1 ? entry.colspan : undefined;
              const hasInfoIcon = entry?.infoIcon && entry.infoIcon.trim() !== '';
              const hasStroke = entry?.stroke && entry.stroke.trim() !== '';
              const hasStrokes = entry?.strokes && entry.strokes.length > 0 && entry.strokes.some(s => s && s.trim() !== '');
              const strokeValue = entry?.stroke || '';
              const strokesArray = entry?.strokes || [];
              const splitNotes = splitTwoNotes(cellValue);
              const isSplitCell = splitNotes !== null;


              const NOTE_SEPARATOR = '\u0001';
              let noteArray: string[] | null = null;
              let multipleNotes = false;


              if (cellValue.includes(NOTE_SEPARATOR)) {
                noteArray = cellValue.split(NOTE_SEPARATOR).map(note => note.trim()).filter(note => note !== '');
                multipleNotes = noteArray.length > 1;
              }
              else if (!isSplitCell && cellValue && cellValue.includes(',')) {
                noteArray = cellValue.split(',').map(note => note.trim()).filter(note => note !== '');
                multipleNotes = noteArray.length > 1;
                if (!multipleNotes) {
                  noteArray = null;
                }
              }
              else if (!isSplitCell && cellValue && cellValue.trim() !== '' && cellValue.trim() !== '-') {
                if (entry?.murkiStyle === true) {
                  noteArray = null;
                  multipleNotes = false;
                } else {
                  const spaceSeparated = cellValue.trim().split(/\s+/).filter(n => n.trim() !== '');
                  if (spaceSeparated.length > 1) {
                    noteArray = spaceSeparated;
                    multipleNotes = true;
                  }
                }
              }

              const hasContent = (cellValue && cellValue !== '') || isSplitCell;
              const showPhraseMarkCell = (isSplitCell || (multipleNotes && (noteArray?.length ?? 0) > 1)) && cellValue;

              const cellClasses = [
                'notation-col-swar',
                hasMeendStyle ? 'notation-meend-style' : '',
                hasChandoTaalStyle ? 'notation-chando-taal-style' : '',
                hasContent ? 'notation-cell-with-content' : '',
                multipleNotes ? 'notation-multi-note-cell' : '',
                (hasStroke || hasStrokes) ? 'notation-cell-with-stroke' : ''
              ].filter(Boolean).join(' ');

              return (
                <td
                  key={beat}
                  className={cellClasses}
                  colSpan={colspan}
                >
                  <div className="notation-cell-inner" style={{ position: 'relative', display: 'inline-block', minWidth: '100%' }}>
                    {isSplitCell ? (
                      <div className="notation-split-cell">
                        <div className="notation-split-cell-left">
                          {formatCellValue(phraseId, absoluteBeat, splitNotes.left, false, entry)}
                        </div>
                        <div className="notation-split-cell-divider"></div>
                        <div className="notation-split-cell-right">
                          {formatCellValue(phraseId, absoluteBeat, splitNotes.right, false, entry)}
                        </div>
                      </div>
                    ) : multipleNotes && noteArray ? (
                      colspan ? (
                        <div
                          className="notation-multi-note-container"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '12px',
                            width: hasMeendStyle ? 'auto' : '100%',
                            paddingLeft: hasMeendStyle ? '4px' : '0',
                            paddingRight: hasMeendStyle ? '4px' : '0',
                            paddingTop: hasMeendStyle ? '0' : '0',
                            flexWrap: 'nowrap'
                          }}
                        >
                          {noteArray.map((note, noteIndex) => {
                            const noteStroke =
                              hasStrokes && strokesArray[noteIndex] && strokesArray[noteIndex].trim() !== ''
                                ? strokesArray[noteIndex]
                                : '';
                            const noteNeedsKomalStyle = entry?.underscorePositions?.includes(noteIndex) ?? false;
                            const cleanNote = note.trim().replace(/[.'_]/g, '').toUpperCase();
                            const isKomalNote = noteNeedsKomalStyle && KOMAL_SWARS.includes(cleanNote);

                            return (
                              <React.Fragment key={noteIndex}>
                                <div
                                  style={{
                                    display: 'inline-flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                >
                                  {noteNeedsKomalStyle ? (
                                    isCarnatic(notationSystem) && isKomalNote ? (
                                      <div>{cleanNote.toLowerCase()}</div>
                                    ) : (
                                      <div style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                                        <span style={{ position: 'relative', display: 'inline-block' }}>
                                          {formatCellValue(phraseId, absoluteBeat, note.trim(), false, entry)}
                                          <span style={{
                                            position: 'absolute',
                                            bottom: '0px',
                                            left: '0px',
                                            width: '100%',
                                            height: '1px',
                                            backgroundColor: '#000000'
                                          }}></span>
                                        </span>
                                      </div>
                                    )
                                  ) : (
                                    <div>{formatCellValue(phraseId, absoluteBeat, note.trim(), false, entry)}</div>
                                  )}
                                  {noteStroke && (
                                    <div className="notation-stroke-container">
                                      <div className="notation-stroke-value">{noteStroke}</div>
                                    </div>
                                  )}
                                </div>
                                {noteIndex < noteArray.length - 1 && (
                                  (entry?.groupBreakPositions
                                    ? entry.groupBreakPositions.includes(noteIndex)
                                    : true) && (
                                    <div className="notation-note-separator" style={{ alignSelf: 'center', margin: '0' }} />
                                  )
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="notation-multi-note-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', width: '100%', minWidth: 'fit-content' }}>
                          {noteArray.map((note, noteIndex) => {
                            const noteStroke = hasStrokes && strokesArray[noteIndex] && strokesArray[noteIndex].trim() !== ''
                              ? strokesArray[noteIndex]
                              : '';
                            const noteNeedsKomalStyle = entry?.underscorePositions?.includes(noteIndex) ?? false;
                            const cleanNote = note.trim().replace(/[.'_]/g, '').toUpperCase();
                            const isKomalNote = noteNeedsKomalStyle && KOMAL_SWARS.includes(cleanNote);
                            return (
                              <React.Fragment key={noteIndex}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                  {noteNeedsKomalStyle ? (
                                    isCarnatic(notationSystem) && isKomalNote ? (
                                      <div>{cleanNote.toLowerCase()}</div>
                                    ) : (
                                      <div style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle' }}>
                                        <span style={{ position: 'relative', display: 'inline-block' }}>
                                          {formatCellValue(phraseId, absoluteBeat, note.trim(), false, entry)}
                                          <span style={{
                                            position: 'absolute',
                                            bottom: '0px',
                                            left: '0px',
                                            width: '100%',
                                            height: '1px',
                                            backgroundColor: '#000000'
                                          }}></span>
                                        </span>
                                      </div>
                                    )
                                  ) : (
                                    <div>{formatCellValue(phraseId, absoluteBeat, note.trim(), false, entry)}</div>
                                  )}
                                  {noteStroke && (
                                    <div className="notation-stroke-container">
                                      <div className="notation-stroke-value">{noteStroke}</div>
                                    </div>
                                  )}
                                </div>
                                {noteIndex < noteArray.length - 1 && (
                                  (entry?.groupBreakPositions
                                    ? entry.groupBreakPositions.includes(noteIndex)
                                    : true) && (
                                    <div className="notation-note-separator" style={{ alignSelf: 'center', margin: '0' }} />
                                  )
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>
                      )
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: hasMeendStyle ? 'auto' : '100%' }}>
                        <div>{formatCellValue(phraseId, absoluteBeat, cellValue, false, entry)}</div>
                        {hasStroke && !hasStrokes && strokeValue && strokeValue.trim() !== '' && (
                          <div className="notation-stroke-container">
                            <div className="notation-stroke-value">{strokeValue}</div>
                          </div>
                        )}
                      </div>
                    )}
                    {showPhraseMarkCell && <PhraseMark />}
                  </div>
                  {hasInfoIcon && (
                    <button
                      className="notation-info-icon"
                      style={{ zIndex: 15 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const viewportHeight = window.innerHeight;
                        const viewportWidth = window.innerWidth;
                        const popupMaxWidth = 300;
                        const popupHeight = 100;
                        const offset = 20;

                        let x = rect.left + rect.width / 2;

                        const popupHalfWidth = popupMaxWidth / 2;
                        if (x - popupHalfWidth < 10) {
                          x = popupHalfWidth + 10;
                        } else if (x + popupHalfWidth > viewportWidth - 10) {
                          x = viewportWidth - popupHalfWidth - 10;
                        }

                        const spaceBelow = viewportHeight - rect.bottom;
                        const spaceAbove = rect.top;

                        let y: number;
                        let showAbove = false;

                        if (spaceBelow >= popupHeight + offset) {
                          y = rect.bottom + offset;
                        } else if (spaceAbove >= popupHeight + offset) {
                          y = rect.top;
                          showAbove = true;
                        } else {

                          y = Math.max(10, (viewportHeight - popupHeight) / 2);
                        }

                        setPopupInfo({
                          text: entry.infoIcon || '',
                          x: x,
                          y: y,
                          showAbove: showAbove
                        });
                      }}
                      title="Info"
                    >
                      <MdInfoOutline />
                    </button>
                  )}
                </td>
              );
            };

            if (isLongTaanOrJhala) {
              return (
                <React.Fragment key={phraseId}>
                  {needsSeparator && (
                    <tr className="notation-row-separator">
                      {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                        <td className="notation-col-section-label"></td>
                      )}
                      {beatNumbers.map(beat => (
                        <td key={beat} className="notation-col-swar"></td>
                      ))}
                      {isInstructor && (onEdit || onDuplicate || onDelete) && <td className="notation-col-actions"></td>}
                    </tr>
                  )}

                  {/* {shouldRenderSectionLabel && sectionLabel && (
                    <tr className="notation-section-label-mobile-row">
                      <td colSpan={beatNumbers.length + 1 + (isInstructor && (onEdit || onDuplicate || onDelete) ? 1 : 0)} className="notation-section-label-mobile">
                        {sectionLabel}
                      </td>
                    </tr>
                  )} */}

                  <tr className={`notation-row-notation ${getRowClass(phraseIndex)}`}>
                    {shouldRenderSectionLabel && (
                      <td
                        className="notation-col-section-label"
                        rowSpan={sectionLabelRowSpan}
                      >
                        {sectionLabel}
                      </td>
                    )}
                    {beatNumbers.map(beat => renderCell(beat, 0))}
                    {isInstructor && (onEdit || onDuplicate || onDelete) && renderActionsCell()}
                  </tr>
                </React.Fragment>
              );
            } else {
              return (
                <React.Fragment key={phraseId}>
                  {needsSeparator && (
                    <tr className="notation-row-separator">
                      {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                        <td className="notation-col-section-label"></td>
                      )}
                      {beatNumbers.map(beat => (
                        <td key={beat} className="notation-col-swar"></td>
                      ))}
                      {isInstructor && (onEdit || onDuplicate || onDelete) && <td className="notation-col-actions"></td>}
                    </tr>
                  )}

                  {/* {shouldRenderSectionLabel && sectionLabel && (
                    <tr className="notation-section-label-mobile-row">
                      <td colSpan={beatNumbers.length + 1 + (isInstructor && (onEdit || onDuplicate || onDelete) ? 1 : 0)} className="notation-section-label-mobile">
                        {sectionLabel}
                      </td>
                    </tr>
                  )} */}

                  {cycles.map((cycleBeats, cycleIndex) => (
                    <tr key={cycleIndex} className={`notation-row-notation ${getRowClass(phraseIndex * cycles.length + cycleIndex)}`}>
                      {cycleIndex === 0 && shouldRenderSectionLabel && (
                        <td
                          className="notation-col-section-label"
                          rowSpan={cycles.length}
                        >
                          {sectionLabel}
                        </td>
                      )}
                      {cycleBeats.map(beat => renderCell(beat, cycleIndex))}
                      {isInstructor && (onEdit || onDuplicate || onDelete) && renderActionsCell()}
                    </tr>
                  ))}
                </React.Fragment>
              );
            }
          });
        })() : (
          <>
            {/* {showLyric && (
                <tr className={`notation-row-lyric ${getRowClass(1)}`}>
                  {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                    <td></td>
                  )}
                  <td className="notation-col-label">Lyric</td>
                  {beatNumbers.map(beat => (
                    <td key={beat} className="notation-col-lyric">
                      {getCellValue(beat, 'lyric') || ''}
                    </td>
                  ))}
                </tr>
              )} */}

            {showSwar && (
              <tr className={`notation-row-notation ${getRowClass(2)}`}>
                {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                  <td></td>
                )}
                {/* <td className="notation-col-label">Notation</td> */}
                {beatNumbers.map(beat => (
                  <td key={beat} className="notation-col-swar">
                    {getCellValue(beat, 'swar') || ''}
                  </td>
                ))}
                {(onEdit || onDuplicate || onDelete) && renderActionsCell()}
              </tr>
            )}
          </>
        )}

        {/* {shouldShowSitar && (
            <tr className={`notation-row-sitar ${getRowClass(3)}`}>
              {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                <td></td>
              )}
              <td className="notation-col-label">Sitar</td>
              {beatNumbers.map(beat => (
                <td key={beat} className="notation-col-sitar">
                  {getCellValue(beat, 'sitar_stroke') || ''}
                </td>
              ))}
            </tr>
          )}

          {shouldShowSarod && (
            <tr className={`notation-row-sarod ${getRowClass(4)}`}>
              {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                <td></td>
              )}
              <td className="notation-col-label">Sarod</td>
              {beatNumbers.map(beat => (
                <td key={beat} className="notation-col-sarod">
                  {getCellValue(beat, 'sarod_stroke') || ''}
                </td>
              ))}
            </tr>
          )}

          {shouldShowSantoor && (
            <tr className={`notation-row-santoor ${getRowClass(5)}`}>
              {hasPhrases && notation.sectionLabels && Object.keys(notation.sectionLabels).length > 0 && (
                <td></td>
              )}
              <td className="notation-col-label">Santoor</td>
              {beatNumbers.map(beat => (
                <td key={beat} className="notation-col-santoor">
                  {getCellValue(beat, 'santoor_stroke') || ''}
                </td>
              ))}
            </tr>
          )} */}
      </tbody>
    </table>
  );

  return (
    <>
      <div ref={containerRef} className="notation-table-container">
        {/* Fullscreen Button - Moved to header */}

        {/* Info Popup */}
        {popupInfo && (
          <>
            <div
              className="notation-popup-overlay"
              onClick={() => setPopupInfo(null)}
            />
            <div
              className="notation-popup"
              style={{
                left: `${popupInfo.x}px`,
                top: `${popupInfo.y}px`,
                transform: popupInfo.showAbove ? 'translateX(-50%) translateY(-100%)' : 'translateX(-50%)',
              }}
            >
              <button
                className="notation-popup-close"
                onClick={() => setPopupInfo(null)}
              >
                ×
              </button>
              <div className="notation-popup-content">
                <p>{popupInfo.text}</p>
              </div>
            </div>
          </>
        )}

        {actionMenuContent}
        {renderTable()}
      </div>

      {/* Fullscreen Modal */}
      {isFullscreen && createPortal(
        <div className="notation-fullscreen-modal">
          <div className="notation-fullscreen-header">
            <h2>Notation</h2>
            <button
              className="notation-fullscreen-close"
              onClick={() => setIsFullscreen(false)}
              title="Exit fullscreen"
              aria-label="Exit fullscreen"
            >
              <MdFullscreenExit />
            </button>
          </div>
          <div className="notation-fullscreen-content">
            <div className="notation-table-container notation-fullscreen-table">
              {renderTable()}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
});

NotationTable.displayName = 'NotationTable';

export default NotationTable;

