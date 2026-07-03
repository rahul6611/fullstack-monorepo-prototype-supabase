import React from 'react';
import { useTranslation } from 'react-i18next';
import './ExerciseNotesDisplay.css';

interface ExerciseNotesDisplayProps {
  ex: any;
  data: any;
  isPreview?: boolean;
  speed?: number;
}

export const getBreakdownIndices = (breakdownStr: string): Set<number> => {
  const numbers = breakdownStr.match(/\d+/g);
  if (!numbers) return new Set();

  const indices = new Set<number>();
  let sum = 0;
  for (let i = 0; i < numbers.length - 1; i++) {
    const val = parseInt(numbers[i], 10);
    if (!isNaN(val) && val > 0) {
      sum += val;
      indices.add(sum - 1);
    }
  }
  return indices;
};

const renderSingleNote = (singleNote: string, key?: string) => {
  const match = singleNote.match(/^(\.*)([a-zA-Z0-9\-]+)(\.*)$/);
  if (match) {
    const [, pre, text, post] = match;
    if (pre || post) {
      return (
        <span className="formatted-note-container" key={key}>
          {post && <span className="octave-dot-top">{post.length > 1 ? '..' : '.'}</span>}
          <span>{text}</span>
          {pre && <span className="octave-dot-bottom">{pre.length > 1 ? '..' : '.'}</span>}
        </span>
      );
    }
  }
  return <span key={key}>{singleNote}</span>;
};

export const renderFormattedNote = (noteContent: string) => {
  if (!noteContent || noteContent.trim() === "") return "";
  const trimmed = noteContent.trim();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return (
      <span className="beat-group-container">
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            {renderSingleNote(part, `note-${idx}`)}
            {idx < parts.length - 1 ? ' ' : null}
          </React.Fragment>
        ))}
      </span>
    );
  }
  const match = trimmed.match(/^(\.*)([a-zA-Z0-9\-]+)(\.*)$/);
  if (match) {
    const [, pre, text, post] = match;
    if (pre || post) {
      return (
        <span className="formatted-note-container">
          {post && <span className="octave-dot-top">{post.length > 1 ? '..' : '.'}</span>}
          <span>{text}</span>
          {pre && <span className="octave-dot-bottom">{pre.length > 1 ? '..' : '.'}</span>}
        </span>
      );
    }
  }
  return trimmed;
};

