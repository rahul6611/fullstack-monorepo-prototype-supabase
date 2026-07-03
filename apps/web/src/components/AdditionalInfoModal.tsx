import React, { useState, useEffect } from 'react';
import { MdClose } from 'react-icons/md';
import './AdditionalInfoModal.css';

interface AdditionalInfoModalProps {
    isOpen: boolean;
    onClose: () => void;
    onNext: (data: any) => void;
    onPrevious?: () => void;
    initialNotes?: string;
    isEditFlow?: boolean;
    collectionName?: string;
}

const AdditionalInfoModal: React.FC<AdditionalInfoModalProps> = ({ isOpen, onClose, onNext, onPrevious, initialNotes = '', isEditFlow, collectionName }) => {
    const [additionalNotes, setAdditionalNotes] = useState('');

    useEffect(() => {
        if (isOpen) {
            setAdditionalNotes(initialNotes);
        }
    }, [isOpen, initialNotes]);

    if (!isOpen) return null;

    return (
        <div className="additional-info-modal-overlay" onClick={onClose}>
            <div className="additional-info-modal-content" onClick={(e) => e.stopPropagation()}>
                {/* Header */}
                <div className="additional-info-modal-header">
                    <div className="step-indicator">4</div>
                    <h2 className="modal-title">{isEditFlow ? 'Edit: ' : ''}{collectionName ? `${collectionName} - ` : ''}Additional information</h2>
                    <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
                        <MdClose />
                    </button>
                </div>

                {/* Body */}
                <div className="additional-info-modal-body">
                    <label className="form-label">Additional notes</label>
                    <textarea
                        className="notes-textarea"
                        placeholder="Type notes here"
                        value={additionalNotes}
                        onChange={(e) => setAdditionalNotes(e.target.value)}
                    />
                </div>

                {/* Footer */}
                <div className="additional-info-modal-footer">
                    <button className="btn-previous" onClick={onPrevious || onClose}>
                        {onPrevious ? 'Previous' : 'Cancel'}
                    </button>
                    <button className="btn-next" onClick={() => onNext({ additionalNotes })}>Next</button>
                </div>
            </div>
        </div>
    );
};

export default AdditionalInfoModal;
