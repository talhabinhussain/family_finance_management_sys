"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowDownLeft, ArrowUpRight, Bell, PiggyBank, Plus, TrendingDown, TrendingUp } from "lucide-react"

const filters = ["All family", "Parents", "Kids"] as const
type Filter = (typeof filters)[number]

const activity = [
  { person: "Dad", initial: "D", group: "Parents", description: "Monthly income", amount: "+ Rs. 120,000", kind: "income" },
  { person: "Mom", initial: "M", group: "Parents", description: "Groceries", amount: "− Rs. 8,500", kind: "expense" },
  { person: "Teen", initial: "T", group: "Kids", description: "Books & study", amount: "− Rs. 2,400", kind: "expense" },
] as const

export function HouseholdPreview() {
  const [filter, setFilter] = useState<Filter>("All family")
  const visibleActivity = filter === "All family" ? activity : activity.filter((item) => item.group === filter)

  return (
    <section id="household-preview" className="preview-wrap" aria-label="Interactive household overview example">
      <div className="preview-card">
        <div className="preview-top">
          <div>
            <span className="preview-eyebrow">HOUSEHOLD HUB · EXAMPLE DATA</span>
            <h2 className="preview-balance">Household overview</h2>
          </div>
          <div className="preview-avatars" aria-hidden="true">
            <span>D</span><span>M</span><span>T</span>
          </div>
        </div>

        <div className="preview-controls">
          <div className="preview-filters" role="group" aria-label="Filter example activity by family member">
            {filters.map((option) => (
              <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)}>
                {option}
              </button>
            ))}
          </div>
          <Link className="preview-add" href="/expenses"><Plus size={14} /> Expenses</Link>
        </div>

        <div className="preview-summary" aria-label="Example household totals">
          <div><TrendingUp size={17} /><span>Income<strong className="text-income">Rs. 120,000</strong></span></div>
          <div><TrendingDown size={17} /><span>Expenses<strong className="text-expense">Rs. 48,500</strong></span></div>
          <div><PiggyBank size={17} /><span>Savings<strong>Rs. 71,500</strong></span></div>
        </div>

        <div className="preview-list-title">
          <span>Recent household activity</span>
          <span>EXAMPLE DATA</span>
        </div>
        <div className="preview-activity" aria-live="polite" aria-atomic="true">
          {visibleActivity.map((item) => (
            <div className="preview-row" key={item.person}>
              <span className="preview-person" aria-hidden="true">{item.initial}</span>
              <span className="preview-row-text"><strong>{item.person}</strong><small>{item.description}</small></span>
              <strong className={item.kind === "income" ? "text-income" : "text-expense"}>
                {item.kind === "income" ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}{item.amount}
              </strong>
            </div>
          ))}
        </div>
        <div className="preview-budget">
          <div><strong>Monthly budget goal</strong><span>42% spent</span></div>
          <div className="preview-progress" role="progressbar" aria-label="Example monthly budget spent" aria-valuenow={42} aria-valuemin={0} aria-valuemax={100}><span /></div>
        </div>
      </div>
      <div className="preview-note">
        <span className="preview-note-icon"><Bell size={16} /></span>
        <div><strong>Recent activity</strong><small>Groceries added · Example</small></div>
      </div>
    </section>
  )
}
