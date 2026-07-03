import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import './DeleteConfirmationModal.css';

interface DeleteConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title?: string;
    message?: string;
    itemName?: string;
}

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    title: titleProp,
    message: messageProp,
    itemName,
}) => {
    const { t } = useTranslation();
    const title = titleProp ?? t('deleteComposition.title');
    const message = messageProp ?? t('deleteComposition.confirmMessage') + ' ' + t('deleteComposition.cannotUndo');
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!isOpen) return null;

    const handleOverlayClick = () => {
        if (isSubmitting) return;
        onClose();
    };

    const handleConfirmClick = async () => {
        if (isSubmitting) return;
        try {
            setIsSubmitting(true);
            await Promise.resolve(onConfirm());
            onClose();
        } finally {
            setIsSubmitting(false);
        }
    };

    return createPortal(
        <div className="delete-confirmation-modal-overlay" onClick={handleOverlayClick}>
            <div className="delete-confirmation-modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="delete-confirmation-modal-header">
                    <h2 className="delete-confirmation-modal-title">{title}</h2>
                </div>
                <div className="delete-confirmation-modal-body">
                    <p>
                        {message}
                        {itemName && (
                            <>
                                <br /><br />
                                <span className="delete-confirmation-modal-item-name">“{itemName}”</span>
                            </>
                        )}
                    </p>
                </div>
                <div className="delete-confirmation-modal-footer">
                    <button
                        className="btn-modal-cancel"
                        onClick={onClose}
                        disabled={isSubmitting}
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        className={`btn-modal-delete${isSubmitting ? ' btn-modal-delete--loading' : ''}`}
                        onClick={handleConfirmClick}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? t('profile.saving') : t('deleteComposition.delete')}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default DeleteConfirmationModal;
