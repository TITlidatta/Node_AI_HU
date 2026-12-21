import { useState } from 'react';
import { useGetProfileQuery, useUpdateProfileMutation } from '../api/profileApi';
import useAuth from '../hooks/useAuth';
import useFlashMessage from '../hooks/useFlashMessage';
import Loader from '../components/Loader';
import ErrorMessage from '../components/ErrorMessage';
import FlashMessage from '../components/FlashMessage';
import FormField from '../components/FormField';
import { RoleBadge } from '../components/Badges';
import { getErrorMessage, getFieldErrors } from '../utils/axiosInstance';
import { hasErrors, isValidHttpUrl } from '../utils/validation';
import { initials } from '../utils/format';

const BIO_MAX = 300;

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: profile, isLoading, isError, error, refetch } = useGetProfileQuery();

  if (isLoading) return <Loader text="Loading profile..." />;
  if (isError) return <ErrorMessage error={error} prefix="Could not load profile" onRetry={refetch} />;

  const account = profile.user ?? user;

  return (
    <>
      <div className="page-header">
        <h1>Profile</h1>
      </div>

      <div className="profile-grid">
        <section className="card user-card">
          {profile.avatar ? (
            <img className="avatar avatar-lg" src={profile.avatar} alt={`${account.name}'s avatar`} />
          ) : (
            <span className="avatar avatar-lg" aria-hidden="true">
              {initials(account.name)}
            </span>
          )}
          <h2>{account.name}</h2>
          <p className="muted">{account.email}</p>
          <RoleBadge role={account.role} />
          {profile.bio && <p className="user-bio">{profile.bio}</p>}
          {profile.github && (
            <a href={profile.github} target="_blank" rel="noreferrer">
              GitHub profile ↗
            </a>
          )}
        </section>

        {/* Mounted once the profile has loaded, so the form pre-populates on mount. */}
        <EditProfileForm profile={profile} />
      </div>
    </>
  );
}

function EditProfileForm({ profile }) {
  const [form, setForm] = useState({
    bio: profile.bio ?? '',
    avatar: profile.avatar ?? '',
    github: profile.github ?? '',
  });
  const [errors, setErrors] = useState({});
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const { flash, showSuccess, showError } = useFlashMessage();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const found = {};
    if (form.bio.length > BIO_MAX) found.bio = `Bio must be ${BIO_MAX} characters or fewer`;
    if (form.avatar.trim() && !isValidHttpUrl(form.avatar)) {
      found.avatar = 'Avatar must be a valid URL starting with http:// or https://';
    }
    if (form.github.trim() && !isValidHttpUrl(form.github)) {
      found.github = 'GitHub must be a valid URL starting with http:// or https://';
    }
    return found;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (hasErrors(found)) return;

    try {
      await updateProfile({
        bio: form.bio.trim(),
        avatar: form.avatar.trim(),
        github: form.github.trim(),
      }).unwrap();
      showSuccess('Profile saved successfully');
    } catch (err) {
      setErrors(getFieldErrors(err));
      showError(getErrorMessage(err, 'Could not save your profile'));
    }
  };

  return (
    <form className="card" onSubmit={handleSubmit} noValidate>
      <h3 className="section-label">Edit Profile</h3>

      <FormField
        label="Bio"
        htmlFor="bio"
        error={errors.bio}
        hint={`${form.bio.length}/${BIO_MAX} characters`}
      >
        <textarea
          id="bio"
          name="bio"
          rows={4}
          placeholder="Full-stack developer from Mumbai..."
          value={form.bio}
          onChange={handleChange}
          aria-invalid={Boolean(errors.bio)}
        />
      </FormField>

      <FormField label="Avatar URL" htmlFor="avatar" error={errors.avatar}>
        <input
          id="avatar"
          name="avatar"
          type="url"
          placeholder="https://..."
          value={form.avatar}
          onChange={handleChange}
          aria-invalid={Boolean(errors.avatar)}
        />
      </FormField>

      <FormField label="GitHub URL" htmlFor="github" error={errors.github}>
        <input
          id="github"
          name="github"
          type="url"
          placeholder="https://github.com/..."
          value={form.github}
          onChange={handleChange}
          aria-invalid={Boolean(errors.github)}
        />
      </FormField>

      <div className="form-actions">
        <FlashMessage flash={flash} />
        <button type="submit" className="btn btn-primary" disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}
