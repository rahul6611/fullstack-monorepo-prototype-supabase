import { useState, useEffect } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { GoChevronLeft } from "react-icons/go";
import { useNavigationConfig } from "../hooks/useNavigationConfig";
import { ROUTES } from "../utils/routes";
import { libraryData, type IndividualExercise } from "../utils/libraryData";
import { getIndividualExercise, type IndividualKhyalNotationExercise } from "../utils/khyalNotationExercises";
import { getNotationById } from "../utils/commonNotation";
import { getRaagData, type RaagData, getNotationByCompositionEntryId } from "../services/raagService";
import { getExerciseData, type ExerciseData } from "../services/exerciseService";
import NotationTable from "./NotationTable";
import ExerciseNotesDisplay from "./ExerciseNotesDisplay";
import SkeletonLoader from "./SkeletonLoader";
import { useUserPreferences } from "../hooks/useUserPreferences";
import "./ExerciseDetail.css";
import "./Library.css";
import RaagDetail from "./RaagDetail";
import RaagDetailEnhanced from "./RaagDetailEnhanced";
import SongDetail from "./SongDetail";
import ArticleDetail from "./ArticleDetail";

const ExerciseDetail = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationConfig = useNavigationConfig();
  const { id } = useParams<{ id: string }>();
  const { notationSystem } = useUserPreferences();
  const [cardType, setCardType] = useState<string>("");
  const [firebaseRaag, setFirebaseRaag] = useState<RaagData | null>(null);
  const [loadingFirebaseRaag, setLoadingFirebaseRaag] = useState(true);
  const [firebaseExercise, setFirebaseExercise] = useState<ExerciseData | null>(null);
  const [loadingFirebaseExercise, setLoadingFirebaseExercise] = useState(true);
  const inlineExerciseFromCollection = (location.state as any)?.exerciseData as ExerciseData | undefined;

  const newStructureExercise: IndividualKhyalNotationExercise | undefined = getIndividualExercise(id || '');

  const exercise: IndividualExercise | undefined =
    libraryData.individualExercises.find(
      (ex) => ex.individualExerciseId === id
    );

  const collection = libraryData.exerciseCollections.find((coll) =>
    coll.exerciseIds.includes(id || "")
  );

  useEffect(() => {
    const loadFirebaseContent = async () => {
      if (!id) {
        setLoadingFirebaseRaag(false);
        setLoadingFirebaseExercise(false);
        return;
      }

      setFirebaseExercise(null);
      setFirebaseRaag(null);

      if (inlineExerciseFromCollection && inlineExerciseFromCollection.id === id) {
        setLoadingFirebaseRaag(false);
        setLoadingFirebaseExercise(false);
        setFirebaseExercise(inlineExerciseFromCollection);
        return;
      }

      if (!newStructureExercise && !exercise) {
        try {
          const isSongRoute = location.pathname.startsWith('/song/');
          const isTaalRoute = location.pathname.startsWith('/taal/');
          const isLayaRoute = location.pathname.startsWith('/laya/');
          const isTihaiRoute = location.pathname.startsWith('/tihai/');
          const isCompositionRoute = location.pathname.startsWith('/composition/');
          const isRaagRoute = location.pathname.startsWith('/raag/') || isSongRoute || isTaalRoute || isLayaRoute || isTihaiRoute || isCompositionRoute;

          if (isRaagRoute) {
            setLoadingFirebaseRaag(true);
            const collectionName = isSongRoute ? 'songs' : isTaalRoute ? 'taals' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'compositions' : 'raags';
            let raagData = await getRaagData(id, collectionName);
            
            if (!raagData && id) {
              console.log('Raag data not found directly, checking if ID is a composition:', id);
              const compData = await getNotationByCompositionEntryId(id);
              if (compData) {
                console.log('Found composition data, redirecting to parent:', compData.musicItemId);
                let route: string = ROUTES.RAAG_DETAIL_NOTATION;
                if (compData.musicCollection === 'songs') route = ROUTES.SONG_DETAIL_NOTATION;
                
                navigate(route.replace(':id', compData.musicItemId), { 
                  replace: true, 
                  state: { ...location.state, compositionId: id } 
                });
                return;
              } else {
                console.warn('Composition data not found for ID:', id);
              }
            }

            setFirebaseRaag(raagData);
          } else {
            setLoadingFirebaseExercise(true);
            const exData = await getExerciseData(id);
            setFirebaseExercise(exData);
          }
        } catch (error) {
          console.error('Error fetching content from Firebase:', error);
          setFirebaseExercise(null);
          setFirebaseRaag(null);
        } finally {
          setLoadingFirebaseRaag(false);
          setLoadingFirebaseExercise(false);
        }
      } else {
        setLoadingFirebaseRaag(false);
        setLoadingFirebaseExercise(false);
      }
    };

    loadFirebaseContent();
  }, [id, newStructureExercise, exercise, location.pathname, inlineExerciseFromCollection]);
  useEffect(() => {
    if (collection) {
      if (collection.exerciseCollectionTypeOfMusicSubStyle.includes("Raag")) {
        setCardType("raag");
      } else if (
        collection.exerciseCollectionTypeOfMusicSubStyle.includes("Songs")
      ) {
        setCardType("song");
      } else if (collection.exerciseCollectionType === "Article") {
        setCardType("article");
      } else {
        setCardType("exercise");
      }
    } else {
      setCardType("unknown");
    }
  }, [collection]);
  useEffect(() => {
    console.log("Card Type:", cardType);
  }, [cardType]);


  if (loadingFirebaseRaag || loadingFirebaseExercise) {
    return <SkeletonLoader type="detail-page" />;
  }

  if (firebaseExercise) {
    const notation = firebaseExercise.notationId ? getNotationById(firebaseExercise.notationId) : null;

    return (
      <>
        <header className="library-header">
          <div className="header-left">
            <button
              onClick={() => {
                const collectionId = location.state?.collectionId as string | undefined;
                if (collectionId) {
                  navigate(ROUTES.EXERCISE_COLLECTION_DETAIL.replace(':collectionId', collectionId), {
                    state: { from: location.state?.from, category: location.state?.category },
                  });
                  return;
                }

                const category = location.state?.category || 'exercises';
                navigate(`${ROUTES.LIBRARY}/${category}`);
              }}
              className="back-button"
              type="button"
              aria-label="Go back"
            >
              <GoChevronLeft />
            </button>
            <h1 className="library-title">{firebaseExercise.title}</h1>
          </div>
        </header>

        <div className="exercise-detail-container">
          <div className="khyal-exercise-detail">
            <div className="exercise-info-section">
              <h2>{firebaseExercise.title}</h2>
              {firebaseExercise.description && firebaseExercise.description !== 'text' && (
                <p className="exercise-description-text">{firebaseExercise.description}</p>
              )}

              <div className="difficulty-levels-section" style={{ marginTop: '24px' }}>
                <h3 style={{ marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>
                  Difficulty Levels
                </h3>

                {firebaseExercise.difficultyLevels.basic && (
                  <div className="difficulty-level-group" style={{ marginBottom: '20px' }}>
                    <h4
                      style={{
                        marginBottom: '8px',
                        fontSize: '14px',
                        fontWeight: 600,
                        color: '#2e7d32',
                        textTransform: 'uppercase',
                      }}
                    >
                      Basic
                    </h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {firebaseExercise.difficultyLevels.basic.map((level, idx) => (
                        <span
                          key={idx}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '16px',
                            fontSize: '13px',
                            backgroundColor: '#e8f5e9',
                            color: '#2e7d32',
                            fontWeight: 500,
                          }}
                        >
                          {level}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {firebaseExercise.difficultyLevels.intermediate && (
                  <div className="difficulty-level-group" style={{ marginBottom: '20px' }}>
                    <h4
                      style={{
                        marginBottom: '8px',
                        fontSize: '14px',
                        fontWeight: 600,
                        color: '#e65100',
                        textTransform: 'uppercase',
                      }}
                    >
                      Intermediate
                    </h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {firebaseExercise.difficultyLevels.intermediate.map((level, idx) => (
                        <span
                          key={idx}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '16px',
                            fontSize: '13px',
                            backgroundColor: '#fff3e0',
                            color: '#e65100',
                            fontWeight: 500,
                          }}
                        >
                          {level}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {firebaseExercise.difficultyLevels.advanced && (
                  <div className="difficulty-level-group" style={{ marginBottom: '20px' }}>
                    <h4
                      style={{
                        marginBottom: '8px',
                        fontSize: '14px',
                        fontWeight: 600,
                        color: '#c62828',
                        textTransform: 'uppercase',
                      }}
                    >
                      Advanced
                    </h4>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {firebaseExercise.difficultyLevels.advanced.map((level, idx) => (
                        <span
                          key={idx}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '16px',
                            fontSize: '13px',
                            backgroundColor: '#ffebee',
                            color: '#c62828',
                            fontWeight: 500,
                          }}
                        >
                          {level}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {notation && notation.notation && Object.keys(notation.notation).length > 0 ? (
                <div className="notation-section" style={{ marginTop: '32px' }}>
                  <h3 style={{ marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>
                    Notation
                  </h3>
                  <NotationTable
                    notation={notation}
                    showBeat={true}
                    showLyric={true}
                    showSwar={true}
                    showTabla={true}
                    instrumentType="vocal"
                    notationSystem={notationSystem}
                    taalName={firebaseRaag?.name || firebaseExercise?.title || ''}
                  />
                </div>
              ) : firebaseExercise && (firebaseExercise.notes || firebaseExercise.bolNotes || firebaseExercise.mridangamBolNotes || firebaseExercise.layakariNotes) ? (
                <div className="notation-section" style={{ marginTop: '32px' }}>
                  <h3 style={{ marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>
                    Notation
                  </h3>
                  <ExerciseNotesDisplay 
                    ex={firebaseExercise} 
                    data={firebaseExercise} 
                    isPreview={false}
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </>
    );
  }

  if (firebaseRaag) {
    const isSongRoute = location.pathname.startsWith('/song/');
    const isTaalRoute = location.pathname.startsWith('/taal/');
    const isLayaRoute = location.pathname.startsWith('/laya/');
    const isTihaiRoute = location.pathname.startsWith('/tihai/');
    const isCompositionRoute = location.pathname.startsWith('/composition/');
    const detCollectionName = isSongRoute ? 'songs' : isTaalRoute ? 'taals' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'compositions' : 'raags';
    
    return (
      <div className="raag-component">
        <RaagDetailEnhanced collectionName={detCollectionName} />
      </div>
    );
  }

  if (!exercise && !newStructureExercise) {
    return (
      <div className="page-container">
        <header className="library-header">
          <div className="header-left">
            <h1 className="library-title">Exercise Not Found</h1>
          </div>
        </header>
        <div className="page-container">
          <p>The requested exercise could not be found.</p>
          <button
            onClick={() => navigate(ROUTES.LIBRARY)}
            className="back-button"
            type="button"
            aria-label="Back to library"
          >
            <GoChevronLeft />
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <main className="main-content">
        {!newStructureExercise?.isRaag && (
          <header className="library-header">
            <div className="header-left">
              <button
                onClick={() => {
                  if (collection) {
                    navigate(
                      `${ROUTES.EXERCISE_COLLECTION_DETAIL.replace(
                        ':collectionId',
                        collection.exerciseCollectionId,
                      )}`,
                      {
                        state: { from: location.state?.from, category: location.state?.category },
                      },
                    );
                  } else {
                    const category = location.state?.category || 'exercises';
                    navigate(`${ROUTES.LIBRARY}/${category}`);
                  }
                }}
                className="back-button"
                type="button"
                aria-label="Go back"
              >
                <GoChevronLeft />
              </button>
              <h1 className="library-title">
                {newStructureExercise?.title || exercise?.individualExerciseLabel || 'Exercise'}
              </h1>
            </div>
          </header>
        )}

        <div className="exercise-detail-container">
          {newStructureExercise ? (
            newStructureExercise.isRaag ? (
              <div className="raag-component">
                {(() => {
                  const isSongRoute = location.pathname.startsWith('/song/');
                  const isTaalRoute = location.pathname.startsWith('/taal/');
                  const isLayaRoute = location.pathname.startsWith('/laya/');
                  const isTihaiRoute = location.pathname.startsWith('/tihai/');
                  const isCompositionRoute = location.pathname.startsWith('/composition/');
                  const detCollectionName = isSongRoute ? 'songs' : isTaalRoute ? 'taals' : isLayaRoute ? 'laya' : isTihaiRoute ? 'tihai' : isCompositionRoute ? 'compositions' : 'raags';
                  return <RaagDetailEnhanced collectionName={detCollectionName} />;
                })()}
              </div>
            ) : (
              <div className="khyal-exercise-detail">
                <div className="exercise-info-section">
                  <h2>{newStructureExercise.title}</h2>
                  {newStructureExercise.description && newStructureExercise.description !== 'text' && (
                    <p className="exercise-description-text">{newStructureExercise.description}</p>
                  )}

                  <div className="difficulty-levels-section" style={{ marginTop: '24px' }}>
                    <h3 style={{ marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>Difficulty Levels</h3>

                    {newStructureExercise.difficultyLevels.basic && (
                      <div className="difficulty-level-group" style={{ marginBottom: '20px' }}>
                        <h4 style={{
                          marginBottom: '8px',
                          fontSize: '14px',
                          fontWeight: 600,
                          color: '#2e7d32',
                          textTransform: 'uppercase'
                        }}>
                          Basic
                        </h4>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {newStructureExercise.difficultyLevels.basic.map((level, idx) => (
                            <span
                              key={idx}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '16px',
                                fontSize: '13px',
                                backgroundColor: '#e8f5e9',
                                color: '#2e7d32',
                                fontWeight: 500
                              }}
                            >
                              {level}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {newStructureExercise.difficultyLevels.intermediate && (
                      <div className="difficulty-level-group" style={{ marginBottom: '20px' }}>
                        <h4 style={{
                          marginBottom: '8px',
                          fontSize: '14px',
                          fontWeight: 600,
                          color: '#e65100',
                          textTransform: 'uppercase'
                        }}>
                          Intermediate
                        </h4>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {newStructureExercise.difficultyLevels.intermediate.map((level, idx) => (
                            <span
                              key={idx}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '16px',
                                fontSize: '13px',
                                backgroundColor: '#fff3e0',
                                color: '#e65100',
                                fontWeight: 500
                              }}
                            >
                              {level}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {newStructureExercise.difficultyLevels.advanced && (
                      <div className="difficulty-level-group" style={{ marginBottom: '20px' }}>
                        <h4 style={{
                          marginBottom: '8px',
                          fontSize: '14px',
                          fontWeight: 600,
                          color: '#c62828',
                          textTransform: 'uppercase'
                        }}>
                          Advanced
                        </h4>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          {newStructureExercise.difficultyLevels.advanced.map((level, idx) => (
                            <span
                              key={idx}
                              style={{
                                padding: '6px 12px',
                                borderRadius: '16px',
                                fontSize: '13px',
                                backgroundColor: '#ffebee',
                                color: '#c62828',
                                fontWeight: 500
                              }}
                            >
                              {level}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {(() => {
                    const notation = newStructureExercise.notationId
                      ? getNotationById(newStructureExercise.notationId)
                      : null;

                    return notation &&
                      notation.notation &&
                      Object.keys(notation.notation).length > 0 ? (
                      <div className="notation-section" style={{ marginTop: '32px' }}>
                        <h3 style={{ marginBottom: '16px', fontSize: '18px', fontWeight: 600 }}>
                          {newStructureExercise.isRaag ? 'Raag Notation' : 'Notation'}
                        </h3>
                        {newStructureExercise.isRaag && (
                          <p style={{ marginBottom: '16px', fontSize: '14px', color: '#666' }}>
                            Complete notation for Raag Yaman aalap with beat, lyric, swar, and tabla accompaniment.
                          </p>
                        )}
                        <NotationTable
                          notation={notation}
                          showBeat={true}
                          showLyric={true}
                          showSwar={true}
                          showTabla={true}
                          instrumentType="vocal"
                          notationSystem={notationSystem}
                          taalName={newStructureExercise?.title || ''}
                        />
                      </div>
                    ) : null;
                  })()}
                </div>
              </div>
            )
          ) : (
            <>
              {cardType === "raag" ? (
                <div className="raag-component">
                  <RaagDetail raagData={exercise?.raagData} />
                </div>
              ) : null}
              {cardType === "song" && (
                <div className="song-component">
                  <SongDetail songData={exercise?.songData} />
                </div>
              )}
              {cardType === "article" && (
                <div className="article-component">
                  <ArticleDetail articleData={exercise?.articleData} />
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
};

export default ExerciseDetail;
