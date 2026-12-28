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
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from './AuthProvider';

const PERSONAS = [
  {
    id: 'ananya',
    name: 'Ananya',
    role: 'Aquaculture',
    title: 'Seed availability & booking',
    subtitle: 'Hatchery outbound calls in Telugu, Hindi, Tamil, Odia & Bengali.',
    accent: 'from-[#0f2f28] via-[#134e3a] to-[#0b1f1a]',
    badgeBg: 'bg-[#dcfce7] text-[#14532d]',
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
    subtitle: 'Automated clinic reminders with slot confirmation and rescheduling.',
    accent: 'from-[#102536] via-[#163d57] to-[#0a1824]',
    badgeBg: 'bg-[#dbeafe] text-[#1e40af]',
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
    subtitle: 'Qualify residential leads, budget range, and preferred visit dates.',
    accent: 'from-[#221d18] via-[#3d3024] to-[#14110e]',
    badgeBg: 'bg-[#fef3c7] text-[#92400e]',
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
    subtitle: 'Schedule periodic service bookings with complimentary pickup slots.',
    accent: 'from-[#1b2029] via-[#2c3545] to-[#11151b]',
    badgeBg: 'bg-[#e2e8f0] text-[#0f172a]',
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
    num: '1',
    title: 'Speech perception',
    desc: 'Understands natural regional speech, pauses, and mid-sentence replies across noisy mobile lines.',
    pills: ['Telugu & 5 more', 'Turn-taking', 'No-answer detection'],
  },
  {
    key: 'orchestration',
    num: '2',
    title: 'Topic orchestration',
    desc: 'Follows your step-by-step script order for every sector — from seed booking to clinic confirmation.',
    pills: ['Ordered steps', 'Custom fields', 'Pre-call balance guard'],
  },
  {
    key: 'generation',
    num: '3',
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

  // Demo callback modal state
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
    <div className="min-h-screen bg-[#ffffff] text-[#11151b] overflow-x-clip selection:bg-[#dcfce7] selection:text-[#14532d]">
      {/* Announcement Bar */}
      {showBanner ? (
        <div className="relative h-10 bg-[#141413] text-[#f6f5f2] flex items-center justify-center px-10 text-xs font-medium">
          <div className="flex items-center gap-2 truncate">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] shrink-0" />
            <span className="truncate">
              Scale Agent now supports 6 Indian languages with live Telugu outbound operations.
            </span>
            <Link
              href={dashboardHref}
              className="hidden sm:inline-flex items-center gap-1 underline underline-offset-2 text-white hover:text-[#86efac] shrink-0 ml-1"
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

      {/* Sticky Floating Pill Navbar */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <nav
          className="pointer-events-auto max-w-[1200px] mx-auto h-[62px] px-4 sm:px-5 rounded-full bg-white/92 backdrop-blur-md border border-[#e6e4dd] shadow-[0_8px_28px_rgba(17,21,27,0.06)] flex items-center justify-between gap-3"
          aria-label="Main navigation"
        >
          <div className="flex items-center gap-6 min-w-0">
            <Link href="/" className="shrink-0">
              <BrandMark size="sm" tone="light" />
            </Link>
            <div className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[#47505c]">
              <a href="#capabilities" className="hover:text-[#11151b] transition-colors">
                Product
              </a>
              <a href="#voice-stack" className="hover:text-[#11151b] transition-colors">
                Voice Stack
              </a>
              <a href="#platform" className="hover:text-[#11151b] transition-colors">
                Platform
              </a>
              <a href="#security" className="hover:text-[#11151b] transition-colors">
                Security
              </a>
              <a href="#faq" className="hover:text-[#11151b] transition-colors">
                FAQ
              </a>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href={dashboardHref}
              className="hidden sm:inline-flex items-center justify-center h-9 px-3.5 rounded-full text-[13px] font-medium text-[#11151b] hover:bg-[#f2f1ed] transition-colors whitespace-nowrap"
            >
              {user ? 'Dashboard' : 'Login'}
            </Link>
            <button
              type="button"
              onClick={() => {
                setDemoFeedback(null);
                setDemoModalOpen(true);
              }}
              className="hidden md:inline-flex items-center justify-center h-9 px-4 rounded-full text-[13px] font-medium border border-[#d8d5cc] bg-white text-[#11151b] hover:bg-[#f4f3ef] transition-colors cursor-pointer whitespace-nowrap"
            >
              Book a demo
            </button>
            <Link
              href={dashboardHref}
              className="inline-flex items-center justify-center h-9 px-4 rounded-full text-[13px] font-semibold bg-[#141413] text-white hover:bg-[#2a2b28] transition-colors whitespace-nowrap"
            >
              {user ? 'Open app' : 'Start calling'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden h-9 w-9 rounded-full inline-flex items-center justify-center text-[#11151b] hover:bg-[#f2f1ed] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </nav>

        {/* Mobile Nav Dropdown */}
        {mobileMenuOpen ? (
          <div className="pointer-events-auto lg:hidden max-w-[1200px] mx-auto mt-2 p-4 rounded-2xl bg-white border border-[#e6e4dd] shadow-lg flex flex-col gap-2 text-sm font-medium">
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
                className="px-3 py-2 rounded-lg text-[#333] hover:bg-[#f4f3ef]"
              >
                {label}
              </a>
            ))}
            <div className="pt-2 mt-1 border-t border-[#eceae4] flex gap-2">
              <Link
                href={dashboardHref}
                className="flex-1 h-10 rounded-full border border-[#d8d5cc] flex items-center justify-center text-xs font-semibold"
              >
                {user ? 'Dashboard' : 'Login'}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDemoModalOpen(true);
                }}
                className="flex-1 h-10 rounded-full bg-[#141413] text-white flex items-center justify-center text-xs font-semibold cursor-pointer"
              >
                Book a demo
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <main>
        {/* 1. Asymmetric 2-Column Hero */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 sm:pt-14 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#e6e4dd] bg-[#f8f7f4] text-xs font-medium text-[#3f3e3a]">
                <span className="h-2 w-2 rounded-full bg-[#166534]" />
                <span>6 Indian languages</span>
                <span className="text-[#a8a499]">&middot;</span>
                <span className="font-mono text-[11px]">Prepaid INR</span>
              </div>

              <h1 className="font-display text-[48px] sm:text-[64px] lg:text-[72px] leading-[0.98] tracking-[-0.025em] text-[#11151b]">
                Next-gen AI voice agents for high-volume business calling
              </h1>

              <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#575c63] max-w-lg">
                Scale Agent helps aquaculture hatcheries and multi-sector teams upload lists, choose each caller&apos;s spoken language, run live outbound campaigns, and export clean Excel outcomes.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={dashboardHref}
                  className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#2a2b28] transition-colors"
                >
                  {user ? 'Go to dashboard' : 'Start calling'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setDemoFeedback(null);
                    setDemoModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full border border-[#d8d5cc] bg-white text-[#11151b] text-sm font-semibold hover:bg-[#f4f3ef] transition-colors cursor-pointer"
                >
                  Book a demo
                </button>
              </div>
            </div>

            {/* Right Interactive Live-Call Preview Card */}
            <div className="lg:col-span-6">
              <div
                className={`relative rounded-[24px] p-5 sm:p-6 min-h-[460px] sm:min-h-[510px] flex flex-col justify-between bg-gradient-to-br ${persona.accent} text-white overflow-hidden shadow-[0_24px_60px_rgba(17,21,27,0.16)] transition-all duration-500`}
              >
                {/* Subtle organic radial light */}
                <div
                  className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl pointer-events-none"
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
                          onClick={() => setActivePersonaIdx(idx)}
                          title={`${p.name} — ${p.role}`}
                          className={`h-10 px-2.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer border ${
                            active
                              ? 'bg-white text-[#11151b] border-white shadow-sm'
                              : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
                          }`}
                        >
                          <span className="h-6 w-6 rounded-full bg-[#141413]/15 flex items-center justify-center text-[10px] font-mono font-bold">
                            {p.initials}
                          </span>
                          <span className="hidden sm:inline">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-medium">
                    {persona.langTag}
                  </span>
                </div>

                {/* Middle: Live Transcript Bubbles + Animated Voice Bars */}
                <div className="relative z-10 my-6 space-y-3">
                  <div className="flex items-center justify-center gap-1.5 h-10 mb-4" aria-hidden="true">
                    {[0.1, 0.3, 0.0, 0.25, 0.5, 0.15, 0.4, 0.05, 0.35, 0.2, 0.45, 0.12].map((delay, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-[#86efac]/85 animate-wave-bar"
                        style={{
                          height: `${18 + (i % 4) * 7}px`,
                          animationDelay: `${delay}s`,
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
                        className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed backdrop-blur-md ${
                          turn.who === 'agent'
                            ? 'bg-white/14 border border-white/15 text-white rounded-tl-sm'
                            : 'bg-white text-[#11151b] rounded-tr-sm shadow-sm'
                        }`}
                      >
                        {turn.text}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bottom Bar */}
                <div className="relative z-10 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">{persona.title}</div>
                    <div className="text-xs text-white/70 truncate max-w-[290px]">
                      {persona.subtitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDemoSector(persona.role);
                      setDemoFeedback(null);
                      setDemoModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-white text-[#11151b] text-xs font-semibold hover:bg-[#f2f1ed] transition-colors cursor-pointer shrink-0 shadow-sm"
                  >
                    <PhoneCall className="h-3.5 w-3.5 text-[#166534]" />
                    Get a call from {persona.name}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Calm Sector Marquee */}
        <section className="border-y border-[#eeece6] bg-[#faf9f7] py-8">
          <p className="text-center text-xs font-medium text-[#66645d] mb-5 px-4">
            Built for high-volume outbound voice operations across Indian industries
          </p>
          <div className="relative overflow-hidden">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-28 bg-gradient-to-r from-[#faf9f7] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-28 bg-gradient-to-l from-[#faf9f7] to-transparent z-10" />
            <div className="animate-marquee gap-12 sm:gap-16 items-center px-6">
              {[...SECTORS, ...SECTORS].map((sector, idx) => (
                <span
                  key={`${sector}-${idx}`}
                  className="text-sm sm:text-[15px] font-semibold tracking-[-0.02em] text-[#7a7870] whitespace-nowrap"
                >
                  {sector}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* 3. 6-Card Bento Capabilities Grid */}
        <section id="capabilities" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-12">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#166534]">
                Outbound complexity, handled
              </div>
              <h2 className="text-3xl sm:text-[42px] font-medium tracking-[-0.03em] leading-[1.08] text-[#11151b]">
                AI voice agents built for real-world operations
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm sm:text-[15px] leading-relaxed text-[#575c63]">
              Running thousands of regional calls takes more than speech. Scale Agent handles bulk cleanup, per-number language selection, live pause/stop queues, and verified wallet accounting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {/* Bento 1 */}
            <div className="rounded-[20px] p-6 bg-[#f4f3ef] border border-[#e6e4dd] flex flex-col justify-between min-h-[340px]">
              <div className="rounded-xl bg-white border border-[#e6e4dd] p-4 space-y-2 shadow-[0_2px_10px_rgba(17,21,27,0.04)]">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#66645d]">
                  <span>PASTED LIST</span>
                  <span className="text-[#14532d] bg-[#eef7f0] px-2 py-0.5 rounded">3 valid</span>
                </div>
                <div className="font-mono text-[11px] text-[#3f3e3a] space-y-1">
                  <div className="flex justify-between"><span>Venkateswara Rao</span><span className="text-[#166534]">98481 23401</span></div>
                  <div className="flex justify-between"><span>Rajesh Kumar</span><span className="text-[#166534]">98491 23403</span></div>
                  <div className="flex justify-between text-[#991b1b]"><span>Bad Entry</span><span>98480 (flagged)</span></div>
                </div>
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[#11151b]">Bulk Paste & Excel Upload</h3>
                <p className="text-sm text-[#575c63] leading-relaxed">
                  Paste straight from WhatsApp or Sheets, or upload .xlsx/.csv. Fixes +91 formatting and lets you edit typos inline.
                </p>
              </div>
            </div>

            {/* Bento 2 */}
            <div className="rounded-[20px] p-6 bg-gradient-to-br from-[#edf7f0] to-[#dceee2] border border-[#c5e0cd] flex flex-col justify-between min-h-[340px]">
              <div className="grid grid-cols-2 gap-2">
                {['తెలుగు', 'English', 'हिन्दी', 'தமிழ்', 'ଓଡ଼ିଆ', 'বাংলা'].map((l, i) => (
                  <div
                    key={l}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      i === 0 ? 'bg-[#14532d] text-white' : 'bg-white/90 text-[#11151b] border border-[#cde0d3]'
                    }`}
                  >
                    <span>{l}</span>
                    {i === 0 ? <Check className="h-3.5 w-3.5" /> : null}
                  </div>
                ))}
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[#11151b]">6 Indian Languages Per Number</h3>
                <p className="text-sm text-[#395143] leading-relaxed">
                  Choose a single language for the entire batch or set a different spoken language on every individual row.
                </p>
              </div>
            </div>

            {/* Bento 3 */}
            <div className="rounded-[20px] p-6 bg-[#f4f3ef] border border-[#e6e4dd] flex flex-col justify-between min-h-[340px]">
              <div className="rounded-xl bg-white border border-[#e6e4dd] p-4 space-y-3 shadow-[0_2px_10px_rgba(17,21,27,0.04)]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-[#14532d]">
                    <span className="h-2 w-2 rounded-full bg-[#16a34a] animate-pulse-soft" />
                    Calling live
                  </span>
                  <span className="font-mono text-[#66645d]">42 / 60</span>
                </div>
                <div className="h-2 rounded-full bg-[#eeece6] overflow-hidden">
                  <div className="h-full w-[70%] bg-[#166534] rounded-full" />
                </div>
                <div className="flex gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#e2dfd7] text-[11px] font-semibold"><Pause className="h-3 w-3" /> Pause</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#fbeeee] text-[#991b1b] text-[11px] font-semibold">Stop</span>
                </div>
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[#11151b]">Live Queue Controls</h3>
                <p className="text-sm text-[#575c63] leading-relaxed">
                  Calls dial one by one with live counters, smooth progress bars, and instant Pause, Resume, or Stop actions.
                </p>
              </div>
            </div>

            {/* Bento 4 */}
            <div className="rounded-[20px] p-6 bg-[#141413] text-[#f3f3ef] border border-[#2a2b28] flex flex-col justify-between min-h-[340px]">
              <div className="rounded-xl bg-[#1d1e1c] border border-white/10 p-4 font-mono text-[11px] leading-relaxed text-[#cbc9c0] space-y-1">
                <div className="text-[#86efac]">topic_schema.json</div>
                <div>{`{`}</div>
                <div className="pl-3">&quot;interested&quot;: <span className="text-[#fde68a]">true</span>,</div>
                <div className="pl-3">&quot;packingDate&quot;: <span className="text-[#93c5fd]">&quot;2026-12-30&quot;</span>,</div>
                <div className="pl-3">&quot;salinity&quot;: <span className="text-[#93c5fd]">&quot;18 ppt&quot;</span>,</div>
                <div className="pl-3">&quot;quantity&quot;: <span className="text-[#fde68a]">6</span></div>
                <div>{`}`}</div>
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-white">Custom Topics & Scripts</h3>
                <p className="text-sm text-[#a6a49c] leading-relaxed">
                  Create reusable topics with step-by-step speaking instructions and sector-specific result columns from Admin.
                </p>
              </div>
            </div>

            {/* Bento 5 */}
            <div className="rounded-[20px] p-6 bg-[#f4f3ef] border border-[#e6e4dd] flex flex-col justify-between min-h-[340px]">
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
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-[#e6e4dd]"
                    >
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#11151b]">
                        <Icon className="h-3.5 w-3.5 text-[#166534]" />
                        {item.label}
                      </span>
                      <span className="font-mono text-[11px] text-[#66645d]">{item.meta}</span>
                    </div>
                  );
                })}
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[#11151b]">Recordings & Transcripts</h3>
                <p className="text-sm text-[#575c63] leading-relaxed">
                  Filter every call outcome, listen directly in the dashboard, read speaker-labeled transcripts, and download Excel.
                </p>
              </div>
            </div>

            {/* Bento 6 */}
            <div className="rounded-[20px] p-6 bg-[#f4f3ef] border border-[#e6e4dd] flex flex-col justify-between min-h-[340px]">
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
                    className="px-3 py-1.5 rounded-full bg-white border border-[#e2dfd7] text-xs font-medium text-[#3f3e3a]"
                  >
                    {pill}
                  </span>
                ))}
              </div>
              <div className="pt-6 space-y-1.5">
                <h3 className="text-lg font-semibold text-[#11151b]">And more</h3>
                <p className="text-sm text-[#575c63] leading-relaxed">
                  Everything reseller agencies and operational teams need to run multi-client calling safely at scale.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Voice Intelligence Stack */}
        <section id="voice-stack" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="space-y-2.5 mb-10 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#166534]">
              Built for natural Indian speech
            </div>
            <h2 className="text-3xl sm:text-[42px] font-medium tracking-[-0.03em] leading-[1.08] text-[#11151b]">
              The intelligence behind every conversation.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Animated Acoustic Orb Stage */}
            <div className="lg:col-span-6 rounded-[24px] bg-[#f4f3ef] border border-[#e6e4dd] min-h-[380px] flex flex-col items-center justify-center p-8 relative overflow-hidden">
              <div className="relative h-48 w-48 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#166534]/25 via-[#22c55e]/20 to-[#dbeafe]/40 blur-2xl animate-orb" />
                <div className="relative h-32 w-32 rounded-full bg-gradient-to-br from-[#14532d] via-[#15803d] to-[#0f172a] shadow-[0_18px_45px_rgba(20,83,45,0.32)] flex items-center justify-center">
                  <Mic className="h-9 w-9 text-white/95" strokeWidth={1.7} />
                </div>
              </div>
              <div className="mt-6 px-4 py-3 rounded-xl bg-white border border-[#e2dfd7] shadow-sm flex items-center gap-3 max-w-xs w-full">
                <span className="h-8 w-8 rounded-lg bg-[#eef7f0] text-[#166534] flex items-center justify-center shrink-0">
                  <Globe className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#11151b]">
                    {stackMode === 'sequential' ? 'Step-by-step flow' : 'Instant response'}
                  </div>
                  <div className="text-[11px] text-[#66645d]">
                    Clear regional pronunciation on mobile lines
                  </div>
                </div>
              </div>
            </div>

            {/* Right Accordion */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex p-1 rounded-full bg-[#f4f3ef] border border-[#e2dfd7]">
                {(['sequential', 'instant'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStackMode(m)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-all cursor-pointer ${
                      stackMode === m ? 'bg-white text-[#11151b] shadow-xs' : 'text-[#66645d]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-[#e6e4dd] border-y border-[#e6e4dd]">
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
                        <span className="font-mono text-xs font-semibold text-[#166534]">
                          {step.num}
                        </span>
                        <span className="text-base font-semibold text-[#11151b]">{step.title}</span>
                      </div>
                      {open ? (
                        <div className="mt-2 pl-6 space-y-3">
                          <p className="text-sm text-[#575c63] leading-relaxed">{step.desc}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {step.pills.map((p) => (
                              <span
                                key={p}
                                className="px-2.5 py-1 rounded-full bg-[#f4f3ef] text-[11px] font-medium text-[#3f3e3a]"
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
                <span className="font-mono text-lg font-semibold text-[#11151b]">~600ms</span>
                <span className="text-xs text-[#66645d]">
                  Target response rhythm to keep conversations natural.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Split Editorial Statement Banner */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 text-center space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-7">
            <span className="font-display text-4xl sm:text-6xl tracking-[-0.025em] text-[#11151b]">
              Built for
            </span>
            <div className="flex items-center -space-x-3">
              {[
                { label: 'AQ', bg: 'bg-[#14532d] text-white' },
                { label: 'RE', bg: 'bg-[#141413] text-white' },
                { label: 'HC', bg: 'bg-[#eef7f0] text-[#14532d] border border-[#bbf7d0]' },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full ${b.bg} ring-4 ring-white flex items-center justify-center font-mono text-xs font-bold`}
                >
                  {b.label}
                </div>
              ))}
            </div>
            <span className="font-display text-4xl sm:text-6xl italic tracking-[-0.025em] text-[#11151b]">
              every sector
            </span>
          </div>
          <p className="text-sm sm:text-base text-[#575c63] max-w-xl mx-auto leading-relaxed">
            Non-technical operators launch calls in minutes. Resellers control topics, scripts, voices, pricing, and margins from one private console.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href={dashboardHref}
              className="inline-flex items-center h-10 px-5 rounded-full bg-[#141413] text-white text-xs font-semibold hover:bg-[#2a2b28]"
            >
              {user ? 'Open dashboard' : 'Start calling'}
            </Link>
            <button
              type="button"
              onClick={() => {
                setDemoFeedback(null);
                setDemoModalOpen(true);
              }}
              className="inline-flex items-center h-10 px-5 rounded-full border border-[#d8d5cc] bg-white text-[#11151b] text-xs font-semibold hover:bg-[#f4f3ef] cursor-pointer"
            >
              Talk to Scale Agent
            </button>
          </div>
        </section>

        {/* 6. 4-Step Operational Loop */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
          <div className="relative overflow-hidden rounded-[28px] p-6 sm:p-12 lg:p-16 border border-[#dfe4e2] space-y-10 bg-[#f4f6f8]">
            <img
              src="/images/atmosphere-loop.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-80"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/55 via-white/35 to-[#f6f5f2]/80"
              aria-hidden="true"
            />

            <div className="relative z-10 text-center max-w-2xl mx-auto space-y-3">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#166534]">
                The operational loop
              </div>
              <h2 className="font-display text-3xl sm:text-[52px] leading-[1.03] tracking-[-0.02em] text-[#11151b]">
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
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white/90 text-[#3f3e3a] border-[#d8d5cc] hover:bg-white'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            <div className="relative z-10 max-w-3xl mx-auto rounded-2xl bg-white/92 backdrop-blur-md border border-[#e2dfd7] p-6 sm:p-8 shadow-[0_12px_36px_rgba(17,21,27,0.06)] space-y-3 text-center">
              <h3 className="text-xl sm:text-2xl font-semibold text-[#11151b]">
                {activeLoop.heading}
              </h3>
              <p className="text-sm sm:text-base text-[#575c63] leading-relaxed max-w-xl mx-auto">
                {activeLoop.body}
              </p>
            </div>
          </div>
        </section>

        {/* 7. Sector Story Carousel */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="flex items-end justify-between gap-4 mb-10">
            <h2 className="text-3xl sm:text-[42px] font-medium tracking-[-0.03em] leading-[1.08] text-[#11151b]">
              Voice operations built for scale
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStoryIdx((i) => (i - 1 + STORIES.length) % STORIES.length)}
                aria-label="Previous story"
                className="h-10 w-10 rounded-full border border-[#d8d5cc] bg-white flex items-center justify-center hover:bg-[#f4f3ef] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setStoryIdx((i) => (i + 1) % STORIES.length)}
                aria-label="Next story"
                className="h-10 w-10 rounded-full border border-[#d8d5cc] bg-white flex items-center justify-center hover:bg-[#f4f3ef] cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[24px] p-6 sm:p-10 bg-[#f6f5f2] border border-[#e6e4dd]">
            <div className="lg:col-span-8 space-y-6">
              <span className="inline-block px-3 py-1 rounded-full bg-white border border-[#e2dfd7] text-xs font-semibold text-[#166534]">
                {activeStory.sector}
              </span>
              <blockquote className="text-xl sm:text-2xl leading-[1.4] font-medium tracking-[-0.02em] text-[#11151b]">
                {activeStory.quote}
              </blockquote>
              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#e2dfd7]">
                {activeStory.metrics.map((m) => (
                  <div key={m.label}>
                    <div className="font-mono text-2xl sm:text-3xl font-bold text-[#11151b]">
                      {m.value}
                    </div>
                    <div className="text-xs text-[#66645d] mt-1">{m.label}</div>
                  </div>
                ))}
              </div>
              <div className="text-xs text-[#575c63]">
                <span className="font-semibold text-[#11151b]">{activeStory.author}</span> &middot;{' '}
                {activeStory.company}
              </div>
            </div>
            <div className="lg:col-span-4 rounded-2xl bg-[#141413] text-white p-6 space-y-4">
              <div className="text-xs font-mono uppercase tracking-[0.14em] text-[#86efac]">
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
                onClick={() => {
                  setDemoFeedback(null);
                  setDemoModalOpen(true);
                }}
                className="w-full h-10 rounded-full bg-white text-[#11151b] text-xs font-semibold hover:bg-[#eceae4] cursor-pointer"
              >
                Request live demo call
              </button>
            </div>
          </div>
        </section>

        {/* 8. Complete Platform Accordion + Dashboard Preview */}
        <section id="platform" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="space-y-2.5 mb-10 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.1em] text-[#166534]">
              One platform, client & admin
            </div>
            <h2 className="text-3xl sm:text-[42px] font-medium tracking-[-0.03em] leading-[1.08] text-[#11151b]">
              The complete outbound dashboard, built around voice.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 divide-y divide-[#e6e4dd] border-y border-[#e6e4dd]">
              {PLATFORM_ROWS.map((row, idx) => {
                const open = idx === openPlatformIdx;
                return (
                  <button
                    key={row.title}
                    type="button"
                    onClick={() => setOpenPlatformIdx(idx)}
                    className="w-full text-left py-4 cursor-pointer"
                  >
                    <div className="text-base font-semibold text-[#11151b]">{row.title}</div>
                    {open ? (
                      <div className="mt-2 space-y-3">
                        <p className="text-sm text-[#575c63] leading-relaxed">{row.body}</p>
                        <div className="h-[2px] w-full bg-[#eceae4] overflow-hidden">
                          <div className="h-full w-2/3 bg-[#166534]" />
                        </div>
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-[24px] p-5 sm:p-7 bg-[#f4f3ef] border border-[#e6e4dd]">
              <div className="rounded-xl bg-white border border-[#e2dfd7] overflow-hidden shadow-[0_12px_32px_rgba(17,21,27,0.06)]">
                <div className="h-10 px-4 bg-[#faf9f7] border-b border-[#e6e4dd] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#11151b]">Scale Agent · Live Batch</span>
                  <span className="font-mono text-[#166534]">● Running</span>
                </div>
                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { k: 'Dialed', v: '384' },
                      { k: 'Connected', v: '268' },
                      { k: 'Interested', v: '142' },
                    ].map((m) => (
                      <div key={m.k} className="p-3 rounded-lg bg-[#f6f5f2] border border-[#eceae4]">
                        <div className="text-[11px] text-[#66645d]">{m.k}</div>
                        <div className="font-mono text-xl font-bold text-[#11151b] mt-0.5">
                          {m.v}
                        </div>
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
                        className="flex items-center justify-between py-2.5 border-b border-[#f0eee9] last:border-0"
                      >
                        <div>
                          <div className="font-semibold text-[#11151b]">{name}</div>
                          <div className="text-[#66645d]">{lng} · {details}</div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                            st === 'Interested'
                              ? 'bg-[#eef7f0] text-[#14532d]'
                              : 'bg-[#fbeeee] text-[#991b1b]'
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

        {/* 9. Dark Security & Privacy Card */}
        <section id="security" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
          <div className="rounded-[28px] p-8 sm:p-14 bg-[#141413] text-[#f3f3ef] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <h2 className="text-3xl sm:text-[40px] font-medium tracking-[-0.03em] leading-[1.1] text-white">
                Security, tenant isolation & billing integrity
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#b5b3aa]">
                Built for real multi-client operations. Credentials, wholesale voice costs, and API keys stay strictly on your server — never exposed to client browsers.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                {['Cloud Firestore', 'Hashed Auth', 'HMAC Webhooks', 'Append-Only'].map((badge) => (
                  <div
                    key={badge}
                    className="px-3 py-2.5 rounded-lg bg-white/6 border border-white/12 text-center font-mono text-[10px] uppercase tracking-[0.06em] text-white/85"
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
                    className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2"
                  >
                    <span className="h-8 w-8 rounded-lg bg-white/10 text-[#86efac] flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-[#a8a69d]">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 10. Closing CTA Banner */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 sm:py-32 text-center relative overflow-hidden">
          <div className="relative z-10 space-y-6 max-w-2xl mx-auto">
            <h2 className="font-display text-4xl sm:text-[62px] leading-[1.02] tracking-[-0.025em] text-[#11151b]">
              Launch your first AI voice campaign today
            </h2>
            <p className="text-sm sm:text-base text-[#575c63]">
              Upload your list, choose each contact&apos;s spoken language, and see structured outcomes in minutes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDemoFeedback(null);
                  setDemoModalOpen(true);
                }}
                className="inline-flex items-center h-11 px-6 rounded-full border border-[#d8d5cc] bg-white text-[#11151b] text-sm font-semibold hover:bg-[#f4f3ef] cursor-pointer"
              >
                Book a demo
              </button>
              <Link
                href={dashboardHref}
                className="inline-flex items-center h-11 px-6 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#2a2b28]"
              >
                {user ? 'Open dashboard' : 'Login to dashboard'}
              </Link>
            </div>
          </div>
        </section>

        {/* 11. FAQ Accordion */}
        <section id="faq" className="max-w-[700px] mx-auto px-4 sm:px-6 pb-24">
          <h2 className="text-3xl sm:text-[38px] font-medium tracking-[-0.03em] text-center text-[#11151b] mb-10">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[#e6e4dd] border-y border-[#e6e4dd]">
            {visibleFaqs.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-medium text-[#11151b]">{item.q}</span>
                    <span className="h-8 w-8 rounded-full bg-[#f4f3ef] flex items-center justify-center shrink-0 text-[#11151b]">
                      <Plus
                        className={`h-4 w-4 transition-transform ${open ? 'rotate-45' : ''}`}
                      />
                    </span>
                  </button>
                  {open ? (
                    <p className="mt-3 text-sm leading-relaxed text-[#575c63] pr-10">{item.a}</p>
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
                className="h-10 px-5 rounded-full border border-[#d8d5cc] bg-white text-xs font-semibold text-[#11151b] hover:bg-[#f4f3ef] cursor-pointer"
              >
                {showAllFaq ? 'Show Less' : 'Show More'}
              </button>
            </div>
          ) : null}
        </section>
      </main>

      {/* 12. Rounded-Top Mega Footer */}
      <footer className="max-w-[1200px] mx-auto px-2 sm:px-6">
        <div className="rounded-t-[28px] bg-[#f4f3ef] border border-b-0 border-[#e6e4dd] px-6 sm:px-12 pt-14 pb-10 space-y-12 overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#e2dfd7]">
            <h3 className="md:col-span-3 font-display text-3xl text-[#11151b]">Platform</h3>
            <div className="md:col-span-9 grid grid-cols-2 sm:grid-cols-3 gap-6 text-sm text-[#575c63]">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#8c8980]">Workspace</div>
                <div><Link href={dashboardHref} className="hover:text-[#11151b]">Client Login</Link></div>
                <div><Link href="/dashboard" className="hover:text-[#11151b]">Dashboard</Link></div>
                <div><Link href="/campaigns/new" className="hover:text-[#11151b]">Bulk Campaigns</Link></div>
                <div><Link href="/results" className="hover:text-[#11151b]">Results & Export</Link></div>
              </div>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#8c8980]">Capabilities</div>
                <div><a href="#capabilities" className="hover:text-[#11151b]">Paste & Excel Import</a></div>
                <div><a href="#capabilities" className="hover:text-[#11151b]">6 Indian Languages</a></div>
                <div><a href="#voice-stack" className="hover:text-[#11151b]">Speech Pipeline</a></div>
                <div><a href="#security" className="hover:text-[#11151b]">Wallet Guard</a></div>
              </div>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#8c8980]">Operations</div>
                <div><Link href="/admin" className="hover:text-[#11151b]">Admin Console</Link></div>
                <div><button type="button" onClick={() => setDemoModalOpen(true)} className="hover:text-[#11151b] cursor-pointer">Request Demo</button></div>
                <div><a href="#faq" className="hover:text-[#11151b]">FAQ</a></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#e2dfd7]">
            <h3 className="md:col-span-3 font-display text-3xl text-[#11151b]">Sectors</h3>
            <div className="md:col-span-9 flex flex-wrap gap-x-8 gap-y-2.5 text-sm text-[#575c63]">
              {SECTORS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setDemoSector(s);
                    setDemoModalOpen(true);
                  }}
                  className="hover:text-[#11151b] cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#66645d]">
            <span>&copy; {new Date().getFullYear()} Scale Agent. All rights reserved.</span>
            <span>Multilingual AI Voice Operations &middot; Built for India</span>
          </div>

          {/* Subtle oversized brand watermark */}
          <div
            className="font-display text-[clamp(56px,14vw,180px)] leading-[0.82] tracking-[-0.04em] text-[#e3e0d8] select-none text-center -mb-6 pt-2"
            aria-hidden="true"
          >
            Scale Agent
          </div>
        </div>
      </footer>

      {/* Persistent Bottom-Right Demo Call Pill */}
      <button
        type="button"
        onClick={() => {
          setDemoFeedback(null);
          setDemoModalOpen(true);
        }}
        aria-label="Request a demo call"
        className="fixed right-5 bottom-5 z-30 h-13 w-13 rounded-full bg-[#141413] text-white shadow-[0_10px_28px_rgba(20,20,19,0.28)] flex items-center justify-center hover:bg-[#166534] transition-colors cursor-pointer"
      >
        <Phone className="h-5 w-5" />
      </button>

      {/* Public Demo Request Modal */}
      {demoModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#11151b]/55 backdrop-blur-[2px]"
          onClick={() => setDemoModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white border border-[#e6e4dd] rounded-t-3xl sm:rounded-2xl p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#11151b]">Request a live demo call</h3>
                <p className="text-xs text-[#66645d] mt-1">
                  Experience Scale Agent speaking your industry script in Telugu, English, or Hindi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close modal"
                className="h-8 w-8 rounded-full inline-flex items-center justify-center text-[#66645d] hover:bg-[#f4f3ef] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleDemoSubmit} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-[#3f3e3a]">Your name</label>
                <input
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="e.g. Ramesh Babu"
                  className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#d8d5cc] text-sm focus:border-[#166534] outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3f3e3a]">Company / business</label>
                <input
                  value={demoCompany}
                  onChange={(e) => setDemoCompany(e.target.value)}
                  placeholder="e.g. Godavari Hatcheries"
                  className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#d8d5cc] text-sm focus:border-[#166534] outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3f3e3a]">Sector</label>
                <select
                  value={demoSector}
                  onChange={(e) => setDemoSector(e.target.value)}
                  className="mt-1 w-full h-11 px-3 rounded-lg border border-[#d8d5cc] bg-white text-sm focus:border-[#166534] outline-none"
                >
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#3f3e3a]">Mobile number</label>
                <input
                  required
                  value={demoPhone}
                  onChange={(e) => setDemoPhone(e.target.value)}
                  placeholder="10-digit Indian mobile number"
                  className="mt-1 w-full h-11 px-3.5 rounded-lg border border-[#d8d5cc] font-mono text-sm focus:border-[#166534] outline-none"
                />
              </div>

              {demoFeedback ? (
                <div
                  className={`p-3 rounded-lg text-xs font-medium border ${
                    demoFeedback.ok
                      ? 'bg-[#eef7f0] border-[#bfd9c5] text-[#14532d]'
                      : 'bg-[#fbeeee] border-[#e9c2c2] text-[#991b1b]'
                  }`}
                >
                  {demoFeedback.text}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={demoSubmitting}
                className="w-full h-11 rounded-full bg-[#141413] text-white text-sm font-semibold hover:bg-[#2a2b28] disabled:opacity-50 cursor-pointer"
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
