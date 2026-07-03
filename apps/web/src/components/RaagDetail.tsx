import React from "react";
import "./RaagDetail.css";
import { FiTrash2, FiPlay } from "react-icons/fi";

const capitalizeFirstLetter = (s: string) => {
  if (!s) return s;
  if (typeof s !== 'string') return s;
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

type RaagDetailInfo = Record<string, unknown>;
type RaagAalap = Record<string, unknown>;

interface RaagDetailProps {
  raagData?: {
    name?: string;
    tags?: string[];
    description?: string;
    info?: RaagDetailInfo;
    aalap?: RaagAalap;
    uploads?: Array<{ name?: string; duration?: string }>;
    bandish?: any;
    vistaar?: any;
  } | null;
}

const RaagDetail: React.FC<RaagDetailProps> = ({ raagData }) => {
  if (!raagData) return <div className="raag-detail">No Raag selected</div>;

  const {
    name,
    tags = [],
    description,
    info = {},
    aalap = {},
    uploads = [],
    bandish = {},
    vistaar = {},
  } = raagData;

  const renderInfoValue = (value: unknown): React.ReactNode => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string" || typeof value === "number") return value;
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (React.isValidElement(value)) return value;
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  };

  return (
    <div className="raag-detail">
      {/* Main Content */}
      <main className="raag-content">
        <h1 className="raag-title">{name || "Raag"}</h1>

        {tags?.length > 0 && (
          <div className="raag-tags">
            {tags.map((t, i) => (
              <span key={i} className="tag">
                {t}
              </span>
            ))}
          </div>
        )}

        {description && <p className="raag-desc">{description}</p>}

        {/* Info Table */}
        {info && Object.keys(info).length > 0 && (
          <section className="raag-info-section">
            <table className="raag-info-table">
              <tbody>
                {Object.entries(info).map(([label, value]) => (
                  <tr key={label}>
                    <th>{label}</th>
                    <td>{renderInfoValue(value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Aalap */}
        {/* Aalap Section */}
        {aalap && Object.keys(aalap).length > 0 && (
          <section className="raag-section">
            <h2 className="section-title">Aalap</h2>

            <div className="raag-aalap-section">
              <table className="raag-aalap-table">
                <tbody>
                  {Object.entries(aalap).map(([label, phrases]) => (
                    <tr key={label}>
                      <th>{label}</th>
                      <td>
                        {Array.isArray(phrases) ? (
                          (phrases as unknown[]).map((p, i) => (
                            <div key={i} className="aalap-line">
                              {renderInfoValue(p)}
                            </div>
                          ))
                        ) : (
                          <div className="aalap-line">{renderInfoValue(phrases)}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Upload Section */}
        {uploads?.length > 0 && (
          <section className="upload-section">
            <div className="upload-header">
              <h3 className="upload-title">Your uploads</h3>
              <div className="upload-file-info">
                <span className="upload-filename">{uploads[0].name}</span>
                <button
                  className="delete-icon-btn"
                  onClick={() => console.log("delete", uploads[0].name)}
                  aria-label="Delete recording"
                >
                  <FiTrash2 size={20} />
                </button>
              </div>
            </div>

            <div className="audio-player-container">
              <button className="audio-play-btn" aria-label="Play audio">
                <FiPlay size={24} />
              </button>
              <div className="audio-waveform">
                {/* Waveform visualization */}
                <svg
                  className="waveform-svg"
                  viewBox="0 0 100 40"
                  preserveAspectRatio="none"
                >
                  {[...Array(50)].map((_, i) => {
                    const height = Math.random() * 30 + 5;
                    return (
                      <rect
                        key={i}
                        x={i * 2}
                        y={(40 - height) / 2}
                        width="1.5"
                        height={height}
                        fill="#d0d0d0"
                        rx="0.5"
                      />
                    );
                  })}
                </svg>
              </div>
              <span className="audio-duration">{uploads[0].duration}</span>
            </div>
          </section>
        )}

        {/* Bandish */}
        {bandish?.sections?.length > 0 && (
          <section className="raag-section">
            <h2 className="section-title">Bandish</h2>
            <div className="notation-grid-container">
              <table className="notation-grid-table">
                <thead>
                  <tr>
                    <th className="beat-label">Beat No.</th>
                    {bandish.sections[0].bol.map((_, i) => (
                      <th
                        key={i}
                        className={
                          Math.floor(i / 4) % 2 === 0 ? "white-col" : "gray-col"
                        }
                      >
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bandish.sections.map((section, sectionIndex) => (
                    <React.Fragment key={sectionIndex}>
                      {/* Bol Row */}
                      {section.bol.some((val) => val !== "") && (
                        <tr>
                          <td className="row-label">Bol</td>
                          {section.bol.map((val, i) => (
                            <td
                              key={i}
                              className={
                                Math.floor(i / 4) % 2 === 0
                                  ? "white-col"
                                  : "gray-col"
                              }
                            >
                              {capitalizeFirstLetter(val as string)}
                            </td>
                          ))}
                        </tr>
                      )}

                      {/* Lyric Row */}
                      <tr>
                        <td className="row-label">Lyric</td>
                        {section.lyric.map((val, i) => (
                          <td
                            key={i}
                            className={
                              Math.floor(i / 4) % 2 === 0
                                ? "white-col"
                                : "gray-col"
                            }
                          >
                            {val}
                          </td>
                        ))}
                      </tr>

                      {/* Notation Row */}
                      <tr>
                        <td className="row-label">Notation</td>
                        {section.notation.map((val, i) => (
                          <td
                            key={i}
                            className={
                              Math.floor(i / 4) % 2 === 0
                                ? "white-col"
                                : "gray-col"
                            }
                          >
                            {val}
                          </td>
                        ))}
                      </tr>

                      {/* Empty spacer row between sections (except last) */}
                      {sectionIndex < bandish.sections.length - 1 && (
                        <tr className="spacer-row">
                          <td colSpan={section.bol.length + 1}></td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Vistaar */}
        {vistaar?.sections?.length > 0 && (
          <section className="raag-section">
            <h2 className="section-title">Vistaar</h2>
            <div className="notation-grid-container">
              <table className="notation-grid-table">
                <thead>
                  <tr>
                    <th className="beat-label">Beat No.</th>
                    {vistaar.sections[0].bol.map((_, i) => (
                      <th
                        key={i}
                        className={
                          Math.floor(i / 4) % 2 === 0 ? "white-col" : "gray-col"
                        }
                      >
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {vistaar.sections.map((section, sectionIndex) => (
                    <React.Fragment key={sectionIndex}>
                      {/* Bol Row */}
                      {section.bol.some((val) => val !== "") && (
                        <tr>
                          <td className="row-label">Bol</td>
                          {section.bol.map((val, i) => (
                            <td
                              key={i}
                              className={
                                Math.floor(i / 4) % 2 === 0
                                  ? "white-col"
                                  : "gray-col"
                              }
                            >
                              {capitalizeFirstLetter(val as string)}
                            </td>
                          ))}
                        </tr>
                      )}

                      {/* Lyric Row */}
                      <tr>
                        <td className="row-label">Lyric</td>
                        {section.lyric.map((val, i) => (
                          <td
                            key={i}
                            className={
                              Math.floor(i / 4) % 2 === 0
                                ? "white-col"
                                : "gray-col"
                            }
                          >
                            {val}
                          </td>
                        ))}
                      </tr>

                      {/* Notation Row */}
                      <tr>
                        <td className="row-label">Notation</td>
                        {section.notation.map((val, i) => (
                          <td
                            key={i}
                            className={
                              Math.floor(i / 4) % 2 === 0
                                ? "white-col"
                                : "gray-col"
                            }
                          >
                            {val}
                          </td>
                        ))}
                      </tr>

                      {/* Empty spacer row between sections (except last) */}
                      {sectionIndex < vistaar.sections.length - 1 && (
                        <tr className="spacer-row">
                          <td colSpan={section.bol.length + 1}></td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default RaagDetail;