const ExerciseNotesDisplay = ({ ex, data, isPreview = false, speed = 1 }: ExerciseNotesDisplayProps) => {
  const { t } = useTranslation();
  const notes = ex.notes ?? [];
  const isMobile = typeof window !== 'undefined' && window.innerWidth <= 640;

  const hasWideEntries = (ex.notes || []).some((n: any) => n?.includes(' ')) ||
    (ex.bolNotes || []).some((b: any) => b?.includes(' ')) ||
    (ex.pakhawajBolNotes || []).some((p: any) => p?.includes(' ')) ||
    (ex.mridangamBolNotes || []).some((m: any) => m?.includes(' ')) ||
    (ex.layakariNotes || []).some((l: any) => l?.includes(' ')) ||
    (ex.strokeNotes || []).some((s: any) => s?.includes(' '));

  const beatsPerCycle = Math.max(1, parseInt(ex.beatsPerCycle ?? data?.beatsPerCycle ?? '8', 10) || 8);
  const isDense = isMobile && (beatsPerCycle * speed) > 8;

  const baseWidth = hasWideEntries
    ? (isMobile ? (isDense ? 36 : 48) : 72)
    : (isMobile ? (isDense ? 20 : 32) : 48);

  const colGap = isMobile ? (isDense ? 4 : 8) : 16;
  const internalGap = hasWideEntries
    ? (isMobile ? (isDense ? 2 : 4) : 8)
    : (isMobile ? (isDense ? 2 : 6) : 10);

  const isSwarEmpty = !notes.some((n: any) => n && n.trim() !== '');
  const hasBolNotesData = !!(ex.bolNotes && ex.bolNotes.some((b: any) => b && b.trim() !== ''));
  const hasPakhawajNotesData = !!(ex.pakhawajBolNotes && ex.pakhawajBolNotes.some((p: any) => p && p.trim() !== ''));
  const hasMridangamNotesData = !!(ex.mridangamBolNotes && ex.mridangamBolNotes.some((m: any) => m && m.trim() !== ''));
  const hasLayakariNotesData = !!(ex.layakariNotes && ex.layakariNotes.some((l: any) => l && l.trim() !== ''));
  const isBolAsPrimary = isSwarEmpty && (hasBolNotesData || hasPakhawajNotesData || hasMridangamNotesData || hasLayakariNotesData);

  const displayNotes = isBolAsPrimary
    ? (hasBolNotesData ? ex.bolNotes : hasPakhawajNotesData ? ex.pakhawajBolNotes : hasMridangamNotesData ? ex.mridangamBolNotes : ex.layakariNotes)
    : notes;

  const isDifferentMode = (ex.mode || data?.creationMode) === 'different';
  const processedNotes = isDifferentMode ? displayNotes : (displayNotes || []).filter((n: string) => n && n.trim() !== '');

  const rowSize = beatsPerCycle * speed;

  const noteRows: string[][] = [];
  if (processedNotes && processedNotes.length > 0) {
    for (let r = 0; r < processedNotes.length; r += rowSize) {
      noteRows.push(processedNotes.slice(r, r + rowSize));
    }
  }

  const breakdownStr = ex.beatsBreakdown || data?.beatsBreakdown || '';
  const separatorIndices = getBreakdownIndices(breakdownStr);

  const anchorString = data?.creationMode === 'anchored' && data.patternInput
    ? data.patternInput.filter((n: any) => n.trim() !== '').join(' | ')
    : '';
  const noteString = processedNotes ? processedNotes.filter((n: string) => n && n.trim() !== '').join(' | ') : '';

  const MAX_PREVIEW_ROWS = 5;

  const RenderGroupedNotes = ({ notesArr }: { notesArr: string[] }) => {
    return (
      <div
        className="exercise-notes-unit"
        style={{
          width: `${baseWidth * speed}px`,
          flexShrink: 0,
          flexWrap: 'wrap',
          lineHeight: 1.2,
          fontSize: isDense ? (hasWideEntries ? '11px' : '13px') : '15px'
        }}
      >
        {notesArr.map((n, i) => (
          <React.Fragment key={i}>
            <span style={{ fontWeight: 600 }}>
              {renderFormattedNote(n)}
            </span>
          </React.Fragment>
        ))}
      </div>
    );
  };

  if (!ex) return null;

  return (
    <div
      className={`exercise-notes-wrapper ${isPreview ? 'preview-mode' : ''}`}
      style={{
        maxHeight: isPreview ? '300px' : 'none',
      }}
    >
      {ex.generatedNotes && ex.generatedNotes.length > 0 && ex.noteSections && ex.noteSections.length > 0 ? (
        <div className="generated-patterns-display">
          {(() => {
            const genNotes = ex.generatedNotes;
            const genSections = ex.noteSections;
            const displayBeats = beatsPerCycle * speed;
            const notesPerTag = genSections.length > 0 ? Math.round(genNotes.length / genSections.length) : (beatsPerCycle * speed);

            const sectionGroups: { type: string; rows: string[][] }[] = [];
            if (genNotes && genSections && genSections.length > 0) {
              let currentType = '';
              let currentNotes: string[] = [];

              genSections.forEach((tag: string, idx: number) => {
                const startIdx = idx * notesPerTag;
                const endIdx = Math.min(startIdx + notesPerTag, genNotes.length);
                const chunk = genNotes.slice(startIdx, endIdx);

                if (tag !== currentType) {
                  if (currentNotes.length > 0) {
                    const rows: string[][] = [];
                    for (let r = 0; r < currentNotes.length; r += displayBeats) {
                      const row = currentNotes.slice(r, r + displayBeats);
                      rows.push(row);
                    }
                    sectionGroups.push({ type: currentType, rows });
                  }
                  currentType = tag;
                  currentNotes = [...chunk];
                } else {
                  currentNotes.push(...chunk);
                }
              });

              if (currentNotes.length > 0) {
                const rows: string[][] = [];
                for (let r = 0; r < currentNotes.length; r += displayBeats) {
                  const row = currentNotes.slice(r, r + displayBeats);
                  rows.push(row);
                }
                sectionGroups.push({ type: currentType, rows });
              }
            }

            const isModal = !isPreview;
            const arohanGroup = sectionGroups.find(g => g.type === 'arohan');
            const arohanNotesPerRow = arohanGroup?.rows[0]?.filter(n => n && n.trim() !== '').length ?? displayBeats;
            const compactSideBySide = isMobile && arohanNotesPerRow <= 4 && sectionGroups.length === 2;
            const sideBySide = isModal || compactSideBySide || (!isModal && (isMobile ? beatsPerCycle <= 8 : beatsPerCycle <= 16));

            return (
              <div style={{
                ...(compactSideBySide ? {
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  alignItems: 'start',
                } : {
                  display: 'flex',
                  flexDirection: sideBySide ? 'row' : 'column',
                  gap: sideBySide ? (isMobile ? '12px' : '32px') : '32px',
                  flexWrap: 'wrap',
                  justifyContent: 'flex-start',
                  alignItems: 'flex-start',
                })
              }}>
                {sectionGroups.map((group, gIdx) => (
                  <div key={gIdx} style={{ ...(compactSideBySide ? { minWidth: 0, overflow: 'hidden' } : { flex: '0 0 auto', maxWidth: '100%' }) }}>
                    <div style={{
                      display: 'inline-flex', alignItems: 'center', gap: '6px',
                      padding: '4px 10px', borderRadius: '20px', marginBottom: '8px',
                      backgroundColor: group.type === 'arohan' ? '#e3f2fd' : '#fce4ec',
                      borderLeft: `3px solid ${group.type === 'arohan' ? '#2196f3' : '#e91e63'}`,
                      fontSize: '11px', fontWeight: 600,
                      color: group.type === 'arohan' ? '#1565c0' : '#c62828',
                      textTransform: 'uppercase'
                    }}>
                      {group.type === 'arohan' ? `↗ ${t('exerciseCollection.arohan')}` : `↘ ${t('exerciseCollection.avarohan')}`}
                    </div>
                    {ex.hasStroke && ex.strokeNotes && ex.strokeNotes.length > 0 && (() => {
                      const baseStroke: string[] = ex.strokeNotes.slice(0, beatsPerCycle);
                      const hasAnyStroke = baseStroke.some((s: string) => s && s.trim().length > 0);
                      if (!hasAnyStroke) return null;
                      
                      const strokeUnits: string[][] = [];
                      for (let i = 0; i < baseStroke.length; i += speed) {
                        strokeUnits.push(baseStroke.slice(i, i + speed));
                      }

                      return (
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: `${colGap}px`, rowGap: '4px' }}>
                          {strokeUnits.map((sUnit: string[], cIdx: number) => (
                            <div key={`stroke-${cIdx}`} style={{ position: 'relative' }}>
                              <div
                                className="exercise-notes-unit"
                                style={{
                                  width: `${baseWidth * speed}px`,
                                  flexShrink: 0,
                                  textAlign: 'center',
                                  fontSize: isMobile ? '13px' : '14px',
                                  fontWeight: 500,
                                  color: '#6b7280',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {sUnit.map((s, i) => (
                                  <React.Fragment key={i}>
                                    <span>{s || '\u00A0'}</span>
                                    {i < sUnit.length - 1 ? ' ' : null}
                                  </React.Fragment>
                                ))}
                              </div>
                              {separatorIndices.has(cIdx) && cIdx !== strokeUnits.length - 1 && (
                                <div style={{
                                  position: 'absolute',
                                  right: `-${Math.floor(colGap / 2)}px`,
                                  top: '50%',
                                  transform: 'translateY(-50%) translateX(50%)',
                                  width: '1px',
                                  height: '15px',
                                  backgroundColor: 'rgba(113, 113, 122, 0.4)'
                                }} />
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                    {group.rows.map((rowArr, rIdx) => {
                      if (isPreview && rIdx >= MAX_PREVIEW_ROWS) return null;
                      const units: string[][] = [];
                      for (let i = 0; i < rowArr.length; i += speed) {
                        units.push(rowArr.slice(i, i + speed));
                      }
                      
                      const rowGap = compactSideBySide ? Math.min(colGap, 6) : colGap;
                      return (
                        <div key={rIdx} style={{ 
                          display: 'flex', alignItems: 'center', 
                          marginBottom: compactSideBySide ? '4px' : '8px', 
                          flexWrap: 'wrap', gap: `${rowGap}px`, rowGap: '8px' 
                        }}>
                          {units.map((unit, cIdx) => (
                            <div key={cIdx} style={{ position: 'relative' }}>
                              <RenderGroupedNotes notesArr={unit} />
                              {separatorIndices.has(cIdx) && cIdx !== units.length - 1 && (
                                <div style={{
                                  position: 'absolute',
                                  right: `-${Math.floor(rowGap / 2)}px`,
                                  top: '50%',
                                  transform: 'translateY(-50%) translateX(50%)',
                                  width: '1px',
                                  height: '18px',
                                  backgroundColor: 'rgba(113, 113, 122, 0.4)'
                                }} />
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      ) : data?.creationMode === 'anchored' ? (
        <div className="anchored-notes-display" style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ color: '#9ca3af' }}>{anchorString}</span>
          {anchorString && noteString && <span style={{ color: '#6b7280', fontWeight: 'bold' }}>|</span>}
          <span style={{ color: '#4f46e5', fontWeight: 600 }}>{noteString}</span>
        </div>
      ) : (
        <div className="regular-notes-display">
          {noteRows.map((rowArr, rowIdx) => {
            if (isPreview && rowIdx >= MAX_PREVIEW_ROWS) return null;
            const units: string[][] = [];
            for (let i = 0; i < rowArr.length; i += speed) {
              units.push(rowArr.slice(i, i + speed));
            }
            const strokeRows: string[][] = [];
            const bolRows: string[][] = [];
            const pakhawajBolRows: string[][] = [];
            const mridangamBolRows: string[][] = [];
            const layakariRows: string[][] = [];
            const fingerRows: string[][] = [];

            if (ex.strokeNotes && ex.hasStroke) {
              const row = ex.strokeNotes.slice(rowIdx * beatsPerCycle * speed, (rowIdx + 1) * beatsPerCycle * speed);
              for (let i = 0; i < row.length; i += speed) strokeRows.push(row.slice(i, i + speed));
            }
            if (ex.bolNotes && ex.hasBol) {
              const row = ex.bolNotes.slice(rowIdx * beatsPerCycle * speed, (rowIdx + 1) * beatsPerCycle * speed);
              for (let i = 0; i < row.length; i += speed) bolRows.push(row.slice(i, i + speed));
            }
            if (ex.pakhawajBolNotes && ex.hasPakhawajBol) {
              const row = ex.pakhawajBolNotes.slice(rowIdx * beatsPerCycle * speed, (rowIdx + 1) * beatsPerCycle * speed);
              for (let i = 0; i < row.length; i += speed) pakhawajBolRows.push(row.slice(i, i + speed));
            }
            if (ex.mridangamBolNotes && ex.hasMridangamBol) {
              const row = ex.mridangamBolNotes.slice(rowIdx * beatsPerCycle * speed, (rowIdx + 1) * beatsPerCycle * speed);
              for (let i = 0; i < row.length; i += speed) mridangamBolRows.push(row.slice(i, i + speed));
            }
            if (ex.layakariNotes && ex.hasLayakari) {
              const row = ex.layakariNotes.slice(rowIdx * beatsPerCycle * speed, (rowIdx + 1) * beatsPerCycle * speed);
              for (let i = 0; i < row.length; i += speed) layakariRows.push(row.slice(i, i + speed));
            }
            if (ex.fingerNotes && ex.hasFinger) {
              const row = ex.fingerNotes.slice(rowIdx * beatsPerCycle * speed, (rowIdx + 1) * beatsPerCycle * speed);
              for (let i = 0; i < row.length; i += speed) fingerRows.push(row.slice(i, i + speed));
            }

            const hasAnyStroke = strokeRows.some(u => u.some(s => s && s.trim().length > 0));
            const hasAnyBol = !isBolAsPrimary && bolRows.some(u => u.some(b => b && b.trim().length > 0));
            const hasAnyPakhawajBol = !isBolAsPrimary && pakhawajBolRows.some(u => u.some(p => p && p.trim().length > 0));
            const hasAnyMridangamBol = !isBolAsPrimary && mridangamBolRows.some(u => u.some(m => m && m.trim().length > 0));
            const hasAnyLayakari = !isBolAsPrimary && layakariRows.some(u => u.some(l => l && l.trim().length > 0));
            const hasAnyFinger = fingerRows.some(u => u.some(f => f && f.trim().length > 0));

            return (
              <div key={rowIdx} style={{
                display: 'flex',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                marginBottom: '24px',
                marginTop: '4px',
                rowGap: '24px',
                columnGap: `${colGap}px`
              }}>
                {units.map((unit, cIdx) => {
                  const beatWidth = (baseWidth + internalGap) * speed - internalGap;
                  return (
                    <div key={cIdx} style={{
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      justifyContent: 'center',
                      flex: `0 0 ${beatWidth}px`,
                      flexWrap: 'nowrap',
                      gap: `${internalGap}px`
                    }}>
                      {unit.map((note, noteIdx) => (
                        <div key={noteIdx} style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          width: `${baseWidth}px`,
                          flexShrink: 0,
                          position: 'relative'
                        }}>
                          {cIdx === 0 && noteIdx === 0 && (
                            <div className="exercise-notes-labels-stack">
                              {hasAnyStroke && <div className="exercise-notes-label-mini">{t('newExercise.stroke')}</div>}
                              <div className="exercise-notes-label-mini">{isBolAsPrimary ? 'Bol' : t('newExercise.swar')}</div>
                              {hasAnyBol && <div className="exercise-notes-label-mini">Tabla</div>}
                              {hasAnyPakhawajBol && <div className="exercise-notes-label-mini">Pakhawaj</div>}
                              {hasAnyMridangamBol && <div className="exercise-notes-label-mini">Mridangam</div>}
                              {hasAnyLayakari && <div className="exercise-notes-label-mini">Layakari</div>}
                              {hasAnyFinger && <div className="exercise-notes-label-mini">{t('newExercise.finger')}</div>}
                            </div>
                          )}

                          {hasAnyStroke && (
                            <div style={{ fontSize: '10px', color: '#6b7280', marginBottom: '1px', height: '12px', whiteSpace: 'nowrap' }}>
                              {strokeRows[cIdx]?.[noteIdx] || '\u00A0'}
                            </div>
                          )}

                          <div style={{
                            fontWeight: 600,
                            fontSize: isMobile ? (hasWideEntries ? '14px' : '16px') : '17px',
                            lineHeight: '1.2',
                            minHeight: '24px',
                            color: '#1a1a1a',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center'
                          }}>
                            {note ? renderFormattedNote(note) : '\u00A0'}
                          </div>

                          {hasAnyBol && (
                            <div style={{ fontSize: '12px', color: '#4b5563', marginTop: '1px', height: '14px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {bolRows[cIdx]?.[noteIdx] || '\u00A0'}
                            </div>
                          )}
                          {hasAnyPakhawajBol && (
                            <div style={{ fontSize: '12px', color: '#047857', marginTop: '1px', height: '14px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {pakhawajBolRows[cIdx]?.[noteIdx] || '\u00A0'}
                            </div>
                          )}
                          {hasAnyMridangamBol && (
                            <div style={{ fontSize: '12px', color: '#7c3aed', marginTop: '1px', height: '14px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {mridangamBolRows[cIdx]?.[noteIdx] || '\u00A0'}
                            </div>
                          )}
                          {hasAnyLayakari && (
                            <div style={{ fontSize: '12px', color: '#0891b2', marginTop: '1px', height: '14px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {layakariRows[cIdx]?.[noteIdx] || '\u00A0'}
                            </div>
                          )}
                          {hasAnyFinger && (
                            <div style={{ fontSize: '11px', color: '#f97316', marginTop: '1px', height: '13px', whiteSpace: 'nowrap', fontWeight: 500 }}>
                              {fingerRows[cIdx]?.[noteIdx] || '\u00A0'}
                            </div>
                          )}
                        </div>
                      ))}
                      {separatorIndices.has(cIdx) && cIdx !== units.length - 1 && (
                        <div style={{
                          position: 'absolute',
                          right: `-${Math.floor(colGap / 2)}px`,
                          top: '50%',
                          transform: 'translateY(-50%) translateX(50%)',
                          width: '1px',
                          height: '24px',
                          backgroundColor: 'rgba(113, 113, 122, 0.4)'
                        }} />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ExerciseNotesDisplay;
