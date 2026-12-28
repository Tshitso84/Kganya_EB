import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Button } from '../primitives/Button';
import { Input } from '../primitives/Input';
import { useAppStore } from '../../stores/appStore';
import { useCreateSchool } from '../../hooks/useApi';
import { isSupabaseConfigured, signInWithGoogle, supabase } from '../../lib/supabase';
import { getCurrentProfile } from '../../lib/supabaseApi';
import { assetUrl } from '../../lib/urls';
import {
  SOUTH_AFRICAN_PROVINCES,
  SOUTH_AFRICAN_REGIONS_BY_PROVINCE,
  type SouthAfricanProvince,
} from '../../lib/constants';

const DRAFT_STORAGE_KEY = 'kganya_school_register_draft';

interface SchoolForm {
  name: string;
  type: 'public' | 'model_c' | 'private';
  emis_number: string;
  dbe_number: string;
  province: string;
  region: string;
  email: string;
  phone: string;
}

const schoolTypes = [
  { value: 'public', label: 'Public School', description: 'Government Quintile 1–3 school' },
  { value: 'model_c', label: 'Model C School', description: 'Former state-aided public school' },
  { value: 'private', label: 'Private School', description: 'Independent school' },
] as const;

export function SchoolRegister() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [selectedType, setSelectedType] = useState<'public' | 'model_c' | 'private'>('public');
  const [submitError, setSubmitError] = useState('');
  const [isRedirecting, setIsRedirecting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SchoolForm>();
  const setSchool = useAppStore((s) => s.setSchool);
  const setUser = useAppStore((s) => s.setUser);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const createSchool = useCreateSchool();

  const selectedProvince = watch('province');
  const selectedRegion = watch('region');
  const availableRegions: readonly string[] =
    selectedProvince && selectedProvince in SOUTH_AFRICAN_REGIONS_BY_PROVINCE
      ? SOUTH_AFRICAN_REGIONS_BY_PROVINCE[selectedProvince as SouthAfricanProvince]
      : [];

  useEffect(() => {
    if (selectedRegion && !availableRegions.includes(selectedRegion)) {
      setValue('region', '');
    }
  }, [selectedProvince, selectedRegion, availableRegions, setValue]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        selectedType?: 'public' | 'model_c' | 'private';
        form?: Partial<SchoolForm>;
      };
      if (draft.selectedType) setSelectedType(draft.selectedType);
      if (draft.form) reset(draft.form);
      setStep(2);
    } catch {
      // Ignore malformed draft
    }
  }, [reset]);

  const onSubmit = async (data: SchoolForm) => {
    setSubmitError('');
    if (!isSupabaseConfigured || !supabase) {
      setSubmitError(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to finish registration.',
      );
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      try {
        sessionStorage.setItem(
          DRAFT_STORAGE_KEY,
          JSON.stringify({ selectedType, form: data }),
        );
        setIsRedirecting(true);
        await signInWithGoogle();
      } catch (error) {
        setIsRedirecting(false);
        setSubmitError(
          error instanceof Error ? error.message : 'Google Sign-In failed. Please try again.',
        );
      }
      return;
    }

    const slug = data.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const schoolPayload = {
      ...data,
      type: selectedType,
      slug: `${slug}-${Date.now()}`,
      is_giver: true,
      is_receiver: true,
    };

    try {
      const created = await createSchool.mutateAsync(schoolPayload);
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      try {
        const me = await getCurrentProfile();
        setUser(me.user);
        setSchool(me.school ?? created);
      } catch {
        setSchool(created);
      }
      setStep(3);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Registration failed. Please try again.',
      );
    }
  };

  return (
    <div className="min-h-screen bg-surface">
      {/* Sticky Header */}
      <header className="sticky top-0 inset-x-0 z-40 bg-white/90 backdrop-blur-md border-b border-primary/[0.08]">
        <div className="max-w-4xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src={assetUrl('favicon.svg')}
              alt="Kganya-Edu-Bridge"
              className="w-9 h-9 rounded-lg shadow-sm transition-transform group-hover:scale-105"
            />
            <span className="text-lg font-serif font-bold tracking-tight text-primary">
              Kganya
            </span>
          </Link>
          <span className="text-xs font-medium text-on-surface-variant">
            Step {step} of 3
          </span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 md:px-6 py-12 md:py-16">
        {step === 1 && (
          <div className="animate-fade-in">
            <div className="text-center mb-10">
              <h1 className="text-4xl font-serif font-bold text-primary mb-3">
                Register Your School
              </h1>
              <p className="text-on-surface-variant max-w-md mx-auto">
                Choose your school category to join South Africa&apos;s collaborative resource-sharing network.
              </p>
            </div>

            <div className="space-y-4">
              {schoolTypes.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => {
                    setSelectedType(type.value);
                    setStep(2);
                  }}
                  className="group w-full p-6 text-left bg-white rounded-2xl border border-primary/[0.08] shadow-ambient hover:border-secondary/40 hover-lift transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-serif font-semibold text-primary group-hover:text-secondary transition-colors">
                        {type.label}
                      </h2>
                      <p className="text-sm text-on-surface-variant mt-1">{type.description}</p>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-surface flex items-center justify-center shrink-0 group-hover:bg-secondary group-hover:text-white transition-colors">
                      <ArrowRight className="w-5 h-5" />
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <p className="mt-10 text-center text-sm text-on-surface-variant">
              Already registered?{' '}
              <Link to="/login" className="text-secondary font-semibold hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-in">
            <div className="mb-8">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary hover:underline mb-4 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to school type
              </button>
              <h1 className="text-3xl font-serif font-bold text-primary mb-2">School Details</h1>
              <p className="text-on-surface-variant text-sm">
                Enter your school&apos;s contact information to create your shared profile.
              </p>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-ambient border border-primary/[0.06]">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {submitError && (
                  <div className="bg-red-50 border border-red-200 text-red-800 p-3.5 rounded-xl text-sm">
                    {submitError}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-5">
                  <Input
                    label="School Name"
                    {...register('name', { required: 'School name is required' })}
                    error={errors.name?.message}
                  />

                  <div>
                    <label className="block text-sm font-medium text-primary mb-2 label-md">
                      Province
                    </label>
                    <select
                      {...register('province', { required: 'Province is required' })}
                      className="w-full px-4 py-2.5 bg-white border border-primary/15 rounded-lg focus-ghost text-primary text-sm"
                    >
                      <option value="">Select Province</option>
                      {SOUTH_AFRICAN_PROVINCES.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    {errors.province && (
                      <p className="mt-1.5 text-sm text-error label-sm">{errors.province.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-primary mb-2 label-md">
                      Region / District
                    </label>
                    <select
                      {...register('region', { required: 'Region or district is required' })}
                      disabled={!selectedProvince}
                      className="w-full px-4 py-2.5 bg-white border border-primary/15 rounded-lg focus-ghost text-primary text-sm disabled:bg-surface-container disabled:text-on-surface-variant disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {selectedProvince ? 'Select Region / District' : 'Select a province first'}
                      </option>
                      {availableRegions.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    {errors.region && (
                      <p className="mt-1.5 text-sm text-error label-sm">{errors.region.message}</p>
                    )}
                  </div>

                  <Input
                    label="EMIS Number (optional)"
                    {...register('emis_number')}
                    placeholder="e.g. 123456"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <Input
                    label="School Email"
                    type="email"
                    {...register('email', { required: 'Email is required' })}
                    error={errors.email?.message}
                  />

                  <Input
                    label="Phone Number (optional)"
                    type="tel"
                    {...register('phone')}
                    placeholder="+27..."
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full btn-primary-editorial"
                    variant="secondary"
                    isLoading={createSchool.isPending || isRedirecting}
                    disabled={!isSupabaseConfigured}
                  >
                    {isAuthenticated ? 'Complete Registration' : 'Sign in with Google & Register'}
                  </Button>
                  <p className="text-center text-xs text-on-surface-variant mt-4">
                    {isAuthenticated
                      ? 'Your signed-in Google account will become the administrator for this school.'
                      : 'Your form details are saved while you sign in with Google as the school administrator.'}
                  </p>
                </div>
              </form>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="max-w-md mx-auto text-center py-12 animate-scale-in">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Check className="w-8 h-8 text-green-800" />
            </div>
            <h1 className="text-4xl font-serif font-bold text-primary mb-3">
              You&apos;re All Set
            </h1>
            <p className="text-on-surface-variant leading-relaxed mb-8">
              Your school is now registered on Kganya-Edu-Bridge. You can start sharing resources, booking peer tutoring, and connecting with partner schools.
            </p>
            <Button
              size="lg"
              variant="secondary"
              className="btn-primary-editorial px-10"
              onClick={() => navigate('/')}
            >
              Go to Dashboard
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}