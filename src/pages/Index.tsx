import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { BarChart3, Users, Shield, Zap, RefreshCw, CheckCircle, Star, ArrowRight, ArrowDown, Check, Building2, Globe, Lock, Mail, Phone, GraduationCap, Landmark, CalendarCheck, CreditCard, TrendingUp, Bell, HelpCircle, UserPlus, Settings, Share2, Dumbbell, FileText, ScanSearch } from "lucide-react";
import { Link } from "react-router-dom";
import logoImage from "@/assets/logo.svg";
import dashboardPreview from "@/assets/dashboard-preview.png";
import { SchoolFeesIllustration, CooperativeIllustration } from "@/components/UseCaseIllustrations";
import BookDemoDialog from "@/components/BookDemoDialog";
import ContactSalesDialog from "@/components/ContactSalesDialog";
import { TeamSection } from "@/components/TeamSection";

// Step icons mapping
const stepIcons = [UserPlus, Settings, Share2];

// Process steps: stacked on mobile, three columns from md up, active step cycles
const ProcessSteps = ({ steps }: { steps: { step: string; title: string; description: string }[] }) => {
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % steps.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [steps.length]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6">
      {steps.map((item, index) => {
        const StepIcon = stepIcons[index] || UserPlus;
        const isActive = activeStep === index;
        return (
          <button
            type="button"
            key={index}
            onClick={() => setActiveStep(index)}
            className={`text-left flex md:flex-col items-start gap-4 md:gap-5 p-5 sm:p-6 lg:p-8 rounded-2xl border transition-all duration-500 ${isActive
              ? 'bg-card shadow-xl border-accent/30'
              : 'bg-muted/50 border-transparent'
              }`}
          >
            <div className={`flex-shrink-0 w-11 h-11 lg:w-12 lg:h-12 rounded-full flex items-center justify-center transition-all duration-500 ${isActive
              ? 'bg-gradient-to-br from-accent via-accent/80 to-accent/60'
              : 'bg-muted'
              }`}>
              <StepIcon className={`w-5 h-5 lg:w-6 lg:h-6 ${isActive ? 'text-accent-foreground' : 'text-muted-foreground'}`} />
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.15em] text-accent mb-1.5">Step {item.step}</p>
              <h4 className="font-semibold text-foreground text-base lg:text-lg">{item.title}</h4>
              <p className={`mt-1.5 text-sm text-muted-foreground leading-relaxed transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-70'}`}>
                {item.description}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
};

// UseCaseTabs - Paystack-style tabbed switcher for desktop
const UseCaseTabs = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [visible, setVisible] = useState(true);

  const switchTab = (idx: number) => {
    if (idx === activeTab) return;
    setVisible(false);
    setTimeout(() => {
      setActiveTab(idx);
      setVisible(true);
    }, 180);
  };

  const tabs = [
    {
      icon: GraduationCap,
      label: "Schools",
      subtitle: "Fee collection and term billing",
      headline: "School fees, collected on time every term",
      body: "Set up term billing once. Parents authorize the charge at registration, and Recurra handles deductions, reminders and follow-up on failed payments. You simply check the dashboard.",
      features: [
        { icon: CalendarCheck, title: "Per-term or monthly billing", detail: "Flexible cycles that match your school calendar" },
        { icon: Bell, title: "Automatic payment reminders", detail: "Sent before and after each due date" },
        { icon: TrendingUp, title: "Real-time fee tracking", detail: "See who has paid and who is pending at a glance" },
        { icon: RefreshCw, title: "Failed payment recovery", detail: "Automatic retries, with no awkward calls" },
      ],
      visual: (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-xl">
          <SchoolFeesIllustration />
        </div>
      ),
    },
    {
      icon: Landmark,
      label: "Cooperatives",
      subtitle: "Loan repayments and member billing",
      headline: "Loan repayments that arrive on schedule",
      body: "Members authorize their repayment once. Recurra then charges them on schedule and retries automatically when a payment fails. Fewer defaulters, less follow-up.",
      features: [
        { icon: CreditCard, title: "Scheduled loan deductions", detail: "Weekly, biweekly or monthly, as you choose" },
        { icon: RefreshCw, title: "Smart retry on failure", detail: "Up to 3 retries before a payment is marked as defaulted" },
        { icon: Users, title: "Member self-service portal", detail: "Members can view their own repayment history" },
        { icon: Shield, title: "Defaulter reports", detail: "Clearly flagged, with payment history attached" },
      ],
      visual: (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-xl">
          <CooperativeIllustration />
        </div>
      ),
    },
    {
      icon: Dumbbell,
      label: "Gyms & Fitness",
      subtitle: "Membership renewals and tracking",
      headline: "Memberships that renew on their own",
      body: "Members sign up once and stay active. Recurra handles the monthly charge, notifies members before renewal and flags anyone who lapses, so you can focus on the floor instead of the billing.",
      features: [
        { icon: RefreshCw, title: "Automatic monthly renewal", detail: "No manual invoices or WhatsApp reminders" },
        { icon: Bell, title: "Pre-renewal member alerts", detail: "Sent 3 days before each billing date" },
        { icon: Users, title: "Per-plan member tracking", detail: "See active, lapsed and paused members" },
        { icon: TrendingUp, title: "Revenue breakdown by plan", detail: "Know which plans are driving growth" },
      ],
      visual: (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-zinc-900 to-zinc-950 p-6 lg:p-8 shadow-xl min-h-[300px] lg:min-h-[340px] flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-lg bg-[#00856f]/20 flex items-center justify-center">
              <Dumbbell className="w-4 h-4 text-[#00c9a7]" />
            </div>
            <span className="text-white font-semibold text-sm">FitZone Memberships</span>
            <span className="ml-auto text-xs text-zinc-500">Live</span>
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div className="space-y-4">
            {[
              { name: "Basic · ₦8,000/mo", count: "142 active", pct: 72 },
              { name: "Premium · ₦15,000/mo", count: "67 active", pct: 34 },
              { name: "VIP · ₦30,000/mo", count: "18 active", pct: 9 },
            ].map((plan, i) => (
              <div key={i}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-zinc-300 font-medium">{plan.name}</span>
                  <span className="text-zinc-500">{plan.count}</span>
                </div>
                <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#00856f] to-[#00c9a7] rounded-full" style={{ width: `${plan.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 pt-5 border-t border-zinc-800 flex items-center justify-between">
            <span className="text-zinc-500 text-xs">Monthly revenue</span>
            <span className="text-white font-bold text-xl">₦2.29M</span>
          </div>
        </div>
      ),
    },
  ];

  const active = tabs[activeTab];

  return (
    <div className="hidden md:grid grid-cols-[230px_minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] gap-8 lg:gap-14 xl:gap-20 items-start">
      {/* Left: Tab list */}
      <div className="sticky top-28 space-y-2">
        {tabs.map((tab, idx) => {
          const isActive = idx === activeTab;
          return (
            <button
              key={idx}
              onClick={() => switchTab(idx)}
              className={`w-full text-left group relative flex items-center gap-3 lg:gap-4 p-3.5 lg:p-5 rounded-2xl transition-all duration-300 border ${
                isActive
                  ? "bg-white border-slate-200 shadow-md"
                  : "bg-transparent border-transparent hover:bg-white/60 hover:border-slate-100"
              }`}
            >
              {/* Active left bar */}
              <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 rounded-r-full bg-[#00856f] transition-all duration-300 ${isActive ? "h-10 opacity-100" : "h-0 opacity-0"}`} />
              <div className={`w-10 h-10 lg:w-11 lg:h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors duration-300 ${isActive ? "bg-[#00856f]/10" : "bg-slate-100 group-hover:bg-[#00856f]/5"}`}>
                <tab.icon className={`w-5 h-5 transition-colors duration-300 ${isActive ? "text-[#00856f]" : "text-slate-400"}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold transition-colors duration-300 ${isActive ? "text-[#011b33]" : "text-slate-500"}`}>{tab.label}</p>
                <p className={`text-xs mt-0.5 transition-colors duration-300 ${isActive ? "text-slate-500" : "text-slate-400"}`}>{tab.subtitle}</p>
              </div>
              <ArrowRight className={`hidden lg:block w-4 h-4 flex-shrink-0 transition-all duration-300 ${isActive ? "text-[#00856f] translate-x-0 opacity-100" : "text-slate-300 -translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100"}`} />
            </button>
          );
        })}

        {/* CTA below tabs */}
        <div className="pt-6">
          <Link to="/auth">
            <Button className="w-full bg-[#011b33] hover:bg-[#011b33]/90 text-white h-12 px-4 lg:px-6 text-sm font-semibold rounded-xl">
              Get started for free
              <ArrowRight className="ml-2 h-4 w-4 flex-shrink-0" />
            </Button>
          </Link>
          <p className="text-xs text-slate-400 text-center mt-3">No credit card required</p>
        </div>
      </div>

      {/* Right: Content panel */}
      <div
        style={{
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(12px)",
          transition: "opacity 0.2s ease, transform 0.2s ease",
        }}
      >
        {/* Visual */}
        <div className="mb-8">
          {active.visual}
        </div>

        {/* Headline + body */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#00856f]/10 border border-[#00856f]/20 mb-4">
            <active.icon className="w-3.5 h-3.5 text-[#00856f]" />
            <span className="text-xs font-semibold text-[#00856f]">{active.label}</span>
          </div>
          <h3 className="text-xl md:text-2xl lg:text-3xl font-bold text-[#011b33] mb-3 leading-tight">{active.headline}</h3>
          <p className="text-slate-500 leading-relaxed">{active.body}</p>
        </div>

        {/* Feature grid 2x2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4">
          {active.features.map((feature, i) => (
            <div key={i} className="flex items-start gap-3 bg-white rounded-xl border border-slate-100 p-4 shadow-sm">
              <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-[#00856f]/10 flex items-center justify-center mt-0.5">
                <feature.icon className="w-4 h-4 text-[#00856f]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#011b33]">{feature.title}</p>
                <p className="text-xs text-slate-400 mt-0.5 leading-snug">{feature.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const Index = () => {
  const [showDemoDialog, setShowDemoDialog] = useState(false);
  const [showContactSalesDialog, setShowContactSalesDialog] = useState(false);
  const [showRecurraIQDialog, setShowRecurraIQDialog] = useState(false);

  const features = [{
    icon: BarChart3,
    title: "Analytics dashboard",
    description: "See exactly where revenue comes from. MRR, churn rate and subscriber growth update live as payments clear.",
    tag: "Real-time metrics",
    linkText: "Explore analytics"
  }, {
    icon: RefreshCw,
    title: "Automated recurring billing",
    description: "Configure a plan once. Recurra charges subscribers on schedule through Paystack, with smart retries and no manual follow-up.",
    tag: "Zero-touch",
    linkText: "See how billing works"
  }, {
    icon: Users,
    title: "Subscriber management",
    description: "A full history for every subscriber. Upgrade, downgrade, pause, cancel or move between plans in a few clicks.",
    tag: "Full control",
    linkText: "Manage subscribers"
  }, {
    icon: Shield,
    title: "Bank-grade security",
    description: "Built on Paystack's PCI-DSS Level 1 compliant infrastructure. Payment tokens are stored securely and card data never touches your servers.",
    tag: "PCI-DSS Level 1",
    linkText: "Security overview"
  }, {
    icon: Zap,
    title: "Instant setup and links",
    description: "Create plans, set your pricing and share checkout links by WhatsApp, email or your website in under 10 minutes.",
    tag: "Under 10 minutes",
    linkText: "Setup guide"
  }, {
    icon: CheckCircle,
    title: "Flexible billing intervals",
    description: "Weekly, monthly, quarterly, annual or custom cycles. Combine pricing tiers and trial periods to fit your model.",
    tag: "Custom pricing",
    linkText: "Plan options"
  }];
  const stats = [{
    value: "99.9%",
    label: "Uptime"
  }, {
    value: "50+",
    label: "Active Businesses"
  }, {
    value: "₦10M+",
    label: "Payments Processed"
  }, {
    value: "< 10min",
    label: "Avg. Setup Time"
  }];
  const howItWorks = [{
    step: "1",
    title: "Create your account",
    description: "Sign up for free. Your dashboard is ready immediately, with no approval queue."
  }, {
    step: "2",
    title: "Build your plans",
    description: "Set a name, price and billing interval, then describe what subscribers are paying for."
  }, {
    step: "3",
    title: "Share and get paid",
    description: "Share your subscription link by WhatsApp, email or your website. Payments arrive automatically."
  }];
  const testimonials = [{
    quote: "We used to chase parents every term for school fees. Now the money just comes in. I check the dashboard to confirm, that's it.",
    author: "Mrs. Folake Adesanya",
    role: "Bursar, Greenfield Academy",
    rating: 5
  }, {
    quote: "Our cooperative had a real defaulter problem. Recurra's retry system quietly recovered payments we thought were gone. We didn't have to call anyone.",
    author: "Emmanuel Okonkwo",
    role: "Treasurer, Unity Cooperative Society",
    rating: 5
  }, {
    quote: "Set it up on a Friday afternoon. By Monday morning we had 12 new gym memberships all paying automatically. Honestly didn't expect it to be that fast.",
    author: "Chidi Nwosu",
    role: "Owner, FitZone Lagos",
    rating: 5
  }, {
    quote: "The failed payment recovery alone has saved us more than the cost of running the platform. It just works.",
    author: "Adeola Balogun",
    role: "Finance Lead, SaaS startup",
    rating: 5
  }];
  const pricingFeatures = ["Unlimited subscription plans", "Real-time analytics dashboard", "Automated billing and invoicing", "Subscriber management tools", "Payment gateway integration", "24/7 customer support", "Advanced reporting", "Custom branding options"];
  const footerLinks = {
    product: [{
      name: "Features",
      href: "/#features"
    }, {
      name: "Pricing",
      href: "/#pricing"
    }, {
      name: "Integrations",
      href: "/help"
    }, {
      name: "API Documentation",
      href: "/help"
    }],
    company: [{
      name: "About Us",
      href: "/about"
    }, {
      name: "Careers",
      href: "/careers"
    }, {
      name: "Press",
      href: "/press"
    }, {
      name: "Contact",
      href: "/contact"
    }],
    resources: [{
      name: "Blog",
      href: "/blog"
    }, {
      name: "Help Center",
      href: "/help"
    }, {
      name: "Community",
      href: "/community"
    }, {
      name: "Status",
      href: "/status"
    }],
    legal: [{
      name: "Privacy Policy",
      href: "/privacy"
    }, {
      name: "Terms of Service",
      href: "/terms"
    }, {
      name: "Cookie Policy",
      href: "/cookies"
    }, {
      name: "GDPR",
      href: "/gdpr"
    }]
  };
  return <div className="min-h-screen bg-background w-full overflow-x-hidden relative" style={{ maxWidth: '100%', boxSizing: 'border-box' }}>
    <Navbar />

    {/* Hero Section — Paystack-inspired: light bg, left-aligned, airy */}
    <section className="relative overflow-hidden bg-[#eaf6f1]">
      {/* Subtle background pattern — dashed lines like a world map */}
      <div className="absolute inset-0 opacity-[0.35]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M30 0 Q45 15 30 30 Q15 45 30 60' fill='none' stroke='%23089981' stroke-width='0.5' stroke-dasharray='4 6' /%3E%3C/svg%3E")`,
        backgroundSize: '120px 120px'
      }} />

      {/* Floating accent dots — like Paystack's map markers */}
      <div className="hidden lg:block absolute top-[20%] right-[15%] w-10 h-10 rounded-full bg-[#00c3a5] opacity-20 animate-pulse" />
      <div className="hidden lg:block absolute top-[35%] right-[25%] w-6 h-6 rounded-full bg-[#011b33] opacity-30" />
      <div className="hidden lg:block absolute top-[55%] right-[10%] w-8 h-8 rounded-full bg-[#00c3a5] opacity-15 animate-pulse" style={{ animationDelay: '1s' }} />
      <div className="hidden lg:block absolute top-[65%] right-[30%] w-5 h-5 rounded-full bg-[#00c3a5] opacity-20 animate-pulse" style={{ animationDelay: '2s' }} />
      <div className="hidden lg:block absolute top-[15%] right-[35%] w-7 h-7 rounded-full bg-[#00c3a5] opacity-15 animate-pulse" style={{ animationDelay: '0.5s' }} />

      <div className="container relative mx-auto px-6 sm:px-8 md:px-12 lg:px-16 flex flex-col justify-center py-14 sm:py-20 lg:py-16 lg:min-h-[min(calc(100vh-200px),760px)]">
        <div className="flex flex-col lg:flex-row lg:items-center gap-12 lg:gap-12 xl:gap-16 w-full">
          {/* Left: Text content */}
          <div className="lg:flex-1 max-w-2xl">
            {/* Headline */}
            <h1 className="hero-stagger-1 text-[2.125rem] min-[400px]:text-[2.5rem] sm:text-[3rem] md:text-[3.5rem] lg:text-[3rem] xl:text-[4rem] font-bold text-[#011b33] leading-[1.1] tracking-[-0.02em]">
              Subscription billing built for African businesses
            </h1>

            {/* Subtitle */}
            <p className="hero-stagger-2 mt-5 md:mt-8 text-base sm:text-lg md:text-xl text-[#011b33]/70 leading-relaxed max-w-lg">
              Automate recurring payments, recover failed charges and see your revenue clearly, all from one dashboard.
            </p>

            {/* CTA — simple rectangular button + text link, exactly like Paystack */}
            <div className="hero-stagger-3 mt-8 md:mt-12 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 sm:gap-5">
              <Link
                to="/auth"
                className="inline-flex items-center justify-center h-12 sm:h-14 px-8 bg-[#00856f] text-white text-base font-semibold rounded-md hover:bg-[#006e5c] transition-colors duration-200"
              >
                Create a free account
              </Link>
              <button
                onClick={() => setShowDemoDialog(true)}
                className="text-[#00856f] hover:text-[#006e5c] text-base font-semibold transition-colors duration-200 py-2 sm:py-0"
              >
                or contact sales
              </button>
            </div>
          </div>

          {/* Right: Hero visual, hidden on mobile, stacked under the text from md to lg */}
          <div className="hidden md:flex lg:flex-1 items-center justify-center w-full max-w-[560px] lg:max-w-[580px] xl:max-w-[640px] mx-auto lg:mx-0">
            <img
              src="/lovable-uploads/hero-dashboard-visual-transparent.png"
              alt="Recurra dashboard preview"
              className="w-full h-auto object-contain rounded-3xl"
            />
          </div>
        </div>
      </div>

      {/* Trusted-by strip at bottom — sits inside the hero like Paystack */}
      <div className="relative border-t border-[#011b33]/8 bg-[#eaf6f1]/80 backdrop-blur-sm">
        <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16 py-6 md:py-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-10">
            <p className="text-sm text-[#011b33]/50 font-medium whitespace-nowrap">Trusted by teams across</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 md:gap-10">
              <div className="flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
                <GraduationCap className="h-5 w-5 text-[#011b33]" />
                <span className="text-sm font-bold text-[#011b33] tracking-wide">Schools</span>
              </div>
              <div className="flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
                <Landmark className="h-5 w-5 text-[#011b33]" />
                <span className="text-sm font-bold text-[#011b33] tracking-wide">Cooperatives</span>
              </div>
              <div className="flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
                <Dumbbell className="h-5 w-5 text-[#011b33]" />
                <span className="text-sm font-bold text-[#011b33] tracking-wide">Gyms</span>
              </div>
              <div className="flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
                <Globe className="h-5 w-5 text-[#011b33]" />
                <span className="text-sm font-bold text-[#011b33] tracking-wide">SaaS</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    {/* Book Demo Dialog */}
    <BookDemoDialog open={showDemoDialog} onOpenChange={setShowDemoDialog} />



    {/* Business Tools Section — Paystack-style alternating rows */}
    <section className="py-16 md:py-24 lg:py-32 bg-white">
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        {/* Section header — left-aligned like Paystack */}
        <div className="max-w-2xl mb-12 md:mb-24 hero-stagger-1">
          <h2 className="text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-[#011b33] leading-[1.15] tracking-[-0.01em]">
            Beyond billing
          </h2>
          <p className="mt-4 text-base sm:text-lg md:text-xl text-[#011b33]/60 leading-relaxed">
            Recurra covers the full payment lifecycle: collecting payments, issuing invoices and keeping a clean audit trail.
          </p>
        </div>

        {/* Row 1 — Invoicing (image left, text right) */}
        <div className="grid lg:grid-cols-2 gap-10 md:gap-16 lg:gap-20 items-center mb-16 md:mb-32">
          {/* Image */}
          <div className="relative">
            <div className="rounded-2xl overflow-hidden bg-[#f0f7f4] p-2 md:p-2.5 border border-[#00856f]/10">
              <img
                src="/lovable-uploads/invoicing-preview.png"
                alt="Recurra invoicing dashboard"
                className="w-full h-auto rounded-xl shadow-sm"
              />
            </div>
          </div>

          {/* Text */}
          <div>
            <h3 className="text-2xl sm:text-3xl md:text-[2rem] font-bold text-[#011b33] leading-[1.15]">
              Professional invoices, generated automatically
            </h3>
            <p className="mt-4 md:mt-6 text-base md:text-lg text-[#011b33]/60 leading-relaxed">
              Every charge creates an invoice. Send it in one click, attach a receipt and keep your books in order without opening a spreadsheet.
            </p>

            {/* Checklist — 2-column like Paystack */}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 sm:gap-y-4">
              {["Generated on every payment", "PDF receipts for subscribers", "Your branding on every invoice", "Bulk export for accounting"].map((item, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className="flex-shrink-0 w-5 h-5 mt-0.5 rounded-full bg-[#00856f]/10 flex items-center justify-center">
                    <Check className="w-3 h-3 text-[#00856f]" />
                  </div>
                  <span className="text-sm md:text-base font-medium text-[#011b33]">{item}</span>
                </div>
              ))}
            </div>

            <Link to="/auth?redirect=/invoicing" className="inline-flex items-center gap-2 mt-8 text-[#00856f] font-semibold text-base hover:gap-3 transition-all duration-200">
              Start invoicing
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Row 2 — Audit Tools (text left, image right — reversed) */}
        <div className="grid lg:grid-cols-2 gap-10 md:gap-16 lg:gap-20 items-center">
          {/* Text */}
          <div className="order-2 lg:order-1">
            <h3 className="text-2xl sm:text-3xl md:text-[2rem] font-bold text-[#011b33] leading-[1.15]">
              A complete audit trail for every transaction
            </h3>
            <p className="mt-4 md:mt-6 text-base md:text-lg text-[#011b33]/60 leading-relaxed">
              Every charge, retry, cancellation and staff action is logged. Search, filter and export your full payment history whenever you need it.
            </p>

            {/* Checklist */}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 sm:gap-y-4">
              {["Complete payment event log", "Staff activity tracking", "Search by date or plan", "Export for compliance"].map((item, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className="flex-shrink-0 w-5 h-5 mt-0.5 rounded-full bg-[#00856f]/10 flex items-center justify-center">
                    <Check className="w-3 h-3 text-[#00856f]" />
                  </div>
                  <span className="text-sm md:text-base font-medium text-[#011b33]">{item}</span>
                </div>
              ))}
            </div>

            <Link to="/auth" className="inline-flex items-center gap-2 mt-8 text-[#00856f] font-semibold text-base hover:gap-3 transition-all duration-200">
              Explore audit tools
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Image */}
          <div className="relative order-1 lg:order-2">
            <div className="rounded-2xl overflow-hidden bg-[#f0f7f4] p-2 md:p-2.5 border border-[#00856f]/10">
              <img
                src="/lovable-uploads/3e644e03-1101-487c-9e2f-0e34126ff0f1.png"
                alt="Recurra audit tools dashboard"
                className="w-full h-auto rounded-xl shadow-sm"
              />
            </div>
          </div>
        </div>
      </div>
    </section>

    {/* Features Section — Paystack-Style Clean Feature Grid */}
    <section id="features" className="py-16 md:py-28 lg:py-32 bg-[#f8fafc] border-y border-slate-100/80 relative">
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        {/* Section Header */}
        <div className="max-w-3xl mb-10 md:mb-20">
          <span className="text-[#00856f] font-semibold text-xs md:text-sm uppercase tracking-[0.15em]">
            Platform
          </span>
          <h2 className="mt-3 text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-[#011b33] leading-[1.15] tracking-[-0.01em]">
            Everything you need to grow recurring revenue
          </h2>
          <p className="mt-4 text-base sm:text-lg md:text-xl text-[#011b33]/60 leading-relaxed max-w-2xl">
            From automated billing runs to retention analytics, Recurra gives you the tools to run subscriptions with confidence.
          </p>
        </div>

        {/* 3-Column Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 lg:gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div
                key={index}
                className="group relative bg-white rounded-2xl p-6 md:p-8 border border-slate-200/70 hover:border-[#00856f]/40 hover:shadow-[0_12px_30px_rgba(1,27,51,0.06)] transition-all duration-300 flex flex-col justify-between hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-6">
                    <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-[#00856f]/10 flex items-center justify-center text-[#00856f] group-hover:bg-[#00856f] group-hover:text-white transition-colors duration-300">
                      <Icon className="w-6 h-6" />
                    </div>
                    {feature.tag && (
                      <span className="text-[11px] font-semibold tracking-wide uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 group-hover:bg-[#00856f]/10 group-hover:text-[#00856f] transition-colors duration-200">
                        {feature.tag}
                      </span>
                    )}
                  </div>

                  <h3 className="text-xl font-bold text-[#011b33] mb-3 tracking-tight group-hover:text-[#00856f] transition-colors duration-200">
                    {feature.title}
                  </h3>
                  <p className="text-sm md:text-base text-[#011b33]/65 leading-relaxed">
                    {feature.description}
                  </p>
                </div>

                <div className="mt-8 pt-5 border-t border-slate-100">
                  <Link
                    to="/auth"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00856f] group-hover:gap-2.5 transition-all duration-200"
                  >
                    {feature.linkText || "Learn more"}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>

    {/* How It Works Section - Animated Process */}
    <section className="py-12 md:py-20 lg:py-28 bg-muted/20">
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        <div className="max-w-3xl mx-auto mb-10 md:mb-16 text-center">
          <span className="text-accent font-semibold text-xs md:text-sm uppercase tracking-[0.15em]">How it works</span>
          <h2 className="mt-3 text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-foreground leading-[1.15] tracking-[-0.01em]">
            Live in three steps
          </h2>
        </div>

        <div className="max-w-5xl mx-auto">
          <ProcessSteps steps={howItWorks} />
        </div>
      </div>
    </section>

    {/* Integrations Section — Paystack-Style Connectivity Showcase */}
    <section className="py-16 md:py-28 lg:py-32 bg-[#f0f7f4]/40 border-t border-slate-200/70 relative">
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        <div className="max-w-3xl mb-10 md:mb-20">
          <span className="text-[#00856f] font-semibold text-xs md:text-sm uppercase tracking-[0.15em]">
            Integrations
          </span>
          <h2 className="mt-3 text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-[#011b33] leading-[1.15] tracking-[-0.01em]">
            Connects to the way you already work
          </h2>
          <p className="mt-4 text-base sm:text-lg md:text-xl text-[#011b33]/60 leading-relaxed max-w-2xl">
            Start collecting subscription payments in minutes, with ready-made tools for teams that don't code and a clean API for those that do.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 lg:gap-10 items-stretch max-w-6xl mx-auto">
          {/* Card 1: Pre-built Tools & No-Code */}
          <div className="min-w-0 bg-white rounded-2xl p-6 md:p-10 border border-slate-200/80 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00856f]/10 text-[#00856f] text-xs font-bold uppercase tracking-wider mb-6">
                <Zap className="w-3.5 h-3.5" />
                No code
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#011b33] mb-3">
                Ready-made tools and instant links
              </h3>
              <p className="text-base text-[#011b33]/65 leading-relaxed mb-8">
                Generate a subscription checkout link and share it by WhatsApp, email or your website. No developer required.
              </p>

              {/* Tools & Channels Grid */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3 mb-8">
                {[
                  { icon: CreditCard, title: "Paystack rails", desc: "Cards, bank and USSD" },
                  { icon: FileText, title: "Auto-invoicing", desc: "PDFs and receipts" },
                  { icon: RefreshCw, title: "Smart retries", desc: "Recover failed charges" },
                  { icon: Shield, title: "PCI-DSS Level 1", desc: "Tokenized and secure" },
                  { icon: Users, title: "Subscriber hub", desc: "Self-serve billing" },
                  { icon: TrendingUp, title: "MRR analytics", desc: "Live retention reports" },
                ].map((channel, i) => {
                  const ChannelIcon = channel.icon;
                  return (
                    <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="w-8 h-8 rounded-lg bg-white shadow-xs border border-slate-200/60 flex items-center justify-center text-[#00856f] flex-shrink-0 mt-0.5">
                        <ChannelIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#011b33]">{channel.title}</p>
                        <p className="text-[11px] text-[#011b33]/50 leading-snug">{channel.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="text-xs font-semibold text-slate-500">No code required</span>
              <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00856f] hover:gap-2.5 transition-all">
                Create a subscription link
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Card 2: Developer-First SDK & Hosted Checkout */}
          <div className="min-w-0 bg-[#011b33] rounded-2xl p-6 md:p-10 text-white shadow-xl flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white text-xs font-bold uppercase tracking-wider mb-6">
                <ScanSearch className="w-3.5 h-3.5 text-[#00c389]" />
                Developer SDK and API
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white mb-3">
                Embed checkout in three lines of code
              </h3>
              <p className="text-base text-white/70 leading-relaxed mb-6">
                Add Recurra.js to any web app, or use webhooks to sync renewals, retries and subscriber events with your backend in real time.
              </p>

              {/* Code terminal window */}
              <div className="bg-[#0b2545] rounded-xl border border-white/10 overflow-hidden mb-6">
                <div className="flex items-center justify-between px-4 py-3 bg-[#081f3a] border-b border-white/10">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                    <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                    <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  </div>
                  <span className="text-[11px] text-white/50 font-mono">recurra-checkout.js</span>
                </div>
                <pre className="p-4 text-[11px] sm:text-xs font-mono text-white/80 overflow-x-auto leading-relaxed">
                  <span className="text-white/40">{"// 1. Initialize client"}</span>
                  {"\n"}<span className="text-[#00c389]">const</span> recurra = <span className="text-sky-300">new</span> <span className="text-amber-300">Recurra</span>({"{"} key: <span className="text-emerald-300">'pk_live_...'</span> {"}"});
                  {"\n\n"}<span className="text-white/40">{"// 2. Launch recurring checkout"}</span>
                  {"\n"}recurra.<span className="text-sky-300">subscribe</span>({"{"}
                  {"\n"}  plan: <span className="text-emerald-300">'premium_monthly'</span>,
                  {"\n"}  customer: <span className="text-emerald-300">'client@company.com'</span>
                  {"\n"}{"}"});
                </pre>
              </div>

              {/* Checkout strip preview */}
              <div className="bg-white/10 rounded-xl p-3.5 border border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#00c389]" />
                  <div>
                    <p className="text-xs font-semibold text-white">Live checkout ready</p>
                    <p className="text-[11px] text-white/60">Webhook notifications enabled</p>
                  </div>
                </div>
                <span className="flex-shrink-0 text-xs font-mono text-[#00c389] bg-[#00c389]/10 px-2.5 py-1 rounded">200 OK</span>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="text-xs text-white/50 font-mono">npm install @recurra/sdk</span>
              <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00c389] hover:gap-2.5 transition-all">
                Read API docs
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>

    {/* Use Cases Section - Tabbed Switcher */}
    <section id="use-cases" className="py-16 md:py-24 lg:py-32 relative overflow-hidden bg-[#f8fafb]">
      <div className="absolute inset-0 bg-gradient-to-b from-white via-[#f0f7f6]/60 to-white pointer-events-none" />

      <div className="container relative mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        {/* Section Header */}
        <div className="text-center mb-10 md:mb-20">
          <span className="inline-block text-accent font-semibold text-xs uppercase tracking-[0.2em] mb-4">Who it's for</span>
          <h2 className="text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-[#011b33] leading-[1.15] tracking-[-0.01em] mb-5">
            Built for businesses that<br className="hidden md:block" /> collect recurring payments
          </h2>
          <p className="text-base md:text-lg text-slate-500 max-w-2xl mx-auto leading-relaxed">
            Whether you run a school, a cooperative or a gym, Recurra handles the billing so you can focus on the work.
          </p>
        </div>

        {/* Mobile: Stacked accordion-style cards */}
        <div className="md:hidden space-y-4">
          {[
            {
              icon: GraduationCap,
              label: "Schools",
              title: "School fees, collected on time",
              desc: "Set up term billing once. Parents are charged automatically, and you see who has paid in real time.",
              features: ["Per-term billing", "Payment tracking", "Auto reminders", "Failed payment retry"],
            },
            {
              icon: Landmark,
              label: "Cooperatives",
              title: "Loan repayments on schedule",
              desc: "Members authorize their repayments once. Recurra deducts on schedule and retries if a payment fails.",
              features: ["Auto deductions", "Retry on failure", "Member portal", "Defaulter reports"],
            },
            {
              icon: Dumbbell,
              label: "Gyms & Fitness",
              title: "Memberships that renew on their own",
              desc: "No more manual renewals. Members sign up once and stay active month after month.",
              features: ["Monthly billing", "Renewal alerts", "Plan tracking", "Revenue reports"],
            },
          ].map((useCase, index) => (
            <div key={index} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                  <useCase.icon className="w-5 h-5 text-accent" />
                </div>
                <span className="text-xs font-bold text-accent uppercase tracking-wider">{useCase.label}</span>
              </div>
              <h3 className="text-lg font-bold text-[#011b33] mb-2">{useCase.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed mb-4">{useCase.desc}</p>
              <div className="flex flex-wrap gap-2">
                {useCase.features.map((f, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
                    <Check className="w-3 h-3 text-accent flex-shrink-0" />
                    {f}
                  </span>
                ))}
              </div>
              <Link to="/auth" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                Get started <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>

        {/* Desktop: Tabbed Switcher */}
        <UseCaseTabs />
      </div>
    </section>

    {/* Testimonials Section - Modern Cards */}
    <section className="py-14 md:py-20 lg:py-24 bg-muted/30">
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        <div className="max-w-2xl mx-auto mb-10 md:mb-16 text-center">
          <span className="text-accent font-semibold text-xs md:text-sm uppercase tracking-[0.15em]">Customer stories</span>
          <h2 className="mt-3 md:mt-4 text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-foreground leading-[1.15] tracking-[-0.01em]">
            What our customers say
          </h2>
          <p className="mt-3 md:mt-4 text-base text-muted-foreground max-w-lg mx-auto leading-relaxed">
            School bursars, cooperative treasurers and gym owners on what changed once billing ran itself.
          </p>
        </div>

        <div className="relative w-full overflow-hidden">
          {/* Gradient Masks */}
          <div className="absolute inset-y-0 left-0 w-8 sm:w-20 bg-gradient-to-r from-muted/30 to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-y-0 right-0 w-8 sm:w-20 bg-gradient-to-l from-muted/30 to-transparent z-10 pointer-events-none" />

          <div className="flex w-max animate-scroll gap-4 sm:gap-6 hover:[animation-play-state:paused] py-4">
            {[...testimonials, ...testimonials, ...testimonials, ...testimonials].map((testimonial, index) => (
              <Card key={index} className="w-[270px] sm:w-[320px] md:w-[400px] shrink-0 group flex flex-col p-5 md:p-8 transition-all duration-500 hover:shadow-2xl hover:-translate-y-1 hover:border-accent/30 bg-card/80 backdrop-blur-sm">
                <div className="mb-4 md:mb-6 flex gap-1">
                  {[...Array(testimonial.rating)].map((_, i) => <Star key={i} className="h-5 w-5 fill-accent text-accent" />)}
                </div>
                <p className="mb-4 md:mb-6 flex-1 text-muted-foreground italic text-sm sm:text-base md:text-lg leading-relaxed">
                  "{testimonial.quote}"
                </p>
                <div className="pt-4 border-t border-border/50">
                  <div className="font-semibold text-foreground">
                    {testimonial.author}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {testimonial.role}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </section>

    {/* Pricing Section - Premium Card */}
    <section id="pricing" className="py-14 md:py-20 lg:py-24">
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        <div className="max-w-2xl mx-auto mb-10 md:mb-16 text-center">
          <span className="text-accent font-semibold text-xs md:text-sm uppercase tracking-[0.15em]">Pricing</span>
          <h2 className="mt-3 md:mt-4 text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-foreground leading-[1.15] tracking-[-0.01em]">
            Simple, transparent pricing
          </h2>
          <p className="mt-3 md:mt-4 text-base md:text-lg text-muted-foreground">
            Everything you need to run a subscription business, free to start.
          </p>
        </div>

        <div className="max-w-2xl mx-auto">
          <Card className="relative p-5 sm:p-6 md:p-10 overflow-hidden transition-all duration-500 hover:shadow-2xl border-accent/20">


            <div className="text-center mb-6 md:mb-8">
              <h3 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
                Professional plan
              </h3>
              <div className="flex flex-wrap items-baseline justify-center gap-x-2">
                <span className="text-4xl md:text-5xl font-bold text-foreground">Free</span>
                <span className="text-muted-foreground">to get started</span>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 md:gap-4 mb-6 md:mb-8">
              {pricingFeatures.map((feature, index) => <div key={index} className="flex items-center gap-3">
                <div className="flex-shrink-0 w-5 h-5 rounded-full bg-accent/10 flex items-center justify-center">
                  <Check className="h-3 w-3 text-accent" />
                </div>
                <span className="text-sm md:text-base text-muted-foreground">{feature}</span>
              </div>)}
            </div>

            <Link to="/auth" className="block">
              <Button className="w-full bg-accent hover:bg-accent/90 text-accent-foreground text-base md:text-lg py-4 md:py-6 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-accent/20">
                Get started
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </section>

    {/* Meet Our Team Section - Hidden */}
    {/* <TeamSection /> */}

    {/* Enterprise Scale Section */}
    <section className="py-12 md:py-20 lg:py-28 bg-zinc-950 relative overflow-hidden">
      {/* World Map Background Image */}
      <div
        className="absolute inset-0 opacity-40 bg-center bg-cover bg-no-repeat"
        style={{ backgroundImage: 'url(https://res.cloudinary.com/dmhy8rk7q/image/upload/v1770098069/Gemini_Generated_Image_9ic5zr9ic5zr9ic5_vwlusf.png)' }}
      />

      <div className="container relative mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        {/* Header */}
        <div className="text-center mb-12 md:mb-20">
          <h2 className="text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-white leading-[1.15] tracking-[-0.01em] mb-4">
            Built for real volume
          </h2>
          <p className="text-zinc-400 max-w-lg mx-auto text-sm md:text-base leading-relaxed">
            Whether you have 10 subscribers or 10,000, the platform performs the same and never asks you to upgrade.
          </p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8 md:gap-8 max-w-4xl mx-auto mb-14 md:mb-24">
          {[
            { value: "99.9%", label: "Uptime", sub: "tracked month over month" },
            { value: "₦10M+", label: "Processed", sub: "and growing" },
            { value: "< 3s", label: "Avg. charge time", sub: "per subscriber" },
            { value: "3×", label: "Retry attempts", sub: "before marking failed" },
          ].map((stat, i) => (
            <div key={i} className="text-center">
              <p className="text-3xl md:text-4xl font-bold text-accent mb-1">{stat.value}</p>
              <p className="text-white text-sm font-semibold">{stat.label}</p>
              <p className="text-zinc-500 text-xs mt-0.5">{stat.sub}</p>
            </div>
          ))}
        </div>

        {/* Recurra IQ Section */}
        <div className="text-center border-t border-zinc-800 pt-12 md:pt-20">
          <span className="text-accent font-semibold text-xs uppercase tracking-widest">Recurra IQ</span>
          <h3 className="mt-4 text-2xl md:text-3xl lg:text-4xl font-bold text-white">
            Your billing data, working harder
          </h3>
          <p className="mt-4 text-zinc-400 max-w-xl mx-auto text-sm md:text-base leading-relaxed">
            Recurra IQ surfaces what you would otherwise miss: churn signals, revenue forecasts and at-risk subscribers, before they become problems.
          </p>
          <Button
            className="mt-8 bg-accent text-accent-foreground hover:bg-accent/90 rounded-full px-8 py-3 font-semibold text-sm"
            onClick={() => window.open('https://iq.recurrra.com', '_blank')}
          >
            Explore Recurra IQ
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>

    {/* Recurra IQ Coming Soon Modal */}
    {showRecurraIQDialog && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
        <div className="bg-card border border-border rounded-2xl p-8 md:p-12 max-w-md mx-4 text-center shadow-2xl">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-accent/10 flex items-center justify-center">
            <Settings className="w-10 h-10 text-accent animate-spin" style={{ animationDuration: '3s' }} />
          </div>
          <h3 className="text-xl md:text-2xl font-bold text-foreground mb-4">
            Coming soon
          </h3>
          <p className="text-muted-foreground mb-8">
            Recurra IQ is in active development and will be available shortly.
          </p>
          <Button
            className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-full px-8 py-3 font-semibold w-full"
            onClick={() => setShowRecurraIQDialog(false)}
          >
            Got it
          </Button>
        </div>
      </div>
    )}

    <section id="faq" className="py-14 md:py-20 lg:py-24 relative">
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-muted/20 to-transparent" />

      <div className="container relative mx-auto px-6 sm:px-8 md:px-12 lg:px-16">
        <div className="max-w-2xl mx-auto mb-10 md:mb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full bg-accent/10 border border-accent/20 mb-4 md:mb-6">
            <HelpCircle className="w-4 h-4 text-accent" />
            <span className="text-sm font-medium text-accent">FAQ</span>
          </div>
          <h2 className="text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] font-bold text-foreground leading-[1.15] tracking-[-0.01em]">
            Questions, answered
          </h2>
          <p className="mt-3 md:mt-4 text-sm md:text-base text-muted-foreground leading-relaxed">
            What businesses usually ask before they sign up.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <Card className="p-4 md:p-6 lg:p-8 border-border/50 bg-card/50 backdrop-blur-sm">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  What exactly does Recurra do?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Recurra lets you create subscription plans and collect recurring payments automatically through Paystack. You share a link, your subscribers authorize payment once, and charges run on the schedule you set: weekly, monthly, per term or whatever suits your business. Failed payments are retried automatically, and you follow everything on a live dashboard.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-2" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  What does it cost?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Recurra is free to start, with no monthly fee and no per-plan charge. You pay only the standard Paystack transaction fees when a payment goes through. If a payment fails and never recovers, you pay nothing.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-3" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  What happens when a payment fails?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Recurra retries the charge automatically, up to 3 times within the billing cycle. Most failures come from temporary issues such as insufficient funds, so a retry often succeeds without any action from you. If every retry fails, the subscriber is flagged in your dashboard and you decide what happens next.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-4" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  We collect school fees per term, not monthly. Can Recurra handle that?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Yes. You choose the billing interval when you create a plan: daily, weekly, monthly, quarterly or custom. Schools typically use quarterly or per-term billing. Parents pay once at the start of the year and each term is then charged automatically.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-5" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  How do my subscribers actually pay?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Each plan has its own shareable link. Subscribers open it, enter their card details and authorize the recurring charge, which takes about 2 minutes. Everything after that is automatic. They can pay by debit card, bank transfer or USSD through Paystack.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-6" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  Are card details stored on your servers?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  No. Card data never touches our servers. Every payment goes directly through Paystack's PCI-DSS compliant infrastructure, and we store only a payment token, never the card number. Even if our database were breached, there would be no card data to find.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-7" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  Can I pause or cancel a specific subscriber without affecting others?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Yes. Each subscriber is managed individually. You can pause, cancel, switch plans or skip a billing cycle for one person without affecting anyone else. Changes take effect from the next billing date unless you apply them immediately.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="item-8" className="border-border/50">
                <AccordionTrigger className="gap-4 text-left font-semibold text-foreground hover:text-accent hover:no-underline py-4 md:py-6 text-sm md:text-base">
                  What if I need help getting set up?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed text-sm md:text-base pb-4">
                  Email us at <a href="mailto:Recurrra@outlook.com" className="text-accent font-medium break-all hover:underline">Recurrra@outlook.com</a>. Most setups take under 10 minutes, and if you get stuck we will walk you through it.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Card>
        </div>
      </div>
    </section>

    {/* CTA Section - Gradient Background */}
    <section className="relative py-14 md:py-20 lg:py-24 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary/90 to-accent/80" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-accent/30 via-transparent to-transparent" />

      <div className="container relative mx-auto px-6 sm:px-8 md:px-12 lg:px-16 text-center">
        <h2 className="text-[1.875rem] sm:text-[2.25rem] md:text-[2.75rem] lg:text-[3rem] font-bold text-primary-foreground leading-[1.15] tracking-[-0.01em] max-w-3xl mx-auto">
          Let your billing run itself
        </h2>
        <p className="mt-4 md:mt-6 text-base md:text-base text-primary-foreground/80 max-w-xl mx-auto leading-relaxed">
          Set up a plan, share a link and watch payments arrive. Free to start, with no card required.
        </p>
        <div className="mt-8 md:mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 md:gap-4 max-w-xs sm:max-w-none mx-auto">
          <Link to="/auth" className="block">
            <Button size="lg" className="w-full sm:w-auto bg-white text-primary hover:bg-white/90 px-6 py-4 md:px-8 md:py-6 text-base md:text-lg font-semibold transition-all duration-300 hover:scale-105 hover:shadow-xl">
              Get started free
              <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          </Link>
          <Button size="lg" variant="outline" onClick={() => setShowContactSalesDialog(true)} className="w-full sm:w-auto border-white/30 text-white px-6 py-4 md:px-8 md:py-6 text-base md:text-lg font-semibold transition-all duration-300 bg-accent">
            Talk to sales
          </Button>
        </div>
      </div>
    </section>

    {/* Contact Sales Dialog */}
    <ContactSalesDialog open={showContactSalesDialog} onOpenChange={setShowContactSalesDialog} />

    {/* Enterprise Footer */}
    <footer className="bg-card border-t border-border">
      {/* Main Footer Content */}
      <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16 py-10 md:py-16">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-8 md:gap-8">
          {/* Brand Column */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-2">
            <div className="flex items-center gap-2 md:gap-3 mb-4 md:mb-6">
              <img src={logoImage} alt="Recurra Logo" className="h-8 w-8 md:h-10 md:w-10 object-cover rounded-xl" />
              <span className="text-lg md:text-xl font-bold text-foreground">Recurra</span>
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed mb-4 md:mb-6 max-w-xs">
              Subscription billing and recurring payments for modern businesses and institutions.
            </p>
            <div className="flex items-center gap-4">
              <button onClick={() => window.location.reload()} className="w-10 h-10 rounded-full bg-muted flex items-center justify-center hover:bg-accent/10 transition-colors">
                <Globe className="h-4 w-4 text-muted-foreground" />
              </button>
              <a href="mailto:Recurrra@outlook.com" className="w-10 h-10 rounded-full bg-muted flex items-center justify-center hover:bg-accent/10 transition-colors">
                <Mail className="h-4 w-4 text-muted-foreground" />
              </a>
              <a href="tel:+2348101751349" className="w-10 h-10 rounded-full bg-muted flex items-center justify-center hover:bg-accent/10 transition-colors">
                <Phone className="h-4 w-4 text-muted-foreground" />
              </a>
            </div>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="font-semibold text-foreground mb-3 md:mb-4 text-sm md:text-base">Product</h4>
            <ul className="space-y-2 md:space-y-3">
              {footerLinks.product.map((link, index) => <li key={index} className="">
                <a href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                  {link.name}
                </a>
              </li>)}
            </ul>
          </div>

          {/* Company Links */}
          <div>
            <h4 className="font-semibold text-foreground mb-3 md:mb-4 text-sm md:text-base">Company</h4>
            <ul className="space-y-2 md:space-y-3">
              {footerLinks.company.map((link, index) => <li key={index} className="">
                <a href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                  {link.name}
                </a>
              </li>)}
            </ul>
          </div>

          {/* Resources Links */}
          <div>
            <h4 className="font-semibold text-foreground mb-3 md:mb-4 text-sm md:text-base">Resources</h4>
            <ul className="space-y-2 md:space-y-3">
              {footerLinks.resources.map((link, index) => <li key={index} className="">
                <a href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                  {link.name}
                </a>
              </li>)}
            </ul>
          </div>

          {/* Legal Links */}
          <div>
            <h4 className="font-semibold text-foreground mb-3 md:mb-4 text-sm md:text-base">Legal</h4>
            <ul className="space-y-2 md:space-y-3">
              {footerLinks.legal.map((link, index) => <li key={index} className="">
                <a href={link.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                  {link.name}
                </a>
              </li>)}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-border">
        <div className="container mx-auto px-6 sm:px-8 md:px-12 lg:px-16 py-4 md:py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-3 md:gap-4">
            <p className="text-xs md:text-sm text-muted-foreground text-center md:text-left">
              © {new Date().getFullYear()} Recurra. All rights reserved.
            </p>

            {/* Powered by Paystack */}
            <div className="flex items-center gap-2 text-xs md:text-sm text-muted-foreground">
              <Lock className="h-4 w-4" />
              <span className="">Secured and powered by</span>
              <span className="font-semibold text-foreground">Paystack</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  </div>;
};
export default Index;
