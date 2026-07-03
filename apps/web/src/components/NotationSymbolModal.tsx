import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import './NotationSymbolModal.css';

interface SymbolRow {
    name: string;
    nameKey?: string;
    description?: string;
    descKey?: string;
    input: string;
    style: React.ReactNode;
}

interface SymbolCategory {
    categoryName: string;
    categoryKey?: string;
    rows: SymbolRow[];
}

interface NotationSymbolModalProps {
    isOpen: boolean;
    onClose: () => void;
    isSitar?: boolean;
}

const NotationSymbolModal: React.FC<NotationSymbolModalProps> = ({ isOpen, onClose, isSitar }) => {
    const { t } = useTranslation();
    if (!isOpen || typeof document === 'undefined') return null;

    const stylesRows: SymbolRow[] = [
        {
            name: 'Meend',
            description: 'A smooth glide from one note to another',
            input: '/md S R G /',
            style: (
                <span className="style-preview-note style-preview-meend">S R G</span>
            )
        },
        {
            name: 'Kan',
            description: 'A grace note before the main note. Use /kn with grace swars then the main swar (e.g. /kn S R G /).',
            input: '/kn S R G /',
            style: (
                <span className="style-preview-note style-preview-kan">
                    <sup>SR</sup>G
                </span>
            )
        }
    ];

    if (isSitar) {
        stylesRows.push(
            {
                name: 'Murki',
                description: 'A fast, delicate trill around a note',
                input: '/mu S R G /',
                style: (
                    <span className="style-preview-note style-preview-murki">S R G</span>
                )
            },
            {
                name: 'Ghasit',
                description: 'A slide on the strings on sitar/sarod',
                input: '/gh S R /',
                style: (
                    <span className="style-preview-note style-preview-ghasit">S R</span>
                )
            },
            {
                name: 'Bracket',
                description: 'Special notation for Sitar/Rudra Veena',
                input: '{ S }',
                style: (
                    <span className="style-preview-note style-preview-curly-bracket">{'{ S }'}</span>
                )
            }
        );
    }

    const categories: SymbolCategory[] = [
        {
            categoryName: 'Swar',
            categoryKey: 'swar',
            rows: [
                { name: 'Shuddha Swar', nameKey: 'shuddhaSwar', descKey: 'shuddhaSwarDesc', input: 'S, R, G, M, P, D, N', style: <span className="style-preview-note">S R G M P D N</span> },
                { name: 'Komal Swar', nameKey: 'komalSwar', descKey: 'komalSwarDesc', input: 'r, g, d, n', style: (<span className="style-preview-note"><span className="komal-note">R</span> <span className="komal-note">G</span> <span className="komal-note">D</span> <span className="komal-note">N</span></span>) },
                { name: 'Teevra Swar', nameKey: 'teevraSwar', descKey: 'teevraSwarDesc', input: "M'", style: (<span className="style-preview-note"><span className="teevra-note">M</span></span>) }
            ]
        },
        {
            categoryName: 'Octave',
            categoryKey: 'octave',
            rows: [
                { name: 'Lower Octave', nameKey: 'lowerOctave', descKey: 'lowerOctaveDesc', input: '.S, .r, .R etc', style: (<span className="style-preview-note"><span className="octave-lower">S</span> <span className="octave-lower">R</span></span>) },
                { name: 'Upper Octave', nameKey: 'upperOctave', descKey: 'upperOctaveDesc', input: 'S., r., R. etc', style: (<span className="style-preview-note"><span className="octave-higher">S</span> <span className="octave-higher">R</span></span>) }
            ]
        },
        {
            categoryName: 'Duration & Grouping',
            categoryKey: 'durationGrouping',
            rows: [
                { name: 'Multiple beats', nameKey: 'multipleBeats', descKey: 'multipleBeatsDesc', input: '/2 S R G /', style: (<div className="mini-table-preview"><div className="mini-table-header"><div className="mini-beat-no">1</div><div className="mini-beat-no">2</div></div><div className="mini-table-cell">S R G</div></div>) },
                { name: 'Phrase', nameKey: 'phrase', input: '( S R G )', style: (<span className="style-preview-note style-preview-phrase"><span className="style-preview-phrase-inner">S R G</span></span>) }
            ]
        },
        {
            categoryName: 'Styles',
            categoryKey: 'styles',
            rows: stylesRows
        }
    ];

    return createPortal(
        <div className="symbol-modal-overlay" onClick={onClose}>
            <div className="symbol-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="symbol-modal-header">
                    <h2>{t('notationRef.title')}</h2>
                    <button
                        type="button"
                        className="symbol-modal-close"
                        onClick={onClose}
                        aria-label={t('exerciseModal.closeModal')}
                    >
                        &times;
                    </button>
                </div>
                <div className="symbol-modal-body">
                    <div className="symbol-table-responsive">
                        <table className="symbol-table">
                            <thead>
                                <tr>
                                    <th>{t('notationRef.name')}</th>
                                    <th>{t('notationRef.input')}</th>
                                    <th>{t('notationRef.notationStyle')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {categories.map((cat, catIdx) => (
                                    <React.Fragment key={catIdx}>
                                        <tr className="symbol-category-header">
                                            <td colSpan={3}>{cat.categoryKey ? t(`notationRef.${cat.categoryKey}`) : cat.categoryName}</td>
                                        </tr>
                                        {cat.rows.map((row, rowIdx) => (
                                            <tr key={`${catIdx}-${rowIdx}`}>
                                                <td className="symbol-name-cell">
                                                    <div className="symbol-name-container">
                                                        <span className="symbol-name-title">{row.nameKey ? t(`notationRef.${row.nameKey}`) : row.name}</span>
                                                        {(row.descKey || row.description) && (
                                                            <span className="symbol-name-desc">{row.descKey ? t(`notationRef.${row.descKey}`) : row.description}</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="symbol-input-cell"><code>{row.input}</code></td>
                                                <td className="symbol-style-cell">
                                                    <div className="style-preview-wrapper">
                                                        {row.style}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default NotationSymbolModal;

