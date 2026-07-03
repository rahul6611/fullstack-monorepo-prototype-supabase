import { useNavigate } from 'react-router-dom';
import MusicStylesSelector, { type MusicStylesSelection } from './MusicStylesSelector';
import { contentManagementConfig } from '../utils/contentManagementConfig';
import { ROUTES } from '../utils/routes';
import './ManageContent.css';

const ManageContent = () => {
  const navigate = useNavigate();

  const handleMusicStylesSave = (selection: MusicStylesSelection) => {
    const supportedTypes = ['raag', 'songs', 'taal', 'laya', 'tihai'];
    if (!supportedTypes.includes(selection.contentType)) {
      return;
    }

    const hasSubCategories = Object.values(selection.categoryTypes).some(
      (subList) => subList.length > 0,
    );
    if (!hasSubCategories) {
      alert('Please select at least one Sub-Category before continuing.');
      return;
    }

    const labels: string[] = [];
    Object.entries(selection.categoryTypes).forEach(([key, subCategoryIds]) => {
      const [styleId, categoryTypeId] = key.split('-');
      const style = contentManagementConfig.musicStyles.find((s) => s.id === styleId);
      const categoryType = style?.categoryTypes?.find((c) => c.id === categoryTypeId);

      subCategoryIds.forEach((subId) => {
        const sub = categoryType?.subCategories.find((s) => s.id === subId);
        if (sub && !labels.includes(sub.label)) {
          labels.push(sub.label);
        }
      });
    });

    if (labels.length === 0) {
      alert('Could not resolve selected Sub-Categories. Please try again.');
      return;
    }

    let route: string = ROUTES.ADD_RAAG;
    if (selection.contentType === 'songs') route = ROUTES.ADD_SONG;
    else if (selection.contentType === 'taal') route = ROUTES.ADD_TAAL;
    else if (selection.contentType === 'laya') route = ROUTES.ADD_LAYA;
    else if (selection.contentType === 'tihai') route = ROUTES.ADD_TIHAI;

    navigate(route, {
      state: {
        returnTo: ROUTES.MANAGE_CONTENT,
        systemDefaultConfig: {
          musicSubStyleTypes: labels,
        },
      },
    });
  };

  return (
    <div className="manage-content-page-container">
      <div className="manage-content-wrapper">
        <h1 className="page-title">Manage Content</h1>
        <p className="page-description">
          Select music styles, categories, and content type to manage content.
        </p>

        <MusicStylesSelector onSave={handleMusicStylesSave} />
      </div>
    </div>
  );
};

export default ManageContent;
