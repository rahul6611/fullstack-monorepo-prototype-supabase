import { useEffect, useState } from 'react';
import { contentManagementConfig } from '../utils/contentManagementConfig';
import './ManageContent.css';

export interface MusicStylesSelection {
  musicStyles: string[];
  categoryTypes: Record<string, string[]>;
  contentType: string;
}

interface MusicStylesSelectorProps {
  onSave?: (selection: MusicStylesSelection) => void;
  hideContentTypeSection?: boolean;
  hideSaveButton?: boolean;
  onChangeSelection?: (selection: MusicStylesSelection) => void;
}

const MusicStylesSelector = ({
  onSave,
  hideContentTypeSection = false,
  hideSaveButton = false,
  onChangeSelection,
}: MusicStylesSelectorProps) => {
  
  const [selectedMusicStyles, setSelectedMusicStyles] = useState<string[]>([]);

  const [selectedCategoryType, setSelectedCategoryType] = useState<Record<string, string[]>>({});

  const [selectedSubCategories, setSelectedSubCategories] = useState<Record<string, string[]>>({});

  const [selectedContentType, setSelectedContentType] = useState<string>('');

  const handleMusicStyleChange = (styleId: string, checked: boolean) => {
    if (checked) {
      setSelectedMusicStyles((prev) => (prev.includes(styleId) ? prev : [...prev, styleId]));
      return;
    }

    // When unchecking, remove style and any related category types & subcategories
    setSelectedMusicStyles((prev) => prev.filter((id) => id !== styleId));

    setSelectedCategoryType((prev) => {
      if (!prev[styleId]) return prev;
      const next = { ...prev };
      delete next[styleId];
      return next;
    });

    setSelectedSubCategories((prev) => {
      const next: Record<string, string[]> = {};
      Object.entries(prev).forEach(([key, value]) => {
        if (!key.startsWith(`${styleId}-`)) {
          next[key] = value;
        }
      });
      return next;
    });
  };

  const handleCategoryTypeChange = (
    styleId: string,
    categoryTypeId: string,
    checked: boolean,
  ) => {
    setSelectedCategoryType((prev) => {
      const current = prev[styleId] || [];

      if (checked) {
        if (current.includes(categoryTypeId)) return prev;
        return {
          ...prev,
          [styleId]: [...current, categoryTypeId],
        };
      }

      // When unchecking, remove category type and its subcategories
      const updated = current.filter((id) => id !== categoryTypeId);
      const next: Record<string, string[]> = { ...prev };

      if (updated.length > 0) {
        next[styleId] = updated;
      } else {
        delete next[styleId];
      }

      setSelectedSubCategories((prevSub) => {
        const key = `${styleId}-${categoryTypeId}`;
        if (!prevSub[key]) return prevSub;
        const subNext = { ...prevSub };
        delete subNext[key];
        return subNext;
      });

      return next;
    });
  };

  const handleSubCategoryChange = (
    styleId: string,
    categoryTypeId: string,
    subCategoryId: string,
    checked: boolean,
  ) => {
    const key = `${styleId}-${categoryTypeId}`;
    const current = selectedSubCategories[key] || [];

    if (checked) {
      setSelectedSubCategories({
        ...selectedSubCategories,
        [key]: [...current, subCategoryId],
      });
    } else {
      setSelectedSubCategories({
        ...selectedSubCategories,
        [key]: current.filter((id) => id !== subCategoryId),
      });
    }
  };

  const getSelectedStyle = (styleId: string) =>
    contentManagementConfig.musicStyles.find((s) => s.id === styleId);

  const isCategoryTypeSelected = (styleId: string, categoryTypeId: string) =>
    selectedCategoryType[styleId]?.includes(categoryTypeId) ?? false;

  const isSubCategorySelected = (styleId: string, categoryTypeId: string, subCategoryId: string) => {
    const key = `${styleId}-${categoryTypeId}`;
    return selectedSubCategories[key]?.includes(subCategoryId) || false;
  };

  const handleSelectAllSubCategories = (
    styleId: string,
    categoryTypeId: string,
    allSubCategoryIds: string[],
    checked: boolean,
  ) => {
    const key = `${styleId}-${categoryTypeId}`;
    setSelectedSubCategories((prev) => ({
      ...prev,
      [key]: checked ? allSubCategoryIds : [],
    }));
  };

  const hasSelectedSubCategories = Object.values(selectedSubCategories).some(
    (subList) => subList.length > 0,
  );

  useEffect(() => {
    if (!onChangeSelection) return;

    const selection: MusicStylesSelection = {
      musicStyles: selectedMusicStyles,
      categoryTypes: selectedSubCategories,
      contentType: selectedContentType,
    };

    onChangeSelection(selection);
  }, [
    selectedMusicStyles,
    selectedSubCategories,
    selectedContentType,
    onChangeSelection,
  ]);

  const handleSave = () => {
    const selection: MusicStylesSelection = {
      musicStyles: selectedMusicStyles,
      categoryTypes: selectedSubCategories,
      contentType: selectedContentType,
    };

    console.log('[MusicStylesSelector] Save selection:', selection);
    if (onSave) {
      onSave(selection);
    }
  };

  return (
    <div className="music-styles-selector">
      <div className="form-section">
        <h2 className="section-title">Music Styles</h2>
        <div className="checkbox-group">
          {contentManagementConfig.musicStyles.map((style) => (
            <label key={style.id} className="checkbox-label">
              <input
                type="checkbox"
                value={style.id}
                checked={selectedMusicStyles.includes(style.id)}
                onChange={(e) => handleMusicStyleChange(style.id, e.target.checked)}
              />
              <span>{style.label}</span>
            </label>
          ))}
        </div>
      </div>
      {selectedMusicStyles.some((styleId) => {
        const style = getSelectedStyle(styleId);
        return style?.hasSubTypes;
      }) && (
        <div className="form-section">
          <h2 className="section-title">Category Types</h2>
          {selectedMusicStyles
            .filter((styleId) => {
              const style = getSelectedStyle(styleId);
              return style?.hasSubTypes;
            })
            .map((styleId) => {
              const style = getSelectedStyle(styleId);
              if (!style?.categoryTypes) return null;

              return (
                <div key={styleId} className="style-category-group">
                  <h3 className="style-label">{style.label}</h3>
                  <div className="checkbox-group">
                    {style.categoryTypes.map((categoryType) => (
                      <label key={categoryType.id} className="checkbox-label">
                        <input
                          type="checkbox"
                          value={categoryType.id}
                          checked={isCategoryTypeSelected(styleId, categoryType.id)}
                          onChange={(e) =>
                            handleCategoryTypeChange(styleId, categoryType.id, e.target.checked)
                          }
                        />
                        <span>{categoryType.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      )}
      {Object.keys(selectedCategoryType).some(key => selectedCategoryType[key]) && (
        <div className="form-section">
          <h2 className="section-title">Sub-Categories</h2>
          {selectedMusicStyles
            .filter((styleId) => {
              const style = getSelectedStyle(styleId);
              return style?.hasSubTypes && selectedCategoryType[styleId];
            })
            .map((styleId) => {
              const style = getSelectedStyle(styleId);
              if (!style?.categoryTypes) return null;

              return (
                <div key={styleId} className="style-category-group">
                  <h3 className="style-label">{style.label}</h3>
                  {style.categoryTypes
                    .filter((catType) => selectedCategoryType[styleId]?.includes(catType.id))
                    .map((categoryType) => (
                      <div key={categoryType.id} className="sub-category-group">
                        <div className="sub-category-header">
                          <h4 className="category-type-label">{categoryType.label}</h4>
                          <label className="checkbox-label">
                            {(() => {
                              const allIds = categoryType.subCategories.map((s) => s.id);
                              const key = `${styleId}-${categoryType.id}`;
                              const selectedIds = selectedSubCategories[key] || [];
                              const allSelected =
                                allIds.length > 0 && selectedIds.length === allIds.length;
                              return (
                                <>
                                  <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={(e) =>
                                      handleSelectAllSubCategories(
                                        styleId,
                                        categoryType.id,
                                        allIds,
                                        e.target.checked,
                                      )
                                    }
                                  />
                                  <span>Select all</span>
                                </>
                              );
                            })()}
                          </label>
                        </div>
                        <div className="checkbox-group">
                          {categoryType.subCategories.map((subCategory) => (
                            <label key={subCategory.id} className="checkbox-label">
                              <input
                                type="checkbox"
                                checked={isSubCategorySelected(
                                  styleId,
                                  categoryType.id,
                                  subCategory.id,
                                )}
                                onChange={(e) =>
                                  handleSubCategoryChange(
                                    styleId,
                                    categoryType.id,
                                    subCategory.id,
                                    e.target.checked,
                                  )
                                }
                              />
                              <span>{subCategory.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              );
            })}
        </div>
      )}

      {hasSelectedSubCategories && !hideContentTypeSection && (
        <div className="form-section">
          <h2 className="section-title">Content Type</h2>
          <div className="radio-group">
            {contentManagementConfig.contentTypes.map((contentType) => (
              <label key={contentType.id} className="radio-label">
                <input
                  type="radio"
                  name="contentType"
                  value={contentType.id}
                  checked={selectedContentType === contentType.id}
                  onChange={(e) => setSelectedContentType(e.target.value)}
                />
                <span>{contentType.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {!hideSaveButton && (
        <div className="form-actions">
          <button className="save-button" onClick={handleSave}>
            Save
          </button>
        </div>
      )}
    </div>
  );
};

export default MusicStylesSelector;

