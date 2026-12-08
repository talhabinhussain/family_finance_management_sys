import Link from "next/link"
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CircleDollarSign,
  ClipboardList,
  Code2,
  HeartHandshake,
  Landmark,
  ReceiptText,
  Target,
  Users,
  Wallet,
} from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { FamilyActivity } from "@/components/landing/family-activity"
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

function Brand() {
  return (
    <Link href="/" className="inline-flex items-center" aria-label="FamLedger home">
      <Logo size="md" />
    </Link>
  )
}

function Header() {
  return (
    <header className="landing-header">
      <div className="landing-nav">
        <Brand />
        <nav aria-label="Main navigation" className="landing-nav-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="landing-nav-actions">
          <a
            className="landing-github"
            href="https://github.com/talhabinhussain/family_finance_management_sys"
            target="_blank"
            rel="noreferrer"
            aria-label="View GitHub repository"
          >
            <Code2 size={21} />
          </a>
          <Link className={cn(buttonVariants({ variant: "default", size: "lg" }), "px-4 font-semibold")} href="/dashboard">
            Open App <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </header>
  )
}

function Preview() {
  return (
    <div className="preview-wrap" aria-label="Illustration of a household finance overview using example data">
      <div className="preview-card">
        <div className="preview-top">
          <div>
            <span className="preview-eyebrow">HOUSEHOLD OVERVIEW</span>
            <p className="preview-balance">Your money, at a glance.</p>
          </div>
          <span className="preview-icon"><Landmark size={20} /></span>
        </div>
        <div className="preview-summary">
          <div>
            <span>Income</span>
            <strong className="text-income tabular-nums">Rs. 120,000</strong>
          </div>
          <div>
            <span>Expenses</span>
            <strong className="text-expense tabular-nums">Rs. 48,500</strong>
          </div>
        </div>
        <div className="preview-list-title">
          <span>Recent activity</span>
          <span>EXAMPLE</span>
        </div>
        <div className="preview-row">
          <span className="preview-row-icon"><ArrowDownLeft size={18} /></span>
          <span className="preview-row-text"><strong>Monthly income</strong><small>Income</small></span>
          <strong className="font-semibold text-income tabular-nums">+ Rs. 120,000</strong>
        </div>
        <div className="preview-row">
          <span className="preview-row-icon preview-row-icon-expense"><ReceiptText size={18} /></span>
          <span className="preview-row-text"><strong>Groceries</strong><small>Household</small></span>
          <strong className="font-semibold text-expense tabular-nums">− Rs. 8,500</strong>
        </div>
        <div className="preview-row">
          <span className="preview-row-icon preview-row-icon-expense"><ArrowUpRight size={18} /></span>
          <span className="preview-row-text"><strong>Electricity bill</strong><small>Bills</small></span>
          <strong className="font-semibold text-expense tabular-nums">− Rs. 6,000</strong>
        </div>
      </div>
      <div className="preview-note">
        <span className="preview-note-icon"><Check size={16} /></span>
        <div>
          <strong>A little more clarity</strong>
          <small>All in one place</small>
        </div>
      </div>
    </div>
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
          <Link className={cn(buttonVariants({ variant: "default", size: "lg" }), "h-12 px-6 text-[15px] font-semibold")} href="/dashboard">
            Get Started <ArrowRight size={18} />
          </Link>
          <a className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 px-6 text-[15px] font-semibold")} href="#features">
            Explore Features
          </a>
        </div>
        <div className="hero-checks">
          <span><Check size={16} />Track together</span>
          <span><Check size={16} />Plan with confidence</span>
          <span><Check size={16} />Built for families</span>
        </div>
      </div>
      <Preview />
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
          <Logo size="lg" showWordmark={false} tone="light" className="mb-5" />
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
