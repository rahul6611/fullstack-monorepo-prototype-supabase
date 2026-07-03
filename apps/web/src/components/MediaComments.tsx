import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { addMediaComment, subscribeToMediaComments, type MediaComment } from '../services/mediaCommentService';
import { FiSend } from 'react-icons/fi';
import './MediaComments.css';

import { syncCommentsCount } from '../services/socialService';

interface MediaCommentsProps {
    mediaId: string;
    authorName: string;
    targetCollection?: string;
    parentPath?: string[];
    onCommentAdded?: () => void;
}

const MediaComments: React.FC<MediaCommentsProps> = ({ mediaId, authorName, targetCollection, parentPath, onCommentAdded }) => {
    const { t } = useTranslation();
    const { currentUser } = useAuth();
    const [comments, setComments] = useState<MediaComment[]>([]);
    const [newComment, setNewComment] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const listRef = useRef<HTMLDivElement>(null);
    const lastSyncedCountRef = useRef<number | null>(null);

    useEffect(() => {
        if (!mediaId) return;
        const unsubscribe = subscribeToMediaComments(mediaId, (updatedComments) => {
            setComments(updatedComments);
            
            // Auto-heal/Sync commentsCount on parent doc if it's potentially out of sync
            if (targetCollection && updatedComments.length !== lastSyncedCountRef.current) {
                lastSyncedCountRef.current = updatedComments.length;
                void syncCommentsCount(targetCollection, mediaId, updatedComments.length, parentPath);
            }
        });
        return () => unsubscribe();
    }, [mediaId, targetCollection, parentPath]);

    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [comments]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const commentText = newComment.trim();
        if (!commentText || !currentUser || isSubmitting) return;

        setNewComment('');
        setIsSubmitting(true);
        
        try {
            await addMediaComment(mediaId, currentUser.uid, authorName, commentText, targetCollection, parentPath);
            if (onCommentAdded) {
                onCommentAdded();
            }
        } catch (error) {
            console.error('Failed to add comment:', error);
            setNewComment(commentText);
        } finally {
            setIsSubmitting(false);
        }
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    const formatCommentDate = (timestamp: any) => {
        if (!timestamp) return '';
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        const now = new Date();
        const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

        const timeStr = date.toLocaleString([], { hour: '2-digit', minute: '2-digit' });

        if (diffDays === 0 && now.getDate() === date.getDate()) {
            return `Today at ${timeStr}`;
        } else if (diffDays === 1 || (diffDays === 0 && now.getDate() !== date.getDate())) {
            return `Yesterday at ${timeStr}`;
        } else if (diffDays < 7) {
            return `${date.toLocaleString([], { weekday: 'long' })} at ${timeStr}`;
        } else {
            return `${date.toLocaleString([], { month: 'short', day: 'numeric' })} at ${timeStr}`;
        }
    };

    return (
        <div className="media-comments-container">
            <h3 className="media-comments-title">{t('mediaComments.title') || 'Feedback & Comments'}</h3>
            
            <div className="media-comments-list" ref={listRef}>
                {comments.length === 0 ? (
                    <p className="no-comments-message">{t('mediaComments.noComments') || 'No comments yet. Start the conversation!'}</p>
                ) : (
                    comments.map((comment) => (
                        <div key={comment.id} className="media-comment-item">
                            <div className="comment-avatar">
                                {getInitials(comment.authorName || 'User')}
                            </div>
                            <div className="comment-content">
                                <div className="comment-header">
                                    <span className="comment-author">{comment.authorName}</span>
                                    <span className="comment-date">{formatCommentDate(comment.createdAt)}</span>
                                </div>
                                <div className="comment-bubble">
                                    <p className="comment-text">{comment.text}</p>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <form className="media-comment-form" onSubmit={handleSubmit}>
                <input
                    type="text"
                    className="media-comment-input"
                    placeholder={t('mediaComments.addPlaceholder') || 'Add a comment...'}
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    disabled={isSubmitting}
                />
                <button 
                    type="submit" 
                    className="media-comment-submit" 
                    disabled={isSubmitting || !newComment.trim()}
                    aria-label="Send comment"
                >
                    <FiSend size={18} />
                </button>
            </form>
        </div>
    );
};

export default MediaComments;
