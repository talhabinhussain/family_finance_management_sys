import Link from "next/link"
import { ArrowRight, Check } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const activities = [
  { name: "Ali", initial: "A", action: "Added a grocery expense", detail: "Household groceries", amount: "− Rs. 8,500", type: "expense" },
  { name: "Bilal", initial: "B", action: "Added income", detail: "Salary deposit", amount: "+ Rs. 120,000", type: "income" },
  { name: "Khadija", initial: "K", action: "Added an expense", detail: "School supplies", amount: "− Rs. 3,500", type: "expense" },
]

export function FamilyActivity() {
  return (
    <section className="family-section landing-container" aria-labelledby="family-heading">
      <div className="family-copy">
        <span className="section-kicker">BETTER TOGETHER</span>
        <h2 id="family-heading">Keep your whole family <span>on the same page.</span></h2>
        <p>Bring the people and details that make up your household finances together in one organized view.</p>
        <div className="family-benefits">
          <div><span><Check size={18} /></span><div><h3>Bring everyone into the picture</h3><p>Organize your household around the family members who matter.</p></div></div>
          <div><span><Check size={18} /></span><div><h3>Keep track of the details</h3><p>Record income and expenses alongside the people they belong to.</p></div></div>
          <div><span><Check size={18} /></span><div><h3>Plan with more clarity</h3><p>See the bigger picture and work towards your goals together.</p></div></div>
        </div>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "default", size: "lg" }), "family-link")}>Explore the dashboard <ArrowRight size={18} /></Link>
      </div>
      <div className="family-panel" aria-label="Example household activity">
        <div className="family-panel-heading"><div><strong>Household activity</strong><span>A little progress, together</span></div><small>EXAMPLE DATA</small></div>
        <div className="family-activity-list">
          {activities.map((activity) => (
            <article className="family-activity" key={activity.name}>
              <div className="family-activity-person"><span className="family-avatar">{activity.initial}</span><div><h3>{activity.name}</h3><p>{activity.action}</p></div></div>
              <div className="family-activity-detail"><span>{activity.detail}</span><strong className={activity.type === "income" ? "text-income" : "text-foreground"}>{activity.amount}</strong></div>
            </article>
          ))}
        </div>
        <p className="family-panel-note"><Check size={15} /> A shared picture of your household</p>
      </div>
    </section>
  )
}
