'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Globe,
  Lock,
  Menu,
  Mic,
  Pause,
  Phone,
  PhoneCall,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { CosmicBackdrop } from './CosmicBackdrop';
import { ScaleLogo, triggerLogoMood } from './ScaleLogo';
import { useAuth } from './AuthProvider';
import { ThemeToggle } from './TopBarControls';

const PERSONAS = [
  {
    id: 'ananya',
    name: 'Ananya',
    role: 'Aquaculture',
    title: 'Seed availability & booking',
    subtitle: 'Telugu, Hindi, Tamil, Odia & Bengali calls.',
    accent: 'from-[#061830]/88 via-[#0a2344]/72 to-[#070b14]/92',
    initials: 'AN',
    langTag: 'తెలుగు',
    transcript: [
      { who: 'agent', text: 'నమస్కారం రాజు గారు! SPF Vannamei PL-12 స్టాక్ ఈ వారం సిద్ధంగా ఉంది. మీకు అవసరమా?' },
      { who: 'caller', text: 'అవును, 18 ppt సెలనిటీతో 6 లక్షలు కావాలి.' },
      { who: 'agent', text: 'ధన్యవాదాలు! ప్యాకింగ్ తేదీని నమోదు చేశాము.' },
    ],
  },
  {
    id: 'kavya',
    name: 'Kavya',
    role: 'Healthcare',
    title: 'Appointment confirmation',
    subtitle: 'Clinic reminders, slots & rescheduling.',
    accent: 'from-[#081c2e]/88 via-[#0f304d]/72 to-[#070b14]/92',
    initials: 'KV',
    langTag: 'English',
    transcript: [
      { who: 'agent', text: 'Hello, calling from Sri Sai Clinics to confirm your visit tomorrow at 10:30 AM.' },
      { who: 'caller', text: 'Yes, I will be there. Please keep my slot confirmed.' },
      { who: 'agent', text: 'Confirmed! Please carry your previous reports.' },
    ],
  },
  {
    id: 'arjun',
    name: 'Arjun',
    role: 'Real Estate',
    title: 'Weekend site visit booking',
    subtitle: 'Qualify buyers, budgets & visit dates.',
    accent: 'from-[#1f160e]/88 via-[#312116]/72 to-[#070b14]/92',
    initials: 'AJ',
    langTag: 'हिन्दी',
    transcript: [
      { who: 'agent', text: 'नमस्ते हरीश जी, क्या आप इस वीकेंड साइट विज़िट के लिए आना चाहेंगे?' },
      { who: 'caller', text: 'हाँ, 3 BHK देखने में रुचि है। शनिवार को आऊँगा।' },
      { who: 'agent', text: 'धन्यवाद! लोकेशन पिन WhatsApp पर भेज दिया जाएगा।' },
    ],
  },
  {
    id: 'vikram',
    name: 'Vikram',
    role: 'Auto Service',
    title: 'Service reminder & pickup',
    subtitle: 'Periodic bookings with free pickup slots.',
    accent: 'from-[#0c1424]/88 via-[#192842]/72 to-[#070b14]/92',
    initials: 'VK',
    langTag: 'தமிழ்',
    transcript: [
      { who: 'agent', text: 'வணக்கம், உங்கள் வாகனத்தின் சர்வீஸ் தேதி வந்துவிட்டது. பிக்-அப் தேவையா?' },
      { who: 'caller', text: 'ஆம், நாளை காலை 10 மணிக்கு எடுத்துக் கொள்ளுங்கள்.' },
      { who: 'agent', text: 'சரி, உறுதி செய்யப்பட்டது. நன்றி!' },
    ],
  },
] as const;

const SECTORS = [
  'Aquaculture Hatcheries',
  'Real Estate',
  'Healthcare Clinics',
  'Auto Dealerships',
  'Education',
  'Logistics',
  'Agri Inputs',
  'Financial Collections',
];

const STACK_STEPS = [
  {
    key: 'perception',
    num: '01',
    title: 'Speech perception',
    desc: 'Understands natural regional speech, pauses, and mid-sentence replies across noisy mobile lines.',
    pills: ['Telugu & 5 more', 'Turn-taking', 'No-answer detection'],
  },
  {
    key: 'orchestration',
    num: '02',
    title: 'Topic orchestration',
    desc: 'Follows your step-by-step script order for every sector — from seed booking to clinic confirmation.',
    pills: ['Ordered steps', 'Custom fields', 'Pre-call balance guard'],
  },
  {
    key: 'generation',
    num: '03',
    title: 'Natural response',
    desc: 'Speaks clearly, stays polite, confirms quantities or dates, and logs structured call outcomes automatically.',
    pills: ['Live recordings', 'Full transcripts', 'Excel export'],
  },
];

const LOOP_STEPS = [
  {
    key: 'upload',
    label: 'Upload',
    heading: 'Paste from Excel, WhatsApp, or upload .xlsx',
    body: 'Auto-cleans +91 codes, spaces, dashes, and highlights duplicates or typos inline so non-technical teams fix lists in seconds.',
  },
  {
    key: 'configure',
    label: 'Configure',
    heading: 'Set spoken language per row or all at once',
    body: 'Choose Telugu, English, Hindi, Tamil, Odia, or Bengali per number. Preview exact estimated INR cost before a single call dials.',
  },
  {
    key: 'dial',
    label: 'Dial',
    heading: 'Live one-by-one queue with Pause & Resume',
    body: 'Track called, answered, interested, and no-answer counts in real time. Stop or pause immediately whenever needed.',
  },
  {
    key: 'export',
    label: 'Export',
    heading: 'Structured results, audio, transcript & Excel',
    body: 'Every outcome writes cleanly to columns configured for your sector — ready to filter, play back, and download as .xlsx.',
  },
];

