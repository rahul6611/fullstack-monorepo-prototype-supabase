import { db } from '../config/firebase';
import {
  doc,
  updateDoc,
  increment,
  arrayUnion,
  arrayRemove,
  getDoc,
  runTransaction,
  collection,
  query,
  where,
  getCountFromServer
} from 'firebase/firestore';

/**
 * Toggle like for a document in any collection
 */
export const toggleLike = async (
  collectionName: string,
  docId: string,
  userId: string,
  parentPath?: string[] // For nested subcollections: e.g. ['raags', raagId, 'gatBandish', entryId]
): Promise<void> => {
  try {
    let docRef;
    if (parentPath && parentPath.length > 0) {
      const fullPath = [...parentPath, collectionName, docId].join('/');
      docRef = doc(db, fullPath);
    } else {
      docRef = doc(db, collectionName, docId);
    }

    await runTransaction(db, async (transaction) => {
      const docSnap = await transaction.get(docRef);
      if (!docSnap.exists()) {
        throw new Error('Document does not exist');
      }

      const data = docSnap.data() as any;
      const likes = data?.likes || {};
      const isLiked = !!likes[userId];
      
      const newLikes = { ...likes };
      if (isLiked) {
        delete newLikes[userId];
      } else {
        newLikes[userId] = true;
      }

      const newLikesCount = Object.keys(newLikes).length;

      let sourceSnap = null;
      if ((collectionName === 'performances' || collectionName === 'communityPosts') && data.sourceDocPath) {
        const sourceDocRef = doc(db, `${data.sourceDocPath}/${docId}`);
        sourceSnap = await transaction.get(sourceDocRef);
      }

      let perfSnap = null;
      let communitySnap = null;
      if (collectionName === 'uploads' || collectionName === 'media') {
        const perfRef = doc(db, 'performances', docId);
        const communityRef = doc(db, 'communityPosts', docId);
        [perfSnap, communitySnap] = await Promise.all([
          transaction.get(perfRef),
          transaction.get(communityRef)
        ]);
      }

      transaction.update(docRef, {
        likes: newLikes,
        likesCount: newLikesCount,
        updatedAt: new Date()
      });

      if (sourceSnap && sourceSnap.exists()) {
        transaction.update(sourceSnap.ref, {
          likes: newLikes,
          likesCount: newLikesCount,
          updatedAt: new Date()
        });
      }
      
      if (perfSnap && perfSnap.exists()) {
        transaction.update(perfSnap.ref, {
          likes: newLikes,
          likesCount: newLikesCount,
          updatedAt: new Date()
        });
      }

      if (communitySnap && communitySnap.exists()) {
        transaction.update(communitySnap.ref, {
          likes: newLikes,
          likesCount: newLikesCount,
          updatedAt: new Date()
        });
      }
    });
  } catch (error) {
    console.error('Error toggling like:', error);
    throw error;
  }
};

/**
 * Update comments count for a document
 */
export const updateCommentsCount = async (
  collectionName: string,
  docId: string,
  parentPath?: string[]
): Promise<void> => {
  try {
    let docRef;
    if (parentPath && parentPath.length > 0) {
      const fullPath = [...parentPath, collectionName, docId].join('/');
      docRef = doc(db, fullPath);
    } else {
      docRef = doc(db, collectionName, docId);
    }

    const q = query(collection(db, 'mediaComments'), where('mediaId', '==', docId));
    const snapshot = await getCountFromServer(q);
    const actualCount = snapshot.data().count;

    console.log('Refreshing comments count for:', docRef.path, 'to actual count:', actualCount);

    await updateDoc(docRef, {
      commentsCount: actualCount,
      updatedAt: new Date()
    });

    // SYNC LOGIC: Sync comments count to linked docs
    const docSnap = await getDoc(docRef);
    const data = docSnap.exists() ? docSnap.data() as any : null;

    if (collectionName === 'performances' && data?.sourceDocPath) {
      const sourceDocRef = doc(db, `${data.sourceDocPath}/${docId}`);
      try {
        await updateDoc(sourceDocRef, {
          commentsCount: actualCount,
          updatedAt: new Date()
        });
      } catch (e) {}
    } else if (collectionName === 'uploads' || collectionName === 'media') {
      const perfRef = doc(db, 'performances', docId);
      try {
        await updateDoc(perfRef, {
          commentsCount: actualCount,
          updatedAt: new Date()
        });
      } catch (e) {}
    } else if (collectionName === 'communityPosts') {
      if (data?.sourceDocPath) {
         const sourceDocRef = doc(db, `${data.sourceDocPath}/${docId}`);
         try {
           await updateDoc(sourceDocRef, {
             commentsCount: actualCount,
             updatedAt: new Date()
           });
         } catch (e) {}
      }
    }
  } catch (error) {
    console.error('Error updating comments count:', error);
  }
};
/**
 * Correct/Sync comments count for a document
 */
export const syncCommentsCount = async (
  collectionName: string,
  docId: string,
  actualCount: number,
  parentPath?: string[]
): Promise<void> => {
  try {
    let docRef;
    if (parentPath && parentPath.length > 0) {
      const fullPath = [...parentPath, collectionName, docId].join('/');
      docRef = doc(db, fullPath);
    } else {
      docRef = doc(db, collectionName, docId);
    }

    const docSnap = await getDoc(docRef);
    const data = docSnap.exists() ? docSnap.data() as any : null;

    await updateDoc(docRef, {
      commentsCount: actualCount,
      updatedAt: new Date()
    });
    console.log('Synced comments count for:', docRef.path, 'to', actualCount);

    // SYNC LOGIC
    if (collectionName === 'performances' && data?.sourceDocPath) {
      const sourceDocRef = doc(db, `${data.sourceDocPath}/${docId}`);
      await updateDoc(sourceDocRef, {
        commentsCount: actualCount,
        updatedAt: new Date()
      });
    } else if (collectionName === 'uploads' || collectionName === 'media') {
      const perfRef = doc(db, 'performances', docId);
      try {
        await updateDoc(perfRef, {
          commentsCount: actualCount,
          updatedAt: new Date()
        });
      } catch (e) {}
    } else if (collectionName === 'communityPosts') {
      if (data?.sourceDocPath) {
         const sourceDocRef = doc(db, `${data.sourceDocPath}/${docId}`);
         try {
           await updateDoc(sourceDocRef, {
             commentsCount: actualCount,
             updatedAt: new Date()
           });
         } catch (e) {}
      }
    }
  } catch (error) {
    console.error('Error syncing comments count:', error);
  }
};
