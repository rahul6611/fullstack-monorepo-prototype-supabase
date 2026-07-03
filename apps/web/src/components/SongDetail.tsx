import React from "react";
import "./SongDetail.css";
import { FiTrash2, FiPlay } from "react-icons/fi";

// const songData = {
//   name: "Thumri - Babul Mora Nahin Jaana Detailed Notation",
//   tags: ["Advanced", "6 min."],
//   description:
//     "Yaman emerged from the parent musical scale of Kalyan. Considered to be one of the most fundamental and basic ragas in Hindustani tradition, it is thus often one of the first ragas taught to students.",
//   bandish: {
//     sections: [
//       {
//         bol: ["dha", "dhin", "dhin", "dha", "dha", "dhin", "dhin", "dha", "dha"],
//         lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
//         notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"]
//       },
//       {
//         bol: ["", "", "", "", "", "", "", "", ""],
//         lyric: ["re", "~", "su", "mi", "ra", "na", "vaa", "~|", ""],
//         notation: ["m", "~", "D", "P", "m", "R", "S", "~|", ""]
//       },
//       {
//         bol: ["", "", "", "", "", "", "", "", ""],
//         lyric: ["", "", "", "", "", "", "", "", ""],
//         notation: ["", "", "", "", "", "", "", "", ""]
//       },
//       {
//         bol: ["", "", "", "", "", "", "", "", ""],
//         lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
//         notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"]
//       },
//       {
//         bol: ["", "", "", "", "", "", "", "", ""],
//         lyric: ["mi", "i", "ta", "pi", "ya", "ra", "vaa", "~|", "sa"],
//         notation: ["D", "n", "D", "P", "M", "P", "m", "~|", "m"]
//       }
//     ]
//   }
// };

function SongDetail({ songData }) {
  const { name, tags, description, bandish } = songData;
  if (!songData) return <div className="song-detail">No song data available</div>;
  return (
    <div className="song-detail">
      <div className="song-content">
        <h1 className="song-title">{name}</h1>

        {tags?.length > 0 && (
          <div className="song-tags">
            {tags.map((tag, i) => (
              <span key={i} className="tag">
                {tag}
              </span>
            ))}
          </div>
        )}

        {description && <p className="song-desc">{description}</p>}

        {/* Bandish/Notation Table */}
        {bandish?.sections?.length > 0 && (
          <section className="song-section">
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
                              {val}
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
      </div>
    </div>
  );
}

export default SongDetail;
