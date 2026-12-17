import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileSearch,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import { useTheme } from '../context/ThemeContext.tsx';
import type {
  AcademicCareerRecommendation,
  AcademicRecommendationsPayload,
  AssessmentDimension,
  CareerDashboardPayload,
  CareerSkillItem,
  CompanyRoleSuggestion,
  CompanyRolesDiscoveryPayload,
} from '../types/eduverse.ts';

const QUICK_COMPANIES = [
  'Google',
  'Microsoft',
  'Amazon',
  'Stripe',
  'OpenAI',
  'Databricks',
  'Figma',
  'Cloudflare',
  'Bosch',
];

export function CareerIntelligenceView() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const [data, setData] = useState<CareerDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSetupForm, setShowSetupForm] = useState(false);
  const [setupMode, setSetupMode] = useState<'company' | 'explore'>('company');

  // Career Goal Setup Form
  const [company, setCompany] = useState('Google');
  const [role, setRole] = useState('Software Engineer Intern');
  const [domain, setDomain] = useState('Software Engineering & Systems');
  const [semester, setSemester] = useState(4);
  const [skillsText, setSkillsText] = useState('C, Python, Basic DSA');
  const [experienceLevel, setExperienceLevel] = useState('Beginner');
  const [careerDescription, setCareerDescription] = useState('');

  // Auto-discovered live roles as company name changes
  const [discoveringRoles, setDiscoveringRoles] = useState(false);
  const [discoveredRoles, setDiscoveredRoles] = useState<CompanyRoleSuggestion[]>([]);
  const [rolesDiscoveryNote, setRolesDiscoveryNote] = useState<string | null>(null);

  // Academic-to-career recommendations
  const [recommendationsPayload, setRecommendationsPayload] =
    useState<AcademicRecommendationsPayload | null>(null);
  const [loadingRecommendations, setLoadingRecommendations] = useState(false);

  // Optional Manual Fallback JD fields (collapsed unless student clicks or offline)
  const [useManualJd, setUseManualJd] = useState(false);
  const [manualJobDescription, setManualJobDescription] = useState('');
  const [manualSourceUrl, setManualSourceUrl] = useState('');

  const [researching, setResearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Confirmation Gate state
  const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(new Set());
  const [customSkillInput, setCustomSkillInput] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [generatingSkillId, setGeneratingSkillId] = useState<string | null>(null);

  const loadRecommendations = async () => {
    setLoadingRecommendations(true);
    try {
      const res = await api.get<AcademicRecommendationsPayload>('/career/recommendations');
      setRecommendationsPayload(res.data);
      if (res.data.studentSemester) {
        setSemester(res.data.studentSemester);
      }
    } catch (err) {
      console.error('Failed to load academic career recommendations:', err);
    } finally {
      setLoadingRecommendations(false);
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get<CareerDashboardPayload>('/career/dashboard');
      setData(res.data);
      if (!res.data.activeGoal) {
        setShowSetupForm(true);
      } else {
        setSelectedSkillIds(new Set(res.data.skills.map((s) => s.id)));
        setCompany(res.data.activeGoal.company);
        setRole(res.data.activeGoal.role);
        setDomain(res.data.activeGoal.domain);
        setSemester(res.data.activeGoal.semester);
        setExperienceLevel(res.data.activeGoal.experienceLevel);
        if (res.data.activeGoal.currentSkills?.length) {
          setSkillsText(res.data.activeGoal.currentSkills.join(', '));
        }
      }
    } catch (err) {
      console.error('Failed to load career dashboard:', err);
      setErrorMsg('Unable to load Career Intelligence data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    loadRecommendations();
  }, []);

  // Automatically discover open roles when company name changes while setup panel is open
  useEffect(() => {
    if (!showSetupForm || setupMode !== 'company') return;
    const cleanCompany = company.trim();
    if (cleanCompany.length < 2) {
      setDiscoveredRoles([]);
      setRolesDiscoveryNote(null);
      return;
    }

    const timer = setTimeout(async () => {
      setDiscoveringRoles(true);
      try {
        const res = await api.get<CompanyRolesDiscoveryPayload>('/career/company-roles', {
          params: { company: cleanCompany },
        });
        setDiscoveredRoles(res.data.roles ?? []);
        setRolesDiscoveryNote(res.data.sourceSummary ?? null);
      } catch {
        setDiscoveredRoles([]);
      } finally {
        setDiscoveringRoles(false);
      }
    }, 550);

    return () => clearTimeout(timer);
  }, [company, showSetupForm, setupMode]);

  const executeResearch = async (overrides?: {
    company?: string;
    role?: string;
    domain?: string;
    careerDescription?: string;
    forceAutoFetch?: boolean;
  }) => {
    const targetCompany = (overrides?.company ?? company).trim();
    const targetRole = (overrides?.role ?? role).trim();
    const targetDomain = (overrides?.domain ?? domain).trim() || 'Software Engineering';
    const shouldUseManual = overrides?.forceAutoFetch ? false : useManualJd;

    if (!targetCompany) {
      setErrorMsg('Please enter a target company name.');
      return;
    }

    setResearching(true);
    setErrorMsg(null);
    setStatusMessage(`Fetching live role requirements for ${targetCompany}...`);

    try {
      const currentSkills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.post<CareerDashboardPayload>('/career/research', {
        company: targetCompany,
        role: targetRole || undefined,
        domain: targetDomain,
        semester,
        currentSkills,
        experienceLevel,
        careerDescription: (overrides?.careerDescription ?? careerDescription).trim() || undefined,
        manualJobDescription: shouldUseManual ? manualJobDescription.trim() : undefined,
        manualSourceUrl: shouldUseManual ? manualSourceUrl.trim() : undefined,
      });

      if (res.data.requiresManualFallback) {
        setUseManualJd(true);
        setStatusMessage(
          res.data.searchNote ||
            'Live job portals could not be reached right now. You can paste a job description below.',
        );
      } else {
        setData(res.data);
        setSelectedSkillIds(new Set((res.data.skills ?? []).map((s) => s.id)));
        if (res.data.activeGoal) {
          setCompany(res.data.activeGoal.company);
          setRole(res.data.activeGoal.role);
          setDomain(res.data.activeGoal.domain);
        }
        setShowSetupForm(false);
        setUseManualJd(false);
        setManualJobDescription('');
        setManualSourceUrl('');
        setStatusMessage(
          res.data.searchNote ||
            'Automatically fetched grounded skill requirements. Review sources below and confirm before locking.',
        );
      }
    } catch (err) {
      console.error('Career research error:', err);
      setErrorMsg('Could not fetch job requirements automatically. Please try again.');
    } finally {
      setResearching(false);
    }
  };

  const handleResearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeResearch();
  };

  const handlePickLiveRole = async (suggestion: CompanyRoleSuggestion) => {
    setRole(suggestion.title);
    setDomain(suggestion.domain);
    setUseManualJd(false);
    await executeResearch({
      company,
      role: suggestion.title,
      domain: suggestion.domain,
      forceAutoFetch: true,
    });
  };

  const handleSelectAcademicPath = async (
    rec: AcademicCareerRecommendation,
    chosenCompany?: string,
  ) => {
    const targetCompany = chosenCompany || rec.recommendedCompany;
    setCompany(targetCompany);
    setRole(rec.defaultRole);
    setDomain(rec.domain);
    setCareerDescription(rec.whatYouCanBecome);
    setUseManualJd(false);
    setManualJobDescription('');
    setManualSourceUrl('');

    await executeResearch({
      company: targetCompany,
      role: rec.defaultRole,
      domain: rec.domain,
      careerDescription: rec.whatYouCanBecome,
      forceAutoFetch: true,
    });
  };

  const handleOpenTargetEditor = (mode: 'company' | 'explore') => {
    setUseManualJd(false);
    setManualJobDescription('');
    setManualSourceUrl('');
    setErrorMsg(null);
    setSetupMode(mode);
    setShowSetupForm(true);
    if (mode === 'explore' && !recommendationsPayload) {
      loadRecommendations();
    }
  };

  const handleConfirmRequirements = async () => {
    if (!data?.activeGoal) return;
    setConfirming(true);
    setErrorMsg(null);
    try {
      const customSkills = customSkillInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await api.post<CareerDashboardPayload>(
        `/career/goals/${data.activeGoal.id}/confirm`,
        {
          approvedSkillIds: Array.from(selectedSkillIds),
          customSkillNames: customSkills,
        },
      );
      setData(res.data);
      setCustomSkillInput('');
      setStatusMessage(
        'Requirements confirmed! Click "Assess Now" on any skill to collect 1:4 evidence.',
      );
    } catch {
      setErrorMsg('Failed to confirm role requirements.');
    } finally {
      setConfirming(false);
    }
  };

  const handleLaunchSkillAssessment = async (
    skill: CareerSkillItem,
    dimension: AssessmentDimension,
  ) => {
    setGeneratingSkillId(skill.id);
    setErrorMsg(null);
    try {
      const format =
        dimension === 'practical'
          ? 'coding'
          : dimension === 'theoretical'
            ? 'theory_5m'
            : 'mcq';

      await api.post('/assessments/generate', {
        careerSkillId: skill.id,
        conceptId: skill.linkedConceptId,
        topicQuery: skill.skillName,
        formats: [format],
        dimension,
        count: format === 'mcq' ? 3 : 1,
      });
      navigate('/assessments');
    } catch {
      setErrorMsg(`Could not generate ${dimension} assessment for ${skill.skillName}.`);
    } finally {
      setGeneratingSkillId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-72 rounded-3xl liquid-glass animate-pulse" />
      </div>
    );
  }

  const activeGoal = data?.activeGoal;
  const readiness = data?.readinessSummary;
  const skills = data?.skills ?? [];
  const chartData = skills.slice(0, 10).map((s) => ({
    name: s.skillName.length > 16 ? s.skillName.slice(0, 16) + '…' : s.skillName,
    Required: Math.round(s.requiredMastery),
    Demonstrated: s.demonstratedScore !== null ? Math.round(s.demonstratedScore) : 0,
    unassessed: s.demonstratedScore === null,
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="animate-win-popup flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Career Intelligence Engine
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Auto-fetch real industry role requirements by company, or explore career options built
            directly from your VTU academics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              showSetupForm && setupMode === 'explore'
                ? setShowSetupForm(false)
                : handleOpenTargetEditor('explore')
            }
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(37,99,235,0.38)] cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Explore Careers From Academics</span>
          </button>

          <button
            type="button"
            onClick={() =>
              showSetupForm && setupMode === 'company'
                ? setShowSetupForm(false)
                : handleOpenTargetEditor('company')
            }
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl liquid-glass text-slate-900 dark:text-white text-xs font-bold cursor-pointer"
          >
            <Briefcase className="w-4 h-4 text-sky-500" />
            <span>
              {showSetupForm && setupMode === 'company'
                ? 'Hide Target Form'
                : activeGoal
                  ? 'Change Target Role'
                  : 'Set Target Company'}
            </span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="animate-win-popup p-4 rounded-2xl liquid-glass-subtle border-sky-400/35 text-xs sm:text-sm text-blue-900 dark:text-sky-200 font-medium flex items-center gap-2">
          {researching && <Loader2 className="w-4 h-4 animate-spin shrink-0 text-blue-600 dark:text-sky-400" />}
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div className="animate-win-popup p-4 rounded-2xl bg-red-500/12 border border-red-500/35 text-xs sm:text-sm text-red-700 dark:text-red-300 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Goal Setup + Academic Explorer Panel */}
      {showSetupForm && (
        <section className="animate-win-popup liquid-glass rounded-3xl p-6 space-y-6">
          {/* Two-Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-4">
            <div className="inline-flex rounded-2xl liquid-glass-subtle p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setSetupMode('company');
                  setUseManualJd(false);
                }}
                className={`fluent-reveal inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  setupMode === 'company'
                    ? 'bg-blue-600 text-white shadow-[0_6px_18px_rgba(37,99,235,0.35)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Target a Company &amp; Role (Auto-Fetch)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSetupMode('explore');
                  if (!recommendationsPayload) loadRecommendations();
                }}
                className={`fluent-reveal inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  setupMode === 'explore'
                    ? 'bg-blue-600 text-white shadow-[0_6px_18px_rgba(37,99,235,0.35)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Unsure? Explore Careers From My Academics</span>
              </button>
            </div>

            {setupMode === 'company' && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={useManualJd}
                  onChange={(e) => setUseManualJd(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600"
                />
                <span>Optional: Paste custom JD text instead</span>
              </label>
            )}
          </div>

          {setupMode === 'company' ? (
            <form onSubmit={handleResearchSubmit} className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Enter a Target Company — EDUVERSE Fetches Requirements Automatically
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Type or pick a company below. We inspect live official career boards and public job
                  postings directly—no manual URL or responsibility upload needed.
                </p>
              </div>

              {/* Quick Company Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                  Popular Tech Employers:
                </span>
                {QUICK_COMPANIES.map((comp) => (
                  <button
                    key={comp}
                    type="button"
                    onClick={() => {
                      setCompany(comp);
                      setUseManualJd(false);
                      setErrorMsg(null);
                    }}
                    className={`fluent-reveal px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      company.trim().toLowerCase() === comp.toLowerCase()
                        ? 'bg-blue-600 text-white border-blue-500 shadow-[0_0_16px_rgba(37,99,235,0.45)]'
                        : 'liquid-glass-subtle text-slate-700 dark:text-slate-200 hover:border-sky-400/50'
                    }`}
                  >
                    {comp}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Target Company
                  </label>
                  <input
                    type="text"
                    required
                    value={company}
                    onChange={(e) => {
                      setCompany(e.target.value);
                      if (useManualJd) setUseManualJd(false);
                    }}
                    placeholder="e.g. Google, Microsoft, Amazon, Stripe"
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Target Job Role (or pick live role below)
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Auto-picks best match if left blank"
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Preferred Domain
                  </label>
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Current Semester
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Experience Level
                  </label>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Project-Ready">Project-Ready</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Declared Technical Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={skillsText}
                    onChange={(e) => setSkillsText(e.target.value)}
                    placeholder="C, Python, Basic DSA"
                    className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  />
                </div>
              </div>

              {/* Live Auto-Discovered Roles Strip for the Typed Company */}
              <div className="p-4 rounded-2xl liquid-glass-subtle space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                    {discoveringRoles ? (
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-sky-400" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                    )}
                    <span>
                      {discoveringRoles
                        ? `Checking open roles at ${company.trim()}...`
                        : rolesDiscoveryNote ||
                          `Roles detected for ${company.trim() || 'selected company'}`}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Click any role to fetch its requirements immediately
                  </span>
                </div>

                {discoveredRoles.length > 0 && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {discoveredRoles.map((suggestion, idx) => (
                      <button
                        key={`${suggestion.title}-${idx}`}
                        type="button"
                        disabled={researching}
                        onClick={() => handlePickLiveRole(suggestion)}
                        className="fluent-reveal text-left p-3 rounded-2xl liquid-glass hover:border-sky-400/50 cursor-pointer space-y-1 disabled:opacity-60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                            {suggestion.title}
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                              suggestion.isLivePosting
                                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {suggestion.isLivePosting ? 'LIVE' : 'TRACK'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {suggestion.sourcePlatform}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Optional Career Note
                </label>
                <input
                  type="text"
                  value={careerDescription}
                  onChange={(e) => setCareerDescription(e.target.value)}
                  placeholder="e.g. Preparing for summer SWE internship coding & CS fundamentals rounds"
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                />
              </div>

              {useManualJd && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
                    <FileSearch className="w-4 h-4" />
                    <span>Optional Manual Job Description Override</span>
                  </div>
                  <input
                    type="url"
                    value={manualSourceUrl}
                    onChange={(e) => setManualSourceUrl(e.target.value)}
                    placeholder="Optional official career page URL (https://careers.google.com/...)"
                    className="w-full px-3.5 py-2 rounded-xl liquid-input text-xs"
                  />
                  <textarea
                    rows={4}
                    required={useManualJd}
                    value={manualJobDescription}
                    onChange={(e) => setManualJobDescription(e.target.value)}
                    placeholder="Paste a specific job description excerpt only if you want to override automatic retrieval..."
                    className="w-full px-3.5 py-2.5 rounded-xl liquid-input text-xs"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={researching}
                className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-[0_10px_26px_rgba(37,99,235,0.4)] disabled:opacity-60 cursor-pointer"
              >
                {researching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>
                  {researching
                    ? 'Fetching & Extracting Requirements...'
                    : useManualJd
                      ? 'Extract Skills from Pasted JD'
                      : `Auto-Fetch ${company.trim() || 'Company'} Requirements`}
                </span>
              </button>
            </form>
          ) : (
            /* Tab 2: Academic-to-Career Explorer */
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Career Paths Matched to Your Academics
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Not sure where to aim? EDUVERSE maps your current VTU semester, assessed concept
                    mastery, and coursework strengths directly into concrete engineering careers.
                  </p>
                </div>

                {recommendationsPayload && (
                  <div className="flex flex-wrap items-center gap-2 text-xs liquid-glass-subtle px-3.5 py-2 rounded-2xl">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Sem {recommendationsPayload.studentSemester} ·{' '}
                      {recommendationsPayload.department}
                    </span>
                    <span className="text-slate-400">|</span>
                    <span className="text-slate-600 dark:text-slate-300">
                      {recommendationsPayload.assessedConceptsCount} concepts assessed (
                      {recommendationsPayload.masteredConceptsCount} mastered)
                    </span>
                  </div>
                )}
              </div>

              {loadingRecommendations ? (
                <div className="grid md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-52 rounded-3xl liquid-glass-subtle animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {(recommendationsPayload?.recommendations ?? []).map((rec, idx) => (
                    <div
                      key={rec.id}
                      className={`fluent-reveal animate-win-popup win-stagger-${Math.min((idx % 4) + 1, 6)} p-5 rounded-3xl liquid-glass-subtle flex flex-col justify-between space-y-4`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                              {rec.title}
                            </h3>
                            <p className="text-xs font-medium text-blue-700 dark:text-sky-400 mt-0.5">
                              {rec.domain}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono-tabular text-xl font-extrabold text-slate-900 dark:text-white">
                              {rec.academicFitScore}%
                            </span>
                            <p
                              className={`text-[10px] font-bold uppercase ${
                                rec.fitBand === 'Strong Academic Fit'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : rec.fitBand === 'Emerging Fit'
                                    ? 'text-blue-700 dark:text-sky-400'
                                    : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {rec.fitBand}
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          <strong className="text-slate-900 dark:text-white">What you can become:</strong>{' '}
                          {rec.whatYouCanBecome}
                        </p>

                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          {rec.whyItMatchesAcademics}
                        </p>

                        {/* Matched Academic Strengths */}
                        {rec.matchedAcademicStrengths.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                              Academic Foundation You Already Have
                            </p>
                            <div className="space-y-1">
                              {rec.matchedAcademicStrengths.map((m) => (
                                <div
                                  key={m.code}
                                  className="text-[11px] bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2"
                                >
                                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                    {m.code} · {m.label}
                                  </span>
                                  <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                                    {m.scorePercent !== null ? `${m.scorePercent}%` : 'In Curriculum'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Gaps to Bridge */}
                        {rec.academicGapsToBridge.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                              Academic Prerequisites to Bridge
                            </p>
                            <div className="space-y-1">
                              {rec.academicGapsToBridge.slice(0, 2).map((g) => (
                                <div
                                  key={g.code}
                                  className="text-[11px] bg-amber-500/12 border border-amber-500/30 rounded-xl px-2.5 py-1.5 text-amber-900 dark:text-amber-200"
                                >
                                  <strong>{g.code}:</strong> {g.detail}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Company Pickers + One-Click Auto-Fetch */}
                      <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Target at:
                          </span>
                          {rec.suggestedCompanies.map((comp) => (
                            <button
                              key={comp}
                              type="button"
                              disabled={researching}
                              onClick={() => handleSelectAcademicPath(rec, comp)}
                              className="fluent-reveal px-2.5 py-1 rounded-xl liquid-glass text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-sky-300 cursor-pointer disabled:opacity-50"
                            >
                              {comp}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={researching}
                          onClick={() => handleSelectAcademicPath(rec)}
                          className="w-full tactile-btn fluent-reveal inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)] cursor-pointer disabled:opacity-60"
                        >
                          <span>
                            {researching
                              ? 'Fetching Requirements...'
                              : `Choose ${rec.defaultRole} (${rec.recommendedCompany})`}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Active Goal Summary + Confirmation Gate + Readiness Dashboard */}
      {activeGoal && (
        <>
          {/* Confirmation Banner if unconfirmed */}
          {!activeGoal.confirmedByStudent && (
            <section className="animate-win-popup liquid-glass rounded-3xl border-amber-400/50 bg-amber-500/10 p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-display font-bold text-base">
                    <AlertTriangle className="w-5 h-5" />
                    <span>Review &amp; Confirm Auto-Fetched Role Requirements</span>
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-200/90 max-w-3xl">
                    Verify the extracted skills below against the retrieved sources before locking
                    your baseline for{' '}
                    <strong>
                      {activeGoal.company} — {activeGoal.role}
                    </strong>
                    . Uncheck anything irrelevant or add missing requirements.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleConfirmRequirements}
                  disabled={confirming || selectedSkillIds.size === 0}
                  className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(5,150,105,0.34)] cursor-pointer shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {confirming ? 'Confirming...' : `Confirm ${selectedSkillIds.size} Skills`}
                  </span>
                </button>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {skills.map((sk) => {
                  const checked = selectedSkillIds.has(sk.id);
                  return (
                    <label
                      key={sk.id}
                      className={`fluent-reveal p-3 rounded-2xl border text-xs flex items-start gap-2.5 cursor-pointer transition-all ${
                        checked
                          ? 'liquid-glass border-emerald-400/50'
                          : 'liquid-glass-subtle opacity-65'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedSkillIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(sk.id)) next.delete(sk.id);
                            else next.add(sk.id);
                            return next;
                          });
                        }}
                        className="mt-0.5 rounded"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {sk.skillName}{' '}
                          <span className="font-mono uppercase text-[10px] text-slate-500 dark:text-slate-400">
                            ({sk.classification})
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          &ldquo;{sk.supportingExcerpt}&rdquo;
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Plus className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                <input
                  type="text"
                  value={customSkillInput}
                  onChange={(e) => setCustomSkillInput(e.target.value)}
                  placeholder="Optional missing skills (comma-separated, e.g. Unit Testing, Linux Shell)"
                  className="flex-1 min-w-[240px] px-3 py-2 rounded-xl liquid-input text-xs"
                />
              </div>
            </section>
          )}

          {/* Readiness Overview + Chart + Retrieved Sources */}
          <section className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 fluent-reveal animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                  {activeGoal.company} · {activeGoal.role}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-tabular text-4xl font-extrabold text-slate-900 dark:text-white">
                    {readiness?.skillReadinessScore !== null &&
                    readiness?.skillReadinessScore !== undefined
                      ? `${readiness.skillReadinessScore}%`
                      : 'Pending'}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Skill Readiness
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Assessed {readiness?.assessedSkillsCount ?? 0} of{' '}
                  {readiness?.totalSkillsCount ?? 0} confirmed role skill(s). Unassessed dimensions
                  never penalize your score as zero.
                </p>
              </div>

              <div className="p-3 rounded-2xl liquid-glass-subtle text-[11px] text-slate-600 dark:text-slate-300">
                {readiness?.readinessDisclaimer}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Retrieved Job Sources
                </p>
                {data.sources.map((src) => (
                  <div
                    key={src.id}
                    className="fluent-reveal p-2.5 rounded-2xl liquid-glass-subtle text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {src.sourceTitle}
                      </span>
                      {src.sourceUrl && (
                        <a
                          href={src.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 dark:text-sky-400 hover:underline inline-flex items-center gap-0.5 shrink-0"
                        >
                          <span>Source</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">
                      Retrieved {new Date(src.retrievedAt).toLocaleDateString()} ·{' '}
                      {src.sourceType.replace(/_/g, ' ')}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Required vs. Demonstrated Mastery (Assessed-Only Evidence)
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Sorted by Priority = Gap × Weight
                </span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ left: 10, bottom: 25 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : '#e2e8f0'}
                    />
                    <XAxis
                      dataKey="name"
                      angle={-18}
                      textAnchor="end"
                      height={55}
                      tick={{ fontSize: 10, fill: isDark ? '#94a3b8' : '#475569' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)',
                        borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#e2e8f0',
                        borderRadius: '14px',
                        color: isDark ? '#f1f5f9' : '#0f172a',
                      }}
                    />
                    <Bar
                      dataKey="Required"
                      fill={isDark ? '#334155' : '#cbd5e1'}
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="Demonstrated"
                      fill={isDark ? '#38bdf8' : '#2563eb'}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* 1:4 Skill Assessment Matrix */}
          <section className="animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  1:4 Skill Assessment Matrix
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Conceptual · Theoretical · Practical · Real-World — click a dimension to generate a
                targeted test
              </p>
            </div>

            <div className="space-y-3">
              {skills.map((sk) => (
                <div
                  key={sk.id}
                  className="fluent-reveal p-4 rounded-3xl liquid-glass-subtle space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                          {sk.skillName}
                        </h3>
                        <span
                          className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-lg ${
                            sk.classification === 'required'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/25'
                              : 'bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {sk.classification}
                        </span>
                        {sk.declaredInProfile && (
                          <span className="text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 px-2 py-0.5 rounded-lg">
                            Declared in Profile (Unverified until assessed)
                          </span>
                        )}
                        {sk.linkedConceptName && (
                          <span className="text-[11px] font-medium text-blue-700 dark:text-sky-400">
                            VTU Link: {sk.linkedConceptName}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Source Evidence: &ldquo;{sk.supportingExcerpt}&rdquo;
                      </p>
                    </div>

                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="font-mono-tabular text-lg font-extrabold text-slate-900 dark:text-white">
                        {sk.demonstratedScore !== null ? `${sk.demonstratedScore}%` : 'Not Assessed'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Coverage: {sk.assessedDimensionsCount}/{sk.applicableDimensionsCount} dims ·
                        Target {Math.round(sk.requiredMastery)}%
                      </p>
                      {sk.gap !== null && (
                        <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          Gap: {sk.gap}% · Priority {sk.priorityScore}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Four Dimensions Grid */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {sk.dimensionBreakdown.map((dim) => (
                      <div
                        key={dim.dimension}
                        className="fluent-reveal p-3 rounded-2xl liquid-glass flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            {dim.label}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                            {dim.status === 'not_applicable'
                              ? 'N/A'
                              : dim.score !== null
                                ? `${Math.round(dim.score)}%`
                                : 'Not Assessed'}
                          </span>
                        </div>
                        {dim.applicable && (
                          <button
                            type="button"
                            disabled={generatingSkillId === sk.id}
                            onClick={() => handleLaunchSkillAssessment(sk, dim.dimension)}
                            className="tactile-btn fluent-reveal inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600/12 dark:bg-sky-500/15 hover:bg-blue-600 hover:text-white text-[11px] font-bold text-blue-700 dark:text-sky-300 border border-blue-500/20 transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {generatingSkillId === sk.id
                                ? 'Preparing...'
                                : dim.score === null
                                  ? 'Assess Now'
                                  : 'Re-Assess'}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
