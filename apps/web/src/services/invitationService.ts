import { collection, query, where, getDocs, doc, setDoc, updateDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { sendSignInLinkToEmail, isSignInWithEmailLink } from 'firebase/auth';
import { auth, db } from '../config/firebase';
import { fetchUserData } from './userService';

export interface StudentInvitation {
  id?: string;
  instructorId: string;
  instructorEmail: string;
  instructorName: string;
  studentEmail: string;
  token: string;
  status: 'pending' | 'accepted' | 'expired';
  createdAt: Date;
  expiresAt: Date;
  acceptedAt?: Date;
  instructorMusicSubStyleTypes?: string[];
}

/**
 * Generate a unique invitation token
 */
const generateInvitationToken = (): string => {
  return `inv_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
};

/**
 * Create a student invitation in users collection and send email link
 * Creates a temporary user document with status='pending' and invitationType='student'
 */
export const createStudentInvitation = async (
  instructorId: string,
  instructorEmail: string,
  instructorName: string,
  studentEmail: string
): Promise<StudentInvitation> => {
  try {
    const normalizedEmail = studentEmail.toLowerCase().trim();
    
    // Check if user already exists
    const existingUsersQuery = query(
      collection(db, 'users'),
      where('emailAddress', '==', normalizedEmail)
    );
    
    const existingUsers = await getDocs(existingUsersQuery);
    if (!existingUsers.empty) {
      const existingUser = existingUsers.docs[0].data();
      // Check if already a student with this instructor
      if (existingUser.accountType === 'Student' && existingUser.instructorIds?.includes(instructorId)) {
        throw new Error('This student is already linked to you.');
      }
      // Check if there's a pending invitation
      if (existingUser.status === 'pending' && existingUser.invitationType === 'student') {
        throw new Error('An invitation has already been sent to this email address.');
      }
    }

    // Fetch instructor's music sub-style types to inherit
    const instructorData = await fetchUserData(instructorId);
    const instructorMusicSubStyleTypes = instructorData?.musicSubStyleTypes || [];

    const token = generateInvitationToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days from now

    // Generate temporary user ID
    const tempUserId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Create temporary user document in users collection
    const userRef = doc(db, 'users', tempUserId);
    await setDoc(userRef, {
      emailAddress: normalizedEmail,
      firstName: 'Invited',
      lastName: 'Student',
      accountType: 'Student',
      musicSubStyleTypes: [],
      // Invitation fields
      status: 'pending',
      invitationType: 'student',
      instructorId: instructorId,
      instructorEmail: instructorEmail,
      instructorName: instructorName,
      instructorMusicSubStyleTypes: instructorMusicSubStyleTypes, // Store instructor's music styles
      invitationToken: token,
      createdAt: Timestamp.fromDate(now),
      expiresAt: Timestamp.fromDate(expiresAt),
      isTemporary: true, // Flag to indicate this is a temporary record
    });

    // Configure action code settings for email link
    const actionCodeSettings = {
      url: `${window.location.origin}/signup?invite=${token}`,
      handleCodeInApp: true,
    };

    // Send sign-in link email - Firebase handles this automatically!
    try {
      await sendSignInLinkToEmail(auth, normalizedEmail, actionCodeSettings);

      // Store email and token for later use
      window.localStorage.setItem('emailForSignIn', normalizedEmail);
      window.localStorage.setItem('invitationToken', token);

      console.log('Invitation email sent via Firebase Auth');

      const invitation: StudentInvitation = {
        id: tempUserId,
        instructorId,
        instructorEmail,
        instructorName,
        studentEmail: normalizedEmail,
        token,
        status: 'pending',
        createdAt: now,
        expiresAt,
        instructorMusicSubStyleTypes: instructorMusicSubStyleTypes,
      };

      return invitation;
    } catch (emailError: any) {
      // Handle specific Firebase Auth errors
      if (emailError?.code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email link authentication is not enabled. Please enable it in Firebase Console: ' +
          'Authentication → Sign-in method → Email/Password → Enable "Email link (passwordless sign-in)". ' +
          'See ENABLE_EMAIL_LINK_AUTH.md for detailed instructions.'
        );
      }
      throw emailError;
    }
  } catch (error) {
    console.error('Error creating invitation:', error);
    throw error;
  }
};

/**
 * Get invitation by token from users collection
 */
export const getInvitationByToken = async (token: string): Promise<StudentInvitation | null> => {
  try {
    console.log('Looking up invitation with token:', token);
    const usersQuery = query(
      collection(db, 'users'),
      where('invitationToken', '==', token),
      where('status', '==', 'pending'),
      where('invitationType', '==', 'student')
    );
    
    const querySnapshot = await getDocs(usersQuery);
    
    console.log('Query result count:', querySnapshot.size);
    
    if (querySnapshot.empty) {
      console.log('No invitation found with token:', token);
      return null;
    }

    const userDoc = querySnapshot.docs[0];
    const data = userDoc.data();
    
    console.log('Found invitation data:', {
      id: userDoc.id,
      email: data.emailAddress,
      status: data.status,
      token: data.invitationToken
    });
    
    // Check if invitation is expired
    const expiresAt = data.expiresAt?.toDate ? data.expiresAt.toDate() : new Date(data.expiresAt);
    if (expiresAt < new Date()) {
      console.log('Invitation expired:', expiresAt);
      // Mark as expired (only if authenticated)
      try {
        await updateDoc(userDoc.ref, { status: 'expired' });
      } catch (updateError) {
        console.warn('Could not mark invitation as expired (may not be authenticated):', updateError);
      }
      return null;
    }

    return {
      id: userDoc.id,
      instructorId: data.instructorId,
      instructorEmail: data.instructorEmail,
      instructorName: data.instructorName,
      studentEmail: data.emailAddress,
      token: data.invitationToken,
      status: data.status,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
      expiresAt: expiresAt,
      acceptedAt: data.acceptedAt?.toDate ? data.acceptedAt.toDate() : (data.acceptedAt ? new Date(data.acceptedAt) : undefined),
      instructorMusicSubStyleTypes: data.instructorMusicSubStyleTypes || [],
    };
  } catch (error: any) {
    console.error('Error getting invitation:', error);
    console.error('Error code:', error?.code);
    console.error('Error message:', error?.message);
    throw error;
  }
};

/**
 * Accept an invitation (mark as accepted in users collection)
 */
export const acceptInvitation = async (token: string): Promise<void> => {
  try {
    const usersQuery = query(
      collection(db, 'users'),
      where('invitationToken', '==', token)
    );
    
    const querySnapshot = await getDocs(usersQuery);
    
    if (querySnapshot.empty) {
      throw new Error('Invitation not found');
    }

    const userDocRef = querySnapshot.docs[0].ref;
    await updateDoc(userDocRef, {
      status: 'accepted',
      acceptedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error accepting invitation:', error);
    throw error;
  }
};

/**
 * Get all invitations for an instructor from users collection
 */
export const getInstructorInvitations = async (instructorId: string): Promise<StudentInvitation[]> => {
  try {
    const usersQuery = query(
      collection(db, 'users'),
      where('instructorId', '==', instructorId),
      where('invitationType', '==', 'student')
    );
    
    const querySnapshot = await getDocs(usersQuery);
    
    const invitations: StudentInvitation[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      invitations.push({
        id: doc.id,
        instructorId: data.instructorId,
        instructorEmail: data.instructorEmail,
        instructorName: data.instructorName,
        studentEmail: data.emailAddress,
        token: data.invitationToken,
        status: data.status,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
        expiresAt: data.expiresAt?.toDate ? data.expiresAt.toDate() : new Date(data.expiresAt),
        acceptedAt: data.acceptedAt?.toDate ? data.acceptedAt.toDate() : (data.acceptedAt ? new Date(data.acceptedAt) : undefined),
        instructorMusicSubStyleTypes: data.instructorMusicSubStyleTypes || [],
      });
    });

    return invitations.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    console.error('Error getting instructor invitations:', error);
    throw error;
  }
};

/**
 * Delete an invitation (delete temporary user document)
 */
export const deleteInvitation = async (invitationId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'users', invitationId));
  } catch (error) {
    console.error('Error deleting invitation:', error);
    throw error;
  }
};

/**
 * Generate invitation URL
 */
export const getInvitationUrl = (token: string, baseUrl?: string): string => {
  const url = baseUrl || window.location.origin;
  return `${url}/signup?invite=${token}`;
};

/**
 * Check if the current URL is a sign-in email link
 */
export const isEmailLinkSignIn = (): boolean => {
  return isSignInWithEmailLink(auth, window.location.href);
};

/**
 * Get invitation data by email (for email link flow)
 */
export const getInvitationByEmail = async (email: string): Promise<StudentInvitation | null> => {
  try {
    const usersQuery = query(
      collection(db, 'users'),
      where('emailAddress', '==', email.toLowerCase().trim()),
      where('status', '==', 'pending'),
      where('invitationType', '==', 'student')
    );
    
    const querySnapshot = await getDocs(usersQuery);
    
    if (querySnapshot.empty) {
      return null;
    }

    const userDoc = querySnapshot.docs[0];
    const data = userDoc.data();
    
    // Check if invitation is expired
    const expiresAt = data.expiresAt?.toDate ? data.expiresAt.toDate() : new Date(data.expiresAt);
    if (expiresAt < new Date()) {
      await updateDoc(userDoc.ref, { status: 'expired' });
      return null;
    }

    return {
      id: userDoc.id,
      instructorId: data.instructorId,
      instructorEmail: data.instructorEmail,
      instructorName: data.instructorName,
      studentEmail: data.emailAddress,
      token: data.invitationToken,
      status: data.status,
      createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt),
      expiresAt: expiresAt,
      instructorMusicSubStyleTypes: data.instructorMusicSubStyleTypes || [],
    };
  } catch (error) {
    console.error('Error getting invitation by email:', error);
    throw error;
  }
};

/**
 * Get stored invitation token
 */
export const getStoredInvitationToken = (): string | null => {
  return window.localStorage.getItem('invitationToken');
};

/**
 * Clear stored invitation data
 */
export const clearStoredInvitationData = (): void => {
  window.localStorage.removeItem('emailForSignIn');
  window.localStorage.removeItem('invitationToken');
};

