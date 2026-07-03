import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GoChevronLeft, GoChevronUp } from 'react-icons/go';
import { parseNotation, getLineTypeOptions, LINE_TYPE_TO_PHRASE_ID, validateNotationInput } from '../utils/notationParser';
import { buildChandInsert, buildDelimitedTokenInsert, extractChhandSpanFromHeader, matchChhandHeader } from '../utils/NotationStyleParse';
import type { IndianClassicalNotation, NotationEntry, NotationRow } from '../utils/indianClassicalNotation';
import NotationTable, { type NotationTableRef } from './NotationTable';
import { addRaagNotation, getOrCreateNotationDocId, getRaagNotationById, updateRaagNotation, updateRaagNotationRow } from '../services/raagService';
import { ROUTES } from '../utils/routes';
import { getAllLineTypeOptions, saveCustomLineType } from '../utils/customLineTypes';
import { getCustomTaalTypes, saveCustomTaalType, getCustomTaalDisplayNames } from '../utils/customTaalTypes';
import Combobox from './Combobox';
import { useNavigationConfig } from '../hooks/useNavigationConfig';
import { useUserPreferences } from '../hooks/useUserPreferences';
import { MdClose, MdRefresh, MdFullscreen, MdChevronRight } from 'react-icons/md';
import './AddNotation.css';
import './Library.css';
import './RaagDetailEnhanced.css';

