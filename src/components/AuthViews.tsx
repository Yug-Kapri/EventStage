import {useState, type FormEvent} from 'react';
import {Upload} from 'lucide-react';
import {ApiError, apiFetch, uploadFile} from '../lib/api';
import type {AuthSession} from '../types';

interface AuthViewsProps {
  mode: 'login' | 'signup';
  onNavigate: (path: string) => void;
  onAuthSuccess: (session: AuthSession) => void;
}

export function AuthViews({mode, onNavigate, onAuthSuccess}: AuthViewsProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    setUploadingLogo(true);
    setError('');
    try {
      const res = await uploadFile(file);
      setLogoUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const session = await apiFetch<AuthSession>('/api/auth/org/login', {
          method: 'POST',
          body: JSON.stringify({email, password}),
        });
        onAuthSuccess(session);
        onNavigate('/dashboard');
      } else {
        const session = await apiFetch<AuthSession>('/api/auth/org/signup', {
          method: 'POST',
          body: JSON.stringify({name, email, phone, password, logoUrl, description}),
        });
        onAuthSuccess(session);
        onNavigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials() {
    setEmail('demo@addonevents.org');
    setPassword('DemoOrg@2026');
    setError('');
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-69px)] max-w-6xl items-center px-4 sm:px-6 py-8 sm:py-12">
      <div className="grid w-full grid-cols-1 gap-8 sm:gap-12 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 pt-2 sm:pt-4">
          <p className="text-xs font-semibold text-[#1D4ED8]">Organization Portal</p>
          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1528]">
            {mode === 'login' ? 'Sign in to manage your events' : 'Register your organization'}
          </h1>
          <p className="mt-3 sm:mt-4 text-sm leading-relaxed text-slate-600">
            {mode === 'login'
              ? 'Access your organization workspace to build landing pages, customize registration forms, track seat limits, and export participant lists.'
              : 'Create an organizer workspace to publish custom event pages and collect free participant registrations with QR passes.'}
          </p>

          {mode === 'login' && (
            <div className="mt-6 sm:mt-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold text-[#0B1528]">Seeded Demo Organization</p>
              <p className="mt-1.5 text-xs text-slate-600 break-all">
                Email: <span className="font-mono text-[#0B1528]">demo@addonevents.org</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Password: <span className="font-mono text-[#0B1528]">DemoOrg@2026</span>
              </p>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="mt-3.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0B1528] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Use Demo Credentials
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <h2 className="font-display text-lg font-bold text-[#0B1528]">
                {mode === 'login' ? 'Organization Login' : 'Organization Sign Up'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  onNavigate(mode === 'login' ? '/signup' : '/login');
                }}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                {mode === 'login' ? 'Need an account? Sign up' : 'Already registered? Sign in'}
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div className="mt-6 space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Organization Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Addon Tech Community"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#0B1528] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className={mode === 'signup' ? 'grid grid-cols-1 gap-4 sm:grid-cols-2' : ''}>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Organization Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="org@company.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#0B1528] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#0B1528] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password * {mode === 'signup' && <span className="font-normal text-slate-400">(minimum 8 characters)</span>}
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#0B1528] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              {mode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Organization Logo (Upload or URL)</label>
                    <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                        placeholder="https://... or upload an image"
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#0B1528] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Description</label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief overview of the events your organization hosts."
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#0B1528] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting || uploadingLogo}
                className="w-full rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] shadow-xs disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating organization...'
                  : mode === 'login'
                    ? 'Sign In to Dashboard'
                    : 'Create Organization Account'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
