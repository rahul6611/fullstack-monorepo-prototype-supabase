import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getCustomBolButtons, setCustomBolButtons, type CustomBolButton, type BolInstrument } from '../services/bolCustomButtonsService';
import { TABLA_BOL_GROUPS, PAKHAVAJ_BOL_GROUPS, MRIDANGAM_BOL_GROUPS } from '../utils/bolConstants';
import BolManageModal from '../components/BolManageModal';
import { useUserPreferences } from '../hooks/useUserPreferences';
import './BolsManager.css';

const BolsManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { musicSubStyleTypes, accountType, preferences, loading: prefsLoading } = useUserPreferences();
  const [selectedInstrument, setSelectedInstrument] = useState<BolInstrument>('tabla');
  
  const taughtInstruments = useMemo(() => {
    const isAdmin = accountType === 'SuperAdmin';
    const styles = musicSubStyleTypes?.map(s => s.toLowerCase()) || [];
    
    const isCarnatic = styles.some(s => s.includes('carnatic') || ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil', 'sarasvati veena', 'saraswati veena'].includes(s));
    const isHindustani = !isCarnatic;
    const isPercussion = styles.some(s => ['tabla', 'pakhawaj', 'pakhavaj', 'mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s));
    const isDhrupad = styles.includes('dhrupad');
    const isRudraVeena = styles.includes('rudra veena');

    const defaultTabla = styles.includes('tabla') || (isHindustani && !isPercussion && !isDhrupad && !isRudraVeena);
    const defaultPakhawaj = styles.includes('pakhawaj') || styles.includes('pakhavaj') || (isHindustani && !isPercussion && (isDhrupad || isRudraVeena));
    const defaultMridangam = styles.some(s => ['mridangam', 'kanjira', 'konnakol', 'ghatam', 'thavil'].includes(s)) || (isCarnatic && !isPercussion);

    const showTabla = isAdmin || (preferences?.showTablaTab !== undefined ? !!preferences.showTablaTab : defaultTabla);
    const showPakhawaj = isAdmin || (preferences?.showPakhawajTab !== undefined ? !!preferences.showPakhawajTab : defaultPakhawaj);
    const showMridangam = isAdmin || (preferences?.showMridangamTab !== undefined ? !!preferences.showMridangamTab : defaultMridangam);

    const insts: BolInstrument[] = [];
    if (showTabla) insts.push('tabla');
    if (showPakhawaj) insts.push('pakhawaj');
    if (showMridangam) insts.push('mridangam');
    
    return insts;
  }, [musicSubStyleTypes, accountType, preferences]);

  const [customButtons, setCustomButtons] = useState<Record<BolInstrument, CustomBolButton[]>>({
    tabla: [],
    pakhawaj: [],
    mridangam: [],
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<'en' | 'hi'>('en');

  useEffect(() => {
    if (!currentUser?.uid) return;

    const loadAll = async () => {
      setLoading(true);
      try {
        const [t, p, m] = await Promise.all([
          getCustomBolButtons(currentUser.uid, 'tabla'),
          getCustomBolButtons(currentUser.uid, 'pakhawaj'),
          getCustomBolButtons(currentUser.uid, 'mridangam'),
        ]);
        setCustomButtons({
          tabla: t,
          pakhawaj: p,
          mridangam: m,
        });
      } catch (err) {
        console.error('Error loading custom bols:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAll();
  }, [currentUser?.uid]);

  useEffect(() => {
    if (!prefsLoading && taughtInstruments.length > 0 && !taughtInstruments.includes(selectedInstrument)) {
      setSelectedInstrument(taughtInstruments[0]);
    }
  }, [prefsLoading, taughtInstruments, selectedInstrument]);

  const handleSaveCustom = async (instrument: BolInstrument, custom: CustomBolButton[]) => {
    if (!currentUser?.uid) return;
    try {
      await setCustomBolButtons(currentUser.uid, instrument, custom);
      setCustomButtons(prev => ({ ...prev, [instrument]: custom }));
    } catch (err) {
      console.error('Error saving custom bols:', err);
      alert('Failed to save changes');
    }
  };

  const getGroups = (instrument: BolInstrument) => {
    switch (instrument) {
      case 'pakhawaj': return PAKHAVAJ_BOL_GROUPS;
      case 'mridangam': return MRIDANGAM_BOL_GROUPS;
      case 'tabla': 
      default:
        return TABLA_BOL_GROUPS;
    }
  };

  return (
    <div className="bols-manager-page">
      <div className="bols-manager-container">
        <header className="page-header">
          <h1>Percussion Bol Manager</h1>
          {/* <p className="subtitle">Configure default visibility and custom bols for each instrument</p> */}
        </header>

        <div className="bols-manager-top-header">
          <div className="instrument-selector" style={{ marginBottom: 0 }}>
            {taughtInstruments.map((inst) => (
              <button 
                key={inst}
                className={`instrument-tab ${selectedInstrument === inst ? 'active' : ''}`}
                onClick={() => setSelectedInstrument(inst)}
              >
                {inst.charAt(0).toUpperCase() + inst.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="manager-content">
          {taughtInstruments.length > 0 ? (
            <div className="manager-card">
              <div className="card-header">
                <div className="card-header-title-row">
                  <h2>{selectedInstrument.charAt(0).toUpperCase() + selectedInstrument.slice(1)} Management</h2>
                  {!prefsLoading && taughtInstruments.length > 0 && (
                    <div className="bol-language-toggle">
                      <button
                        type="button"
                        onClick={() => setLanguage('en')}
                        className={language === 'en' ? 'active' : ''}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        onClick={() => setLanguage('hi')}
                        className={language === 'hi' ? 'active' : ''}
                      >
                        HI
                      </button>
                    </div>
                  )}
                </div>
                <button 
                  className="btn-manage"
                  onClick={() => setIsModalOpen(true)}
                >
                  Open Full Manager
                </button>
              </div>
              
              <div className="card-body">
                {loading ? (
                  <div className="loading-state">Loading bol configurations...</div>
                ) : (
                  <div className="stats-view">
                    <div className="stat-item">
                      <span className="stat-label">Default Groups:</span>
                      <span className="stat-value">{getGroups(selectedInstrument).length}</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-label">Custom Bols:</span>
                      <span className="stat-value">{customButtons[selectedInstrument].length}</span>
                    </div>
                    <p className="hint-text">Click "Open Full Manager" to edit visibility, add new bols, or define phrases.</p>
                  </div>
                )}
              </div>
            </div>
          ) : !prefsLoading && (
            <div className="no-instruments-message">
              <p>No percussion instruments (Tabla, Pakhawaj, Mridangam) found in your taught skills.</p>
              <p className="hint">Please update your taught skills in your Profile to manage percussive bols.</p>
            </div>
          )}
        </div>
      </div>

      <BolManageModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        instrument={selectedInstrument}
        groups={getGroups(selectedInstrument)}
        customButtons={customButtons[selectedInstrument]}
        onSaveCustom={(custom) => handleSaveCustom(selectedInstrument, custom)}
        language={language}
      />
    </div>
  );
};

export default BolsManager;
