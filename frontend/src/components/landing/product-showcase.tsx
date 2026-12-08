"use client"

import { ArrowDownLeft, ArrowUpRight, BarChart3, TrendingUp, Wallet } from "lucide-react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"

const monthlyData = [
  { month: "Jan", income: 85, expenses: 48 },
  { month: "Feb", income: 92, expenses: 57 },
  { month: "Mar", income: 88, expenses: 45 },
  { month: "Apr", income: 108, expenses: 63 },
  { month: "May", income: 98, expenses: 52 },
  { month: "Jun", income: 120, expenses: 64 },
]

const spendingData = [
  { name: "Groceries", amount: 72 },
  { name: "Bills", amount: 55 },
  { name: "Transport", amount: 38 },
  { name: "Other", amount: 25 },
]

const chartConfig = {
  income: { label: "Income", color: "var(--chart-1)" },
  expenses: { label: "Expenses", color: "var(--chart-2)" },
  amount: { label: "Spending", color: "var(--chart-1)" },
} satisfies ChartConfig

export function ProductShowcase() {
  return (
    <section className="showcase-section" aria-labelledby="showcase-heading">
      <div className="landing-container">
        <div className="section-intro">
          <span className="section-kicker">A CLEARER PICTURE</span>
          <h2 id="showcase-heading">See FamLedger in action.</h2>
          <p>A simple view of your household finances, from everyday spending to the bigger picture.</p>
        </div>
        <div className="showcase-grid">
          <article className="showcase-card">
            <div className="showcase-window">
              <div className="showcase-window-header"><span><Wallet size={16} /> Household overview</span><span>EXAMPLE DATA</span></div>
              <div className="showcase-stats">
                <div><span><ArrowDownLeft size={15} /> Income</span><strong>Rs. 120,000</strong></div>
                <div><span><ArrowUpRight size={15} /> Expenses</span><strong>Rs. 64,000</strong></div>
                <div><span><Wallet size={15} /> Balance</span><strong>Rs. 56,000</strong></div>
              </div>
              <div className="showcase-chart-head"><strong>Income & expenses</strong><span>Last 6 months</span></div>
              <div className="showcase-legend"><span><i /> Income</span><span><i /> Expenses</span></div>
              <ChartContainer config={chartConfig} className="showcase-chart" role="img" aria-label="Example chart showing monthly income and expenses from January through June">
                <AreaChart data={monthlyData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                  <Area dataKey="income" type="monotone" stroke="var(--color-income)" fill="var(--color-income)" fillOpacity={0.1} strokeWidth={2} isAnimationActive={false} />
                  <Area dataKey="expenses" type="monotone" stroke="var(--color-expenses)" fill="var(--color-expenses)" fillOpacity={0.05} strokeWidth={2} isAnimationActive={false} />
                </AreaChart>
              </ChartContainer>
            </div>
            <div className="showcase-caption"><span><Wallet size={19} /></span><div><h3>Dashboard overview</h3><p>Keep your household finances in view, all in one place.</p></div></div>
          </article>
          <article className="showcase-card showcase-card-offset">
            <div className="showcase-window">
              <div className="showcase-window-header"><span><BarChart3 size={16} /> Spending insights</span><span>EXAMPLE DATA</span></div>
              <div className="showcase-report-summary"><div><span>SPENDING THIS MONTH</span><strong>Rs. 64,000</strong><small>A closer look at where it goes</small></div><span className="showcase-report-icon"><TrendingUp size={20} /></span></div>
              <div className="showcase-chart-head"><strong>Spending by category</strong><span>This month</span></div>
              <ChartContainer config={chartConfig} className="showcase-chart showcase-bar-chart" role="img" aria-label="Example chart showing spending across groceries, bills, transport and other categories">
                <BarChart data={spendingData} margin={{ top: 12, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
                  <Bar dataKey="amount" fill="var(--color-amount)" radius={[5, 5, 0, 0]} maxBarSize={40} isAnimationActive={false} />
                </BarChart>
              </ChartContainer>
            </div>
            <div className="showcase-caption"><span><BarChart3 size={19} /></span><div><h3>Visual analytics</h3><p>Understand your spending patterns with easy-to-read charts.</p></div></div>
          </article>
        </div>
      </div>
    </section>
  )
}
