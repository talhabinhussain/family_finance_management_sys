import Link from "next/link"
import {
  ArrowRight,
  BarChart3,
  Check,
  CircleDollarSign,
  ClipboardList,
  HeartHandshake,
  ReceiptText,
  Target,
  Users,
  Wallet,
} from "lucide-react"
import { Logo, type LogoTone } from "@/components/brand/logo"
import { FamilyActivity } from "@/components/landing/family-activity"
import { HouseholdPreview } from "@/components/landing/household-preview"
import { ProductShowcase } from "@/components/landing/product-showcase"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import "./landing.css"

const features = [
  { icon: ReceiptText, title: "Every expense, accounted for", description: "Keep everyday spending organized by category and see exactly where your money goes." },
  { icon: Wallet, title: "Income in one place", description: "Record income from different sources and get a clearer picture of what comes in." },
  { icon: Target, title: "Budgets that keep you on track", description: "Set spending limits for the things that matter and keep an eye on your progress." },
  { icon: ClipboardList, title: "Stay on top of bills", description: "Keep track of upcoming bills and payment details without the guesswork." },
  { icon: BarChart3, title: "A clearer view of your money", description: "Explore reports that help you understand your household's financial habits." },
  { icon: Users, title: "Made for the whole household", description: "Organize accounts, categories, and transactions across your family members." },
]

function Brand({ tone = "auto", className }: { tone?: LogoTone; className?: string }) {
  return (
    <Link href="/" className="inline-flex items-center" aria-label="FamLedger home">
      <Logo size="md" tone={tone} className={className} />
    </Link>
  )
}

function Header() {
  return (
    <header className="landing-header">
      <div className="landing-nav">
        <Brand tone="dark" />
        <nav aria-label="Main navigation" className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="landing-nav-actions">
          <Link className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "px-3 font-semibold")} href="/login">
            Log in
          </Link>
          <Link className={cn(buttonVariants({ variant: "default", size: "lg" }), "px-4 font-semibold")} href="/signup">
            Sign up <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section className="landing-hero landing-container">
      <div className="hero-copy">
        <div className="hero-pill"><span /> A simpler way to manage money together</div>
        <h1>Family finances,<br /><span>made simple.</span></h1>
        <p>
          Bring your household finances together. Track spending, plan budgets,
          and work towards your goals with a clearer view of your money.
        </p>
        <div className="hero-actions">
          <Link className={cn(buttonVariants({ variant: "default", size: "lg" }), "h-12 px-6 text-[15px] font-semibold")} href="/signup">
            Get Started <ArrowRight size={18} />
          </Link>
          <a className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 px-6 text-[15px] font-semibold")} href="#household-preview">
            View interactive demo
          </a>
        </div>
        <div className="hero-checks">
          <span><Check size={16} />Track together</span>
          <span><Check size={16} />Plan with confidence</span>
          <span><Check size={16} />Built for families</span>
        </div>
      </div>
      <HouseholdPreview />
    </section>
  )
}

function Features() {
  return (
    <section id="features" className="features-section">
      <div className="landing-container">
        <div className="section-intro">
          <span className="section-kicker">EVERYTHING IN ONE PLACE</span>
          <h2>Everything you need to<br className="desktop-break" /> feel good about your finances.</h2>
          <p>Less time figuring out where your money went. More time planning where it can take you.</p>
        </div>
        <div className="feature-grid">
          {features.map(({ icon: Icon, title, description }) => (
            <article className="feature-card" key={title}>
              <span className="feature-icon"><Icon size={22} strokeWidth={1.8} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="how-section landing-container">
      <div className="how-copy">
        <span className="section-kicker">A BETTER WAY TO PLAN</span>
        <h2>Make room for what matters most.</h2>
        <p>
          From everyday expenses to long-term goals, FamLedger helps bring the
          pieces of your household finances together.
        </p>
        <Link href="/dashboard" className="text-link">Explore your dashboard <ArrowRight size={18} /></Link>
      </div>
      <div className="how-list">
        <div>
          <span><CircleDollarSign size={22} /></span>
          <div><h3>Know where you stand</h3><p>See your income, expenses, accounts, and bills in one place.</p></div>
        </div>
        <div>
          <span><Target size={22} /></span>
          <div><h3>Plan for what is next</h3><p>Set budgets and keep your savings goals in sight.</p></div>
        </div>
        <div>
          <span><HeartHandshake size={22} /></span>
          <div><h3>Move forward together</h3><p>Keep your household organized around a shared financial picture.</p></div>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <>
      <section className="landing-cta">
        <div className="landing-container flex flex-col items-center">
          <Logo size="lg" showWordmark={false} tone="dark" className="mb-5" />
          <h2>Ready for a clearer financial picture?</h2>
          <p>Take the first step towards simpler household money management.</p>
          <Link className={cn(buttonVariants({ variant: "default", size: "lg" }), "mt-7 h-12 px-6 text-[15px] font-semibold")} href="/dashboard">
            Open your dashboard <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      <footer className="landing-footer">
        <div className="landing-container footer-inner">
          <div>
            <Brand />
            <p>A little more clarity for your family finances.</p>
          </div>
          <div className="footer-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="https://github.com/talhabinhussain/family_finance_management_sys" target="_blank" rel="noreferrer">GitHub</a>
          </div>
        </div>
        <div className="landing-container footer-bottom">FamLedger · Made for better money moments, together.</div>
      </footer>
    </>
  )
}

export function LandingPage() {
  return (
    <div className="landing">
      <Header />
      <main>
        <Hero />
        <Features />
        <ProductShowcase />
        <FamilyActivity />
        <HowItWorks />
        <Footer />
      </main>
    </div>
  )
}