const AddNotation: React.FC = () => {
  const { t: i18nT } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationConfig = useNavigationConfig();
  const {
    lineTypes: notationSystemLineTypes,
    taalOptions: notationSystemTaalOptions,
    getPhraseId: getNotationSystemPhraseId,
    notationSystem,
    musicSubStyleTypes,
  } = useUserPreferences();
  const isPakhavaj = musicSubStyleTypes?.some((style) => style.toLowerCase() === 'pakhavaj');
  const { raagId: paramRaagId } = useParams<{ raagId: string }>();
  const raagId = (location.state as any)?.raagId || paramRaagId;
  const returnTo = (location.state as any)?.returnTo || (raagId ? `/raag/${raagId}/notation` : ROUTES.LIBRARY);
  const gatBandishEntryId = (location.state as any)?.gatBandishEntryId as string | undefined;
  const editNotation = (location.state as any)?.editNotation;
  const editRowIndex = (location.state as any)?.editRowIndex;
  const editRow = (location.state as any)?.editRow;
  const notationId = editNotation?.id;
  const isEditingRow = editRowIndex !== undefined && editRow !== undefined;


  const convertRowToNotationText = (row: NotationRow, beatsPerCycle: number): string => {
    if (!row.entries || row.entries.length === 0) return '';

    // In storage, komal swars typed as lowercase (r/g/d/n) are normalized to uppercase
    // with `underscore` / `underscorePositions`. When editing, we want to show the same
    // style the user originally typed, so we reconstruct komal as lowercase.
    const toUserTypedSwar = (entry: NotationEntry): string => {
      const NOTE_SEPARATOR = '\u0001';

      const lowerKomalLetters = (token: string): string =>
        token.replace(/(^|[^A-Za-z])([RGDN])([^A-Za-z]|$)/g, (_m, p1: string, p2: string, p3: string) => {
          return `${p1}${p2.toLowerCase()}${p3}`;
        });

      if (!entry.swar) return '';
      if (!entry.underscore) {
        return entry.swar.includes(NOTE_SEPARATOR) ? entry.swar.split(NOTE_SEPARATOR).join(' ') : entry.swar;
      }

      // Multi-note cell: apply komal only to notes at underscorePositions
      if (entry.swar.includes(NOTE_SEPARATOR)) {
        const parts = entry.swar.split(NOTE_SEPARATOR);
        const positions = new Set<number>(entry.underscorePositions || []);
        const mapped = parts.map((p, idx) => (positions.has(idx) ? lowerKomalLetters(p) : p));
        return mapped.join(' ');
      }

      // Single token cell: if underscore is true, the token is komal (commonly R/G/D/N)
      return lowerKomalLetters(entry.swar);
    };

    const sortedEntries = [...row.entries].sort((a, b) => {
      const beatA = a.absoluteBeat !== undefined ? a.absoluteBeat : (a.beat || 0);
      const beatB = b.absoluteBeat !== undefined ? b.absoluteBeat : (b.beat || 0);
      return beatA - beatB;
    });

    if (sortedEntries.length === 0) return '';


    const minBeat = sortedEntries[0].absoluteBeat !== undefined
      ? sortedEntries[0].absoluteBeat
      : (sortedEntries[0].beat || 1);
    const maxBeat = Math.max(...sortedEntries.map(e =>
      e.absoluteBeat !== undefined ? e.absoluteBeat : (e.beat || 0)
    ));


    const startBeat = ((minBeat - 1) % beatsPerCycle) + 1;


    const segments: string[] = [];


    sortedEntries.forEach(entry => {
      const beat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
      if (beat > 0) {
        const index = beat - 1;
        if (entry.swar && entry.swar.trim() !== '') {
          segments[index] = toUserTypedSwar(entry);
        } else if (entry.chikari) {
          segments[index] = '/ck/';
        } else {
          segments[index] = '';
        }
      }
    });


    const leadingCommas = startBeat > 1 ? ','.repeat(startBeat - 1) : '';

    const notationParts: string[] = [];
    for (let i = minBeat - 1; i < maxBeat; i++) {
      notationParts.push(segments[i] || '');
    }

    return leadingCommas + notationParts.join(',');
  };


  const getInitialNotationText = (): string => {
    if (isEditingRow && editRow) {
      const beatsPerCycle = editNotation?.notationData?.beatsPerCycle || 16;
      return convertRowToNotationText(editRow, beatsPerCycle);
    }
    return '';
  };

  const getInitialLineType = (): string => {
    if (isEditingRow && editRow?.sectionLabel) {
      return editRow.sectionLabel;
    }
    return notationSystem === 'carnatic' ? 'Pallavi' : 'Sthayi';
  };

  const getInitialStartBeat = (): number => {
    if (isEditingRow && editRow?.entries && editRow.entries.length > 0) {
      const sortedEntries = [...editRow.entries].sort((a, b) => {
        const beatA = a.absoluteBeat !== undefined ? a.absoluteBeat : (a.beat || 0);
        const beatB = b.absoluteBeat !== undefined ? b.absoluteBeat : (b.beat || 0);
        return beatA - beatB;
      });
      const minBeat = sortedEntries[0].absoluteBeat !== undefined
        ? sortedEntries[0].absoluteBeat
        : (sortedEntries[0].beat || 1);
      const beatsPerCycle = editNotation?.notationData?.beatsPerCycle || 16;
      return ((minBeat - 1) % beatsPerCycle) + 1;
    }
    return 1;
  };

  const getInitialBeatsPerCycle = (): number => {
    if (isEditingRow && editNotation?.notationData?.beatsPerCycle) {
      return editNotation.notationData.beatsPerCycle;
    }
    return 16;
  };

  const getInitialStrokeText = (): string => {
    if (isEditingRow && editRow?.entries && editRow.entries.length > 0) {
      const sortedEntries = [...editRow.entries].sort((a, b) => {
        const beatA = a.absoluteBeat !== undefined ? a.absoluteBeat : (a.beat || 0);
        const beatB = b.absoluteBeat !== undefined ? b.absoluteBeat : (b.beat || 0);
        return beatA - beatB;
      });

      const beatsPerCycle = editNotation?.notationData?.beatsPerCycle || 16;
      const minBeat = sortedEntries[0].absoluteBeat !== undefined
        ? sortedEntries[0].absoluteBeat
        : (sortedEntries[0].beat || 1);
      const startBeat = ((minBeat - 1) % beatsPerCycle) + 1;


      const strokeSegments: string[] = [];
      let hasAnyStroke = false;

      sortedEntries.forEach((entry, index) => {
        const stroke = entry.stroke || '';
        strokeSegments[index] = stroke;
        if (stroke && stroke.trim() !== '') {
          hasAnyStroke = true;
        }
      });

      if (hasAnyStroke) {
        const leadingCommas = startBeat > 1 ? ','.repeat(startBeat - 1) : '';
        return leadingCommas + strokeSegments.join(',');
      }
    }
    return '';
  };

  const [selectedLineType, setSelectedLineType] = useState<string>(getInitialLineType());
  const [notationText, setNotationText] = useState<string>(getInitialNotationText());
  const notationTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isPercussion = musicSubStyleTypes?.some((style) =>
    ['tabla', 'pakhawaj', 'pakhavaj', 'mridangam'].includes(style.toLowerCase())
  );
  const [activeNotationTab, setActiveNotationTab] = useState<'swar' | 'stroke' | 'lyrics' | 'bol' | 'finger'>(isPercussion ? 'bol' : 'swar');

  useEffect(() => {
    setActiveNotationTab(isPercussion ? 'bol' : 'swar');
  }, [isPercussion]);
  const [startBeat, setStartBeat] = useState<number>(getInitialStartBeat());
  const [startBeatInput, setStartBeatInput] = useState<string>(String(getInitialStartBeat()));
  const [beatsPerCycle, setBeatsPerCycle] = useState<number>(getInitialBeatsPerCycle());
  const [selectedTaal, setSelectedTaal] = useState<string>('');
  const [currentEditingBeat, setCurrentEditingBeat] = useState<string | number>(getInitialStartBeat());
  const [showCurrentEditingBeat, setShowCurrentEditingBeat] = useState<boolean>(false);
  const [cursorPosition, setCursorPosition] = useState<number>(0);
  const strokeTextareaRef = useRef<HTMLInputElement | null>(null);
  const [currentStrokeBeat, setCurrentStrokeBeat] = useState<number>(getInitialStartBeat());
  const [showCurrentStrokeBeat, setShowCurrentStrokeBeat] = useState<boolean>(false);
  const [selectedStyle, setSelectedStyle] = useState<string>('');
  const [targetBeat, setTargetBeat] = useState<string>('');
  const [appliedStyles, setAppliedStyles] = useState<Record<number, Record<string, any>>>({});
  const [infoBeat, setInfoBeat] = useState<string>('');
  const [infoText, setInfoText] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [showAdditionalInfo, setShowAdditionalInfo] = useState<boolean>(false);
  const [showSavedMessage, setShowSavedMessage] = useState<boolean>(false);
  const autoSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [autoSavedNotationId, setAutoSavedNotationId] = useState<string | null>(notationId || null);
  const [autoSavedRowIndex, setAutoSavedRowIndex] = useState<number | null>(null);
  const [targetNotationDocId, setTargetNotationDocId] = useState<string | null>(null);
  const initialStrokeText = getInitialStrokeText();
  const [addStroke, setAddStroke] = useState<boolean>(initialStrokeText !== '');
  const [strokeText, setStrokeText] = useState<string>(initialStrokeText);

  const [addLyrics, setAddLyrics] = useState<boolean>(false);
  const [lyricsTexts, setLyricsTexts] = useState<string[]>(['']);
  const lyricsTextareaRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [currentLyricsBeats, setCurrentLyricsBeats] = useState<number[]>([getInitialStartBeat()]);
  const [showCurrentLyricsBeats, setShowCurrentLyricsBeats] = useState<boolean[]>([false]);

  const [addBol, setAddBol] = useState<boolean>(false);
  const [bolText, setBolText] = useState<string>('');
  const bolTextareaRef = useRef<HTMLInputElement | null>(null);
  const [currentBolBeat, setCurrentBolBeat] = useState<number>(getInitialStartBeat());


  useEffect(() => {
    let cancelled = false;

    const resolveTargetDoc = async () => {
      if (!raagId) return;

      if (notationId && editNotation) {
        setTargetNotationDocId(notationId);
        return;
      }

      if (gatBandishEntryId) {
        setTargetNotationDocId(`gatBandish_${gatBandishEntryId}`);
        return;
      }

      try {
        const docId = await getOrCreateNotationDocId(raagId);
        if (!cancelled) {
          setTargetNotationDocId(docId);
        }
      } catch (err) {
        console.error('Error resolving notation document id:', err);
      }
    };

    resolveTargetDoc();
    return () => {
      cancelled = true;
    };
  }, [raagId, notationId, editNotation, gatBandishEntryId]);

  useEffect(() => {
    setAutoSavedRowIndex(null);
  }, [targetNotationDocId]);
  const [showCurrentBolBeat, setShowCurrentBolBeat] = useState<boolean>(false);

  const [activeLyricsIndex, setActiveLyricsIndex] = useState<number>(0);
  const notationTableRef = useRef<NotationTableRef>(null);
  const notationNavRef = useRef<HTMLDivElement>(null);
  const [showRightArrow, setShowRightArrow] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (notationNavRef.current) {
        const { scrollLeft, scrollWidth, clientWidth } = notationNavRef.current;
        setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 5);
      }
    };

    const currentNav = notationNavRef.current;
    if (currentNav) {
      currentNav.addEventListener('scroll', handleScroll);
      handleScroll();
      window.addEventListener('resize', handleScroll);
    }

    return () => {
      if (currentNav) {
        currentNav.removeEventListener('scroll', handleScroll);
      }
      window.removeEventListener('resize', handleScroll);
    };
  }, [musicSubStyleTypes]);
  const [isDesktop, setIsDesktop] = useState<boolean>(typeof window !== 'undefined' && window.innerWidth >= 1024);
  const [showOrnamentsDropdown, setShowOrnamentsDropdown] = useState<boolean>(false);
  const ornamentsDropdownRef = useRef<HTMLDivElement | null>(null);
  const ornamentsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number } | null>(null);

  // Close ornaments dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ornamentsDropdownRef.current && !ornamentsDropdownRef.current.contains(event.target as Node)) {
        setShowOrnamentsDropdown(false);
      }
    };
    if (showOrnamentsDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showOrnamentsDropdown]);

  // Calculate dropdown position when opening
  useEffect(() => {
    if (showOrnamentsDropdown && ornamentsTriggerRef.current) {
      const rect = ornamentsTriggerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      const margin = 20; // margin from viewport edges
      const maxDropdownHeight = Math.min(400, viewportHeight - margin * 2);

      const spaceAbove = rect.top - margin;
      const spaceBelow = viewportHeight - rect.bottom - margin;

      let top: number;
      if (spaceBelow >= maxDropdownHeight) {
        // Enough space below - open below
        top = rect.bottom + 6;
      } else if (spaceAbove >= maxDropdownHeight) {
        // Enough space above - open above
        top = rect.top - maxDropdownHeight - 6;
      } else if (spaceBelow >= spaceAbove) {
        // More space below - open below with scroll
        top = rect.bottom + 6;
      } else {
        // More space above - open above with scroll
        top = margin;
      }

      // Ensure dropdown doesn't go below viewport
      if (top + maxDropdownHeight > viewportHeight - margin) {
        top = viewportHeight - maxDropdownHeight - margin;
      }

      // Ensure dropdown doesn't go above viewport
      if (top < margin) {
        top = margin;
      }

      // Ensure left position doesn't go off screen
      let left = rect.left;
      if (left + 200 > viewportWidth - margin) {
        left = viewportWidth - 200 - margin;
      }
      if (left < margin) {
        left = margin;
      }

      setDropdownPosition({
        top: top,
        left: left,
      });
    }
  }, [showOrnamentsDropdown]);

  const isMobileDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 1024 || /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }, []);

  const allowKeyboardRef = useRef<boolean>(!isMobileDevice);
  const [allowKeyboard, setAllowKeyboard] = useState<boolean>(!isMobileDevice);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (notationSystemTaalOptions.length > 0) {
      const matchingTaal = notationSystemTaalOptions.find(t => t.beats === beatsPerCycle);
      if (matchingTaal) {
        setSelectedTaal(matchingTaal.displayName);
      } else if (!selectedTaal) {
        setSelectedTaal(notationSystemTaalOptions[0].displayName);
        setBeatsPerCycle(notationSystemTaalOptions[0].beats);
      }
    }
  }, [notationSystemTaalOptions, beatsPerCycle]);

  const handleTaalChange = useCallback((taalValue: string) => {
    let taal = notationSystemTaalOptions.find(t => t.name === taalValue);
    if (!taal) {
      taal = notationSystemTaalOptions.find(t => t.displayName === taalValue);
    }
    if (taal) {
      setSelectedTaal(taal.displayName);
      setBeatsPerCycle(taal.beats);
      return;
    }

    const customTaals = getCustomTaalTypes();
    const customTaal = customTaals.find(
      t => t.displayName === taalValue || t.name === taalValue
    );
    if (customTaal) {
      setSelectedTaal(customTaal.displayName);
      setBeatsPerCycle(customTaal.beats);
      return;
    }

    setSelectedTaal(taalValue);
    const beatsMatch = taalValue.match(/(\d+)\s*beats/i);
    if (beatsMatch) {
      setBeatsPerCycle(parseInt(beatsMatch[1], 10));
    }
  }, [notationSystemTaalOptions]);

  const isTabla = useMemo(() => musicSubStyleTypes?.some(style => style.toLowerCase() === 'tabla'), [musicSubStyleTypes]);
  const isPakhawaj = useMemo(() => musicSubStyleTypes?.some(style => ['pakhawaj', 'pakhavaj'].includes(style.toLowerCase())), [musicSubStyleTypes]);

  const taalDisplayOptions = useMemo(() => {
    let systemOptions = notationSystemTaalOptions.map(t => t.displayName);
    const customOptions = getCustomTaalDisplayNames();

    let allOptions = [...systemOptions, ...customOptions];

    if (isTabla || isPakhawaj) {
      const baseName = isTabla ? 'Ektaal' : 'Chautaal';
      const variants = [
        `${baseName} — 12 beats (2+2+2+2+2+2)`,
        `${baseName} — 12 beats (3+3+3+3)`,
        `${baseName} — 12 beats (4+4+2+2)`
      ];
      allOptions = allOptions.filter(opt => !opt.toLowerCase().includes('ektal'));
      allOptions.push(...variants);
    }

    const uniqueOptionsMap = new Map<string, string>();
    allOptions.forEach(opt => {
      const lower = opt.toLowerCase().trim();
      if (!uniqueOptionsMap.has(lower)) {
        uniqueOptionsMap.set(lower, opt);
      }
    });

    return Array.from(uniqueOptionsMap.values()).sort((a, b) => {
      const getBeats = (name: string) => {
        const m = name.match(/(\d+)\s*beats?/i) || name.match(/\((\d+)\)/);
        return m ? parseInt(m[1], 10) : 999;
      };
      const beatsA = getBeats(a);
      const beatsB = getBeats(b);
      if (beatsA !== beatsB) {
        return beatsA - beatsB;
      }
      return a.localeCompare(b);
    });
  }, [notationSystemTaalOptions, isTabla, isPakhawaj]);

  const handleSaveCustomTaalType = useCallback((value: string) => {
    const newTaal = saveCustomTaalType(value);
    if (newTaal) {
      setSelectedTaal(newTaal.displayName);
      setBeatsPerCycle(newTaal.beats);
    }
  }, []);

  const focusInputIfDesktop = useCallback((element: HTMLInputElement | HTMLTextAreaElement) => {
    if (window.innerWidth >= 1024) {
      element.focus();
    }
  }, []);

  const preventKeyboardOnMobile = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const ensureLeadingCommasIfEmpty = useCallback(
    (current: string): string => {
      if (current.trim() !== '') return current;
      const commasNeeded = startBeat > 1 ? startBeat - 1 : 0;
      return commasNeeded > 0 ? ','.repeat(commasNeeded) : '';
    },
    [startBeat],
  );

  const insertAtCursor = (el: HTMLInputElement | HTMLTextAreaElement | null, insertText: string) => {
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    el.value = next;
    const cursor = start + insertText.length;
    el.setSelectionRange(cursor, cursor);
    if (isMobileDevice) {
      allowKeyboardRef.current = false;
      setAllowKeyboard(false);
      setTimeout(() => {
        el.blur();
      }, 0);
    } else {
      focusInputIfDesktop(el);
    }
    return next;
  };

  const insertOrnamentAtCursor = (el: HTMLInputElement | HTMLTextAreaElement | null, ornamentCode: string): { text: string; cursorPosition: number } | null => {
    if (!el) return null;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    // Chikari is always a self-contained marker: /ck/
    if (ornamentCode.toLowerCase() === '/ck') {
      const insertText = '/ck/';
      const next = el.value.slice(0, start) + insertText + el.value.slice(end);
      const cursor = start + insertText.length; // after the 2nd slash
      return { text: next, cursorPosition: cursor };
    }

    const spaces = '   '; // 3 spaces
    const insertText = ornamentCode + spaces + '/';
    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const cursor = start + ornamentCode.length + 1;

    return { text: next, cursorPosition: cursor };
  };

  const insertChhandAtCursor = (el: HTMLInputElement | HTMLTextAreaElement | null, chhandNumber: number): { text: string; cursorPosition: number } | null => {
    if (!el) return null;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const { insertText, cursorOffset } = buildChandInsert(chhandNumber, 2);
    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const cursor = start + cursorOffset;

    return { text: next, cursorPosition: cursor };
  };

  const insertShortcutMarkerAtCursor = (
    el: HTMLInputElement | HTMLTextAreaElement | null,
    marker: string,
  ): { text: string; cursorPosition: number } | null => {
    if (!el) return null;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;

    const { insertText, cursorOffset } = buildDelimitedTokenInsert(marker, 2);
    const next = el.value.slice(0, start) + insertText + el.value.slice(end);
    const cursor = start + cursorOffset;

    return { text: next, cursorPosition: cursor };
  };

  const computeBeatFromTextAndCursor = useCallback(
    (text: string, cursorPos: number): string => {
      const beforeCursor = text.slice(0, Math.max(0, cursorPos));
      const fullSegments = text.split(',');
      let leadingEmptyCount = 0;
      for (const seg of fullSegments) {
        if (!seg.trim() || seg.trim() === '-') leadingEmptyCount++;
        else break;
      }

      const maxEmptyBeforeStart = Math.max(0, startBeat - 1);
      const consumedCommas = Math.min(leadingEmptyCount, maxEmptyBeforeStart);

      const segmentsUpToCursor = beforeCursor.split(',');
      const currentSegmentIndex = segmentsUpToCursor.length - 1;

      let absBeat = 1;
      for (let i = 0; i <= currentSegmentIndex; i++) {
        const segText = segmentsUpToCursor[i];

        if (i < consumedCommas) {
          absBeat = i + 1;
        } else if (i === consumedCommas) {
          absBeat = startBeat;
        }

        if (i === currentSegmentIndex) break;

        let duration = 1;
        if (i >= consumedCommas) {
          const span = extractChhandSpanFromHeader(segText);
          if (span) duration = span;
        }

        if (i >= consumedCommas) {
          absBeat += duration;
        }
      }

      const beatInCycle = ((absBeat - 1) % beatsPerCycle) + 1;

      if (currentSegmentIndex >= consumedCommas) {
        const currentSegText = segmentsUpToCursor[currentSegmentIndex];
        const span = extractChhandSpanFromHeader(currentSegText);
        if (span && span > 1) {
          const endBeat = ((absBeat + span - 2) % beatsPerCycle) + 1;
          return `${beatInCycle}-${endBeat}`;
        }
      }

      return beatInCycle.toString();
    },
    [beatsPerCycle, startBeat],
  );

  const updateCurrentEditingBeatFromCursor = useCallback(() => {
    const el = notationTextareaRef.current;
    if (!el) return;
    const cursorPos = el.selectionStart ?? 0;
    setCursorPosition(cursorPos);
    const beatDisplay = computeBeatFromTextAndCursor(notationText, cursorPos);
    setCurrentEditingBeat(beatDisplay);
  }, [computeBeatFromTextAndCursor, notationText]);

  const updateCurrentStrokeBeatFromCursor = useCallback(() => {
    const el = strokeTextareaRef.current;
    if (!el) return;
    const cursorPos = el.selectionStart ?? 0;
    const beatDisplay = computeBeatFromTextAndCursor(strokeText, cursorPos);
    const beatNum = typeof beatDisplay === 'string' && beatDisplay.includes('-')
      ? parseInt(beatDisplay.split('-')[0], 10)
      : typeof beatDisplay === 'number' ? beatDisplay : parseInt(String(beatDisplay), 10);
    setCurrentStrokeBeat(beatNum);
  }, [computeBeatFromTextAndCursor, strokeText]);

  const updateCurrentBolBeatFromCursor = useCallback(() => {
    const el = bolTextareaRef.current;
    if (!el) return;
    const cursorPos = el.selectionStart ?? 0;
    const beatDisplay = computeBeatFromTextAndCursor(bolText, cursorPos);
    const beatNum = typeof beatDisplay === 'string' && beatDisplay.includes('-')
      ? parseInt(beatDisplay.split('-')[0], 10)
      : typeof beatDisplay === 'number' ? beatDisplay : parseInt(String(beatDisplay), 10);
    setCurrentBolBeat(beatNum);
  }, [bolText, computeBeatFromTextAndCursor]);

  const updateCurrentLyricsBeatFromCursor = useCallback(
    (idx: number) => {
      const el = lyricsTextareaRefs.current[idx];
      if (!el) return;
      const cursorPos = el.selectionStart ?? 0;
      const beatDisplay = computeBeatFromTextAndCursor(lyricsTexts[idx] || '', cursorPos);
      const beatNum = typeof beatDisplay === 'string' && beatDisplay.includes('-')
        ? parseInt(beatDisplay.split('-')[0], 10)
        : typeof beatDisplay === 'number' ? beatDisplay : parseInt(String(beatDisplay), 10);
      setCurrentLyricsBeats((prev) => {
        const next = [...prev];
        next[idx] = beatNum;
        return next;
      });
    },
    [computeBeatFromTextAndCursor, lyricsTexts],
  );

  useEffect(() => {
    updateCurrentEditingBeatFromCursor();
  }, [updateCurrentEditingBeatFromCursor]);

  useEffect(() => {
    if (notationTextareaRef.current) {
      const pos = notationTextareaRef.current.selectionStart ?? 0;
      setCursorPosition(Math.min(pos, notationText.length));
    }
  }, [notationText]);


  useEffect(() => {
    if (notationTextareaRef.current) {
      requestAnimationFrame(() => {
        if (notationTextareaRef.current) {
          notationTextareaRef.current.style.height = 'auto';
          notationTextareaRef.current.style.height = `${notationTextareaRef.current.scrollHeight}px`;
        }
      });
    }
  }, [notationText]);


  useEffect(() => {
    if (activeNotationTab === 'swar' && notationTextareaRef.current) {
      const timer = setTimeout(() => {
        if (notationTextareaRef.current) {
          notationTextareaRef.current.style.height = 'auto';
          const scrollHeight = notationTextareaRef.current.scrollHeight;
          notationTextareaRef.current.style.height = `${scrollHeight}px`;
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [activeNotationTab, notationText]);

  useEffect(() => {
    updateCurrentStrokeBeatFromCursor();
  }, [updateCurrentStrokeBeatFromCursor]);

  useEffect(() => {
    updateCurrentBolBeatFromCursor();
  }, [updateCurrentBolBeatFromCursor]);

  useEffect(() => {
    setCurrentLyricsBeats((prev) => {
      const desiredLen = lyricsTexts.length;
      if (prev.length === desiredLen) return prev;
      const next = prev.slice(0, desiredLen);
      while (next.length < desiredLen) next.push(getInitialStartBeat());
      return next;
    });
    setShowCurrentLyricsBeats((prev) => {
      const desiredLen = lyricsTexts.length;
      if (prev.length === desiredLen) return prev;
      const next = prev.slice(0, desiredLen);
      while (next.length < desiredLen) next.push(false);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lyricsTexts.length]);

  const chandNumbers = useMemo(() => [2, 3, 4, 5, 6, 7, 8, 9] as const, []);

  type SwarPill =
    | { kind: 'insert'; label: string; insert: string }
    | { kind: 'action'; label: string; action: 'cursor-left' | 'cursor-right' | 'delete' | 'lower-octave' | 'higher-octave' };

  type SwarOctaveMode = 'normal' | 'lower' | 'higher';
  const [swarOctaveMode, setSwarOctaveMode] = useState<SwarOctaveMode>('normal');

  const getSwarTokenListForMode = useCallback((mode: SwarOctaveMode): string[] => {
    if (mode === 'lower') {
      return ['..S', '.r', '.R', '.g', '.G', '.M', '.M’', '.P', '.d', '.D', '.n', '.N', 'S'];
    }
    if (mode === 'higher') {
      return ['S.', 'r.', 'R.', 'g.', 'G.', 'M.', 'M’.', 'P.', 'd.', 'D.', 'n.', 'N.', 'S..'];
    }
    return ['S', 'r', 'R', 'g', 'G', 'M', 'M’', 'P', 'd', 'D', 'n', 'N', 'S.'];
  }, []);

  const getCommaSegmentRange = (value: string, cursorPos: number): { start: number; end: number } => {
    const safePos = Math.max(0, Math.min(value.length, cursorPos));
    const start = value.lastIndexOf(',', safePos - 1) + 1; // 0 if none
    const nextComma = value.indexOf(',', safePos);
    const end = nextComma === -1 ? value.length : nextComma;
    return { start, end };
  };

  const transformSwarOctave = (text: string, mode: Exclude<SwarOctaveMode, 'normal'>): string => {
    const re = /\.{0,2}([SRGMPDNrgdn])([’']?)([\u0304\u0305\u030D]?)\.{0,2}/g;
    const matches = Array.from(text.matchAll(re));
    if (matches.length === 0) return text;

    const lastIdx = matches.length - 1;
    let out = '';
    let lastPos = 0;

    matches.forEach((m, idx) => {
      const full = m[0];
      const letter = m[1];
      const apostrophe = m[2] || '';
      const overline = m[3] || '';
      const start = m.index ?? 0;
      const end = start + full.length;

      out += text.slice(lastPos, start);

      const base = `${letter}${apostrophe}${overline}`;
      const isLastPlainSa = idx === lastIdx && letter === 'S' && apostrophe === '';

      if (mode === 'lower') {
        out += isLastPlainSa ? 'S' : `.${base}`;
      } else {
        out += `${base}${isLastPlainSa ? '..' : '.'}`;
      }

      lastPos = end;
    });

    out += text.slice(lastPos);
    return out;
  };

  const transformSwarToNormal = (text: string): string => {
    return text.replace(/\.{0,2}([SRGMPDNrgdn])([’']?)([\u0304\u0305\u030D]?)\.{0,2}/g, '$1$2$3');
  };

  const applyOctaveStepToSelectionOrSegment = (
    el: HTMLInputElement | HTMLTextAreaElement,
    direction: 'down' | 'up',
  ): { nextValue: string; nextCursor: number; nextMode: SwarOctaveMode } | null => {
    const startSel = el.selectionStart ?? 0;
    const endSel = el.selectionEnd ?? 0;
    const hasSelection = startSel !== endSel;
    const range = hasSelection ? { start: startSel, end: endSel } : getCommaSegmentRange(el.value, startSel);

    const before = el.value.slice(0, range.start);
    const mid = el.value.slice(range.start, range.end);
    const after = el.value.slice(range.end);

    let nextMode: SwarOctaveMode = swarOctaveMode;
    if (direction === 'down') {
      nextMode = swarOctaveMode === 'higher' ? 'normal' : swarOctaveMode === 'normal' ? 'lower' : 'lower';
    } else {
      nextMode = swarOctaveMode === 'lower' ? 'normal' : swarOctaveMode === 'normal' ? 'higher' : 'higher';
    }

    const applyModeTransform = (text: string): string => {
      if (nextMode === 'lower') return transformSwarOctave(text, 'lower');
      if (nextMode === 'higher') return transformSwarOctave(text, 'higher');
      return transformSwarToNormal(text);
    };

    const transformedPrefixLength = (text: string, cutPos: number): number => {
      const safeCut = Math.max(0, Math.min(text.length, cutPos));
      if (nextMode === 'normal') return transformSwarToNormal(text.slice(0, safeCut)).length;
      const octaveMode: Exclude<SwarOctaveMode, 'normal'> = nextMode;
      const re = /\.{0,2}([SRGMPDNrgdn])([’']?)\.{0,2}/g;
      const matches = Array.from(text.matchAll(re));
      if (matches.length === 0) return safeCut;

      const lastIdx = matches.length - 1;
      let out = '';
      let lastPos = 0;

      for (let idx = 0; idx < matches.length; idx++) {
        const m = matches[idx];
        const full = m[0];
        const letter = m[1];
        const apostrophe = m[2] || '';
        const start = m.index ?? 0;
        const end = start + full.length;

        if (safeCut <= start) {
          out += text.slice(lastPos, safeCut);
          return out.length;
        }

        out += text.slice(lastPos, start);

        const base = `${letter}${apostrophe}`;
        const isLastPlainSa = idx === lastIdx && letter === 'S' && apostrophe === '';
        const transformedToken =
          octaveMode === 'lower'
            ? (isLastPlainSa ? 'S' : `.${base}`)
            : `${base}${isLastPlainSa ? '..' : '.'}`;

        out += transformedToken;

        if (safeCut < end) return out.length;

        lastPos = end;
      }

      out += text.slice(lastPos, safeCut);
      return out.length;
    };

    const cnHeaderMatch = matchChhandHeader(mid);
    if (cnHeaderMatch) {
      const openSlashIdx = cnHeaderMatch.index ?? mid.indexOf('/');
      const closeSlashIdx = mid.lastIndexOf('/');
      const headerEnd = openSlashIdx + cnHeaderMatch[0].length;

      if (openSlashIdx >= 0 && closeSlashIdx > openSlashIdx && headerEnd <= closeSlashIdx) {
        const contentStart = headerEnd;
        const contentEnd = closeSlashIdx;
        const content = mid.slice(contentStart, contentEnd);
        const nextContent = applyModeTransform(content);
        const nextMid = `${mid.slice(0, contentStart)}${nextContent}${mid.slice(contentEnd)}`;
        const nextValue = `${before}${nextMid}${after}`;

        let nextCursor = range.start + nextMid.length;
        if (!hasSelection) {
          const cursorInMid = Math.max(0, Math.min(mid.length, startSel - range.start));
          if (cursorInMid >= contentStart && cursorInMid <= contentEnd) {
            const cutInContent = cursorInMid - contentStart;
            const nextCut = transformedPrefixLength(content, cutInContent);
            nextCursor = range.start + contentStart + nextCut;
          } else {
            nextCursor = startSel;
          }
        }

        return { nextValue, nextCursor, nextMode };
      }
    }

    const nextMid = applyModeTransform(mid);
    const nextValue = `${before}${nextMid}${after}`;

    let nextCursor = range.start + nextMid.length;
    if (!hasSelection) {
      const cursorInMid = Math.max(0, Math.min(mid.length, startSel - range.start));
      const nextCut = transformedPrefixLength(mid, cursorInMid);
      nextCursor = range.start + nextCut;
    }

    return { nextValue, nextCursor, nextMode };
  };

  const isBhatkhandeStyle = notationSystem === 'hindustani_bhatkhande' || notationSystem === 'paluskar';

  const TEEVRA_OVERLINE = '\u030D';

  const normalizeBhatkhandeMaForInput = useCallback(
    (value: string, cursorPos: number): { nextValue: string; nextCursor: number } => {
      const safeCursor = Math.max(0, Math.min(value.length, cursorPos));

      let out = '';
      let outCursor = safeCursor;

      for (let i = 0; i < value.length; i++) {
        const ch = value[i];

        if (ch === 'M' && i + 1 < value.length && (value[i + 1] === "'" || value[i + 1] === '’')) {
          out += 'M' + TEEVRA_OVERLINE;
          i += 1;
          continue;
        }

        if (ch === 'M' && i + 1 < value.length && (value[i + 1] === '\u0304' || value[i + 1] === '\u0305' || value[i + 1] === '\u030D')) {
          out += 'M' + TEEVRA_OVERLINE;
          i += 1;
          continue;
        }

        if (ch === 'm') {
          out += 'M';
          continue;
        }

        if (ch === 'M') {
          out += 'M' + TEEVRA_OVERLINE;
          if (i < safeCursor) outCursor += 1;
          continue;
        }

        out += ch;
      }

      return { nextValue: out, nextCursor: Math.max(0, Math.min(out.length, outCursor)) };
    },
    [TEEVRA_OVERLINE],
  );


  const transformKomalForDisplay = useCallback((token: string, _isKomal: boolean): string => {
    return token;
  }, []);

  const swarTokensForLayout = useMemo(() => {
    const t = getSwarTokenListForMode(swarOctaveMode);
    return {
      firstS: t[0],
      r: transformKomalForDisplay(t[1], true),
      R: t[2],
      g: transformKomalForDisplay(t[3], true),
      G: t[4],
      M: !isBhatkhandeStyle ? t[5].replace(/M/g, 'm') : t[5],
      Mp: isBhatkhandeStyle ? t[6].replace(/M[’']/g, `M${TEEVRA_OVERLINE}`) : t[6], // teevra Ma
      P: t[7],
      d: transformKomalForDisplay(t[8], true),
      D: t[9],
      n: transformKomalForDisplay(t[10], true),
      N: t[11],
      lastS: t[12],
    };
  }, [getSwarTokenListForMode, swarOctaveMode, transformKomalForDisplay, isBhatkhandeStyle]);

  const parseSwarToken = (token: string): { baseNote: string; octaveType: 'lower' | 'higher' | 'double-lower' | 'double-higher' | 'normal' } => {
    if (token.startsWith('..')) {
      return { baseNote: token.substring(2), octaveType: 'double-lower' };
    }
    if (token.startsWith('.')) {
      return { baseNote: token.substring(1), octaveType: 'lower' };
    }
    if (token.endsWith('..')) {
      return { baseNote: token.slice(0, -2), octaveType: 'double-higher' };
    }
    if (token.endsWith('.')) {
      const baseNote = token.replace(/\.+$/, '');
      return { baseNote, octaveType: 'higher' };
    }
    return { baseNote: token, octaveType: 'normal' };
  };

  const renderSwarButtonContent = (token: string) => {
    const { baseNote, octaveType } = parseSwarToken(token);
    const normalizedBase = baseNote.replace(/[\u2018\u2019\u02BC\u2032]/g, "'");
    const isTeevraM =
      normalizedBase === "M'" ||
      normalizedBase === `M${TEEVRA_OVERLINE}` ||
      normalizedBase === 'M\u0304' ||
      normalizedBase === 'M\u0305' ||
      normalizedBase === 'M\u030D' ||
      normalizedBase.includes('\u0304') ||
      normalizedBase.includes('\u0305') ||
      normalizedBase.includes('\u030D');

    const isKomalNote = /^[rgdn]$/i.test(normalizedBase) && normalizedBase === normalizedBase.toLowerCase();

    const renderKomalWithUnderscore = (note: string) => {
      if (isBhatkhandeStyle && isKomalNote) {
        return (
          <span style={{ position: 'relative', display: 'inline-block' }}>
            <span>{note.toUpperCase()}</span>
            <span style={{
              position: 'absolute',
              bottom: '-2px',
              left: '1px',
              width: 'calc(100% - 2px)',
              height: '2px',
              backgroundColor: 'currentColor',
              borderRadius: '1px',
            }} />
          </span>
        );
      }
      return note;
    };

    if (octaveType === 'lower') {
      return (
        <span className="swar-button-content swar-button-lower" style={{ position: 'relative', display: 'inline-block' }}>
          {isTeevraM ? (
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {isBhatkhandeStyle && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-7px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: '2px',
                    height: '8px',
                    backgroundColor: '#2d2d2d',
                    borderRadius: '1px',
                    zIndex: 10,
                  }}
                />
              )}
              {'M'}
            </span>
          ) : (
            renderKomalWithUnderscore(baseNote)
          )}
          <span className="swar-octave-dot-lower" style={{
            position: 'absolute',
            bottom: isKomalNote && isBhatkhandeStyle ? '-8px' : '-4px',
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '1.2em',
            lineHeight: '1',
            fontWeight: 'bold',
            color: '#2d2d2d'
          }}>{'.'}</span>
        </span>
      );
    } else if (octaveType === 'double-lower') {
      // Use same styling as lower but with two dots
      return (
        <span className="swar-button-content swar-button-lower" style={{ position: 'relative', display: 'inline-block' }}>
          {isTeevraM ? (
            <span style={{ position: 'relative', display: 'inline-block' }}>
              {isBhatkhandeStyle && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-7px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: '2px',
                    height: '8px',
                    backgroundColor: '#2d2d2d',
                    borderRadius: '1px',
                    zIndex: 10,
                  }}
                />
              )}
              {'M'}
            </span>
          ) : (
            renderKomalWithUnderscore(baseNote)
          )}
          <span className="swar-octave-dot-lower" style={{
            position: 'absolute',
            bottom: isKomalNote && isBhatkhandeStyle ? '-8px' : '-4px',
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '1.2em',
            lineHeight: '1',
            fontWeight: 'bold',
            color: '#2d2d2d'
          }}>..</span>
        </span>
      );
    } else if (octaveType === 'higher' || octaveType === 'double-higher') {
      return (
        <span className="swar-button-content swar-button-higher" style={{ position: 'relative', display: 'inline-block' }}>
          {!isTeevraM && <span className="swar-octave-dot-higher" style={{
            position: 'absolute',
            top: '-8px',
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '1.2em',
            lineHeight: '1',
            fontWeight: 'bold',
            color: '#2d2d2d',
            zIndex: 10
          }}>{octaveType === 'double-higher' ? '..' : '.'}</span>}
          {isTeevraM ? (
            <span style={{ position: 'relative', display: 'inline-block' }}>
              <span style={{
                position: 'absolute',
                top: '-12px',
                left: '50%',
                transform: 'translateX(-50%)',
                fontSize: '1.2em',
                lineHeight: '1',
                fontWeight: 'bold',
                color: '#2d2d2d',
                zIndex: 10
              }}>{octaveType === 'double-higher' ? '..' : '.'}</span>
              {isBhatkhandeStyle && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-9px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: '2px',
                    height: '8px',
                    backgroundColor: '#2d2d2d',
                    borderRadius: '1px',
                    zIndex: 10,
                  }}
                />
              )}
              {'M'}
            </span>
          ) : (
            renderKomalWithUnderscore(baseNote)
          )}
        </span>
      );
    }
    // Normal octave
    return (
      <span className="swar-button-content" style={{ position: 'relative', display: 'inline-block' }}>
        {isTeevraM ? (
          <span style={{ position: 'relative', display: 'inline-block' }}>
            {isBhatkhandeStyle && (
              <span
                style={{
                  position: 'absolute',
                  top: '-7px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '2px',
                  height: '8px',
                  backgroundColor: '#2d2d2d',
                  borderRadius: '1px',
                  zIndex: 10,
                }}
              />
            )}
            {'M'}
          </span>
        ) : (
          renderKomalWithUnderscore(baseNote)
        )}
      </span>
    );
  };

  const applySwarPill = useCallback(
    (pill: SwarPill) => {
      const el = notationTextareaRef.current;
      if (!el) return;

      const setTextFromEl = (next: string) => {
        setNotationText(next);
        updateCurrentEditingBeatFromCursor();
      };

      const moveCursor = (delta: number) => {
        const pos = el.selectionStart ?? 0;
        const nextPos = Math.max(0, Math.min(el.value.length, pos + delta));
        el.setSelectionRange(nextPos, nextPos);
        if (isMobileDevice) {
          allowKeyboardRef.current = false;
          setAllowKeyboard(false);
          el.blur();
        } else {
          focusInputIfDesktop(el);
        }
        updateCurrentEditingBeatFromCursor();
      };

      const deleteAtCursor = () => {
        const start = el.selectionStart ?? 0;
        const end = el.selectionEnd ?? 0;
        if (start !== end) {
          const next = el.value.slice(0, start) + el.value.slice(end);
          el.value = next;
          el.setSelectionRange(start, start);
          if (isMobileDevice) {
            allowKeyboardRef.current = false;
            setAllowKeyboard(false);
            el.blur();
          } else {
            focusInputIfDesktop(el);
          }
          setTextFromEl(next);
          return;
        }
        if (start <= 0) return;
        const next = el.value.slice(0, start - 1) + el.value.slice(start);
        el.value = next;
        el.setSelectionRange(start - 1, start - 1);
        if (isMobileDevice) {
          allowKeyboardRef.current = false;
          setAllowKeyboard(false);
          el.blur();
        } else {
          focusInputIfDesktop(el);
        }
        setTextFromEl(next);
      };

      const insertText = (text: string) => {
        const next = insertAtCursor(el, text);
        if (typeof next === 'string') setTextFromEl(next);
      };

      if (pill.kind === 'insert') {
        insertText(pill.insert);
        return;
      }

      if (pill.action === 'cursor-left') return moveCursor(-1);
      if (pill.action === 'cursor-right') return moveCursor(1);
      if (pill.action === 'delete') return deleteAtCursor();

      if (pill.action === 'lower-octave') {
        const result = applyOctaveStepToSelectionOrSegment(el, 'down');
        if (!result) return;
        el.value = result.nextValue;
        setTextFromEl(result.nextValue);
        el.setSelectionRange(result.nextCursor, result.nextCursor);
        if (isMobileDevice) {
          allowKeyboardRef.current = false;
          setAllowKeyboard(false);
          el.blur();
        } else {
          focusInputIfDesktop(el);
        }
        setSwarOctaveMode(result.nextMode);
        return;
      }

      if (pill.action === 'higher-octave') {
        const result = applyOctaveStepToSelectionOrSegment(el, 'up');
        if (!result) return;
        el.value = result.nextValue;
        setTextFromEl(result.nextValue);
        el.setSelectionRange(result.nextCursor, result.nextCursor);
        if (isMobileDevice) {
          allowKeyboardRef.current = false;
          setAllowKeyboard(false);
          el.blur();
        } else {
          focusInputIfDesktop(el);
        }
        setSwarOctaveMode(result.nextMode);
        return;
      }
    },
    [
      applyOctaveStepToSelectionOrSegment,
      getCommaSegmentRange,
      insertAtCursor,
      isMobileDevice,
      setNotationText,
      swarOctaveMode,
      transformSwarToNormal,
      transformSwarOctave,
      updateCurrentEditingBeatFromCursor,
    ],
  );

  type CursorPill =
    | { kind: 'action'; label: string; action: 'cursor-left' | 'cursor-right' | 'delete' }
    | { kind: 'insert'; label: string; insert: string };

  const cursorPillsSwar: CursorPill[] = useMemo(
    () => [
      { kind: 'action', label: '←', action: 'cursor-left' },
      { kind: 'insert', label: ',', insert: ',' },
      { kind: 'insert', label: 'Rest', insert: '-' },
      { kind: 'insert', label: 'Chk', insert: '/ck/' },
      { kind: 'insert', label: '/', insert: '/' },
      { kind: 'insert', label: 'Spc', insert: ' ' },
      { kind: 'action', label: 'Del', action: 'delete' },
      { kind: 'action', label: '→', action: 'cursor-right' },
    ],
    [],
  );

  const cursorPillsDefault: CursorPill[] = useMemo(
    () => [
      { kind: 'action', label: '←', action: 'cursor-left' },
      { kind: 'insert', label: 'Rest', insert: '-' },
      { kind: 'insert', label: ',', insert: ',' },
      { kind: 'insert', label: '/', insert: '/' },
      { kind: 'insert', label: 'Spc', insert: ' ' },
      { kind: 'action', label: 'Del', action: 'delete' },
      { kind: 'action', label: '→', action: 'cursor-right' },
    ],
    [],
  );

  const applyCursorPill = useCallback(
    (
      el: HTMLInputElement | HTMLTextAreaElement | null,
      setValue: (next: string) => void,
      updateBeat: () => void,
      pill: CursorPill,
    ) => {
      if (!el) return;

      const setTextFromEl = (next: string) => {
        setValue(next);
        updateBeat();
      };

      const moveCursor = (delta: number) => {
        const pos = el.selectionStart ?? 0;
        const nextPos = Math.max(0, Math.min(el.value.length, pos + delta));
        el.setSelectionRange(nextPos, nextPos);
        if (el === notationTextareaRef.current) {
          setCursorPosition(nextPos);
        }
        if (isMobileDevice) {
          el.blur();
        } else {
          focusInputIfDesktop(el);
        }
        updateBeat();
      };

      const deleteAtCursor = () => {
        const start = el.selectionStart ?? 0;
        const end = el.selectionEnd ?? 0;
        if (start !== end) {
          const next = el.value.slice(0, start) + el.value.slice(end);
          el.value = next;
          el.setSelectionRange(start, start);
          if (isMobileDevice) {
            el.blur();
          } else {
            focusInputIfDesktop(el);
          }
          setTextFromEl(next);
          return;
        }
        if (start <= 0) return;
        const next = el.value.slice(0, start - 1) + el.value.slice(start);
        el.value = next;
        el.setSelectionRange(start - 1, start - 1);
        if (isMobileDevice) {
          el.blur();
        } else {
          focusInputIfDesktop(el);
        }
        setTextFromEl(next);
      };

      const insertText = (text: string) => {
        const next = insertAtCursor(el, text);
        if (typeof next === 'string') setTextFromEl(next);
      };

      if (pill.kind === 'insert') return insertText(pill.insert);
      if (pill.action === 'cursor-left') return moveCursor(-1);
      if (pill.action === 'cursor-right') return moveCursor(1);
      if (pill.action === 'delete') return deleteAtCursor();
    },
    [insertAtCursor, isMobileDevice],
  );

  const bolPills: Array<{ label: string; insert: string }> = isPakhavaj ? [
    // Right side
    { label: 'Taa', insert: 'Taa' },
    { label: 'Naa', insert: 'Naa' },
    { label: 'Ki', insert: 'Ki' },
    { label: 'Ta', insert: 'Ta' },
    { label: 'KiTa', insert: 'KiTa' },
    { label: 'Ka', insert: 'Ka' },
    { label: 'TaKa', insert: 'TaKa' },
    { label: 'Dhi', insert: 'Dhi' },
    { label: 'Na', insert: 'Na' },
    { label: 'Te', insert: 'Te' },
    // Left side
    { label: 'Dha', insert: 'Dha' },
    { label: 'Gha', insert: 'Gha' },
    // Both
    { label: 'Dhaa', insert: 'Dhaa' },
    { label: 'DhitTa', insert: 'DhitTa' },
  ] : [
    { label: 'Dha', insert: 'Dha' },
    { label: 'Dhin', insert: 'Dhin' },
    { label: 'Na', insert: 'Na' },
    { label: 'Ta', insert: 'Ta' },
    { label: 'Tin', insert: 'Tin' },
    { label: 'Te', insert: 'Te' },
    { label: 'TiTe', insert: 'TiTe' },
    { label: 'TiRe', insert: 'TiRe' },
    { label: 'Din', insert: 'Din' },
    { label: 'Ge', insert: 'Ge' },
    { label: 'Ke', insert: 'Ke' },
    { label: 'Re', insert: 'Re' }
  ];

  const strokePills: Array<{ label: string; insert: string }> = [
    { label: 'Da', insert: 'Da ' },
    { label: 'DaRa', insert: 'Da Ra ' },
    { label: 'Daa', insert: 'Daa ' },
    { label: 'Dir', insert: 'Dir ' },
    { label: 'Khali', insert: 'Khali ' },
    { label: 'Ra', insert: 'Ra ' },
    { label: 'Raa', insert: 'Raa ' },
  ];

  const applyStrokePill = useCallback(
    (pill: { label: string; insert: string }) => {
      const el = strokeTextareaRef.current;
      if (!el) return;
      setAddStroke(true);
      const next = insertAtCursor(el, pill.insert);
      if (typeof next === 'string') {
        setStrokeText(next);
        updateCurrentStrokeBeatFromCursor();
      }
    },
    [insertAtCursor, updateCurrentStrokeBeatFromCursor],
  );

  // Combine notation system line types with custom line types
  const customLineTypes = getAllLineTypeOptions().filter(
    lt => !notationSystemLineTypes.includes(lt) && !getLineTypeOptions().includes(lt)
  );
  const lineTypeOptions = [...notationSystemLineTypes, ...customLineTypes];

  const styleOptions = [
    { value: '', label: '-- Select Style --' },
    { value: 'meendStyle', label: 'Meend Style' },
    { value: 'chandoTaalStyle', label: 'Chando Taal Style' },
    { value: 'underscore', label: 'Underscore' },
    { value: 'chikari', label: 'Chikari' },
    { value: 'octave-higher', label: 'Octave: Higher' },
    { value: 'octave-lower', label: 'Octave: Lower' },
  ];


  const parseStrokes = useMemo(() => {
    if (!addStroke || !strokeText.trim()) {
      return new Map<number, string>();
    }

    const strokeSegments = strokeText.split(',');
    const strokeMap = new Map<number, string>();

    let leadingEmptyCount = 0;
    for (let i = 0; i < strokeSegments.length; i++) {
      const trimmed = strokeSegments[i].trim();
      if (trimmed === '' || trimmed === '-') {
        leadingEmptyCount++;
      } else {
        break;
      }
    }


    strokeSegments.forEach((segment, index) => {
      if (index < leadingEmptyCount) {
        return;
      }

      const trimmed = segment.trim();
      const position = index - leadingEmptyCount + 1;

      if (position > 0) {
        if (trimmed && trimmed !== '-') {
          strokeMap.set(position, trimmed);
        } else {
          strokeMap.set(position, '');
        }
      }
    });

    return strokeMap;
  }, [addStroke, strokeText]);

  const parsedNotation = useMemo(() => {
    const hasAnyNonSwarInput =
      (addBol && bolText.trim() !== '') ||
      (addLyrics && lyricsTexts.some((t) => t.trim() !== '')) ||
      (addStroke && strokeText.trim() !== '');

    if (!notationText.trim() && !hasAnyNonSwarInput) {
      return null;
    }

    // Use notation system config for phrase ID, fallback to standard LINE_TYPE_TO_PHRASE_ID
    const phraseId = getNotationSystemPhraseId(selectedLineType) || LINE_TYPE_TO_PHRASE_ID[selectedLineType] || 'sthayi1';
    const swarSegmentsCount = Math.max(1, notationText.split(',').length);
    let maxSegmentsCount = swarSegmentsCount;
    if (addBol) maxSegmentsCount = Math.max(maxSegmentsCount, Math.max(1, bolText.split(',').length));
    if (addStroke) maxSegmentsCount = Math.max(maxSegmentsCount, Math.max(1, strokeText.split(',').length));
    if (addLyrics) {
      lyricsTexts.forEach((t) => {
        maxSegmentsCount = Math.max(maxSegmentsCount, Math.max(1, t.split(',').length));
      });
    }

    const normalizeSwarOrnaments = (text: string): { normalizedText: string; colspan?: number; hasMeendInKan: boolean } => {
      let out = text || '';
      let colspan: number | undefined = undefined;
      let hasMeendInKan = false;

      const normalizeSwarLettersPreservingKomal = (s: string): string =>
        (s || '')
          .replace(/[\u2018\u2019\u02BC\u2032]/g, "'")
          .replace(/M[\u0304\u0305\u030D]/g, "M'")
          .replace(/m[\u0304\u0305\u030D]/g, "M'")
          .replace(/[spm]/g, (m) => m.toUpperCase());

      const cnMatch = out.match(/\/\s*cn\s*(\d+)/i);
      if (cnMatch) {
        colspan = parseInt(cnMatch[1], 10);
      }

      out = out.replace(/\/\s*k(?:n)?\b\s*([A-Za-z])\s*([A-Za-z])/gi, (_m, a, b) => {
        return `<${normalizeSwarLettersPreservingKomal(a)}${normalizeSwarLettersPreservingKomal(b)}>`;
      });

      out = out.replace(/\/\s*m\b\s*(.*?)\s*\/\s*/gi, (_m, content) => {
        let cleanContent = content.trim().replace(/\s+/g, ' ');

        if (cleanContent.includes('<') || /\/\s*k(?:n)?\b/i.test(content)) {
          hasMeendInKan = true;
        }

        cleanContent = cleanContent
          .split(' ')
          .map((token) => {
            if (token.startsWith('<') && token.endsWith('>')) return token;
            return normalizeSwarLettersPreservingKomal(token);
          })
          .join(' ');
        return `(${cleanContent})`;
      });

      return { normalizedText: out, colspan, hasMeendInKan };
    };

    const paddedNotationText =
      maxSegmentsCount > swarSegmentsCount
        ? `${notationText}${','.repeat(maxSegmentsCount - swarSegmentsCount)}`
        : notationText;

    const processedText = normalizeSwarOrnaments(paddedNotationText).normalizedText;

    const parseResult = parseNotation(processedText, phraseId, startBeat, beatsPerCycle);

    const segments = paddedNotationText.split(',');
    let leadingEmptyCount = 0;
    for (let i = 0; i < segments.length; i++) {
      const trimmed = segments[i].trim();
      if (trimmed === '' || trimmed === '-') {
        leadingEmptyCount++;
      } else {
        break;
      }
    }

    const parseCommaSeparatedToMap = (text: string): Map<number, string> => {
      const map = new Map<number, string>();
      if (!text) return map;

      const segs = text.split(',');
      segs.forEach((seg, index) => {
        const t = seg.trim();
        const position = index + 1;
        if (t && t !== '-') {
          map.set(position, t);
        }
      });

      return map;
    };

    const bolMap = addBol ? parseCommaSeparatedToMap(bolText) : new Map<number, string>();
    const lyricsMaps = addLyrics ? lyricsTexts.map((t) => parseCommaSeparatedToMap(t)) : [];


    // const normalizeSwarOrnaments = (text: string): { normalizedText: string; colspan?: number; hasMeendInKan?: boolean } => {
    //   let out = text || "";
    //   let colspan: number | undefined = undefined;
    //   let hasMeendInKan = false;

    //   const normalizeSwarLettersPreservingKomal = (s: string): string =>
    //     (s || '')
    //       .replace(/[\u2018\u2019\u02BC\u2032]/g, "'")
    //       .replace(/[spm]/g, (m) => m.toUpperCase());

    //   const meendWrappingKanPattern = /\/\s*m\b\s*\/\s*k(?:n)?\b\s*([^/]*?)\s*\/\s*([^/]*?)\s*\/\s*(?=,|$)/gi;
    //   out = out.replace(meendWrappingKanPattern, (_m, kanContent: string, meendContent: string) => {
    //     hasMeendInKan = true;
    //     const kanLetters = normalizeSwarLettersPreservingKomal(kanContent.replace(/[^A-Za-z]/g, ''));
    //     const kanPart = kanLetters.length >= 2 ? `<${kanLetters[0]}${kanLetters[1]}>` : '';

    //     let meendPart = meendContent.trim();
    //     meendPart = normalizeSwarLettersPreservingKomal(meendPart.replace(/\s+/g, ' '));

    //     const combined = `${kanPart} ${meendPart}`.trim();
    //     return `(${combined})`;
    //   });

    //   const meendWrappingKanPattern2 = /\/m\s*\/k\s*([a-zA-Z\s]+?)\s*\/\s*([a-zA-Z\s]+?)\s*\//gi;
    //   if (!hasMeendInKan) {
    //     out = out.replace(meendWrappingKanPattern2, (_m, kanContent: string, meendContent: string) => {
    //       hasMeendInKan = true;
    //       const kanLetters = normalizeSwarLettersPreservingKomal(kanContent.replace(/[^A-Za-z]/g, ''));
    //       const kanPart = kanLetters.length >= 2 ? `<${kanLetters[0]}${kanLetters[1]}>` : '';
    //       let meendPart = normalizeSwarLettersPreservingKomal(meendContent.trim().replace(/\s+/g, ' '));
    //       const combined = `${kanPart} ${meendPart}`.trim();
    //       return `(${combined})`;
    //     });
    //   }

    //   const kanWithMeendPattern = /\/\s*k(?:n)?\b\s*([^/]*?)\s*\/\s*m\b\s*([^/]*?)\s*\/\s*(?=,|$)/gi;
    //   out = out.replace(kanWithMeendPattern, (_m, kanContent: string, meendContent: string) => {
    //     hasMeendInKan = true;
    //     const kanLetters = normalizeSwarLettersPreservingKomal(kanContent.replace(/[^A-Za-z]/g, ''));
    //     const kanPart = kanLetters.length >= 2 ? `<${kanLetters[0]}${kanLetters[1]}>` : '';

    //     let meendPart = meendContent.trim();
    //     meendPart = normalizeSwarLettersPreservingKomal(meendPart.replace(/\s+/g, ' '));

    //     const combined = `${kanPart} ${meendPart}`.trim();
    //     return `(${combined})`;
    //   });

    //   const kanWithMeendNoClosePattern = /\/\s*k(?:n)?\b\s*([^/]*?)\s*\/\s*m\b\s*([^/,]*?)(?=\s*\/\s*(?=,|$)|\s*\/\s*$|,|$)/gi;
    //   out = out.replace(kanWithMeendNoClosePattern, (_m, kanContent: string, meendContent: string) => {
    //     hasMeendInKan = true;
    //     const kanLetters = normalizeSwarLettersPreservingKomal(kanContent.replace(/[^A-Za-z]/g, ''));
    //     const kanPart = kanLetters.length >= 2 ? `<${kanLetters[0]}${kanLetters[1]}>` : '';

    //     let meendPart = meendContent.trim();
    //     meendPart = normalizeSwarLettersPreservingKomal(meendPart.replace(/\s+/g, ' '));

    //     const combined = `${kanPart} ${meendPart}`.trim();
    //     return `(${combined})`;
    //   });

    //   const meendWrappingKanNoClosePattern = /\/\s*m\b\s*\/\s*k(?:n)?\b\s*([^/]*?)\s*\/\s*([^/,]*?)(?=\s*\/\s*(?=,|$)|\s*\/\s*$|,|$)/gi;
    //   out = out.replace(meendWrappingKanNoClosePattern, (_m, kanContent: string, meendContent: string) => {
    //     hasMeendInKan = true;
    //     const kanLetters = normalizeSwarLettersPreservingKomal(kanContent.replace(/[^A-Za-z]/g, ''));
    //     const kanPart = kanLetters.length >= 2 ? `<${kanLetters[0]}${kanLetters[1]}>` : '';

    //     let meendPart = meendContent.trim();
    //     meendPart = normalizeSwarLettersPreservingKomal(meendPart.replace(/\s+/g, ' '));

    //     const combined = `${kanPart} ${meendPart}`.trim();
    //     return `(${combined})`;
    //   });

    //   const simpleKanPattern = /\/\s*k(?:n)?\b\s*([A-Za-z])\s*([A-Za-z])(?![^/]*\/\s*m\b)/gi;
    //   out = out.replace(simpleKanPattern, (_m, a: string, b: string) => {
    //     return `<${normalizeSwarLettersPreservingKomal(a)}${normalizeSwarLettersPreservingKomal(b)}>`;
    //   });

    //   out = out.replace(/\/\s*k(?:n)?\b\s*([A-Za-z])\s*([A-Za-z])/gi, (_m, a: string, b: string) => {
    //     return `<${normalizeSwarLettersPreservingKomal(a)}${normalizeSwarLettersPreservingKomal(b)}>`;
    //   });

    //   out = out.replace(/\/\s*mu\b\s*([^/]*?)\s*\/\s*(?=,|$)/gi, (_m, grp: string) => {
    //     const content = (grp || "").trim().replace(/\s+/g, " ");
    //     if (!content) return "";
    //     return `( ${content} )`;
    //   });
    //   out = out.replace(/\/\s*mu\b\s*([^,]*)/gi, (_m, grp: string) => {
    //     const content = (grp || "").trim().replace(/\s+/g, " ");
    //     if (!content) return "";
    //     return `( ${content} )`;
    //   });


    //   const cnPattern = /\/\s*cn\s*(\d+)\s*\/\s*((?:[^/,]*\s*\/\s*)+[^/,]*?)\s*\/\s*(?=,|$)/gi;
    //   out = out.replace(cnPattern, (_m, num: string, content: string) => {
    //     colspan = parseInt(num, 10);
    //     const phrases = content.split(/\s*\/\s*/)
    //       .filter(p => p.trim() !== '')
    //       .map(p => normalizeSwarLettersPreservingKomal(p.trim()));
    //     return phrases.join(' ');
    //   });

    //   const cnPatternSingle = /\/\s*cn\s*(\d+)\s*\/\s*([^/,]+?)\s*\/\s*(?=,|$)/gi;
    //   out = out.replace(cnPatternSingle, (_m, num: string, content: string) => {
    //     if (!colspan) {
    //       colspan = parseInt(num, 10);
    //     }
    //     return content.trim();
    //   });

    //   const cnPatternNoClose = /\/\s*cn\s*(\d+)\s*\/\s*((?:[^/,]*\s*\/\s*)*[^/,]*?)(?=,|$)/gi;
    //   out = out.replace(cnPatternNoClose, (_m, num: string, content: string) => {
    //     if (!colspan) {
    //       colspan = parseInt(num, 10);
    //     }
    //     const cleaned = content.trim();
    //     const phrases = cleaned.split(/\s*\/\s*/)
    //       .filter(p => p.trim() !== '')
    //       .map(p => normalizeSwarLettersPreservingKomal(p.trim()));
    //     return phrases.length > 0 ? phrases.join(' ') : '';
    //   });

    //   const cnPatternSpaceMultiGroup = /\/\s*cn\s*(\d+)\s+((?:[^,]*?\/\s*)+)(?=,|$)/gi;
    //   out = out.replace(cnPatternSpaceMultiGroup, (_m, num: string, content: string) => {
    //     if (!colspan) {
    //       colspan = parseInt(num, 10);
    //     }
    //     const phrases = content.split(/\s*\/\s*/)
    //       .filter(p => p.trim() !== '')
    //       .map(p => normalizeSwarLettersPreservingKomal(p.trim()));
    //     return phrases.join(' ');
    //   });

    //   const cnPatternSpaceNoClose = /\/\s*cn\s*(\d+)\s+([^/,]+?)(?=,|$)/gi;
    //   out = out.replace(cnPatternSpaceNoClose, (_m, num: string, content: string) => {
    //     if (!colspan) {
    //       colspan = parseInt(num, 10);
    //     }
    //     return normalizeSwarLettersPreservingKomal(content.trim());
    //   });

    //   out = out.replace(/\/\s*m\b\s*(.*?)\s*\/\s*(?=,|$)/gi, (_m, grp: string) => {
    //     let content = grp.trim();
    //     content = content.replace(/\s*\/\s+/g, ' ').replace(/\s+/g, ' ').trim();
    //     return content || "";
    //   });

    //   out = out.replace(/\/\s*m\b\s*([^,]*)/gi, (_m, grp: string) => {
    //     const content = (grp || "").trim();
    //     return content || "";
    //   });

    //   return { normalizedText: out, colspan, hasMeendInKan };
    // };

    const applyOrnamentsFromRawSegment = (raw: string, entryWithStyles: NotationEntry) => {
      const trimmedRaw = raw.trim();
      if (!trimmedRaw) return;

      const normalizeResult = normalizeSwarOrnaments(trimmedRaw);
      const hasMeendInKan = normalizeResult.hasMeendInKan === true;

      // Chhand (/cnN ... /) is already handled structurally by the parser (colspan + inner swars).
      // If we overwrite `swar` here, we lose komal casing (r/g/d/n) and `underscorePositions`.
      if (/\/\s*cn\s*\d+/i.test(trimmedRaw)) {
        if (normalizeResult.colspan !== undefined) {
          entryWithStyles.colspan = normalizeResult.colspan;
        }
        return;
      }

      if (normalizeResult.normalizedText !== trimmedRaw && entryWithStyles.swar) {
        entryWithStyles.swar = normalizeResult.normalizedText;
        if (normalizeResult.colspan !== undefined) {
          entryWithStyles.colspan = normalizeResult.colspan;
        }
        if (/\/\s*mu\b/i.test(trimmedRaw)) {
          entryWithStyles.meendStyle = false;
          entryWithStyles.murkiStyle = true;
        }
      } else if (entryWithStyles.swar) {
        const originalSwar = entryWithStyles.swar;
        const swarNormalizeResult = normalizeSwarOrnaments(originalSwar);
        const normalized = swarNormalizeResult.normalizedText;

        const hasMeendPattern = /\/\s*m\b/i.test(originalSwar) && !/\/\s*mu\b/i.test(originalSwar) && !hasMeendInKan && !swarNormalizeResult.hasMeendInKan;
        const hasMurkiPattern = /\/\s*mu\b/i.test(originalSwar);

        const cnPattern = /\/\s*cn\s*(\d+)/i;
        const cnMatch = originalSwar.match(cnPattern);

        if (normalized !== originalSwar || hasMeendPattern || hasMurkiPattern || cnMatch || hasMeendInKan || swarNormalizeResult.hasMeendInKan) {
          entryWithStyles.swar = normalized;
          if (hasMeendPattern && !hasMeendInKan && !swarNormalizeResult.hasMeendInKan) {
            entryWithStyles.meendStyle = true;
          }
          if (hasMurkiPattern) {
            entryWithStyles.meendStyle = false;
          }
          if (swarNormalizeResult.colspan !== undefined) {
            entryWithStyles.colspan = swarNormalizeResult.colspan;
          } else if (cnMatch) {
            const colspanNum = parseInt(cnMatch[1], 10);
            if (!isNaN(colspanNum) && colspanNum > 0) {
              entryWithStyles.colspan = colspanNum;
            }
          }

          const isCnPattern = /\/\s*cn\s*\d+/i.test(originalSwar);
          if (entryWithStyles.colspan && entryWithStyles.colspan > 1 && !isCnPattern) {
            if (entryWithStyles.chandoTaalStyle === undefined) {
              entryWithStyles.chandoTaalStyle = true;
            }
          }
        }
      }

      const hasMeendInKanPattern = /\/\s*k(?:n)?\b[^/]*\/\s*m\b|\/\s*m\b\s*\/\s*k(?:n)?\b/i.test(trimmedRaw);
      if (/^\/\s*m\b/i.test(trimmedRaw) && !hasMeendInKanPattern && !hasMeendInKan) {
        entryWithStyles.meendStyle = true;
        const NOTE_SEPARATOR = '\u0001';
        if (entryWithStyles.swar) {
          if (entryWithStyles.swar.includes(NOTE_SEPARATOR)) {
            entryWithStyles.swar = entryWithStyles.swar
              .split(NOTE_SEPARATOR)
              .filter((t) => !/^\/m$/i.test(t.trim()))
              .join(NOTE_SEPARATOR);
          } else {
            entryWithStyles.swar = entryWithStyles.swar
              .split(/\s+/)
              .filter((t) => !/^\/m$/i.test(t.trim()))
              .join(' ');
          }
        }
      }

      if (/^\/\s*(?:kn|k)\b/i.test(trimmedRaw) && !hasMeendInKan) {
        const rest = trimmedRaw.replace(/^\/\s*(?:kn|k)\b/i, '').trim();
        const letters = rest.replace(/[^A-Za-z]/g, '').toUpperCase();
        if (letters.length >= 2) {
          entryWithStyles.swar = `<${letters[0]}${letters[1]}>`;
        }
      }
    };

    const notationRecord: Record<string, NotationEntry> = {};
    const sectionLabels: Record<string, string> = {
      [phraseId]: selectedLineType
    };

    const countNotesInEntry = (entry: any): number => {
      const swar = entry.swar || '';
      const NOTE_SEPARATOR = '\u0001';
      const isOrnamentToken = (t: string) => /^\/[A-Za-z]+$/.test(t.trim());
      if (swar.includes(NOTE_SEPARATOR)) {
        const filtered = swar
          .split(NOTE_SEPARATOR)
          .filter((n: string) => n.trim() !== '' && !isOrnamentToken(n)).length;
        return Math.max(filtered, 1);
      } else if (swar && swar.trim() !== '' && swar.trim() !== '-') {
        const spaceSeparated = swar.trim().split(/\s+/).filter((n: string) => n.trim() !== '');
        const filtered = spaceSeparated.filter((n: string) => !isOrnamentToken(n));
        return filtered.length > 1 ? filtered.length : 1;
      }
      return 1;
    };

    const extractNotesFromEntry = (entry: any): string[] => {
      const swar = entry.swar || '';
      const NOTE_SEPARATOR = '\u0001';
      const isOrnamentToken = (t: string) => /^\/[A-Za-z]+$/.test(t.trim());
      if (swar.includes(NOTE_SEPARATOR)) {
        const filtered = swar
          .split(NOTE_SEPARATOR)
          .filter((n: string) => n.trim() !== '' && !isOrnamentToken(n));
        return filtered.length > 0 ? filtered : [''];
      } else if (swar && swar.trim() !== '' && swar.trim() !== '-') {
        const spaceSeparated = swar.trim().split(/\s+/).filter((n: string) => n.trim() !== '');
        const filtered = spaceSeparated.filter((n: string) => !isOrnamentToken(n));
        if (filtered.length > 1) return filtered;
        if (filtered.length === 1) return [filtered[0]];
        return [''];
      }
      return [swar];
    };

    const entryNoteCounts: number[] = [];
    let totalNoteCount = 0;
    parseResult.entries.forEach((entry) => {
      const noteCount = countNotesInEntry(entry);
      entryNoteCounts.push(noteCount);
      if (entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
        totalNoteCount += noteCount;
      }
    });

    let globalNoteIndex = totalNoteCount;

    let entriesWithContent = 0;
    parseResult.entries.forEach((entry) => {
      if (entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
        entriesWithContent++;
      }
    });

    const colspanMap = new Map<number, number>();

    const entryToSegmentMap = new Map<number, number>();
    let currentSegmentIndex = 0;
    let pendingColspanEntries = 0;

    parseResult.entries.forEach((entry, entryIndex) => {
      if (entry.colspan === 0) {
        entryToSegmentMap.set(entryIndex, currentSegmentIndex - 1);
        pendingColspanEntries--;
        return;
      }

      const entryColspan = entry.colspan ?? 1;

      entryToSegmentMap.set(entryIndex, currentSegmentIndex);

      if (entryColspan > 1) {
        pendingColspanEntries = entryColspan - 1;
      }

      currentSegmentIndex++;
    });

    parseResult.entries.forEach((entry, entryIndex) => {
      const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
      const key = `${phraseId}-${absoluteBeat}`;
      const entryWithStyles: NotationEntry = { ...entry };

      const segmentIndex = entryToSegmentMap.get(entryIndex) ?? entryIndex;
      const sequencePosition = segmentIndex + 1;

      const rawSegment = segments[segmentIndex] ?? '';
      applyOrnamentsFromRawSegment(rawSegment, entryWithStyles);

      if (entryWithStyles.colspan && entryWithStyles.colspan > 1) {
        const colspanValue = entryWithStyles.colspan;
        for (let i = 1; i < colspanValue; i++) {
          const nextBeat = absoluteBeat + i;
          colspanMap.set(nextBeat, 0);
          const placeholderKey = `${phraseId}-${nextBeat}`;
          if (!notationRecord[placeholderKey]) {
            notationRecord[placeholderKey] = {
              beat: nextBeat,
              absoluteBeat: nextBeat,
              swar: '',
              colspan: 0
            };
          }
        }
      }

      if (colspanMap.has(absoluteBeat)) {
        entryWithStyles.colspan = 0;
      }

      if (addBol) {
        entryWithStyles.tabla = bolMap.get(sequencePosition) ?? '';
      }

      if (addLyrics && lyricsMaps.length > 0) {
        const lines = lyricsMaps
          .map((m) => m.get(sequencePosition) ?? '')
          .filter((v) => v.trim() !== '');
        entryWithStyles.lyric = lines.length > 0 ? lines.join('\n') : '';
      }

      if (addStroke && strokeText.trim()) {
        const strokeSegments = strokeText.split(',');
        const strokeRaw = (strokeSegments[sequencePosition - 1] ?? '').trim();
        if (strokeRaw && strokeRaw !== '-' && entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
          const notes = extractNotesFromEntry(entry);
          if (notes.length > 1) {
            const tokens = strokeRaw.split(/\s+/).filter((t) => t.trim() !== '');
            if (tokens.length === notes.length) {
              entryWithStyles.strokes = tokens;
            } else if (tokens.length === 1) {
              entryWithStyles.strokes = Array(notes.length).fill(tokens[0]);
            } else {
              entryWithStyles.stroke = strokeRaw;
            }
          } else {
            entryWithStyles.stroke = strokeRaw;
          }
        }
      }


      const beatStyles = appliedStyles[entry.beat || 0];
      const positionStyles = appliedStyles[sequencePosition];
      const stylesToApply: Record<string, any> = {};


      if (beatStyles) {
        Object.keys(beatStyles).forEach(key => {
          if (key !== 'infoIcon') {
            stylesToApply[key] = beatStyles[key];
          }
        });
      }

      if (positionStyles) {
        Object.assign(stylesToApply, positionStyles);
      }

      if (stylesToApply) {
        Object.keys(stylesToApply).forEach(styleKey => {
          const styleValue = stylesToApply[styleKey];
          if (styleKey === 'octave') {
            entryWithStyles.octave = styleValue;
          } else if (styleKey === 'meendStyle') {
            entryWithStyles.meendStyle = styleValue;
          } else if (styleKey === 'chandoTaalStyle') {
            entryWithStyles.chandoTaalStyle = styleValue;
          } else if (styleKey === 'underscore') {
            entryWithStyles.underscore = styleValue;
          } else if (styleKey === 'chikari') {
            entryWithStyles.chikari = styleValue;
          } else if (styleKey === 'colspan') {
            entryWithStyles.colspan = styleValue;
            if (styleValue > 1) {
              for (let i = 1; i < styleValue; i++) {
                const nextBeat = absoluteBeat + i;
                colspanMap.set(nextBeat, 0);
              }
            }
          } else if (styleKey === 'infoIcon') {
            entryWithStyles.infoIcon = styleValue;
          }
        });
      }

      if (entryWithStyles.swar && entryWithStyles.swar.includes('(') && entryWithStyles.swar.includes(')')) {
        if (entryWithStyles.meendStyle === undefined) {
          entryWithStyles.meendStyle = true;
        }
      }

      if (entryWithStyles.swar && entryWithStyles.swar.includes('[') && entryWithStyles.swar.includes(']')) {
        const rawSegmentForCheck = segments[sequencePosition - 1] ?? '';
        const isCnPattern = /\/\s*cn\s*\d+/i.test(rawSegmentForCheck);
        if (entryWithStyles.chandoTaalStyle === undefined && entryWithStyles.colspan && entryWithStyles.colspan > 1 && !isCnPattern) {
          entryWithStyles.chandoTaalStyle = true;
        }
      }

      notationRecord[key] = entryWithStyles;
    });


    if (parseResult.newPhraseEntries && parseResult.newPhraseId) {
      const mainEntriesCount = parseResult.entries.length;
      const newPhraseStartPosition = mainEntriesCount + 1;

      const newPhraseNoteCounts: number[] = [];
      parseResult.newPhraseEntries.forEach((entry) => {
        newPhraseNoteCounts.push(countNotesInEntry(entry));
      });

      let newPhraseNoteStartPosition = globalNoteIndex + 1;

      parseResult.newPhraseEntries.forEach((entry, entryIndex) => {
        const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
        const key = `${parseResult.newPhraseId}-${absoluteBeat}`;
        const entryWithStyles: NotationEntry = { ...entry };

        const sequencePosition = newPhraseStartPosition + entryIndex;

        const rawSegment = segments[sequencePosition - 1] ?? '';
        applyOrnamentsFromRawSegment(rawSegment, entryWithStyles);

        if (addBol) {
          entryWithStyles.tabla = bolMap.get(sequencePosition) ?? '';
        }

        if (addLyrics && lyricsMaps.length > 0) {
          const lines = lyricsMaps
            .map((m) => m.get(sequencePosition) ?? '')
            .filter((v) => v.trim() !== '');
          entryWithStyles.lyric = lines.length > 0 ? lines.join('\n') : '';
        }


        if (addStroke && strokeText.trim()) {
          const strokeSegments = strokeText.split(',');
          const strokeRaw = (strokeSegments[sequencePosition - 1] ?? '').trim();
          if (strokeRaw && strokeRaw !== '-' && entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
            const notes = extractNotesFromEntry(entry);
            if (notes.length > 1) {
              const tokens = strokeRaw.split(/\s+/).filter((t) => t.trim() !== '');
              if (tokens.length === notes.length) {
                entryWithStyles.strokes = tokens;
              } else if (tokens.length === 1) {
                entryWithStyles.strokes = Array(notes.length).fill(tokens[0]);
              } else {
                entryWithStyles.stroke = strokeRaw;
              }
            } else {
              entryWithStyles.stroke = strokeRaw;
            }
          }
        }


        const beatStyles = appliedStyles[entry.beat || 0];
        const positionStyles = appliedStyles[sequencePosition];
        const stylesToApply: Record<string, any> = {};


        if (beatStyles) {
          Object.keys(beatStyles).forEach(key => {
            if (key !== 'infoIcon') {
              stylesToApply[key] = beatStyles[key];
            }
          });
        }


        if (positionStyles) {
          Object.assign(stylesToApply, positionStyles);
        }

        if (stylesToApply) {
          Object.keys(stylesToApply).forEach(styleKey => {
            const styleValue = stylesToApply[styleKey];
            if (styleKey === 'octave') {
              entryWithStyles.octave = styleValue;
            } else if (styleKey === 'meendStyle') {
              entryWithStyles.meendStyle = styleValue;
            } else if (styleKey === 'chandoTaalStyle') {
              entryWithStyles.chandoTaalStyle = styleValue;
            } else if (styleKey === 'underscore') {
              entryWithStyles.underscore = styleValue;
            } else if (styleKey === 'chikari') {
              entryWithStyles.chikari = styleValue;
            } else if (styleKey === 'colspan') {
              entryWithStyles.colspan = styleValue;
            } else if (styleKey === 'infoIcon') {
              entryWithStyles.infoIcon = styleValue;
            }
          });
        }

        if (entryWithStyles.swar && entryWithStyles.swar.includes('(') && entryWithStyles.swar.includes(')')) {
          const rawSegmentForMeendCheck = segments[sequencePosition - 1] ?? '';
          const isMeendPattern = /\/\s*m\b/i.test(rawSegmentForMeendCheck) && !/\/\s*mu\b/i.test(rawSegmentForMeendCheck);
          const isMurkiPattern = /\/\s*mu\b/i.test(rawSegmentForMeendCheck);

          if (isMeendPattern && entryWithStyles.meendStyle === undefined) {
            entryWithStyles.meendStyle = true;
          }
          if (isMurkiPattern) {
            entryWithStyles.meendStyle = false;
          }
        }


        if (entryWithStyles.swar && entryWithStyles.swar.includes('[') && entryWithStyles.swar.includes(']')) {

          const rawSegmentForCheck = segments[sequencePosition - 1] ?? '';
          const isCnPattern = /\/\s*cn\s*\d+/i.test(rawSegmentForCheck);
          if (entryWithStyles.chandoTaalStyle === undefined && entryWithStyles.colspan && entryWithStyles.colspan > 1 && !isCnPattern) {
            entryWithStyles.chandoTaalStyle = true;
          }
        }

        notationRecord[key] = entryWithStyles;
      });


      sectionLabels[parseResult.newPhraseId] = selectedLineType;
    }


    if (parseResult.additionalPhrases) {
      let cumulativeNoteCount = globalNoteIndex;
      if (parseResult.newPhraseEntries) {
        let newPhraseTotalNotes = 0;
        parseResult.newPhraseEntries.forEach((entry) => {
          if (entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
            newPhraseTotalNotes += countNotesInEntry(entry);
          }
        });
        cumulativeNoteCount += newPhraseTotalNotes;
      }

      let phraseStartPosition = parseResult.entries.length + 1;
      if (parseResult.newPhraseEntries) {
        phraseStartPosition += parseResult.newPhraseEntries.length;
      }

      parseResult.additionalPhrases.forEach((phraseData, phraseIndex) => {
        const phraseNoteCounts: number[] = [];
        let phraseTotalNoteCount = 0;
        phraseData.entries.forEach((entry) => {
          const noteCount = countNotesInEntry(entry);
          phraseNoteCounts.push(noteCount);
          if (entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
            phraseTotalNoteCount += noteCount;
          }
        });


        let phraseNoteStartPosition = cumulativeNoteCount + 1;
        for (let i = 0; i < phraseIndex; i++) {
          const prevPhrase = parseResult.additionalPhrases![i];
          prevPhrase.entries.forEach((entry) => {
            if (entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
              phraseNoteStartPosition += countNotesInEntry(entry);
            }
          });
        }


        let currentPhraseStartPosition = phraseStartPosition;
        for (let i = 0; i < phraseIndex; i++) {
          currentPhraseStartPosition += parseResult.additionalPhrases![i].entries.length;
        }

        phraseData.entries.forEach((entry, entryIndex) => {
          const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
          const key = `${phraseData.phraseId}-${absoluteBeat}`;
          const entryWithStyles: NotationEntry = { ...entry };

          const sequencePosition = currentPhraseStartPosition + entryIndex;

          const rawSegment = segments[sequencePosition - 1] ?? '';
          applyOrnamentsFromRawSegment(rawSegment, entryWithStyles);

          if (addBol) {
            entryWithStyles.tabla = bolMap.get(sequencePosition) ?? '';
          }

          if (addLyrics && lyricsMaps.length > 0) {
            const lines = lyricsMaps
              .map((m) => m.get(sequencePosition) ?? '')
              .filter((v) => v.trim() !== '');
            entryWithStyles.lyric = lines.length > 0 ? lines.join('\n') : '';
          }


          if (addStroke && strokeText.trim()) {
            const strokeSegments = strokeText.split(',');
            const strokeRaw = (strokeSegments[sequencePosition - 1] ?? '').trim();
            if (strokeRaw && strokeRaw !== '-' && entry.swar && entry.swar.trim() !== '' && entry.swar.trim() !== '-') {
              const notes = extractNotesFromEntry(entry);
              if (notes.length > 1) {
                const tokens = strokeRaw.split(/\s+/).filter((t) => t.trim() !== '');
                if (tokens.length === notes.length) {
                  entryWithStyles.strokes = tokens;
                } else if (tokens.length === 1) {
                  entryWithStyles.strokes = Array(notes.length).fill(tokens[0]);
                } else {
                  entryWithStyles.stroke = strokeRaw;
                }
              } else {
                entryWithStyles.stroke = strokeRaw;
              }
            }
          }


          const beatStyles = appliedStyles[entry.beat || 0];
          const positionStyles = appliedStyles[sequencePosition];
          const stylesToApply = { ...beatStyles };
          if (positionStyles) {
            Object.assign(stylesToApply, positionStyles);
          }

          if (stylesToApply) {
            Object.keys(stylesToApply).forEach(styleKey => {
              const styleValue = stylesToApply[styleKey];
              if (styleKey === 'octave') {
                entryWithStyles.octave = styleValue;
              } else if (styleKey === 'meendStyle') {
                entryWithStyles.meendStyle = styleValue;
              } else if (styleKey === 'chandoTaalStyle') {
                entryWithStyles.chandoTaalStyle = styleValue;
              } else if (styleKey === 'underscore') {
                entryWithStyles.underscore = styleValue;
              } else if (styleKey === 'chikari') {
                entryWithStyles.chikari = styleValue;
              } else if (styleKey === 'colspan') {
                entryWithStyles.colspan = styleValue;
              } else if (styleKey === 'infoIcon') {
                entryWithStyles.infoIcon = styleValue;
              }
            });
          }

          if (entryWithStyles.swar && entryWithStyles.swar.includes('(') && entryWithStyles.swar.includes(')')) {
            if (entryWithStyles.meendStyle === undefined) {
              entryWithStyles.meendStyle = true;
            }
          }

          if (entryWithStyles.swar && entryWithStyles.swar.includes('[') && entryWithStyles.swar.includes(']')) {
            if (entryWithStyles.chandoTaalStyle === undefined) {
              entryWithStyles.chandoTaalStyle = true;
            }
          }

          notationRecord[key] = entryWithStyles;
        });


        sectionLabels[phraseData.phraseId] = selectedLineType;
      });
    }


    const phraseGroupsList: Array<{ phraseId: string; entries: NotationEntry[] }> = [];

    if (parseResult.entries.length > 0) {
      const mainEntries = parseResult.entries.map(entry => {
        const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
        const key = `${phraseId}-${absoluteBeat}`;
        return notationRecord[key] || entry;
      }).filter(Boolean);

      const placeholderEntries: NotationEntry[] = [];
      Object.keys(notationRecord).forEach(key => {
        if (key.startsWith(`${phraseId}-`)) {
          const entry = notationRecord[key];
          if (entry.colspan === 0) {
            const beatNum = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
            const exists = mainEntries.some(e => {
              const eBeat = e.absoluteBeat !== undefined ? e.absoluteBeat : (e.beat || 0);
              return eBeat === beatNum;
            });
            if (!exists) {
              placeholderEntries.push(entry);
            }
          }
        }
      });

      const allEntries = [...mainEntries, ...placeholderEntries];
      if (allEntries.length > 0) {
        phraseGroupsList.push({ phraseId, entries: allEntries });
      }
    }

    // Add newPhraseEntries (second phrase)
    if (parseResult.newPhraseEntries && parseResult.newPhraseId) {
      const newPhraseEntries = parseResult.newPhraseEntries.map(entry => {
        const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
        const key = `${parseResult.newPhraseId}-${absoluteBeat}`;
        return notationRecord[key] || entry;
      }).filter(Boolean);
      if (newPhraseEntries.length > 0) {
        phraseGroupsList.push({ phraseId: parseResult.newPhraseId, entries: newPhraseEntries });
      }
    }

    // Add additionalPhrases (third phrase and beyond)
    if (parseResult.additionalPhrases) {
      parseResult.additionalPhrases.forEach(phraseData => {
        const phraseEntries = phraseData.entries.map(entry => {
          const absoluteBeat = entry.absoluteBeat !== undefined ? entry.absoluteBeat : (entry.beat || 0);
          const key = `${phraseData.phraseId}-${absoluteBeat}`;
          return notationRecord[key] || entry;
        }).filter(Boolean);
        if (phraseEntries.length > 0) {
          phraseGroupsList.push({ phraseId: phraseData.phraseId, entries: phraseEntries });
        }
      });
    }

    const notationRows: NotationRow[] = phraseGroupsList.map((group, index) => ({
      index,
      phraseId: group.phraseId,
      sectionLabel: sectionLabels[group.phraseId] || selectedLineType,
      entries: group.entries.sort((a, b) => {
        const beatA = a.absoluteBeat !== undefined ? a.absoluteBeat : (a.beat || 0);
        const beatB = b.absoluteBeat !== undefined ? b.absoluteBeat : (b.beat || 0);
        return beatA - beatB;
      })
    }));

    const notation: IndianClassicalNotation = {
      notationId: 'temp-notation',
      sectionLabels: sectionLabels,
      notation: notationRecord,
      notationRows
    };

    return notation;
  }, [notationText, selectedLineType, startBeat, beatsPerCycle, appliedStyles, addStroke, strokeText, addLyrics, lyricsTexts, addBol, bolText]);

  // Auto-scroll preview table to keep current beat in view
  useEffect(() => {
    if (!parsedNotation) return;
    const tableRef = notationTableRef.current;
    if (!tableRef || typeof tableRef.scrollToBeat !== 'function') return;

    window.requestAnimationFrame(() => {
      // Extract first beat number if it's a range (e.g., "1-2" -> 1)
      const beatNum = typeof currentEditingBeat === 'string' && currentEditingBeat.includes('-')
        ? parseInt(currentEditingBeat.split('-')[0], 10)
        : typeof currentEditingBeat === 'number' ? currentEditingBeat : parseInt(String(currentEditingBeat), 10);
      tableRef.scrollToBeat!(beatNum);
    });
  }, [currentEditingBeat, parsedNotation]);

  const hasSetInitialCursor = useRef(false);
  useEffect(() => {
    if (notationTextareaRef.current && notationText.length > 0 && !hasSetInitialCursor.current) {
      requestAnimationFrame(() => {
        if (notationTextareaRef.current && notationText.length > 0) {
          const textLength = notationText.length;
          notationTextareaRef.current.setSelectionRange(textLength, textLength);
          setCursorPosition(textLength);
          updateCurrentEditingBeatFromCursor();
          hasSetInitialCursor.current = true;
        }
      });
    }
    if (notationText.length === 0) {
      hasSetInitialCursor.current = false;
    }
  }, [notationText, updateCurrentEditingBeatFromCursor]);


  const allowedLetters = ['S', 'R', 'G', 'M', 'P', 'D', 'N'];

  const validateNotation = (text: string): { isValid: boolean; invalidLetters: string[] } => {
    const invalidLetters: string[] = [];
    const letterPattern = /[A-Z]/g;
    let match;

    while ((match = letterPattern.exec(text)) !== null) {
      const letter = match[0];
      if (!allowedLetters.includes(letter)) {
        if (!invalidLetters.includes(letter)) {
          invalidLetters.push(letter);
        }
      }
    }

    return {
      isValid: invalidLetters.length === 0,
      invalidLetters: invalidLetters.sort()
    };
  };

  const validationResult = useMemo(() => validateNotation(notationText), [notationText]);
  const underscoreValidation = useMemo(() => validateNotationInput(notationText), [notationText]);

  const handleNotationChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const raw = e.target.value;
    if (!isBhatkhandeStyle) {
      setNotationText(raw);
      return;
    }

    const el = e.target;
    const cursorPos = el.selectionStart ?? raw.length;
    const normalized = normalizeBhatkhandeMaForInput(raw, cursorPos);
    setNotationText(normalized.nextValue);
    requestAnimationFrame(() => {
      try {
        el.setSelectionRange(normalized.nextCursor, normalized.nextCursor);
      } catch { }
    });
  };

  const handleLineTypeChange = (value: string) => {
    setSelectedLineType(value);
  };

  const handleSaveCustomLineType = (value: string) => {
    saveCustomLineType(value);
  };

  const handleStartBeatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setStartBeatInput(value);

    if (value === '') {
      return;
    }

    const numValue = parseInt(value, 10);
    if (!isNaN(numValue) && numValue >= 1) {
      const newStartBeat = numValue;
      const oldStartBeat = startBeat;
      setStartBeat(newStartBeat);

      if (newStartBeat !== oldStartBeat) {
        const commasNeeded = newStartBeat > 1 ? newStartBeat - 1 : 0;
        const applyLeadingCommas = (text: string): string => {
          const trimmed = text.trim();
          const withoutLeading = trimmed.replace(/^[\s,]*/, '');
          const prefix = commasNeeded > 0 ? ','.repeat(commasNeeded) : '';
          return prefix + withoutLeading;
        };

        const newNotation = applyLeadingCommas(notationText);
        setNotationText(newNotation);
        requestAnimationFrame(() => {
          if (notationTextareaRef.current) {
            notationTextareaRef.current.focus({ preventScroll: true });
            notationTextareaRef.current.setSelectionRange(newNotation.length, newNotation.length);
          }
          setCursorPosition(newNotation.length);
        });

        if (addStroke) {
          const newStroke = applyLeadingCommas(strokeText);
          setStrokeText(newStroke);
          requestAnimationFrame(() => {
            if (strokeTextareaRef.current) {
              strokeTextareaRef.current.setSelectionRange(newStroke.length, newStroke.length);
            }
          });
        }

        if (addBol) {
          const newBol = applyLeadingCommas(bolText);
          setBolText(newBol);
          requestAnimationFrame(() => {
            if (bolTextareaRef.current) {
              bolTextareaRef.current.setSelectionRange(newBol.length, newBol.length);
            }
          });
        }

        if (addLyrics) {
          const newLyricsTexts = lyricsTexts.map((t) => applyLeadingCommas(t));
          setLyricsTexts(newLyricsTexts);
          requestAnimationFrame(() => {
            newLyricsTexts.forEach((newText, i) => {
              if (lyricsTextareaRefs.current[i]) {
                lyricsTextareaRefs.current[i]!.setSelectionRange(newText.length, newText.length);
              }
            });
          });
        }
      }
    }
  };

  const handleStartBeatBlur = () => {
    const value = startBeatInput.trim();
    if (value === '' || isNaN(parseInt(value, 10)) || parseInt(value, 10) < 1) {
      setStartBeatInput('1');
      setStartBeat(1);

      const stripLeadingCommas = (text: string): string => text.trim().replace(/^[\s,]*/, '');

      setNotationText((prev) => stripLeadingCommas(prev));
      setStrokeText((prev) => stripLeadingCommas(prev));
      setBolText((prev) => stripLeadingCommas(prev));
      setLyricsTexts((prev) => prev.map((t) => stripLeadingCommas(t)));
    } else {
      const numValue = parseInt(value, 10);
      setStartBeatInput(String(numValue));
      setStartBeat(numValue);
    }
  };

  const handleBeatsPerCycleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value) && value >= 1) {
      setBeatsPerCycle(value);
    }
  };

  const handleClear = () => {
    setNotationText('');
  };

  const clearStroke = () => setStrokeText('');
  const clearBol = () => setBolText('');
  const clearLyrics = () => setLyricsTexts(['']);

  const handleStyleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedStyle(e.target.value);
  };

  const handleTargetBeatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTargetBeat(e.target.value);
  };

  const handleApplyStyle = () => {
    if (!selectedStyle || !targetBeat.trim()) {
      return;
    }

    const beatNumbers: number[] = [];
    const beatInput = targetBeat.trim();


    if (beatInput.includes(',')) {
      beatInput.split(',').forEach(part => {
        const trimmed = part.trim();
        if (trimmed.includes('-')) {
          // Range like "1-5"
          const [start, end] = trimmed.split('-').map(n => parseInt(n.trim(), 10));
          if (!isNaN(start) && !isNaN(end) && start <= end) {
            for (let i = start; i <= end; i++) {
              if (i >= 1) beatNumbers.push(i);
            }
          }
        } else {
          // Single number
          const num = parseInt(trimmed, 10);
          if (!isNaN(num) && num >= 1) {
            beatNumbers.push(num);
          }
        }
      });
    } else if (beatInput.includes('-')) {
      // Single range like "1-5"
      const [start, end] = beatInput.split('-').map(n => parseInt(n.trim(), 10));
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let i = start; i <= end; i++) {
          if (i >= 1) beatNumbers.push(i);
        }
      }
    } else {
      // Single number
      const num = parseInt(beatInput, 10);
      if (!isNaN(num) && num >= 1) {
        beatNumbers.push(num);
      }
    }

    if (beatNumbers.length === 0) {
      alert('Please enter a valid beat number (e.g., 1, 1-5, or 1,3,5)');
      return;
    }

    // Apply style to each target beat
    const newStyles: Record<number, Record<string, any>> = { ...appliedStyles };

    beatNumbers.forEach(beatNum => {
      if (!newStyles[beatNum]) {
        newStyles[beatNum] = {};
      }

      if (selectedStyle === 'meendStyle') {
        newStyles[beatNum].meendStyle = true;
      } else if (selectedStyle === 'chandoTaalStyle') {
        newStyles[beatNum].chandoTaalStyle = true;
      } else if (selectedStyle === 'underscore') {
        newStyles[beatNum].underscore = true;
      } else if (selectedStyle === 'chikari') {
        newStyles[beatNum].chikari = true;
      } else if (selectedStyle === 'octave-higher') {
        newStyles[beatNum].octave = 'higher';
      } else if (selectedStyle === 'octave-lower') {
        newStyles[beatNum].octave = 'lower';
      }
    });

    setAppliedStyles(newStyles);
    setSelectedStyle(''); // Reset dropdown
    setTargetBeat(''); // Reset beat input
  };

  const handleClearStyles = () => {
    setAppliedStyles({});
    setSelectedStyle('');
    setTargetBeat('');
  };

  const handleInfoBeatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInfoBeat(e.target.value);
  };

  const handleInfoTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInfoText(e.target.value);
  };

  const handleSubmitInfo = () => {
    if (!infoBeat.trim() || !infoText.trim()) {
      alert('Please enter both beat number and information text');
      return;
    }

    const beatNum = parseInt(infoBeat.trim(), 10);
    if (isNaN(beatNum) || beatNum < 1) {
      alert('Please enter a valid beat number');
      return;
    }

    const phraseId = getNotationSystemPhraseId(selectedLineType) || LINE_TYPE_TO_PHRASE_ID[selectedLineType] || 'sthayi1';
    const segments = notationText.split(',');
    let leadingEmptyCount = 0;
    for (let i = 0; i < segments.length; i++) {
      const trimmed = segments[i].trim();
      if (trimmed === '' || trimmed === '-') {
        leadingEmptyCount++;
      } else {
        break;
      }
    }

    const cycleBeat = ((beatNum - 1) % beatsPerCycle) + 1;

    const tempParseResult = parseNotation(notationText, phraseId, startBeat, beatsPerCycle);
    let sequencePosition = -1;

    for (let i = 0; i < tempParseResult.entries.length; i++) {
      if (tempParseResult.entries[i].beat === cycleBeat) {
        sequencePosition = i + 1;
        break;
      }
    }


    if (sequencePosition === -1) {
      const offset = cycleBeat - ((startBeat - 1) % beatsPerCycle + 1);
      if (offset < 0) {
        sequencePosition = leadingEmptyCount + beatsPerCycle + offset + 1;
      } else {
        sequencePosition = leadingEmptyCount + offset + 1;
      }
    }

    const newStyles: Record<number, Record<string, any>> = { ...appliedStyles };

    if (!newStyles[sequencePosition]) {
      newStyles[sequencePosition] = {};
    }

    newStyles[sequencePosition].infoIcon = infoText.trim();
    setAppliedStyles(newStyles);

    setInfoBeat('');
    setInfoText('');
  };

  const prepareNotationData = useCallback(() => {
    if (!parsedNotation || !raagId) return null;

    const notationEntries = Object.entries(parsedNotation.notation);

    const phraseGroups = new Map<string, NotationEntry[]>();
    notationEntries.forEach(([, entry]) => {
      const phraseId = entry.phraseId || 'default';
      if (!phraseGroups.has(phraseId)) {
        phraseGroups.set(phraseId, []);
      }
      phraseGroups.get(phraseId)!.push(entry);
    });

    phraseGroups.forEach((entries) => {
      entries.sort((a, b) => {
        const beatA = a.absoluteBeat !== undefined ? a.absoluteBeat : (a.beat || 0);
        const beatB = b.absoluteBeat !== undefined ? b.absoluteBeat : (b.beat || 0);
        return beatA - beatB;
      });
    });

    const sortedPhraseIds = Array.from(phraseGroups.keys()).sort((a, b) => {
      const entriesA = phraseGroups.get(a) || [];
      const entriesB = phraseGroups.get(b) || [];
      const beatA = entriesA[0]?.absoluteBeat !== undefined
        ? entriesA[0].absoluteBeat
        : (entriesA[0]?.beat || 0);
      const beatB = entriesB[0]?.absoluteBeat !== undefined
        ? entriesB[0].absoluteBeat
        : (entriesB[0]?.beat || 0);
      return beatA - beatB;
    });

    const notationRows: NotationRow[] = [];

    sortedPhraseIds.forEach((phraseId, index) => {
      const entries = phraseGroups.get(phraseId) || [];
      const sectionLabel = parsedNotation.sectionLabels?.[phraseId] || '';
      notationRows.push({
        index: index,
        phraseId,
        sectionLabel,
        entries: [...entries]
      });
    });

    const { notation, ...parsedNotationWithoutNotation } = parsedNotation;

    return {
      ...parsedNotationWithoutNotation,
      notationRows,
      beatsPerCycle,
      selectedLineType,
      startBeat
    };
  }, [parsedNotation, beatsPerCycle, selectedLineType, startBeat, raagId]);

  const handleAutoSave = useCallback(async () => {
    if (!parsedNotation || !raagId) return;

    const notationData = prepareNotationData();
    if (!notationData) return;

    try {
      if (selectedLineType && !getLineTypeOptions().includes(selectedLineType)) {
        saveCustomLineType(selectedLineType);
      }

      if (isEditingRow) {
        const currentNotationId = notationId || autoSavedNotationId;
        if (!currentNotationId || editRowIndex === undefined || !editRow) {
          console.warn('Auto-save: Cannot update row - missing required data', {
            notationId: currentNotationId,
            editRowIndex,
            hasEditRow: !!editRow
          });
          return;
        }
        await updateRaagNotationRow(raagId, currentNotationId, editRowIndex, notationData);
      } else if (notationId && editNotation) {
      
        await updateRaagNotation(raagId, notationId, notationData);
      } else {
      
        if (!notationText.trim()) return;
        const rows = (notationData as any)?.notationRows;
        if (!Array.isArray(rows) || rows.length === 0) return;

        const docId = targetNotationDocId || autoSavedNotationId;
        if (!docId) return;

        if (autoSavedRowIndex === null) {
          const existingEntry = await getRaagNotationById(raagId, docId).catch(() => null);
          const existingLen = Array.isArray((existingEntry as any)?.notationData?.notationRows)
            ? (existingEntry as any).notationData.notationRows.length
            : 0;

          await addRaagNotation(raagId, notationData, { notationDocId: docId });
          setAutoSavedNotationId(docId);
          setAutoSavedRowIndex(existingLen);
        } else {
          try {
            await updateRaagNotationRow(raagId, docId, autoSavedRowIndex, notationData);
          } catch (err) {
            const latestEntry = await getRaagNotationById(raagId, docId).catch(() => null);
            const latestRows = (latestEntry as any)?.notationData?.notationRows;
            const lastIdx = Array.isArray(latestRows) ? latestRows.length - 1 : -1;
            if (lastIdx >= 0) {
              setAutoSavedRowIndex(lastIdx);
              await updateRaagNotationRow(raagId, docId, lastIdx, notationData);
            } else {
              await addRaagNotation(raagId, notationData, { notationDocId: docId });
              setAutoSavedRowIndex(0);
            }
          }
        }
      }
      if (isEditingRow || (notationId && editNotation) || autoSavedRowIndex !== null || notationText.trim()) {
        requestAnimationFrame(() => {
          setShowSavedMessage(true);
          setTimeout(() => {
            setShowSavedMessage(false);
          }, 2000);
        });
      } else {
        return;
      }
    } catch (error) {
      console.error('Error auto-saving notation:', error);
    }
  }, [
    parsedNotation,
    raagId,
    prepareNotationData,
    selectedLineType,
    isEditingRow,
    notationId,
    editRowIndex,
    editNotation,
    editRow,
    notationText,
    autoSavedNotationId,
    autoSavedRowIndex,
    targetNotationDocId
  ]);

  useEffect(() => {
    if (notationId && notationId !== autoSavedNotationId) {
      setAutoSavedNotationId(notationId);
    }
  }, [notationId, autoSavedNotationId]);

  // Debounced auto-save (all views)
  useEffect(() => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      handleAutoSave();
    }, 1500);

    // Cleanup function
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [notationText, selectedLineType, startBeat, beatsPerCycle, strokeText, lyricsTexts, bolText, infoBeat, infoText, handleAutoSave]);

  const handleSaveNotation = async () => {
    if (!parsedNotation) {
      alert('Please enter notation first');
      return;
    }

    if (!raagId) {
      alert('No raag ID found. Cannot save notation.');
      return;
    }

    setSaving(true);
    try {
      const notationData = prepareNotationData();
      if (!notationData) return;

      if (selectedLineType && !getLineTypeOptions().includes(selectedLineType)) {
        saveCustomLineType(selectedLineType);
      }

      if (isEditingRow && notationId && editRowIndex !== undefined) {
        await updateRaagNotationRow(raagId, notationId, editRowIndex, notationData);
        alert('Notation row updated successfully!');
      } else if (notationId && editNotation) {
        await updateRaagNotation(raagId, notationId, notationData);
        alert('Notation updated successfully!');
      } else {
        const notationDocId = gatBandishEntryId ? `gatBandish_${gatBandishEntryId}` : undefined;
        await addRaagNotation(raagId, notationData, { notationDocId });
        alert('Notation saved successfully!');
      }

      if (returnTo) {
        navigate(returnTo, {
          state: {
            fromAddNotation: true,
            activeTab: 'bandish',
            openGatBandishEntryId: gatBandishEntryId,
          },
        });
      } else {
        navigate(`${ROUTES.LIBRARY}/exercises`);
      }
    } catch (error) {
      console.error('Error saving notation:', error);
      alert('Failed to save notation. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="app-container">
      {typeof document !== 'undefined' && showSavedMessage && createPortal(
        <div className="auto-save-message">
          Saved
        </div>,
        document.body
      )}
      <main className="main-content">
        <div className="add-notation-container">
          <header className="library-header">
            <div className="header-left">
              <button
                onClick={() => {
                  if (returnTo) {
                    // When returning to raag detail, mark that we came from AddNotation
                    navigate(returnTo, {
                      state: {
                        fromAddNotation: true,
                      },
                    });
                  } else {
                    // Fallback: go to Library → Raag list instead of exercises
                    navigate(`${ROUTES.LIBRARY}/raag`);
                  }
                }}
                className="back-button"
                type="button"
                aria-label="Go back"
              >
                <GoChevronLeft />
              </button>
              <h1 className="library-title">{isEditingRow ? i18nT('addNotation.editNotationRow') : i18nT('addNotation.title')}</h1>
            </div>
            {/* Desktop clear/save actions are disabled while auto-save is active
            <div className="header-right header-actions-desktop">
              <button
                onClick={handleClear}
                className="btn btn-secondary"
                type="button"
              >
                <MdRefresh style={{ marginRight: '6px' }} />
                Clear
              </button>
              <button
                onClick={handleSaveNotation}
                disabled={saving}
                className="btn btn-primary"
              >
                {saving
                  ? (isEditingRow ? 'Updating Row...' : (notationId ? 'Updating...' : 'Saving...'))
                  : (isEditingRow ? 'Update Row' : (notationId ? 'Update Notation' : 'Save Notation'))}
              </button>
            </div>
            */}
          </header>

          <div className="add-notation-content-wrapper">
            <div className="add-notation-form">
              <div className="notation-form-layout">
                {/* Left Column */}
                <div className="notation-form-left">
                  <div className="form-group add-notation-form-row">
                    <div className="add-notation-inline-field">
                      <label htmlFor="line-type">{i18nT('addNotation.line')}</label>
                      <Combobox
                        id="line-type"
                        value={selectedLineType}
                        options={lineTypeOptions}
                        onChange={handleLineTypeChange}
                        onSaveCustom={handleSaveCustomLineType}
                        placeholder="Type or select line type..."
                      />
                    </div>

                    <div className="add-notation-inline-field">
                      <label htmlFor="start-beat">{i18nT('addNotation.startBeat')}</label>
                      <input
                        id="start-beat"
                        type="text"
                        inputMode="numeric"
                        value={startBeatInput}
                        onChange={handleStartBeatChange}
                        onBlur={handleStartBeatBlur}
                        className="form-control"
                      />
                    </div>

                    {/* <div className="form-field-inline">
                      <label htmlFor="taal-select">Taal:</label>
                      <Combobox
                        id="taal-select"
                        value={selectedTaal}
                        options={taalDisplayOptions}
                        onChange={handleTaalChange}
                        onSaveCustom={handleSaveCustomTaalType}
                        placeholder="Type or select taal..."
                      />
                    </div> */}
                  </div>

                  {/* Notation Type Tabs - All viewports */}
                  <div className="form-group toggles-row notation-tabs-mobile">
                    <div className="notation-tabs-group">
                      {(['swar', 'stroke', 'lyrics', 'bol'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          className={`notation-tab ${activeNotationTab === tab ? 'active' : ''}`}
                          onClick={() => {
                            setActiveNotationTab(tab);
                            if (tab === 'stroke') setAddStroke(true);
                            if (tab === 'lyrics') setAddLyrics(true);
                            if (tab === 'bol') setAddBol(true);
                          }}
                        >
                          {tab === 'swar' ? i18nT('addNotation.swar') : tab === 'stroke' ? i18nT('addNotation.stroke') : tab === 'lyrics' ? i18nT('addNotation.lyrics') : i18nT('addNotation.bol')}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>

                {/* Right Column */}
                <div className="notation-form-right">

                  {/* Notation Type Tabs - pill style, above notation input */}
                  <div className="add-notation-input-tabs pill-tabs-nav">
                    {(['swar', 'stroke', 'lyrics', 'bol'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        className={`category-tab ${activeNotationTab === tab ? 'active' : ''}`}
                        onClick={() => {
                          setActiveNotationTab(tab);
                          if (tab === 'stroke') setAddStroke(true);
                          if (tab === 'lyrics') setAddLyrics(true);
                          if (tab === 'bol') setAddBol(true);
                        }}
                      >
                        {tab === 'swar' ? i18nT('addNotation.swar') : tab === 'stroke' ? i18nT('addNotation.stroke') : tab === 'lyrics' ? i18nT('addNotation.lyrics') : i18nT('addNotation.bol')}
                      </button>
                    ))}
                  </div>

                  {/* Swar Notation - Shown when swar tab is active */}
                  {activeNotationTab === 'swar' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <label htmlFor="notation-input" style={{ marginBottom: 0 }}>{i18nT('addNotation.notationCommaSeparated')}</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">{i18nT('addNotation.currentBeat')}</span>
                          <span className="current-beat-value">{currentEditingBeat}</span>
                        </div>
                      </div>

                      <div className="textarea-with-clear" style={{ marginBottom: '0.8rem', position: 'relative' }}>

                        {isMobileDevice && notationText.length > 0 && cursorPosition >= 0 && (
                          <div
                            className="notation-cursor-indicator-overlay"
                            style={{
                              position: 'absolute',
                              top: 0,
                              left: 0,
                              right: 0,
                              bottom: 0,
                              pointerEvents: 'none',
                              zIndex: 5,
                              fontFamily: 'inherit',
                              fontWeight: 600,
                              fontSize: '0.9rem',
                              lineHeight: '1.5',
                              padding: '0.625rem 0.75rem',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                              color: '#2d2d2d',
                              userSelect: 'none',
                              overflow: 'hidden',
                            }}
                          >
                            {notationText.split('').map((char, index) => (
                              <span
                                key={index}
                                style={{
                                  backgroundColor: index === cursorPosition ? '#4a90e2' : 'transparent',
                                  color: index === cursorPosition ? '#ffffff' : '#2d2d2d',
                                  borderRadius: index === cursorPosition ? '3px' : '0',
                                  padding: index === cursorPosition ? '1px 2px' : '0',
                                  display: 'inline',
                                }}
                              >
                                {char === ' ' ? '\u00A0' : char}
                              </span>
                            ))}
                            {cursorPosition === notationText.length && (
                              <span
                                style={{
                                  backgroundColor: '#4a90e2',
                                  color: '#ffffff',
                                  borderRadius: '3px',
                                  padding: '1px 2px',
                                  display: 'inline-block',
                                  minWidth: '8px',
                                }}
                              >
                                {'\u00A0'}
                              </span>
                            )}
                          </div>
                        )}
                        <textarea
                          id="notation-input"
                          value={notationText}
                          onChange={(e) => {
                            handleNotationChange(e);
                            setCursorPosition(e.target.selectionStart ?? 0);
                            requestAnimationFrame(() => {
                              if (notationTextareaRef.current) {
                                notationTextareaRef.current.style.height = 'auto';
                                notationTextareaRef.current.style.height = `${notationTextareaRef.current.scrollHeight}px`;
                              }
                            });
                          }}
                          onKeyUp={(e) => {
                            updateCurrentEditingBeatFromCursor();
                            requestAnimationFrame(() => {
                              if (notationTextareaRef.current) {
                                notationTextareaRef.current.style.height = 'auto';
                                notationTextareaRef.current.style.height = `${notationTextareaRef.current.scrollHeight}px`;
                              }
                            });
                          }}
                          onClick={(e) => {
                            if (isMobileDevice) {
                              allowKeyboardRef.current = true;
                              setAllowKeyboard(true);
                            }
                            updateCurrentEditingBeatFromCursor();
                          }}
                          onSelect={updateCurrentEditingBeatFromCursor}
                          onFocus={() => {
                            if (isMobileDevice) {
                              allowKeyboardRef.current = true;
                              setAllowKeyboard(true);
                            }
                            if (notationTextareaRef.current && notationText.length > 0) {
                              const currentPos = notationTextareaRef.current.selectionStart ?? 0;
                              if (currentPos === 0) {
                                requestAnimationFrame(() => {
                                  if (notationTextareaRef.current) {
                                    const textLength = notationText.length;
                                    notationTextareaRef.current.setSelectionRange(textLength, textLength);
                                    setCursorPosition(textLength);
                                  }
                                });
                              }
                            }
                            updateCurrentEditingBeatFromCursor();
                            requestAnimationFrame(() => {
                              if (notationTextareaRef.current) {
                                notationTextareaRef.current.style.height = 'auto';
                                notationTextareaRef.current.style.height = `${notationTextareaRef.current.scrollHeight}px`;
                              }
                            });
                          }}
                          onBlur={() => {
                            updateCurrentEditingBeatFromCursor();
                          }}
                          placeholder=", , , , , , S S, S S, R, : P, :P"
                          className={`form-control notation-textarea ${!validationResult.isValid ? 'notation-textarea-invalid' : ''} ${isMobileDevice && notationText.length > 0 && cursorPosition >= 0 ? 'notation-textarea-mobile-overlay' : ''}`}
                          ref={notationTextareaRef}
                          rows={1}
                          inputMode={isMobileDevice && !allowKeyboardRef.current ? "none" : "text"}
                          style={{
                            resize: 'none',
                            overflow: 'hidden',
                            minHeight: '40px',
                          }}
                        />
                        {false && notationText.trim() !== '' && (
                          <button
                            type="button"
                            className="inline-clear-btn"
                            aria-label="Clear swar input"
                            onClick={() => {
                              handleClear();
                              requestAnimationFrame(() => notationTextareaRef.current?.focus());
                            }}
                          >
                            <MdClose />
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', paddingBottom: '12px', marginBottom: '12px', borderBottom: '1px solid #d0d4d8' }}>
                        <div style={{ width: '52px', display: 'flex', justifyContent: 'flex-start' }}>
                          {swarOctaveMode !== 'lower' && (
                            <button
                              type="button"
                              className="notation-pill arrow-icon-btn octave-arrow-btn"
                              tabIndex={-1}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'action', label: '<', action: 'lower-octave' });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              aria-label="Lower octave"
                            >
                              {'<'}
                            </button>
                          )}
                        </div>

                        <div className="swar-note-grid" aria-label="Swar note pills" style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className="notation-pill swar-note-pill swar-note-pill--tall"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              applySwarPill({
                                kind: 'insert',
                                label: swarTokensForLayout.firstS,
                                insert: `${swarTokensForLayout.firstS} `,
                              });
                            }}
                            onTouchStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            {renderSwarButtonContent(swarTokensForLayout.firstS)}
                          </button>

                          <div className="swar-pair-col">
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.r, insert: `${swarTokensForLayout.r} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.r)}
                            </button>
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.R, insert: `${swarTokensForLayout.R} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.R)}
                            </button>
                          </div>

                          <div className="swar-pair-col">
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.g, insert: `${swarTokensForLayout.g} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.g)}
                            </button>
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.G, insert: `${swarTokensForLayout.G} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.G)}
                            </button>
                          </div>

                          <div className="swar-pair-col">
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.M, insert: `${swarTokensForLayout.M} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.M)}
                            </button>
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.Mp, insert: `${swarTokensForLayout.Mp} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.Mp)}
                            </button>
                          </div>

                          <button
                            type="button"
                            className="notation-pill swar-note-pill swar-note-pill--tall"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              applySwarPill({ kind: 'insert', label: swarTokensForLayout.P, insert: `${swarTokensForLayout.P} ` });
                            }}
                            onTouchStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            {renderSwarButtonContent(swarTokensForLayout.P)}
                          </button>

                          <div className="swar-pair-col">
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.d, insert: `${swarTokensForLayout.d} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.d)}
                            </button>
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.D, insert: `${swarTokensForLayout.D} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.D)}
                            </button>
                          </div>

                          <div className="swar-pair-col">
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.n, insert: `${swarTokensForLayout.n} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.n)}
                            </button>
                            <button
                              type="button"
                              className="notation-pill swar-note-pill"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'insert', label: swarTokensForLayout.N, insert: `${swarTokensForLayout.N} ` });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              {renderSwarButtonContent(swarTokensForLayout.N)}
                            </button>
                          </div>

                          <button
                            type="button"
                            className="notation-pill swar-note-pill"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              applySwarPill({ kind: 'insert', label: swarTokensForLayout.lastS, insert: `${swarTokensForLayout.lastS} ` });
                            }}
                            onTouchStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            {renderSwarButtonContent(swarTokensForLayout.lastS)}
                          </button>
                        </div>

                        <div style={{ width: '52px', display: 'flex', justifyContent: 'flex-end' }}>
                          {swarOctaveMode !== 'higher' && (
                            <button
                              type="button"
                              className="notation-pill arrow-icon-btn octave-arrow-btn"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                applySwarPill({ kind: 'action', label: '>', action: 'higher-octave' });
                              }}
                              onTouchStart={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                              aria-label="Higher octave"
                            >
                              {'>'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="notation-pill-list" aria-label="Cursor controls" style={{ paddingBottom: '12px', marginBottom: '12px', borderBottom: '1px solid #d0d4d8' }}>
                        {cursorPillsSwar.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${pill.kind === 'action' && (pill.action === 'cursor-left' || pill.action === 'cursor-right') ? 'arrow-icon-btn' : ''} ${pill.kind === 'insert' && pill.insert === ',' ? 'notation-pill--comma' : ''}`}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (isMobileDevice) {
                                allowKeyboardRef.current = false;
                                setAllowKeyboard(false);
                              }
                              applyCursorPill(
                                notationTextareaRef.current,
                                setNotationText,
                                updateCurrentEditingBeatFromCursor,
                                pill,
                              );
                            }}
                            onTouchStart={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>

                      <div className="ornament-shortcuts-row" aria-label="Ornament shortcuts">
                        <div className="ornaments-dropdown-wrapper" ref={ornamentsDropdownRef}>
                          <button
                            type="button"
                            ref={ornamentsTriggerRef}
                            className="notation-pill ornament-shortcut-trigger"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setShowOrnamentsDropdown(!showOrnamentsDropdown);
                            }}
                            aria-label="Multiple beats"
                            title="Multiple beats"
                          >
                            <span>Multiple beats</span>
                            <span className="dropdown-arrow">{showOrnamentsDropdown ? '▲' : '▼'}</span>
                          </button>

                          {showOrnamentsDropdown && dropdownPosition && (
                            <div
                              className="ornaments-dropdown-menu"
                              style={{ top: dropdownPosition.top, left: dropdownPosition.left }}
                            >
                              {chandNumbers.map((num) => (
                                <div
                                  key={`chand-${num}`}
                                  className="ornaments-dropdown-item"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (isMobileDevice) {
                                      allowKeyboardRef.current = false;
                                      setAllowKeyboard(false);
                                    }
                                    const result = insertChhandAtCursor(notationTextareaRef.current, num);
                                    if (result) {
                                      setNotationText(result.text);
                                      setTimeout(() => {
                                        if (notationTextareaRef.current) {
                                          notationTextareaRef.current.setSelectionRange(result.cursorPosition, result.cursorPosition);
                                          if (!isMobileDevice) {
                                            focusInputIfDesktop(notationTextareaRef.current);
                                          }
                                        }
                                      }, 0);
                                    }
                                    setShowOrnamentsDropdown(false);
                                  }}
                                >
                                  <span className="ornaments-item-label">{`/${num}`}</span>
                                  <span className="ornaments-item-example" style={{ color: '#999' }}>{`/${num}  /`}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          className="notation-pill"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (isMobileDevice) {
                              allowKeyboardRef.current = false;
                              setAllowKeyboard(false);
                            }
                            const result = insertShortcutMarkerAtCursor(notationTextareaRef.current, '/');
                            if (result) {
                              setNotationText(result.text);
                              setTimeout(() => {
                                if (notationTextareaRef.current) {
                                  notationTextareaRef.current.setSelectionRange(result.cursorPosition, result.cursorPosition);
                                  if (!isMobileDevice) {
                                    focusInputIfDesktop(notationTextareaRef.current);
                                  }
                                }
                              }, 0);
                            }
                            setShowOrnamentsDropdown(false);
                          }}
                          aria-label="Lower semicircle marker"
                          title="Lower semicircle"
                        >
                          {'◡'}
                        </button>

                        <button
                          type="button"
                          className="notation-pill"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (isMobileDevice) {
                              allowKeyboardRef.current = false;
                              setAllowKeyboard(false);
                            }
                            const result = insertShortcutMarkerAtCursor(notationTextareaRef.current, '/md');
                            if (result) {
                              setNotationText(result.text);
                              setTimeout(() => {
                                if (notationTextareaRef.current) {
                                  notationTextareaRef.current.setSelectionRange(result.cursorPosition, result.cursorPosition);
                                  if (!isMobileDevice) {
                                    focusInputIfDesktop(notationTextareaRef.current);
                                  }
                                }
                              }, 0);
                            }
                            setShowOrnamentsDropdown(false);
                          }}
                          aria-label="Upper semicircle marker"
                          title="Upper semicircle"
                        >
                          {'◠'}
                        </button>

                        <button
                          type="button"
                          className="notation-pill"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (isMobileDevice) {
                              allowKeyboardRef.current = false;
                              setAllowKeyboard(false);
                            }
                            const result = insertShortcutMarkerAtCursor(notationTextareaRef.current, '/kn');
                            if (result) {
                              setNotationText(result.text);
                              setTimeout(() => {
                                if (notationTextareaRef.current) {
                                  notationTextareaRef.current.setSelectionRange(result.cursorPosition, result.cursorPosition);
                                  if (!isMobileDevice) {
                                    focusInputIfDesktop(notationTextareaRef.current);
                                  }
                                }
                              }, 0);
                            }
                            setShowOrnamentsDropdown(false);
                          }}
                          aria-label="Kan marker"
                          title="Kan"
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'flex-start', fontSize: '1rem', fontWeight: 500 }}>
                            <span style={{ fontSize: '0.6em', lineHeight: 1, position: 'relative', top: '-0.3em', marginRight: '1px' }}>S</span>
                            <span style={{ lineHeight: 1 }}>R</span>
                          </span>
                        </button>
                      </div>
                      {!validationResult.isValid && (
                        <div className="notation-validation-error">
                          <strong>Warning:</strong> The following letters are not recognized:{' '}
                          <span className="invalid-letters">{validationResult.invalidLetters.join(', ')}</span>
                          <br />
                          <small>Allowed letters: S, R, G, M, P, D, N</small>
                        </div>
                      )}
                      {!underscoreValidation.isValid && underscoreValidation.warnings.length > 0 && (
                        <div className="notation-validation-error" style={{ marginTop: '8px' }}>
                          <strong>Warning:</strong>
                          <ul style={{ margin: '4px 0', paddingLeft: '20px' }}>
                            {underscoreValidation.warnings.map((warning, index) => (
                              <li key={index}>{warning}</li>
                            ))}
                          </ul>
                          <small>
                            Note: Only R, G, D, N can have underlines (use underscore _ or lowercase r, g, d,
                            n)
                          </small>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Stroke Input - Shown when stroke tab is active */}
                  {activeNotationTab === 'stroke' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <label htmlFor="stroke-input" style={{ marginBottom: 0 }}>Stroke (comma-separated):</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">Beat Number :</span>
                          <span className="current-beat-value">{currentStrokeBeat}</span>
                        </div>
                      </div>
                      <div className="textarea-with-clear">
                        <input
                          type="text"
                          id="stroke-input"
                          value={strokeText}
                          onChange={(e) => setStrokeText(e.target.value)}
                          onKeyUp={updateCurrentStrokeBeatFromCursor}
                          onClick={updateCurrentStrokeBeatFromCursor}
                          onSelect={updateCurrentStrokeBeatFromCursor}
                          onFocus={() => {
                            setShowCurrentStrokeBeat(true);
                            updateCurrentStrokeBeatFromCursor();
                          }}
                          onBlur={() => setShowCurrentStrokeBeat(false)}
                          placeholder=", , , , , , D, R, D, R"
                          className="form-control notation-textarea"
                          ref={strokeTextareaRef}
                        />
                        {strokeText.trim() !== '' && (
                          <button
                            type="button"
                            className="inline-clear-btn"
                            aria-label="Clear stroke input"
                            onClick={() => {
                              clearStroke();
                              requestAnimationFrame(() => strokeTextareaRef.current?.focus());
                            }}
                          >
                            <MdClose />
                          </button>
                        )}
                      </div>
                      <div className="notation-pill-list" aria-label="Stroke shortcuts" style={{ marginTop: '0.5rem' }}>
                        {strokePills.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className="notation-pill"
                            onClick={() => applyStrokePill(pill)}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <div className="notation-pill-list cursor-controls-row" aria-label="Cursor controls (stroke)" style={{ marginTop: '0.5rem' }}>
                        {cursorPillsDefault.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${pill.kind === 'action' && (pill.action === 'cursor-left' || pill.action === 'cursor-right') ? 'arrow-icon-btn' : ''} ${pill.kind === 'insert' && pill.insert === ',' ? 'notation-pill--comma' : ''}`}
                            onClick={() =>
                              applyCursorPill(strokeTextareaRef.current, setStrokeText, updateCurrentStrokeBeatFromCursor, pill)
                            }
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <small style={{ display: 'block', marginTop: '0.5rem', color: '#666' }}>
                        Enter stroke
                      </small>
                    </div>
                  )}

                  {/* Lyrics Input - Shown when lyrics tab is active */}
                  {activeNotationTab === 'lyrics' && (
                    <div className="form-group">
                      {lyricsTexts.map((text, idx) => (
                        <div key={idx} style={{ marginTop: idx === 0 ? 0 : 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <label style={{ marginBottom: 0, fontWeight: 600, color: '#333' }}>
                              Lyrics {idx === 0 ? '' : `(Language ${idx + 1})`} (comma-separated):
                            </label>
                            <div className="current-beat-indicator-inline" aria-live="polite">
                              <span className="current-beat-label">Beat Number :</span>
                              <span className="current-beat-value">{currentLyricsBeats[idx] ?? startBeat}</span>
                            </div>
                          </div>
                          <div className="textarea-with-clear">
                            <input
                              type="text"
                              value={text}
                              onChange={(e) => {
                                setAddLyrics(true);
                                const next = [...lyricsTexts];
                                next[idx] = e.target.value;
                                setLyricsTexts(next);
                              }}
                              onKeyUp={() => updateCurrentLyricsBeatFromCursor(idx)}
                              onClick={() => updateCurrentLyricsBeatFromCursor(idx)}
                              onSelect={() => updateCurrentLyricsBeatFromCursor(idx)}
                              onFocus={() => {
                                setActiveLyricsIndex(idx);
                                setShowCurrentLyricsBeats((prev) => {
                                  const next = [...prev];
                                  next[idx] = true;
                                  return next;
                                });
                                updateCurrentLyricsBeatFromCursor(idx);
                              }}
                              onBlur={() =>
                                setShowCurrentLyricsBeats((prev) => {
                                  const next = [...prev];
                                  next[idx] = false;
                                  return next;
                                })
                              }
                              placeholder=", , , , , , Aa, Bb, Cc"
                              className="form-control notation-textarea"
                              ref={(el) => {
                                lyricsTextareaRefs.current[idx] = el;
                              }}
                            />
                            {text.trim() !== '' && (
                              <button
                                type="button"
                                className="inline-clear-btn"
                                aria-label={`Clear lyrics ${idx + 1}`}
                                onClick={() => {
                                  setLyricsTexts((prev) => {
                                    const next = [...prev];
                                    next[idx] = '';
                                    return next;
                                  });
                                  requestAnimationFrame(() => lyricsTextareaRefs.current[idx]?.focus());
                                }}
                              >
                                <MdClose />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                      <div className="notation-pill-list cursor-controls-row" aria-label="Cursor controls (lyrics)">
                        {cursorPillsDefault.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${pill.kind === 'action' && (pill.action === 'cursor-left' || pill.action === 'cursor-right') ? 'arrow-icon-btn' : ''}`}
                            onClick={() => {
                              const el = lyricsTextareaRefs.current[activeLyricsIndex] ?? null;
                              const setValue = (next: string) => {
                                setLyricsTexts((prev) => {
                                  const copy = [...prev];
                                  copy[activeLyricsIndex] = next;
                                  return copy;
                                });
                              };
                              const updateBeat = () => updateCurrentLyricsBeatFromCursor(activeLyricsIndex);
                              applyCursorPill(el, setValue, updateBeat, pill);
                            }}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: 12 }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setAddLyrics(true);
                            setLyricsTexts((prev) => [...prev, '']);
                            setCurrentLyricsBeats((prev) => [...prev, startBeat]);
                          }}
                        >
                          Add lyrics in another language
                        </button>
                        {lyricsTexts.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                              setLyricsTexts((prev) => prev.slice(0, -1));
                              setCurrentLyricsBeats((prev) => prev.slice(0, -1));
                            }}
                          >
                            Remove last language
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Bol Input - Shown when bol tab is active */}
                  {activeNotationTab === 'bol' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <label htmlFor="bol-input" style={{ marginBottom: 0 }}>Bol (comma-separated):</label>
                        <div className="current-beat-indicator-inline" aria-live="polite">
                          <span className="current-beat-label">Beat Number :</span>
                          <span className="current-beat-value">{currentBolBeat}</span>
                        </div>
                      </div>
                      <div className="textarea-with-clear">
                        <input
                          type="text"
                          id="bol-input"
                          value={bolText}
                          onChange={(e) => {
                            setAddBol(true);
                            setBolText(e.target.value);
                          }}
                          onKeyUp={updateCurrentBolBeatFromCursor}
                          onClick={updateCurrentBolBeatFromCursor}
                          onSelect={updateCurrentBolBeatFromCursor}
                          onFocus={() => {
                            setShowCurrentBolBeat(true);
                            updateCurrentBolBeatFromCursor();
                          }}
                          onBlur={() => setShowCurrentBolBeat(false)}
                          placeholder=", , , , , , Dha, Dhin, Na"
                          className="form-control notation-textarea"
                          ref={bolTextareaRef}
                        />
                        {bolText.trim() !== '' && (
                          <button
                            type="button"
                            className="inline-clear-btn"
                            aria-label="Clear bol input"
                            onClick={() => {
                              clearBol();
                              requestAnimationFrame(() => bolTextareaRef.current?.focus());
                            }}
                          >
                            <MdClose />
                          </button>
                        )}
                      </div>
                      <div className="notation-pill-list" aria-label="Bol shortcuts" style={{ marginTop: '0.5rem' }}>
                        {bolPills.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className="notation-pill"
                            onClick={() => {
                              setAddBol(true);
                              const insert = pill.insert.endsWith(' ') ? pill.insert : `${pill.insert} `;
                              const next = insertAtCursor(bolTextareaRef.current, insert);
                              if (typeof next === 'string') setBolText(next);
                            }}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <div className="notation-pill-list cursor-controls-row" aria-label="Cursor controls (bol)" style={{ marginTop: '0.5rem' }}>
                        {cursorPillsDefault.map((pill) => (
                          <button
                            key={pill.label}
                            type="button"
                            className={`notation-pill ${pill.kind === 'action' && (pill.action === 'cursor-left' || pill.action === 'cursor-right') ? 'arrow-icon-btn' : ''}`}
                            onClick={() => applyCursorPill(bolTextareaRef.current, setBolText, updateCurrentBolBeatFromCursor, pill)}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* <div className="additional-info-section">
              <div className="additional-info-header">
                <label htmlFor="additional-info-toggle" className="additional-info-label">
                  Add additional information
                </label>
                <label className="toggle-switch" htmlFor="additional-info-toggle">
                  <input
                    id="additional-info-toggle"
                    type="checkbox"
                    checked={showAdditionalInfo}
                    onChange={(e) => setShowAdditionalInfo(e.target.checked)}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
              {showAdditionalInfo && (
                <div className="additional-info-fields">
                  <div className="additional-info-field">
                    <label htmlFor="info-beat">Beat Number:</label>
                    <input
                      id="info-beat"
                      type="number"
                      min="1"
                      value={infoBeat}
                      onChange={handleInfoBeatChange}
                      placeholder="e.g. 1"
                      className="form-control"
                    />
                  </div>
                  <div className="additional-info-field">
                    <label htmlFor="info-text">Information:</label>
                    <input
                      id="info-text"
                      type="text"
                      value={infoText}
                      onChange={handleInfoTextChange}
                      placeholder="Enter information text"
                      className="form-control"
                    />
                  </div>
                  <button
                    onClick={handleSubmitInfo}
                    className="btn btn-submit-info"
                    disabled={!infoBeat.trim() || !infoText.trim()}
                  >
                    Submit
                  </button>
                </div>
              )}
            </div> */}

            {/* <div className="form-group">
          <label htmlFor="style-select">Apply Style:</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <label htmlFor="style-select" style={{ fontSize: '12px', marginBottom: '4px', display: 'block' }}>Style:</label>
                <select
                  id="style-select"
                  value={selectedStyle}
                  onChange={handleStyleChange}
                  className="form-control"
                >
                  {styleOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="target-beat" style={{ fontSize: '12px', marginBottom: '4px', display: 'block' }}>Beat Number(s):</label>
                <input
                  id="target-beat"
                  type="text"
                  value={targetBeat}
                  onChange={handleTargetBeatChange}
                  placeholder="e.g., 1, 1-5, or 1,3,5"
                  className="form-control"
                />
              </div>
              <button 
                onClick={handleApplyStyle} 
                className="btn btn-primary"
                disabled={!selectedStyle || !targetBeat.trim()}
              >
                Apply
              </button>
            </div>
            {Object.keys(appliedStyles).length > 0 && (
              <>
                <button 
                  onClick={handleClearStyles} 
                  className="btn btn-secondary"
                  style={{ alignSelf: 'flex-start' }}
                >
                  Clear All Styles
                </button>
                <div style={{ fontSize: '12px', color: '#666' }}>
                  Applied styles: {Object.keys(appliedStyles).map(beat => {
                    const beatNum = parseInt(beat, 10);
                    const styles = Object.keys(appliedStyles[beatNum] || {}).join(', ');
                    return `Beat ${beatNum} (${styles})`;
                  }).join('; ')}
                </div>
              </>
            )}
          </div>
        </div> */}
          </div>
          {/* {raagId && (
              <div className="scroll-to-top-container-mobile">
                <button
                  type="button"
                  className="scroll-to-top-mobile"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  aria-label="Scroll to top"
                >
                  <GoChevronUp />
                </button>
              </div>
            )} */}

          {parsedNotation && (
            <div className="notation-preview">
              <div className="notation-preview-header">
                <h2>Preview</h2>
                <button
                  type="button"
                  className="preview-fullscreen-button-mobile"
                  onClick={() => notationTableRef.current?.toggleFullscreen()}
                  aria-label="Open preview in fullscreen"
                  title="Fullscreen"
                >
                  <MdFullscreen />
                </button>
              </div>

              <NotationTable
                ref={notationTableRef}
                notation={parsedNotation}
                beatsPerCycle={beatsPerCycle}
                showLyric={addLyrics}
                showTabla={addBol}
                notationSystem={notationSystem}
                taalName={selectedTaal}
              />

            </div>
          )}

          {!parsedNotation && notationText.trim() && (
            <div className="notation-preview-empty">
              <p>Start typing notation above to see the preview...</p>
            </div>
          )}

          {/* Input Tabs */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', marginBottom: '16px' }}>
            <div className="add-notation-input-tabs pill-tabs-nav" ref={notationNavRef} style={{ marginBottom: 0 }}>
              {!isPercussion && (
                <button
                  type="button"
                  className={`category-tab ${activeNotationTab === 'swar' ? 'active' : ''}`}
                  onClick={() => setActiveNotationTab('swar')}
                >
                  {i18nT('addNotation.swar')}
                </button>
              )}
              {!isPakhavaj && (
                <button
                  type="button"
                  className={`category-tab ${activeNotationTab === 'bol' ? 'active' : ''}`}
                  onClick={() => setActiveNotationTab('bol')}
                >
                  {i18nT('addNotation.bol')}
                </button>
              )}
              <button
                type="button"
                className={`category-tab ${activeNotationTab === 'stroke' ? 'active' : ''}`}
                onClick={() => setActiveNotationTab('stroke')}
              >
                {i18nT('addNotation.stroke')}
              </button>
              <button
                type="button"
                className={`category-tab ${activeNotationTab === 'finger' ? 'active' : ''}`}
                onClick={() => setActiveNotationTab('finger')}
              >
                {i18nT('addNotation.finger')}
              </button>
              <button
                type="button"
                className={`category-tab ${activeNotationTab === 'lyrics' ? 'active' : ''}`}
                onClick={() => setActiveNotationTab('lyrics')}
              >
                {i18nT('addNotation.lyrics')}
              </button>
            </div>
            {showRightArrow && (
              <button
                type="button"
                className="nav-scroll-arrow"
                onClick={() => notationNavRef.current?.scrollBy({ left: 150, behavior: 'smooth' })}
                aria-label="Scroll right"
                style={{ height: '100%', borderRadius: '0 16px 16px 0' }}
              >
                <MdChevronRight />
              </button>
            )}
          </div>

          {/* Mobile: Always show buttons at bottom */}
          {raagId && (
            <div className="notation-actions-mobile">
              <button
                onClick={() => {
                  setNotationText('');
                  setStrokeText('');
                  setLyricsTexts(['']);
                  setBolText('');
                }}
                className="btn btn-secondary"
                type="button"
              >
                <MdRefresh className="clear-icon" />
                Clear
              </button>
              <button
                onClick={handleSaveNotation}
                disabled={saving}
                className="btn btn-primary"
              >
                {saving
                  ? (isEditingRow ? 'Updating Row...' : (notationId ? 'Updating...' : 'Saving...'))
                  : (isEditingRow ? 'Update Row' : (notationId ? 'Update Notation' : 'Save Notation'))}
              </button>
            </div>
          )}
        </div>
      </main >
    </div >
  );
};

export default AddNotation;

