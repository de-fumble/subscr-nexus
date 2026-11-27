import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, ArrowLeft, Shield, Zap, BarChart3, Building2, User, Mail } from "lucide-react";
import logoImage from "@/assets/logo.svg";
import { logAuditEvent } from "@/utils/auditLogger";
import { LAUNCH_ENTER_MS, LaunchScreen, markSignedIn } from "@/components/LaunchScreen";

const REFERRAL_OPTIONS = [
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "snapchat", label: "Snapchat" },
  { value: "google", label: "Google" },
  { value: "from_a_friend", label: "From a friend" },
  { value: "at_an_event", label: "At an event" },
];
type AccountType = "institution" | "user";

/**
 * Whether this browser holds a saved sign-in. Read synchronously, so a returning
 * user sees the launch screen straight away instead of the form flashing first.
 */
const hasStoredSession = () => {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("sb-") && key.endsWith("-auth-token")) return true;
    }
  } catch {
    // Storage blocked: fall through to the normal check
  }
  return false;
};
type AuthMode = "login" | "signup" | "forgot-password";
const Auth = () => {
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [accountType, setAccountType] = useState<AccountType>("institution");
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [fullName, setFullName] = useState("");
  const [referralSource, setReferralSource] = useState("");
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  // A saved session is being checked: show the launch screen, not the form
  const [checkingSession, setCheckingSession] = useState(hasStoredSession);
  // Signed in: the launch screen fades in over the form, then the app opens
  const [entering, setEntering] = useState(false);
  const enterTimer = useRef<number | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  /** Opens the app once, after the launch screen has faded in (or at once if it is already up) */
  const enterApp = useCallback((dest: string, immediate = false) => {
    if (enterTimer.current !== null) return;
    setEntering(true);
    enterTimer.current = window.setTimeout(() => navigate(dest), immediate ? 0 : LAUNCH_ENTER_MS);
  }, [navigate]);

  const cancelEnter = () => {
    if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
    enterTimer.current = null;
    setEntering(false);
  };

  useEffect(() => () => {
    if (enterTimer.current !== null) window.clearTimeout(enterTimer.current);
  }, []);

  const getDestination = () => {
    const paramRedirect = searchParams.get("redirect") || searchParams.get("redirectTo");
    if (paramRedirect) {
      localStorage.setItem("auth_redirect", paramRedirect);
      return paramRedirect;
    }
    const savedRedirect = localStorage.getItem("auth_redirect");
    if (savedRedirect) {
      return savedRedirect;
    }
    return "/dashboard";
  };

  const clearRedirect = () => {
    localStorage.removeItem("auth_redirect");
  };

  useEffect(() => {
    const paramRedirect = searchParams.get("redirect") || searchParams.get("redirectTo");
    if (paramRedirect) {
      localStorage.setItem("auth_redirect", paramRedirect);
    }

    const checkUser = async () => {
      try {
        const {
          data: {
            session
          }
        } = await supabase.auth.getSession();
        if (session) {
          // Check user type and redirect accordingly
          const userType = session.user.user_metadata?.user_type;
          if (userType === "user") {
            enterApp("/user-dashboard", true);
          } else {
            const dest = getDestination();
            clearRedirect();
            enterApp(dest, true);
          }
          return;
        }
      } catch (error) {
        console.error("Error checking session:", error);
      }
      setCheckingSession(false);
    };
    checkUser();
    const {
      data: {
        subscription
      }
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session && !isSigningUp) {
        markSignedIn();
        const userType = session.user.user_metadata?.user_type;
        if (userType === "user") {
          enterApp("/user-dashboard");
        } else {
          const dest = getDestination();
          clearRedirect();
          enterApp(dest);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate, enterApp, isSigningUp, searchParams]);
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      if (authMode === "forgot-password") {
        // Use custom Resend-powered reset email
        const res = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-reset-password`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            },
            body: JSON.stringify({ email, clientOrigin: window.location.origin }),
          }
        );
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to send reset email");
        setResetEmailSent(true);
        toast.success("Password reset email sent! Check your inbox.");
        return;
      }
      if (authMode === "login") {
        const {
          data: authData,
          error
        } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            toast.error("Invalid email or password");
          } else {
            toast.error(error.message);
          }
          return;
        }

        markSignedIn();
        // Check user type for proper routing
        const userType = authData.user?.user_metadata?.user_type;
        // Reset theme to light mode on login so it always starts fresh
        localStorage.removeItem("vite-ui-theme");

        if (userType === "user") {
          toast.success("Welcome back!");
          enterApp("/user-dashboard");
        } else {
          // Check if organization is suspended and get ID for audit log
          const {
            data: org
          } = await supabase.from("organizations").select("id, is_suspended").eq("user_id", authData.user.id).maybeSingle();
          if (org?.is_suspended) {
            cancelEnter();
            navigate("/suspended");
            return;
          }
          // Send login notification email (fire-and-forget, org owners only)
          supabase.functions.invoke("send-notification-email", {
            body: { event_type: "login" }
          }).catch(() => { });

          if (org?.id) {
            await logAuditEvent("login", "organization", org.id, "auth", { email: authData.user.email }, "Owner");
          }

          const dest = getDestination();
          clearRedirect();
          toast.success("Welcome back!");
          enterApp(dest);
        }

      } else {
        // Signup flow
        if (accountType === "institution") {
          if (!orgName.trim()) {
            toast.error("Organization name is required");
            return;
          }
          setIsSigningUp(true);
          const {
            data: signupData,
            error
          } = await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/dashboard`,
              data: {
                org_name: orgName,
                user_type: "institution"
              }
            }
          });
          if (error) {
            if (error.message.includes("already registered")) {
              toast.error("This email is already registered");
            } else {
              toast.error(error.message);
            }
            return;
          }

          const newUserId = signupData.user?.id;
          const sessionToken = signupData.session?.access_token;
          if (newUserId) {
            // Send OTP for email verification (no auth needed)
            await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-otp`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                },
                body: JSON.stringify({ email, user_id: newUserId }),
              }
            );
            // Save referral source
            if (referralSource) {
              if (sessionToken) {
                // Attempt to save immediately with the session token
                fetch(
                  `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/referral_sources`,
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                      Authorization: `Bearer ${sessionToken}`,
                      Prefer: "return=minimal",
                    },
                    body: JSON.stringify({
                      user_id: newUserId,
                      email,
                      org_name: orgName,
                      source: referralSource,
                    }),
                  }
                ).then(async (res) => {
                  if (!res.ok) {
                    const body = await res.text();
                    console.error("[referral_sources] insert failed:", res.status, body);
                    // Fallback: store in localStorage for retry
                    localStorage.setItem("pending_referral", JSON.stringify({
                      user_id: newUserId, email, org_name: orgName, source: referralSource,
                    }));
                  }
                }).catch((err) => {
                  console.error("[referral_sources] network error:", err);
                  localStorage.setItem("pending_referral", JSON.stringify({
                    user_id: newUserId, email, org_name: orgName, source: referralSource,
                  }));
                });
              } else {
                // No session token available — store for retry after OTP verification
                localStorage.setItem("pending_referral", JSON.stringify({
                  user_id: newUserId, email, org_name: orgName, source: referralSource,
                }));
              }
            }
            // Send signup notification email using the session token before signing out
            if (sessionToken) {
              fetch(
                `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-notification-email`,
                {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                    Authorization: `Bearer ${sessionToken}`,
                  },
                  body: JSON.stringify({ event_type: "signup" }),
                }
              ).catch(() => { });
            }
          }

          toast.success("Account created! Please verify your email.");
          // Sign out to prevent auto-login before verification
          await supabase.auth.signOut();
          navigate(`/verify-otp?email=${encodeURIComponent(email)}&uid=${newUserId}`);
          return;
        } else {
          // User account signup
          setIsSigningUp(true);
          const {
            data: userSignupData,
            error
          } = await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/user-dashboard`,
              data: {
                full_name: fullName,
                user_type: "user",
                is_staff: true
              }
            }
          });
          if (error) {
            if (error.message.includes("already registered")) {
              toast.error("This email is already registered");
            } else {
              toast.error(error.message);
            }
            return;
          }

          const newUserId = userSignupData.user?.id;
          if (newUserId) {
            // Send OTP for email verification
            await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-otp`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                },
                body: JSON.stringify({ email, user_id: newUserId }),
              }
            );
          }

          toast.success("Account created! Please verify your email.");
          await supabase.auth.signOut();
          navigate(`/verify-otp?email=${encodeURIComponent(email)}&uid=${newUserId}`);
          return;
        }
      }
    } catch (error: any) {
      toast.error(error.message || "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };
  const features = [{
    icon: BarChart3,
    title: "Real-time Analytics",
    description: "Track MRR, churn, and growth metrics"
  }, {
    icon: Zap,
    title: "Instant Setup",
    description: "Get started in under 5 minutes"
  }, {
    icon: Shield,
    title: "Secure Payments",
    description: "Powered by Paystack's infrastructure"
  }];
  if (checkingSession) {
    return <LaunchScreen />;
  }
  if (authMode === "forgot-password" && resetEmailSent) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        {/* Mobile: ambient top glow */}
        <div className="lg:hidden fixed top-0 left-0 right-0 h-48 bg-gradient-to-b from-accent/8 to-transparent pointer-events-none" />
        <Card className="p-8 max-w-md w-full text-center shadow-xl rounded-2xl border-border/50">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-accent/10">
            <Mail className="h-8 w-8 text-accent" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Check your email</h2>
          <p className="text-muted-foreground mb-1 text-sm">We've sent a reset link to</p>
          <p className="font-semibold text-foreground mb-6 text-sm">{email}</p>
          <Button variant="outline" onClick={() => {
            setAuthMode("login");
            setResetEmailSent(false);
          }} className="w-full rounded-full h-11">
            Back to Login
          </Button>
        </Card>
      </div>
    );
  }
  return <div className="min-h-screen flex">
    {entering && <LaunchScreen caption="Signing you in" intro="immediate" />}
    {/* Left Panel - Branding */}
    <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-primary via-primary/90 to-accent/80 p-12 flex-col justify-between overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-accent/20 via-transparent to-transparent" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-white/5 rounded-full blur-3xl" />
      <div className="absolute top-1/4 right-0 w-80 h-80 bg-accent/20 rounded-full blur-3xl" />

      <div className="relative">
        <Link to="/" className="inline-flex items-center gap-2 text-white/80 hover:text-white transition-colors mb-12">
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm">Back to home</span>
        </Link>

        <div className="flex items-center gap-3 mb-8">
          <img src={logoImage} alt="Recurra Logo" className="h-12 w-12 object-cover rounded-xl" />
          <span className="text-2xl font-bold text-white">Recurra</span>
        </div>

        <h1 className="text-4xl font-bold text-white leading-tight mb-4">
          Subscription Management
          <span className="block text-white/90">Made Simple</span>
        </h1>

        <p className="text-lg text-white/70 max-w-md">
          Join hundreds of businesses managing their subscriptions with our powerful, easy-to-use platform.
        </p>
      </div>

      <div className="relative space-y-6">
        {features.map((feature, index) => {
          const Icon = feature.icon;
          return <div key={index} className="flex items-start gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
              <Icon className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-white">{feature.title}</h3>
              <p className="text-sm text-white/70">{feature.description}</p>
            </div>
          </div>;
        })}
      </div>

      <div className="relative">
        <p className="text-sm text-white/50">
          © {new Date().getFullYear()} Recurra. All rights reserved.
        </p>
      </div>
    </div>

    {/* Right Panel - Form */}
    <div className="w-full lg:w-1/2 flex items-start lg:items-center justify-center min-h-screen lg:min-h-0 p-0 sm:p-6 lg:p-12 bg-background relative">

      {/* Mobile: premium gradient header strip */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-0">
        <div className="h-52 bg-gradient-to-br from-primary via-primary/90 to-accent/70 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-accent/30 via-transparent to-transparent" />
          <div className="absolute -bottom-8 -right-8 w-40 h-40 bg-white/5 rounded-full blur-2xl" />
          {/* Nav row */}
          <div className="flex items-center justify-between px-5 pt-10 pb-0 relative z-10">
            <Link to="/" className="inline-flex items-center gap-1.5 text-white/70 hover:text-white transition-colors text-sm">
              <ArrowLeft className="h-4 w-4" />
              Home
            </Link>
            <div className="flex items-center gap-2">
              <img src={logoImage} alt="Recurra" className="h-8 w-8 object-cover rounded-lg" />
              <span className="text-white font-semibold text-base">Recurra</span>
            </div>
          </div>
          {/* Heading in banner */}
          <div className="px-5 pt-5 pb-10 relative z-10">
            <h1 className="text-2xl font-bold text-white leading-snug">
              {authMode === "forgot-password" ? "Reset your password" : authMode === "login" ? "Welcome back" : "Get started free"}
            </h1>
            <p className="text-sm text-white/70 mt-1">
              {authMode === "forgot-password" ? "We'll send a link to your inbox" : authMode === "login" ? "Sign in to your Recurra account" : "Create your account in seconds"}
            </p>
          </div>
        </div>
      </div>

      <div className="w-full max-w-md relative lg:mt-0 mt-44">

        {/* Desktop-only Logo (hidden on mobile — shown in banner above) */}
        <div className="hidden lg:block mb-0" />

        <Card className="p-5 sm:p-7 mx-4 sm:mx-0 border-border/50 shadow-xl rounded-2xl">
          <div className="mb-5">
            {/* Desktop heading (mobile heading is in the banner) */}
            <h2 className="hidden lg:block text-2xl font-bold text-foreground">
              {authMode === "forgot-password" ? "Reset Password" : authMode === "login" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="hidden lg:block mt-1.5 text-sm text-muted-foreground">
              {authMode === "forgot-password" ? "Enter your email to receive a reset link" : authMode === "login" ? "Sign in to continue" : "Get started with your free account"}
            </p>
          </div>

          {/* Account Type Selector (only for signup) */}
          {/* HIDING FOR NOW AS REQUESTED - WE DO NOT NEED USER ACCOUNTS YET */}
          {false && authMode === "signup" && <div className="mb-6">
            <Label className="text-sm font-medium mb-3 block">Account Type</Label>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setAccountType("institution")} className={`p-3 sm:p-4 rounded-xl border-2 transition-all duration-300 ${accountType === "institution" ? "border-accent bg-accent/10 shadow-sm shadow-accent/10" : "border-border hover:border-accent/50"}`}>
                <Building2 className={`h-5 w-5 sm:h-6 sm:w-6 mx-auto mb-1.5 ${accountType === "institution" ? "text-accent" : "text-muted-foreground"}`} />
                <p className="text-sm font-semibold">Institution</p>
                <p className="text-[10px] text-muted-foreground">Manage Revenue</p>
              </button>
              <button type="button" onClick={() => setAccountType("user")} className={`p-3 sm:p-4 rounded-xl border-2 transition-all duration-300 ${accountType === "user" ? "border-accent bg-accent/10 shadow-sm shadow-accent/10" : "border-border hover:border-accent/50"}`}>
                <User className={`h-5 w-5 sm:h-6 sm:w-6 mx-auto mb-1.5 ${accountType === "user" ? "text-accent" : "text-muted-foreground"}`} />
                <p className="text-sm font-semibold">User</p>
                <p className="text-[10px] text-muted-foreground">Track Billing</p>
              </button>
            </div>
          </div>}

          <form onSubmit={handleAuth} className="space-y-5">
            {authMode === "signup" && accountType === "institution" && <div className="space-y-2">
              <Label htmlFor="orgName" className="text-sm font-medium">
                Organization Name
              </Label>
              <Input id="orgName" type="text" placeholder="Acme Inc." value={orgName} onChange={e => setOrgName(e.target.value)} required disabled={isLoading} className="h-12" />
            </div>}

            {authMode === "signup" && accountType === "institution" && <div className="space-y-2">
              <Label htmlFor="referral-source" className="text-sm font-medium">
                How did you hear about Recurra?
              </Label>
              <Select value={referralSource} onValueChange={setReferralSource} disabled={isLoading}>
                <SelectTrigger id="referral-source" className="h-12 text-sm">
                  <SelectValue placeholder="Select an option..." />
                </SelectTrigger>
                <SelectContent>
                  {REFERRAL_OPTIONS.map(opt => (
                    <SelectItem key={opt.value} value={opt.value} className="text-sm">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>}

            {authMode === "signup" && accountType === "user" && <div className="space-y-2">
              <Label htmlFor="fullName" className="text-sm font-medium">
                Full Name
              </Label>
              <Input id="fullName" type="text" placeholder="John Doe" value={fullName} onChange={e => setFullName(e.target.value)} required disabled={isLoading} className="h-12" />
            </div>}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input id="email" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required disabled={isLoading} className="h-12" />
            </div>

            {authMode !== "forgot-password" && <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Password
              </Label>
              <Input id="password" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required disabled={isLoading} minLength={6} className="h-12" />
              {authMode === "signup" && <p className="text-xs text-muted-foreground">
                Must be at least 6 characters
              </p>}
            </div>}

            {authMode === "login" && <button type="button" onClick={() => setAuthMode("forgot-password")} className="text-sm text-accent hover:text-accent/80 transition-colors">
              Forgot your password?
            </button>}

            <Button type="submit" className="w-full h-12 bg-accent hover:bg-accent/90 text-accent-foreground font-semibold rounded-full transition-all duration-300 hover:shadow-lg hover:shadow-accent/20 hover:scale-[1.01]" disabled={isLoading}>
              {isLoading ? <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {authMode === "forgot-password" ? "Sending..." : authMode === "login" ? "Signing in..." : "Creating account..."}
              </> : <>
                {authMode === "forgot-password" ? "Send Reset Link" : authMode === "login" ? "Sign In" : "Create Account"}
              </>}
            </Button>
          </form>

          <div className="mt-6 text-center space-y-2">
            {authMode === "forgot-password" ? <button type="button" onClick={() => setAuthMode("login")} className="text-sm text-muted-foreground hover:text-foreground transition-colors" disabled={isLoading}>
              Back to login
            </button> : <button type="button" onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")} className="text-sm text-muted-foreground hover:text-foreground transition-colors" disabled={isLoading}>
              {authMode === "login" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
            </button>}
          </div>
        </Card>

        {/* Trust signals */}
        <div className="mt-5 pb-8 sm:pb-4">
          <div className="flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-accent" />
              Secured by Paystack
            </span>
            <span className="w-px h-3 bg-border" />
            <span className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-accent" />
              Free to start
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>;
};
export default Auth;