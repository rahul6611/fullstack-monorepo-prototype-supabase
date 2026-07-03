/**
 * Firebase Cloud Functions for Account Switching
 * 
 * To deploy:
 * 1. Install Firebase CLI: npm install -g firebase-tools
 * 2. Login: firebase login
 * 3. Initialize: firebase init functions
 * 4. Install dependencies: cd functions && npm install
 * 5. Deploy: firebase deploy --only functions
 * 
 * Make sure to set up Firebase Admin SDK service account:
 * - Go to Firebase Console > Project Settings > Service Accounts
 * - Generate new private key and save it as functions/serviceAccountKey.json
 * - Or use environment variables for production
 */

const { onCall } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');

// Initialize Firebase Admin SDK
if (!admin.apps.length) {
  admin.initializeApp();
}

// Set global options for all functions
setGlobalOptions({
  maxInstances: 10,
});

/**
 * Cloud Function to generate custom token for account switching
 * This allows SuperAdmin to automatically log in as any instructor
 * 
 * Security: Make sure to add proper authentication checks in production
 * Only allow SuperAdmin users to call this function
 */
exports.getCustomTokenForUser = onCall(async (request) => {
  const { data, auth } = request;
  
  try {
    // Security check: Verify the caller is authenticated and is a SuperAdmin
    if (!auth) {
      throw new Error('User must be authenticated to switch accounts');
    }

    const callerUid = auth.uid;
    const targetUserId = data?.userId;

    if (!targetUserId) {
      throw new Error('userId is required');
    }

    // Verify caller is SuperAdmin
    const callerDoc = await admin.firestore().collection('users').doc(callerUid).get();
    const callerData = callerDoc.data();
    
    if (!callerData || callerData.accountType !== 'SuperAdmin') {
      throw new Error('Only SuperAdmin can switch accounts');
    }

    // Verify target user exists
    const targetUserDoc = await admin.firestore().collection('users').doc(targetUserId).get();
    if (!targetUserDoc.exists) {
      throw new Error('Target user not found');
    }

    // Get the Firebase Auth UID for the target user
    // The targetUserId should match Firebase Auth UID
    const targetAuthUid = targetUserId;

    // Generate custom token for the target user
    const customToken = await admin.auth().createCustomToken(targetAuthUid);

    return { token: customToken };
  } catch (error) {
    console.error('Error generating custom token:', error);
    throw new Error(`Failed to generate custom token: ${error.message}`);
  }
});

