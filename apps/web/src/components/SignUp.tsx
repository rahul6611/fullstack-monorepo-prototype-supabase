import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import { supabase } from '../config/supabase';
// import { useAuth } from '../contexts/AuthContext';
import type { AccountType } from '../types/user';
import { ROUTES } from '../utils/routes';
import {
  getInvitationByToken,
  acceptInvitation,
  isEmailLinkSignIn,
  getStoredInvitationToken,
  getInvitationByEmail,
  clearStoredInvitationData
} from '../services/invitationService';
import { linkStudentToInstructor } from '../services/moduleService';
import './SignIn.css';

const SignUp = () => {
  const { t } = useTranslation();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accountType, setAccountType] = useState<AccountType>('Student');
  const [musicSubStyleTypes, setMusicSubStyleTypes] = useState<string[]>([]);
  const [instructorIds, setInstructorIds] = useState<string>('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [invitationInfo, setInvitationInfo] = useState<{ instructorName: string; instructorEmail: string } | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const musicStyles = ['Khyal', 'RabindraSangeet', 'Thumri', 'Dadra'];

  useEffect(() => {
    const loadInvitation = async () => {
      try {
        let invitation = null;
        let emailFromLink: string | null = null;

        const inviteToken = searchParams.get('invite');

        if (inviteToken) {

          invitation = await getInvitationByToken(inviteToken);


          if (!invitation && isEmailLinkSignIn()) {
            const storedEmail = window.localStorage.getItem('emailForSignIn');
            if (storedEmail) {
              emailFromLink = storedEmail;
              invitation = await getInvitationByEmail(storedEmail);
            }
          }
        } else if (isEmailLinkSignIn()) {
          const storedEmail = window.localStorage.getItem('emailForSignIn');
          if (storedEmail) {
            emailFromLink = storedEmail;
            invitation = await getInvitationByEmail(storedEmail);
          }
        }

        if (invitation && invitation.status === 'pending') {
          setInvitationInfo({
            instructorName: invitation.instructorName,
            instructorEmail: invitation.instructorEmail,
          });

          setEmail(invitation.studentEmail);
          setAccountType('Student');
          if (invitation.instructorMusicSubStyleTypes && invitation.instructorMusicSubStyleTypes.length > 0) {
            setMusicSubStyleTypes(invitation.instructorMusicSubStyleTypes);
          }

          if (invitation.token) {
            window.localStorage.setItem('invitationToken', invitation.token);
          }

          window.localStorage.setItem('emailForSignIn', invitation.studentEmail);
        } else if (invitation && invitation.status === 'accepted') {
          setError(t('auth.invitationUsed'));
        } else if (invitation && invitation.status === 'expired') {
          setError(t('auth.invitationExpired'));
        } else if (invitation === null && (inviteToken || isEmailLinkSignIn())) {
          setError(t('auth.invalidInvitation'));
        }
      } catch (err: any) {
        console.error('Error loading invitation:', err);
        const errorMessage = err?.message || 'Failed to load invitation. Please try again.';
        if (err?.code === 'permission-denied') {
          setError(t('auth.permissionDenied'));
        } else {
          setError(errorMessage);
        }
      }
    };

    loadInvitation();
  }, [searchParams]);

  const handleMusicStyleToggle = (style: string) => {
    setMusicSubStyleTypes(prev =>
      prev.includes(style)
        ? prev.filter(s => s !== style)
        : [...prev, style]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let invitation = null;
      let instructorIdToLink: string | null = null;
      let tempUserId: string | null = null;


      if (isEmailLinkSignIn()) {
        const storedEmail = window.localStorage.getItem('emailForSignIn');
        if (storedEmail) {
          invitation = await getInvitationByEmail(storedEmail);
        }
      } else {
        const inviteToken = searchParams.get('invite') || window.localStorage.getItem('invitationToken');
        if (inviteToken) {
          invitation = await getInvitationByToken(inviteToken);
        }
      }


      if (invitation) {
        if (invitation.status !== 'pending') {
          throw new Error(t('auth.invalidOrExpiredInvitation'));
        }


        if (email.toLowerCase().trim() !== invitation.studentEmail) {
          throw new Error(`This invitation is for ${invitation.studentEmail}. Please use the correct email address.`);
        }

        instructorIdToLink = invitation.instructorId;
        tempUserId = invitation.id || null;
      }


      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            account_type: accountType,
          }
        }
      });
      if (signUpError) throw signUpError;

      const user = signUpData.user;
      if (!user) throw new Error('User signup failed');

      const userId = `user_${accountType.toLowerCase()}_${Date.now()}`;

      let finalMusicSubStyleTypes: string[] = [];
      if (accountType === 'Student') {
        if (invitation && invitation.instructorMusicSubStyleTypes) {
          finalMusicSubStyleTypes = invitation.instructorMusicSubStyleTypes;
        }
      } else {
        finalMusicSubStyleTypes = musicSubStyleTypes;
      }

      let userData: any = {
        id: user.id,
        user_id: userId,
        first_name: firstName,
        last_name: lastName,
        email_address: email.toLowerCase().trim(),
        account_type: accountType,
        music_sub_style_types: finalMusicSubStyleTypes,
        password: password,
      };

      const { error: dbError } = await supabase.from('users').upsert(userData);
      if (dbError) throw dbError;

      if (accountType === 'Student') {
        const instructorIdsArray = instructorIdToLink
          ? [instructorIdToLink]
          : instructorIds
            ? instructorIds.split(',').map(id => id.trim()).filter(id => id.length > 0)
            : [];

        for (const instId of instructorIdsArray) {
          await supabase.from('student_instructor_links').upsert({
            student_id: user.id,
            instructor_id: instId,
            active_status: true,
          });
        }
      }

      if (invitation && instructorIdToLink && accountType === 'Student') {
        try {
          await linkStudentToInstructor(user.id, instructorIdToLink);

          if (invitation.token) {
            await acceptInvitation(invitation.token);
          }
        } catch (linkError) {
          console.error('Error linking student to instructor:', linkError);
        }
      }


      clearStoredInvitationData();

      navigate(ROUTES.LIBRARY);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message || t('auth.failedToSignUp'));
      } else {
        setError(t('auth.failedToSignUp'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signin-container">
      <div className="signin-card">
        <div className="signin-header">
          <h1>{t('app.title')}</h1>
        </div>

        <div className="signin-body">
          <div className="signin-subtitle">
            <span>{t('auth.createAccount')}</span>
          </div>

          {invitationInfo && (
            <div className="invitation-banner">
              <p className="invitation-text">
                {t('auth.invitedBy', { name: invitationInfo.instructorName })}
              </p>
              <p className="invitation-subtext">
                {t('auth.completeRegistration')}
              </p>
            </div>
          )}

          {error && <div className="error-message">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group auth-form-group">
              <label htmlFor="firstName">{t('auth.firstName')}</label>
              <input
                id="firstName"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                placeholder={t('auth.firstNamePlaceholder')}
                className="auth-input"
              />
            </div>
            <div className="form-group auth-form-group">
              <label htmlFor="lastName">{t('auth.lastName')}</label>
              <input
                id="lastName"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                placeholder={t('auth.lastNamePlaceholder')}
                className="auth-input"
              />
            </div>
            <div className="form-group auth-form-group">
              <label htmlFor="email">{t('auth.email')}</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="Enter your email"
                disabled={!!invitationInfo}
                readOnly={!!invitationInfo}
                className="auth-input"
              />
              {invitationInfo && (
                <small className="email-verified">
                  ✓ Email verified from invitation
                </small>
              )}
            </div>
            <div className="form-group auth-form-group">
              <label htmlFor="password">Password</label>
              <div className="password-input-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Password (min 6 characters)"
                  minLength={6}
                  className="auth-input"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
                </button>
              </div>
            </div>

            {accountType === 'Student' && (
              <div className="form-group">
                <div className="info-box">
                  {invitationInfo ? (
                    <>
                      <p>
                        ✓ Music styles will match your instructor's preferences.
                      </p>
                      {musicSubStyleTypes.length > 0 && (
                        <p className="inherited-styles">
                          Styles: {musicSubStyleTypes.join(', ')}
                        </p>
                      )}
                    </>
                  ) : (
                    <p>
                      Your music styles will be set by your instructor.
                    </p>
                  )}
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="signin-button">
              {loading ? t('auth.signingUp') : t('auth.signUpButton')}
            </button>
          </form>

          <div className="toggle-auth">
            <p>
              {t('auth.hasAccount')}{' '}
              <button
                type="button"
                className="toggle-button"
                onClick={() => navigate(ROUTES.SIGNIN)}
              >
                {t('auth.signIn')}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignUp;