const STORIES = [
  {
    sector: 'Aquaculture Operations',
    quote:
      '“Instead of calling 120 farmers manually before every packing cycle, our desk uploads the sheet, picks Telugu or Hindi per number, and downloads confirmed orders before lunch.”',
    metrics: [
      { value: '6', label: 'Indian languages' },
      { value: '1-click', label: 'Excel export' },
      { value: '₹0', label: 'Billed on no-answer' },
    ],
    author: 'Operations Desk',
    company: 'Coastal Hatcheries · Andhra Pradesh',
  },
  {
    sector: 'Residential Real Estate',
    quote:
      '“We reuse the exact same platform with completely different result fields — visit date, budget range, and unit type — without asking developers to change a line of code.”',
    metrics: [
      { value: '3 min', label: 'Campaign launch' },
      { value: '100%', label: 'Call transcription' },
      { value: '24/7', label: 'Live queue control' },
    ],
    author: 'Sales Lead',
    company: 'Urban Homes Team · Hyderabad',
  },
  {
    sector: 'Healthcare Clinics',
    quote:
      '“Morning reminder calls confirm patient slots automatically in Telugu and English. Front-desk staff spend time helping walk-ins instead of repeating confirmation calls.”',
    metrics: [
      { value: '4 steps', label: 'Guided call flow' },
      { value: 'Live', label: 'Balance ledger' },
      { value: 'Mobile', label: 'Ready on phones' },
    ],
    author: 'Clinic Manager',
    company: 'Regional Diagnostic Desk',
  },
];

const PLATFORM_ROWS = [
  {
    title: 'Smarter outbound, from paste to follow-up',
    body: 'Paste raw contacts from WhatsApp or Excel, assign language per number, preview estimated spend, and launch with instant Pause, Resume, and Stop controls.',
  },
  {
    title: 'One clean workspace per client',
    body: 'Each client logs in with their own ID and sees only their assigned topics, wallet balance, monthly spend, call logs, and Excel downloads.',
  },
  {
    title: 'Topic-aware structured results',
    body: 'Define custom result columns for every industry — packing date, salinity & quantity for hatcheries, visit date & budget for real estate, or slot confirmation for clinics.',
  },
  {
    title: 'Admin margin, pricing & error console',
    body: 'Manage client rates per minute, immutable wallet top-ups, speaking steps, live demo calls, upstream unit costs, and error logs in one private console.',
  },
];

const FAQS = [
  {
    q: 'Which languages can Scale Agent speak on outbound calls?',
    a: 'Scale Agent supports Telugu, English, Hindi, Tamil, Odia, and Bengali. You can apply one language to an entire list or pick a different spoken language for each individual phone number.',
  },
  {
    q: 'How is calling billed?',
    a: 'Billing is prepaid in INR using connected minutes rounded up to the next whole minute, at the per-minute rate assigned to your account. Unanswered and failed calls are never billed.',
  },
  {
    q: 'Do my staff need technical or Excel formatting skills?',
    a: 'No. Staff can copy-paste names and numbers directly from WhatsApp, Excel, or Google Sheets — or upload a CSV/XLSX file. Typos and duplicates are highlighted inline for one-click cleanup.',
  },
  {
    q: 'Can one platform serve multiple industries?',
    a: 'Yes. The admin console manages multiple clients across sectors. Each topic defines its own AI script, speaking steps, and custom result columns.',
  },
  {
    q: 'Is my client data and wallet history kept secure and separate?',
    a: 'Yes. Every client login sees only their own campaigns, contacts, recordings, transcripts, and transactions. Passwords are salted and hashed, and the wallet ledger is strictly append-only.',
  },
  {
    q: 'Does Scale Agent work on mobile phones?',
    a: 'Yes. The entire dashboard adapts cleanly to phone screens with thumb-friendly bottom navigation, stacked mobile cards, and an instant English / Telugu switch.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const dashboardHref = user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/login';

  const [showBanner, setShowBanner] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePersonaIdx, setActivePersonaIdx] = useState(0);
  const [stackMode, setStackMode] = useState<'sequential' | 'instant'>('sequential');
  const [openStackIdx, setOpenStackIdx] = useState(0);
  const [activeLoopKey, setActiveLoopKey] = useState('upload');
  const [storyIdx, setStoryIdx] = useState(0);
  const [openPlatformIdx, setOpenPlatformIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [showAllFaq, setShowAllFaq] = useState(false);

  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoName, setDemoName] = useState('');
  const [demoCompany, setDemoCompany] = useState('');
  const [demoSector, setDemoSector] = useState('Aquaculture');
  const [demoPhone, setDemoPhone] = useState('');
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const persona = PERSONAS[activePersonaIdx];
  const activeLoop = LOOP_STEPS.find((s) => s.key === activeLoopKey) ?? LOOP_STEPS[0];
  const activeStory = STORIES[storyIdx];
  const visibleFaqs = showAllFaq ? FAQS : FAQS.slice(0, 4);

  const openDemoModal = (sector?: string) => {
    if (sector) setDemoSector(sector);
    setDemoFeedback(null);
    setDemoModalOpen(true);
    triggerLogoMood('talking', 2200);
  };

  const handleDemoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setDemoFeedback(null);
    setDemoSubmitting(true);
    try {
      const res = await fetch('/api/public/demo-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: demoName,
          company: demoCompany,
          sector: demoSector,
          phone: demoPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDemoFeedback({ ok: false, text: data.error || 'Please check your phone number.' });
        return;
      }
      setDemoFeedback({
        ok: true,
        text: 'Request received! Our team will schedule a live voice demo call shortly.',
      });
      setDemoName('');
      setDemoCompany('');
      setDemoPhone('');
    } catch {
      setDemoFeedback({ ok: false, text: 'Could not submit right now. Please try again.' });
    } finally {
      setDemoSubmitting(false);
    }
  };

  return (
    <div className="relative isolate min-h-screen text-[var(--text)] overflow-x-clip selection:bg-[#38bdf8]/30 selection:text-white">
      <CosmicBackdrop intensity="hero" />

      {/* 1. Slim Prism Announcement Bar */}
      {showBanner ? (
        <div className="sa-ribbon relative z-40 h-10 bg-gradient-to-r from-[#0b1f3f]/90 via-[#154580]/85 to-[#2c1d18]/90 backdrop-blur-md border-b border-white/10 text-[#f5f7fb] flex items-center justify-center px-10 text-xs font-medium">
          <div className="flex items-center gap-2 truncate">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8] shrink-0" />
            <span className="truncate">
              Scale Agent now supports 6 Indian languages with live Telugu outbound operations.
            </span>
            <Link
              href={dashboardHref}
              className="hidden sm:inline-flex items-center gap-1 underline underline-offset-2 text-white hover:text-[#bae6fd] shrink-0 ml-1"
            >
              Launch workspace <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setShowBanner(false)}
            aria-label="Close announcement"
            className="absolute right-3 p-1 text-white/60 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* 2. Sticky Floating Frosted Glass Pill Navbar (crafted for animated mascot) */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <nav
          className="pointer-events-auto relative max-w-[1220px] mx-auto h-[62px] sm:h-[70px] pl-2.5 pr-3 sm:pl-4 sm:pr-4.5 rounded-full bg-[var(--surface)] backdrop-blur-2xl border border-[var(--border-strong)] shadow-[var(--specular),0_16px_44px_rgba(0,0,0,0.34)] flex items-center justify-between gap-3 overflow-visible"
          aria-label="Main navigation"
        >
          {/* Left: Mascot + Wordmark (mascot clickable for moods, wordmark links home) */}
          <div className="flex items-center gap-6 min-w-0 shrink-0">
            <div className="relative flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div className="relative flex items-center justify-center shrink-0">
                <span
                  className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.32)_0%,rgba(253,186,116,0.12)_55%,transparent_75%)] blur-md scale-125"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline-flex relative -my-2">
                  <ScaleLogo size={54} />
                </span>
                <span className="sm:hidden relative -my-1.5">
                  <ScaleLogo size={42} />
                </span>
              </div>
              <Link
                href="/"
                className="text-[15.5px] sm:text-[17px] leading-none tracking-[-0.03em] whitespace-nowrap shrink-0"
              >
                <span className="font-bold text-[var(--text)]">Scale</span>
                <span className="font-medium text-[var(--text-muted)] ml-[2px]">Agent</span>
              </Link>
            </div>

            <div className="hidden lg:flex items-center gap-1 pl-4 border-l border-[var(--border)] text-[13px] font-medium text-[var(--text-secondary)]">
              <a
                href="#capabilities"
                className="px-3 py-1.5 rounded-full hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                Product
              </a>
              <a
                href="#voice-stack"
                className="px-3 py-1.5 rounded-full hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                Voice Stack
              </a>
              <a
                href="#platform"
                className="px-3 py-1.5 rounded-full hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                Platform
              </a>
              <a
                href="#security"
                data-agent-mood="wink"
                className="px-3 py-1.5 rounded-full hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                Security
              </a>
              <a
                href="#faq"
                className="px-3 py-1.5 rounded-full hover:text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                FAQ
              </a>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <Link
              href={dashboardHref}
              data-agent-mood="wink"
              className="inline-flex items-center justify-center h-9 sm:h-9.5 px-4 rounded-full text-[13px] font-semibold sm:font-medium bg-[var(--primary)] sm:bg-transparent text-[var(--primary-text)] sm:text-[var(--text)] hover:bg-[var(--primary-hover)] sm:hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap shadow-[0_6px_20px_rgba(56,189,248,0.2)] sm:shadow-none"
            >
              {user ? 'Dashboard' : 'Login'}
            </Link>
            <button
              type="button"
              data-agent-mood="happy"
              onClick={() => openDemoModal()}
              className="hidden md:inline-flex items-center justify-center h-9.5 px-4.5 rounded-full text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--surface-muted)] text-[var(--text)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Book a demo
            </button>
            <Link
              href={dashboardHref}
              data-agent-mood="talking"
              className="hidden sm:inline-flex items-center justify-center h-9.5 px-5 rounded-full text-[13px] font-semibold bg-[var(--primary)] text-[var(--primary-text)] hover:bg-[var(--primary-hover)] transition-colors whitespace-nowrap shadow-[0_6px_20px_rgba(56,189,248,0.2)]"
            >
              {user ? 'Open app' : 'Start calling'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden h-9.5 w-9.5 rounded-full inline-flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </nav>

        {/* Mobile Nav Dropdown */}
        {mobileMenuOpen ? (
          <div className="pointer-events-auto lg:hidden max-w-[1200px] mx-auto mt-2 p-4 rounded-2xl bg-[var(--surface-elevated)] backdrop-blur-2xl border border-[var(--border-strong)] shadow-[var(--shadow-lg)] flex flex-col gap-2 text-sm font-medium">
            {[
              ['#capabilities', 'Product'],
              ['#voice-stack', 'Voice Stack'],
              ['#platform', 'Platform'],
              ['#security', 'Security'],
              ['#faq', 'FAQ'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
              >
                {label}
              </a>
            ))}
            <div className="pt-2 mt-1 border-t border-[var(--border)] flex items-center gap-2">
              <ThemeToggle />
              <Link
                href={dashboardHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 h-10 rounded-full border border-[var(--border-strong)] flex items-center justify-center text-xs font-semibold text-[var(--text)]"
              >
                {user ? 'Open app' : 'Start calling'}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openDemoModal();
                }}
                className="flex-1 h-10 rounded-full bg-[var(--primary)] text-[var(--primary-text)] flex items-center justify-center text-xs font-semibold cursor-pointer"
              >
                Book a demo
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main className="relative z-10">
        {/* 1. Asymmetric 2-Column Hero */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] backdrop-blur-xl text-xs font-medium text-[var(--text-secondary)] shadow-[var(--specular)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>6 Indian languages</span>
                <span className="opacity-40">&middot;</span>
                <span className="font-mono text-[11px] font-semibold text-[var(--coral-badge-text)]">Prepaid INR</span>
              </div>

              <h1 className="font-display text-[50px] sm:text-[66px] lg:text-[74px] leading-[0.97] tracking-[-0.025em] text-[var(--text)] drop-shadow-[0_4px_24px_rgba(0,0,0,0.3)]">
                Next-gen AI voice agents for high-volume business calling
              </h1>

              <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[var(--text-secondary)] max-w-lg">
                Scale Agent helps aquaculture hatcheries and multi-sector teams upload lists, choose each caller&apos;s spoken language, run live outbound campaigns, and export clean Excel outcomes.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center justify-center gap-2 h-11.5 px-6.5 rounded-full bg-[var(--primary)] text-[var(--primary-text)] text-sm font-semibold hover:bg-[var(--primary-hover)] transition-colors shadow-[0_10px_28px_rgba(56,189,248,0.2)]"
                >
                  {user ? 'Go to dashboard' : 'Start calling'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => openDemoModal()}
                  className="inline-flex items-center justify-center gap-2 h-11.5 px-6.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] backdrop-blur-xl text-[var(--text)] text-sm font-semibold hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shadow-[var(--specular)]"
                >
                  Book a demo
                </button>
              </div>
            </div>

            {/* Right Interactive Live-Call Card (Cosmic Prism in Dark · Risograph Crosshatch in Light) */}
            <div className="lg:col-span-6">
              <div
                className={`relative rounded-[26px] p-5 sm:p-6 min-h-[470px] sm:min-h-[520px] flex flex-col justify-between bg-gradient-to-br ${persona.accent} backdrop-blur-2xl border border-white/20 text-white overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_28px_72px_rgba(15,41,66,0.34)] transition-all duration-500`}
              >
                {/* Light-mode tactile vintage cross-hatch cloud engraving inside call card */}
                <img
                  src="/images/light-crosshatch.jpg"
                  alt=""
                  aria-hidden="true"
                  className="only-light pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-55 mix-blend-luminosity"
                />
                <div
                  className="only-light pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0f2f4d]/72 via-[#194a73]/54 to-[#0d2236]/82"
                  aria-hidden="true"
                />

                <div
                  className="only-dark absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#38bdf8]/22 blur-3xl pointer-events-none"
                  aria-hidden="true"
                />
                <div
                  className="only-dark absolute -left-24 -bottom-24 h-64 w-64 rounded-full bg-[#fdba74]/16 blur-3xl pointer-events-none"
                  aria-hidden="true"
                />

                {/* Top Row: Persona Selector Avatars */}
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {PERSONAS.map((p, idx) => {
                      const active = idx === activePersonaIdx;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setActivePersonaIdx(idx);
                            triggerLogoMood('talking', 1600);
                          }}
                          title={`${p.name} — ${p.role}`}
                          className={`h-10 px-2.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? 'bg-white text-[#060911] border-white shadow-md'
                              : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/18'
                          }`}
                        >
                          <span className="h-6 w-6 rounded-full bg-black/15 flex items-center justify-center text-[10px] font-mono font-bold">
                            {p.initials}
                          </span>
                          <span className="hidden sm:inline">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/12 border border-white/20 text-[11px] font-medium">
                    {persona.langTag}
                  </span>
                </div>

                {/* Middle: Live Transcript Bubbles + Luminous Starlight Waveform */}
                <div className="relative z-10 my-6 space-y-3">
                  <div className="flex items-center justify-center gap-1.5 h-10 mb-4" aria-hidden="true">
                    {[0.1, 0.3, 0.0, 0.25, 0.5, 0.15, 0.4, 0.05, 0.35, 0.2, 0.45, 0.12].map((delay, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full animate-wave-bar"
                        style={{
                          height: `${18 + (i % 4) * 7}px`,
                          animationDelay: `${delay}s`,
                          background: i % 5 === 0 ? '#fdba74' : '#7dd3fc',
                        }}
                      />
                    ))}
                  </div>

                  {persona.transcript.map((turn, idx) => (
                    <div
                      key={`${persona.id}-${idx}`}
                      className={`flex ${turn.who === 'agent' ? 'justify-start' : 'justify-end'}`}
                    >
                      <div
                        className={`max-w-[88%] px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed backdrop-blur-md ${
                          turn.who === 'agent'
                            ? 'bg-white/12 border border-white/18 text-white rounded-tl-sm'
                            : 'bg-[#f5f7fb] text-[#060911] rounded-tr-sm shadow-sm'
                        }`}
                      >
                        {turn.text}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bottom Bar */}
                <div className="relative z-10 pt-4 border-t border-white/14 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">{persona.title}</div>
                    <div className="text-xs text-white/75">{persona.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDemoModal(persona.role)}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white text-[#060911] text-xs font-semibold hover:bg-[#e0f2fe] transition-colors cursor-pointer shrink-0 shadow-md"
                  >
                    <PhoneCall className="h-3.5 w-3.5 text-[#0284c7]" />
                    Get a call from {persona.name}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Frosted Sector Marquee */}
        <section className="border-y border-[var(--border)] bg-[var(--surface)] backdrop-blur-xl py-8">
          <p className="text-center text-xs font-medium text-[var(--text-muted)] mb-5 px-4">
            Built for high-volume outbound voice operations across Indian industries
          </p>
          <div className="relative overflow-hidden">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 bg-gradient-to-r from-[var(--bg)]/70 to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 bg-gradient-to-l from-[var(--bg)]/70 to-transparent z-10" />
            <div className="animate-marquee gap-12 sm:gap-16 items-center px-6">
              {[...SECTORS, ...SECTORS].map((sector, idx) => (
                <span
                  key={`${sector}-${idx}`}
                  className="text-sm sm:text-[15px] font-semibold tracking-[-0.02em] text-[var(--text-secondary)] whitespace-nowrap"
                >
                  {sector}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 3. 6-Card Frosted Bento Capabilities Grid */}
        <section id="capabilities" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
                Outbound complexity, handled
              </div>
              <h2 className="font-display text-4xl sm:text-[52px] leading-[1.03] tracking-[-0.02em] text-[var(--text)]">
                AI voice agents built for real-world operations
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm sm:text-[15px] leading-relaxed text-[var(--text-secondary)]">
              Running thousands of regional calls takes more than speech. Scale Agent handles bulk cleanup, per-number language selection, live pause/stop queues, and verified wallet accounting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {/* Bento 1 */}
            <div className="sa-card p-6 flex flex-col justify-between min-h-[340px]">
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                  <span>PASTED LIST</span>
                  <span className="text-[var(--success-text)] bg-[var(--success-bg)] border border-[var(--success-border)] px-2 py-0.5 rounded-full">
                    3 valid
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[var(--text-secondary)] space-y-1.5">
                  <div className="flex justify-between">
                    <span>Venkateswara Rao</span>
                    <span className="text-[var(--success-text)]">98481 23401</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Rajesh Kumar</span>
                    <span className="text-[var(--success-text)]">98491 23403</span>
                  </div>
                  <div className="flex justify-between text-[var(--danger-text)]">
                    <span>Bad Entry</span>
                    <span>98480 (flagged)</span>
                  </div>
                </div>
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[var(--text)]">Bulk Paste & Excel Upload</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Paste straight from WhatsApp or Sheets, or upload .xlsx/.csv. Fixes +91 formatting and lets you edit typos inline.
                </p>
              </div>
            </div>

            {/* Bento 2 — Prism Highlight (Dark) · Dithered Halftone Cloud Print (Light) */}
            <div className="relative overflow-hidden rounded-[18px] p-6 bg-gradient-to-br from-[#0c264a]/80 via-[#0d1c33]/75 to-[#2b1a14]/70 backdrop-blur-2xl border border-[#38bdf8]/28 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),var(--shadow-sm)] flex flex-col justify-between min-h-[340px]">
              <img
                src="/images/light-halftone.jpg"
                alt=""
                aria-hidden="true"
                className="only-light pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-90"
              />
              <div
                className="only-light pointer-events-none absolute inset-0 bg-gradient-to-b from-[#17467a]/35 via-[#17467a]/45 to-[#0f2942]/86"
                aria-hidden="true"
              />
              <div className="relative z-10 grid grid-cols-2 gap-2">
                {['తెలుగు', 'English', 'हिन्दी', 'தமிழ்', 'ଓଡ଼ିଆ', 'বাংলা'].map((l, i) => (
                  <div
                    key={l}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      i === 0
                        ? 'bg-[#f5f7fb] text-[#05080f] shadow-sm'
                        : 'bg-white/15 backdrop-blur-md text-white border border-white/25'
                    }`}
                  >
                    <span>{l}</span>
                    {i === 0 ? <Check className="h-3.5 w-3.5 text-[#0284c7]" /> : null}
                  </div>
                ))}
              </div>
              <div className="relative z-10 pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-white">6 Indian Languages Per Number</h3>
                <p className="text-sm text-[#dbeafe] leading-relaxed">
                  Choose a single language for the entire batch or set a different spoken language on every individual row.
                </p>
              </div>
            </div>

            {/* Bento 3 */}
            <div className="sa-card p-6 flex flex-col justify-between min-h-[340px]">
              <div className="rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-[var(--success-text)]">
                    <span className="h-2 w-2 rounded-full bg-[#34d399] animate-pulse-soft" />
                    Calling live
                  </span>
                  <span className="font-mono text-[var(--text-muted)]">42 / 60</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full w-[70%] bg-gradient-to-r from-[#38bdf8] to-[#fdba74] rounded-full" />
                </div>
                <div className="flex gap-2">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--text)]">
                    <Pause className="h-3 w-3" /> Pause
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] text-[11px] font-semibold">
                    Stop
                  </span>
                </div>
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[var(--text)]">Live Queue Controls</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Calls dial one by one with live counters, smooth progress bars, and instant Pause, Resume, or Stop actions.
                </p>
              </div>
            </div>

            {/* Bento 4 */}
            <div className="rounded-[18px] p-6 bg-[#070b14]/88 backdrop-blur-2xl text-[#f3f5fa] border border-white/14 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),var(--shadow-sm)] flex flex-col justify-between min-h-[340px]">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 font-mono text-[11px] leading-relaxed text-[#cbd5e1] space-y-1">
                <div className="text-[#7dd3fc]">topic_schema.json</div>
                <div>{`{`}</div>
                <div className="pl-3">&quot;interested&quot;: <span className="text-[#fdba74]">true</span>,</div>
                <div className="pl-3">&quot;packingDate&quot;: <span className="text-[#6ee7b7]">&quot;2026-12-30&quot;</span>,</div>
                <div className="pl-3">&quot;salinity&quot;: <span className="text-[#6ee7b7]">&quot;18 ppt&quot;</span>,</div>
                <div className="pl-3">&quot;quantity&quot;: <span className="text-[#fdba74]">6</span></div>
                <div>{`}`}</div>
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-white">Custom Topics & Scripts</h3>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  Create reusable topics with step-by-step speaking instructions and sector-specific result columns from Admin.
                </p>
              </div>
            </div>

            {/* Bento 5 */}
            <div className="sa-card p-6 flex flex-col justify-between min-h-[340px]">
              <div className="space-y-2">
                {[
                  { icon: Play, label: 'Call recording', meta: '1:38 WAV' },
                  { icon: CheckCircle2, label: 'Transcript captured', meta: 'Telugu' },
                  { icon: FileSpreadsheet, label: 'Exported to Excel', meta: '.xlsx' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)]"
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
                        <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
                        {item.label}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">{item.meta}</span>
                    </div>
                  );
                })}
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[var(--text)]">Recordings & Transcripts</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Filter every call outcome, listen directly in the dashboard, read speaker-labeled transcripts, and download Excel.
                </p>
              </div>
            </div>

            {/* Bento 6 */}
            <div className="sa-card p-6 flex flex-col justify-between min-h-[340px]">
              <div className="flex flex-wrap gap-2">
                {[
                  'Pre-call cost estimate',
                  'Balance guard',
                  'Append-only ledger',
                  'Connected-minute billing',
                  'Admin margin tracking',
                  'Live error audit',
                ].map((pill) => (
                  <span
                    key={pill}
                    className="px-3 py-1.5 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-xs font-medium text-[var(--text-secondary)]"
                  >
                    {pill}
                  </span>
                ))}
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[var(--text)]">And more</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                  Everything reseller agencies and operational teams need to run multi-client calling safely at scale.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Voice Intelligence Stack */}
        <section id="voice-stack" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="space-y-2.5 mb-10 max-w-2xl">
            <div className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
              Built for natural Indian speech
            </div>
            <h2 className="font-display text-4xl sm:text-[52px] leading-[1.03] tracking-[-0.02em] text-[var(--text)]">
              The intelligence behind every conversation.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Starlight Acoustic Orb Stage */}
            <div className="lg:col-span-6 sa-card min-h-[390px] flex flex-col items-center justify-center p-8 relative overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(56,189,248,0.22)_0%,rgba(253,186,116,0.08)_38%,transparent_70%)]"
                aria-hidden="true"
              />
              <div className="relative h-48 w-48 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#2563eb]/45 via-[#38bdf8]/35 to-[#fdba74]/35 blur-2xl animate-orb" />
                <div className="relative h-32 w-32 rounded-full bg-gradient-to-br from-[#0ea5e9] via-[#1d4ed8] to-[#0b1120] border border-white/30 shadow-[0_0_50px_rgba(56,189,248,0.45)] flex items-center justify-center animate-star">
                  <Mic className="h-9 w-9 text-white" strokeWidth={1.7} />
                </div>
              </div>
              <div className="relative z-10 mt-6 px-4 py-3 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border)] shadow-md flex items-center gap-3 max-w-xs w-full">
                <span className="h-8 w-8 rounded-full bg-[var(--info-bg)] border border-[var(--info-border)] text-[var(--info-text)] flex items-center justify-center shrink-0">
                  <Globe className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[var(--text)]">
                    {stackMode === 'sequential' ? 'Step-by-step flow' : 'Instant response'}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Clear regional pronunciation on mobile lines
                  </div>
                </div>
              </div>
            </div>

            {/* Right Accordion */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex p-1 rounded-full bg-[var(--surface)] border border-[var(--border)]">
                {(['sequential', 'instant'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStackMode(m)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
                      stackMode === m
                        ? 'bg-[var(--primary)] text-[var(--primary-text)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {STACK_STEPS.map((step, idx) => {
                  const open = idx === openStackIdx;
                  return (
                    <button
                      key={step.key}
                      type="button"
                      onClick={() => setOpenStackIdx(idx)}
                      className="w-full text-left py-4 cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                          {step.num}
                        </span>
                        <span className="text-base font-semibold text-[var(--text)]">{step.title}</span>
                      </div>
                      {open ? (
                        <div className="mt-2 pl-7 space-y-3">
                          <p className="text-sm text-[var(--text-muted)] leading-relaxed">{step.desc}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {step.pills.map((p) => (
                              <span
                                key={p}
                                className="px-2.5 py-1 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] text-[11px] font-medium text-[var(--text-secondary)]"
                              >
                                {p}
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-baseline gap-3">
                <span className="font-mono text-lg font-semibold text-[var(--text)]">~600ms</span>
                <span className="text-xs text-[var(--text-muted)]">
                  Target response rhythm to keep conversations natural.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Split Editorial Statement Banner */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 text-center space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-7">
            <span className="font-display text-4xl sm:text-6xl tracking-[-0.025em] text-[var(--text)]">
              Built for
            </span>
            <div className="flex items-center -space-x-3">
              {[
                { label: 'AQ', bg: 'bg-[#0284c7] text-white' },
                { label: 'RE', bg: 'bg-[#f5f7fb] text-[#05080f]' },
                { label: 'HC', bg: 'bg-[#fb923c] text-[#05080f]' },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full ${b.bg} ring-4 ring-[#05080f]/80 flex items-center justify-center font-mono text-xs font-bold shadow-lg`}
                >
                  {b.label}
                </div>
              ))}
            </div>
            <span className="font-display text-4xl sm:text-6xl italic tracking-[-0.025em] text-[var(--text)]">
              every sector
            </span>
          </div>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
            Non-technical operators launch calls in minutes. Resellers control topics, scripts, voices, pricing, and margins from one private console.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={dashboardHref}
              className="inline-flex items-center h-10.5 px-5.5 rounded-full bg-[var(--primary)] text-[var(--primary-text)] text-xs font-semibold hover:bg-[var(--primary-hover)]"
            >
              {user ? 'Open dashboard' : 'Start calling'}
            </Link>
            <button
              type="button"
              onClick={() => openDemoModal()}
              className="inline-flex items-center h-10.5 px-5.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] backdrop-blur-xl text-[var(--text)] text-xs font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              Talk to Scale Agent
            </button>
          </div>
        </section>

        {/* 6. 4-Step Operational Loop */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
          <div className="relative overflow-hidden rounded-[28px] p-6 sm:p-12 lg:p-16 border border-[var(--border-strong)] space-y-10 bg-[#070d19]/72 backdrop-blur-2xl shadow-[var(--specular),var(--shadow-lg)]">
            <img
              src="/images/cosmic-prism-desktop.jpg"
              alt=""
              aria-hidden="true"
              className="only-dark pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <img
              src="/images/light-crosshatch.jpg"
              alt=""
              aria-hidden="true"
              className="only-light pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-88"
            />
            <div
              className="only-dark pointer-events-none absolute inset-0 bg-gradient-to-b from-[#05080f]/55 via-transparent to-[#05080f]/75"
              aria-hidden="true"
            />
            <div
              className="only-light pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0e2d4a]/48 via-[#0e2d4a]/24 to-[#0b233a]/58"
              aria-hidden="true"
            />

            <div className="relative z-10 text-center max-w-2xl mx-auto space-y-3">
              <div className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#7dd3fc]">
                The operational loop
              </div>
              <h2 className="font-display text-3xl sm:text-[54px] leading-[1.03] tracking-[-0.02em] text-white">
                From contact sheet to confirmed orders in four calm steps.
              </h2>
            </div>

            <div className="relative z-10 flex flex-wrap justify-center gap-2">
              {LOOP_STEPS.map((s) => {
                const active = s.key === activeLoopKey;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setActiveLoopKey(s.key)}
                    className={`px-5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#f5f7fb] text-[#05080f] border-white shadow-md'
                        : 'bg-white/10 text-white/85 border-white/20 hover:bg-white/18'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            <div className="relative z-10 max-w-3xl mx-auto rounded-2xl bg-[#070b14]/78 backdrop-blur-2xl border border-white/16 p-6 sm:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_18px_48px_rgba(0,0,0,0.42)] space-y-3 text-center">
              <h3 className="text-xl sm:text-2xl font-semibold text-white">
                {activeLoop.heading}
              </h3>
              <p className="text-sm sm:text-base text-[#cbd5e1] leading-relaxed max-w-xl mx-auto">
                {activeLoop.body}
              </p>
            </div>
          </div>
        </section>

        {/* 7. Sector Story Carousel */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="flex items-end justify-between gap-4 mb-10">
            <h2 className="font-display text-4xl sm:text-[50px] leading-[1.05] tracking-[-0.02em] text-[var(--text)]">
              Voice operations built for scale
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStoryIdx((i) => (i - 1 + STORIES.length) % STORIES.length)}
                aria-label="Previous story"
                className="h-10 w-10 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setStoryIdx((i) => (i + 1) % STORIES.length)}
                aria-label="Next story"
                className="h-10 w-10 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[24px] p-6 sm:p-10 sa-card">
            <div className="lg:col-span-8 space-y-6">
              <span className="inline-block px-3 py-1 rounded-full bg-[var(--info-bg)] border border-[var(--info-border)] text-xs font-semibold text-[var(--info-text)]">
                {activeStory.sector}
              </span>
              <blockquote className="text-xl sm:text-2xl leading-[1.4] font-medium tracking-[-0.02em] text-[var(--text)]">
                {activeStory.quote}
              </blockquote>
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[var(--border)]">
                {activeStory.metrics.map((m) => (
                  <div key={m.label}>
                    <div className="font-mono text-2xl sm:text-3xl font-bold text-[var(--text)]">
                      {m.value}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-1">{m.label}</div>
                  </div>
                ))}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text)]">{activeStory.author}</span> &middot;{' '}
                {activeStory.company}
              </div>
            </div>
            <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#0c1d38]/90 via-[#080d18]/90 to-[#1f1612]/88 border border-white/15 text-white p-6 space-y-4">
              <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#7dd3fc]">
                Live Snapshot
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between border-b border-white/10 pb-2">
                  <span className="text-white/65">Languages</span>
                  <span className="font-mono">6 active</span>
                </div>
                <div className="flex justify-between border-b border-white/10 pb-2">
                  <span className="text-white/65">Billing</span>
                  <span className="font-mono">INR / min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/65">Export</span>
                  <span className="font-mono">.xlsx</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openDemoModal()}
                className="w-full h-10 rounded-full bg-[#f5f7fb] text-[#05080f] text-xs font-semibold hover:bg-[#e0f2fe] cursor-pointer"
              >
                Request live demo call
              </button>
            </div>
          </div>
        </section>

        {/* 8. Complete Platform Accordion + Dashboard Preview */}
        <section id="platform" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="space-y-2.5 mb-10 max-w-2xl">
            <div className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
              One platform, client & admin
            </div>
            <h2 className="font-display text-4xl sm:text-[52px] leading-[1.03] tracking-[-0.02em] text-[var(--text)]">
              The complete outbound dashboard, built around voice.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {PLATFORM_ROWS.map((row, idx) => {
                const open = idx === openPlatformIdx;
                return (
                  <button
                    key={row.title}
                    type="button"
                    onClick={() => setOpenPlatformIdx(idx)}
                    className="w-full text-left py-4 cursor-pointer"
                  >
                    <div className="text-base font-semibold text-[var(--text)]">{row.title}</div>
                    {open ? (
                      <div className="mt-2 space-y-3">
                        <p className="text-sm text-[var(--text-muted)] leading-relaxed">{row.body}</p>
                        <div className="h-[2px] w-full bg-[var(--surface-muted)] overflow-hidden rounded-full">
                          <div className="h-full w-2/3 bg-gradient-to-r from-[#38bdf8] to-[#fdba74]" />
                        </div>
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-[24px] p-5 sm:p-7 sa-card">
              <div className="rounded-xl bg-[#070c16]/85 border border-white/12 overflow-hidden shadow-lg text-[#f5f7fb]">
                <div className="h-10 px-4 bg-white/[0.04] border-b border-white/10 flex items-center justify-between text-xs">
                  <span className="font-semibold">Scale Agent · Live Batch</span>
                  <span className="font-mono text-[#7dd3fc]">● Running</span>
                </div>
                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { k: 'Dialed', v: '384' },
                      { k: 'Connected', v: '268' },
                      { k: 'Interested', v: '142' },
                    ].map((m) => (
                      <div key={m.k} className="p-3 rounded-xl bg-white/[0.05] border border-white/10">
                        <div className="text-[11px] text-[#93a2b8]">{m.k}</div>
                        <div className="font-mono text-xl font-bold mt-0.5">{m.v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      ['Venkateswara Rao', 'తెలుగు', '18 ppt · 6L', 'Interested'],
                      ['Rajesh Kumar', 'हिन्दी', '15 ppt · 8L', 'Interested'],
                      ['Subba Rao', 'తెలుగు', '—', 'No answer'],
                    ].map(([name, lng, details, st]) => (
                      <div
                        key={name}
                        className="flex items-center justify-between py-2.5 border-b border-white/10 last:border-0"
                      >
                        <div>
                          <div className="font-semibold">{name}</div>
                          <div className="text-[#93a2b8]">
                            {lng} · {details}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            st === 'Interested'
                              ? 'bg-[#10b981]/18 border-[#6ee7b7]/30 text-[#6ee7b7]'
                              : 'bg-[#f43f5e]/18 border-[#fda4af]/30 text-[#fda4af]'
                          }`}
                        >
                          {st}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 9. Security & Privacy Card */}
        <section id="security" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
          <div className="rounded-[28px] p-8 sm:p-14 bg-gradient-to-br from-[#070b14]/90 via-[#0b1830]/82 to-[#171214]/88 backdrop-blur-2xl border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),var(--shadow-lg)] text-[#f3f5fa] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <h2 className="font-display text-4xl sm:text-[48px] leading-[1.06] tracking-[-0.02em] text-white">
                Security, tenant isolation & billing integrity
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#cbd5e1]">
                Built for real multi-client operations. Credentials, wholesale voice costs, and API keys stay strictly on your server — never exposed to client browsers.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                {['Cloud Firestore', 'Hashed Auth', 'HMAC Webhooks', 'Append-Only'].map((badge) => (
                  <div
                    key={badge}
                    className="px-3 py-2.5 rounded-xl bg-white/6 border border-white/12 text-center font-mono text-[10px] uppercase tracking-[0.06em] text-white/90"
                  >
                    {badge}
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { icon: Lock, title: 'Isolated Client Workspaces', desc: 'Each login strictly sees only its own contacts, calls, balance, and Excel reports.' },
                { icon: Wallet, title: 'Immutable Wallet Ledger', desc: 'Every credit and rounded-up minute debit appends permanently with before/after balance.' },
                { icon: ShieldCheck, title: 'Server-Only Voice Keys', desc: 'All outbound API dispatches and webhook signature checks happen strictly server-side.' },
                { icon: Upload, title: 'Role-Based Admin Control', desc: 'Manage topics, scripts, voices, pricing, margins, and error logs from one private view.' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="p-4 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2"
                  >
                    <span className="h-8 w-8 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/30 text-[#7dd3fc] flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#9aa8be]">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 10. Closing CTA Banner */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 sm:py-32 text-center relative overflow-hidden">
          <div className="relative z-10 space-y-6 max-w-2xl mx-auto">
            <h2 className="font-display text-4xl sm:text-[64px] leading-[1.02] tracking-[-0.025em] text-[var(--text)]">
              Launch your first AI voice campaign today
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)]">
              Upload your list, choose each contact&apos;s spoken language, and see structured outcomes in minutes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openDemoModal()}
                className="inline-flex items-center h-11.5 px-6.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] backdrop-blur-xl text-[var(--text)] text-sm font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Book a demo
              </button>
              <Link
                href={dashboardHref}
                className="inline-flex items-center h-11.5 px-6.5 rounded-full bg-[var(--primary)] text-[var(--primary-text)] text-sm font-semibold hover:bg-[var(--primary-hover)] shadow-[0_10px_28px_rgba(56,189,248,0.2)]"
              >
                {user ? 'Open dashboard' : 'Login to dashboard'}
              </Link>
            </div>
          </div>
        </section>

        {/* 11. FAQ Accordion */}
        <section id="faq" className="max-w-[720px] mx-auto px-4 sm:px-6 pb-24">
          <h2 className="font-display text-4xl sm:text-[46px] tracking-[-0.02em] text-center text-[var(--text)] mb-10">
            Frequently asked questions
          </h2>
          <div className="sa-card px-5 sm:px-8 divide-y divide-[var(--border)]">
            {visibleFaqs.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-medium text-[var(--text)]">{item.q}</span>
                    <span className="h-8 w-8 rounded-full bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center shrink-0 text-[var(--text)]">
                      <Plus
                        className={`h-4 w-4 transition-transform ${open ? 'rotate-45' : ''}`}
                      />
                    </span>
                  </button>
                  {open ? (
                    <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] pr-10">{item.a}</p>
                  ) : null}
                </div>
              );
            })}
          </div>
          {FAQS.length > 4 ? (
            <div className="text-center mt-8">
              <button
                type="button"
                onClick={() => setShowAllFaq((v) => !v)}
                className="h-10 px-5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                {showAllFaq ? 'Show Less' : 'Show More'}
              </button>
            </div>
          ) : null}
        </section>
      </main>

      {/* 12. Rounded-Top Frosted Mega Footer (Halftone Cloud Wash in Light Mode) */}
      <footer className="relative z-10 max-w-[1200px] mx-auto px-2 sm:px-6">
        <div className="relative rounded-t-[28px] bg-[var(--surface)] backdrop-blur-2xl border border-b-0 border-[var(--border)] shadow-[var(--specular)] px-6 sm:px-12 pt-14 pb-10 space-y-12 overflow-hidden">
          <img
            src="/images/light-halftone.jpg"
            alt=""
            aria-hidden="true"
            className="only-light pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-multiply"
          />
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[var(--border)]">
            <h3 className="md:col-span-3 font-display text-3xl text-[var(--text-muted)]">Platform</h3>
            <div className="md:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm text-[var(--text-secondary)]">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Workspace</div>
                <div><Link href={dashboardHref} className="hover:text-[var(--text)]">Client Login</Link></div>
                <div><Link href="/dashboard" className="hover:text-[var(--text)]">Dashboard</Link></div>
                <div><Link href="/campaigns/new" className="hover:text-[var(--text)]">Bulk Campaigns</Link></div>
                <div><Link href="/results" className="hover:text-[var(--text)]">Results & Export</Link></div>
              </div>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Capabilities</div>
                <div><a href="#capabilities" className="hover:text-[var(--text)]">Paste & Excel Import</a></div>
                <div><a href="#capabilities" className="hover:text-[var(--text)]">6 Indian Languages</a></div>
                <div><a href="#voice-stack" className="hover:text-[var(--text)]">Speech Pipeline</a></div>
                <div><a href="#security" className="hover:text-[var(--text)]">Wallet Guard</a></div>
              </div>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Operations</div>
                <div><Link href="/admin" className="hover:text-[var(--text)]">Admin Console</Link></div>
                <div><button type="button" onClick={() => openDemoModal()} className="hover:text-[var(--text)] cursor-pointer">Request Demo</button></div>
                <div><a href="#faq" className="hover:text-[var(--text)]">FAQ</a></div>
              </div>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[var(--border)]">
            <h3 className="md:col-span-3 font-display text-3xl text-[var(--text-muted)]">Sectors</h3>
            <div className="md:col-span-9 flex flex-wrap gap-x-8 gap-y-2.5 text-sm text-[var(--text-secondary)]">
              {SECTORS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => openDemoModal(s)}
                  className="hover:text-[var(--text)] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-muted)]">
            <span>&copy; {new Date().getFullYear()} Scale Agent. All rights reserved.</span>
            <span>Multilingual AI Voice Operations &middot; Built for India</span>
          </div>

          <div
            className="relative z-10 font-display text-[clamp(56px,14vw,180px)] leading-[0.82] tracking-[-0.04em] text-[var(--text)]/[0.08] select-none text-center -mb-6 pt-2"
            aria-hidden="true"
          >
            Scale Agent
          </div>
        </div>
      </footer>

      {/* Persistent Bottom-Right Demo Call Pill (double-ring like editorial voice widgets) */}
      <button
        type="button"
        onClick={() => openDemoModal()}
        aria-label="Request a demo call"
        className="fixed right-5 bottom-5 z-30 h-14 w-14 rounded-full bg-[var(--primary)] text-[var(--primary-text)] ring-4 ring-white/20 shadow-[0_12px_32px_rgba(56,189,248,0.35)] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
      >
        <Phone className="h-5 w-5" />
      </button>

      {/* Public Demo Request Modal */}
      {demoModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#02050c]/70 backdrop-blur-md"
          onClick={() => setDemoModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-[var(--surface-elevated)] backdrop-blur-2xl border border-[var(--border-strong)] rounded-t-3xl sm:rounded-3xl p-6 space-y-5 shadow-[var(--specular),var(--shadow-lg)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-2xl text-[var(--text)]">Request a live demo call</h3>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Experience Scale Agent speaking your industry script in Telugu, English, or Hindi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close modal"
                className="h-8 w-8 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleDemoSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Your name</label>
                <input
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="e.g. Ramesh Babu"
                  className="mt-1 w-full h-11 px-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Company / business</label>
                <input
                  value={demoCompany}
                  onChange={(e) => setDemoCompany(e.target.value)}
                  placeholder="e.g. Godavari Hatcheries"
                  className="mt-1 w-full h-11 px-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Sector</label>
                <select
                  value={demoSector}
                  onChange={(e) => setDemoSector(e.target.value)}
                  className="mt-1 w-full h-11 px-3.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] text-sm text-[var(--text)] focus:border-[var(--accent)] outline-none"
                >
                  {SECTORS.map((s) => (
                    <option key={s} value={s} className="bg-[#0b1120] text-white">
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Mobile number</label>
                <input
                  required
                  value={demoPhone}
                  onChange={(e) => setDemoPhone(e.target.value)}
                  placeholder="10-digit Indian mobile number"
                  className="mt-1 w-full h-11 px-4 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] font-mono text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] outline-none"
                />
              </div>

              {demoFeedback ? (
                <div
                  className={`p-3 rounded-xl text-xs font-medium border ${
                    demoFeedback.ok
                      ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]'
                      : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]'
                  }`}
                >
                  {demoFeedback.text}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={demoSubmitting}
                className="w-full h-11 rounded-full bg-[var(--primary)] text-[var(--primary-text)] text-sm font-semibold hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
              >
                {demoSubmitting ? 'Submitting...' : 'Request demo call'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
