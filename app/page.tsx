'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  RiWalletLine,
  RiDashboardLine,
  RiUpload2Line,
  RiFileListLine,
  RiSettings4Line,
  RiAlertLine,
  RiDeleteBinLine,
  RiCheckLine,
  RiCloseLine,
  RiArrowDownSLine,
  RiArrowUpSLine,
  RiMoneyDollarCircleLine,
  RiPieChartLine,
  RiCalendarLine,
  RiLoader4Line,
  RiFileUploadLine,
  RiImageLine,
  RiShoppingCartLine,
  RiCarLine,
  RiRestaurantLine,
  RiEditLine,
  RiBarChartLine,
} from 'react-icons/ri'

// ─── Constants ───────────────────────────────────────────────────────
const BILL_EXTRACTION_AGENT_ID = '69995928cfb4f05aa49ea8c8'
const BUDGET_ANALYZER_AGENT_ID = '69995928cfb4f05aa49ea8ca'

const THEME_VARS = {
  '--background': '160 30% 4%',
  '--foreground': '160 20% 95%',
  '--card': '160 30% 6%',
  '--card-foreground': '160 20% 95%',
  '--primary': '160 20% 95%',
  '--primary-foreground': '160 30% 10%',
  '--secondary': '160 25% 12%',
  '--secondary-foreground': '160 20% 95%',
  '--accent': '160 70% 40%',
  '--accent-foreground': '160 20% 98%',
  '--destructive': '0 63% 31%',
  '--muted': '160 22% 15%',
  '--muted-foreground': '160 15% 60%',
  '--border': '160 22% 15%',
  '--input': '160 22% 20%',
  '--ring': '160 70% 40%',
  '--radius': '0.75rem',
  '--chart-1': '160 75% 50%',
  '--chart-2': '142 65% 45%',
  '--chart-3': '180 55% 50%',
  '--chart-4': '120 50% 50%',
  '--chart-5': '200 50% 55%',
  '--sidebar-background': '160 30% 5%',
  '--sidebar-border': '160 22% 12%',
  '--sidebar-primary': '160 70% 40%',
  '--sidebar-accent': '160 22% 12%',
} as React.CSSProperties

// ─── Types ────────────────────────────────────────────────────────────
interface Expense {
  id: string
  vendor_name: string
  amount: number
  currency: string
  date: string
  category: string
  description: string
  confidence: string
  created_at: string
}

interface DailySummary {
  date: string
  total_spent: number
  daily_budget: number
  utilization_percentage: number
  budget_status: string
  category_breakdown: {
    food_and_dining: number
    transportation: number
    shopping: number
  }
  expenses: Array<{
    vendor_name: string
    amount: number
    category: string
    description: string
  }>
}

interface AnalysisAlert {
  date: string
  type: string
  message: string
}

interface AnalysisSummary {
  total_spent: number
  total_days: number
  average_daily_spend: number
  days_over_budget: number
  days_under_budget: number
  highest_category: string
  highest_category_amount: number
}

interface AnalysisResult {
  daily_summaries: DailySummary[]
  alerts: AnalysisAlert[]
  summary: AnalysisSummary
}

type Screen = 'dashboard' | 'upload' | 'expenses' | 'settings'
type Category = 'Food & Dining' | 'Transportation' | 'Shopping'

const ALL_CATEGORIES: Category[] = ['Food & Dining', 'Transportation', 'Shopping']

// ─── Sample Data ──────────────────────────────────────────────────────
function generateSampleExpenses(): Expense[] {
  const today = new Date()
  const fmt = (d: Date) => d.toISOString().split('T')[0]
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const twoDaysAgo = new Date(today)
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2)

  return [
    { id: 's1', vendor_name: 'Starbucks', amount: 6.50, currency: 'USD', date: fmt(today), category: 'Food & Dining', description: 'Morning coffee and pastry', confidence: 'high', created_at: today.toISOString() },
    { id: 's2', vendor_name: 'Uber', amount: 14.30, currency: 'USD', date: fmt(today), category: 'Transportation', description: 'Ride to office', confidence: 'high', created_at: today.toISOString() },
    { id: 's3', vendor_name: 'Chipotle', amount: 12.85, currency: 'USD', date: fmt(today), category: 'Food & Dining', description: 'Lunch burrito bowl', confidence: 'high', created_at: today.toISOString() },
    { id: 's4', vendor_name: 'Amazon', amount: 29.99, currency: 'USD', date: fmt(yesterday), category: 'Shopping', description: 'Wireless charging pad', confidence: 'medium', created_at: yesterday.toISOString() },
    { id: 's5', vendor_name: 'Subway', amount: 8.50, currency: 'USD', date: fmt(yesterday), category: 'Food & Dining', description: 'Footlong sub sandwich', confidence: 'high', created_at: yesterday.toISOString() },
    { id: 's6', vendor_name: 'Shell Gas Station', amount: 45.00, currency: 'USD', date: fmt(twoDaysAgo), category: 'Transportation', description: 'Gas fill-up', confidence: 'high', created_at: twoDaysAgo.toISOString() },
    { id: 's7', vendor_name: 'Target', amount: 23.47, currency: 'USD', date: fmt(twoDaysAgo), category: 'Shopping', description: 'Household supplies', confidence: 'high', created_at: twoDaysAgo.toISOString() },
  ]
}

const SAMPLE_ANALYSIS: AnalysisResult = {
  daily_summaries: [
    { date: new Date().toISOString().split('T')[0], total_spent: 33.65, daily_budget: 50, utilization_percentage: 67.3, budget_status: 'under', category_breakdown: { food_and_dining: 19.35, transportation: 14.30, shopping: 0 }, expenses: [{ vendor_name: 'Starbucks', amount: 6.50, category: 'Food & Dining', description: 'Morning coffee' }, { vendor_name: 'Uber', amount: 14.30, category: 'Transportation', description: 'Ride to office' }, { vendor_name: 'Chipotle', amount: 12.85, category: 'Food & Dining', description: 'Lunch' }] },
    { date: (() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().split('T')[0] })(), total_spent: 38.49, daily_budget: 50, utilization_percentage: 76.98, budget_status: 'under', category_breakdown: { food_and_dining: 8.50, transportation: 0, shopping: 29.99 }, expenses: [{ vendor_name: 'Amazon', amount: 29.99, category: 'Shopping', description: 'Wireless charging pad' }, { vendor_name: 'Subway', amount: 8.50, category: 'Food & Dining', description: 'Footlong sub' }] },
    { date: (() => { const d = new Date(); d.setDate(d.getDate() - 2); return d.toISOString().split('T')[0] })(), total_spent: 68.47, daily_budget: 50, utilization_percentage: 136.94, budget_status: 'over', category_breakdown: { food_and_dining: 0, transportation: 45, shopping: 23.47 }, expenses: [{ vendor_name: 'Shell Gas Station', amount: 45, category: 'Transportation', description: 'Gas fill-up' }, { vendor_name: 'Target', amount: 23.47, category: 'Shopping', description: 'Household supplies' }] },
  ],
  alerts: [
    { date: (() => { const d = new Date(); d.setDate(d.getDate() - 2); return d.toISOString().split('T')[0] })(), type: 'over_budget', message: 'You exceeded your daily budget by $18.47' },
  ],
  summary: { total_spent: 140.61, total_days: 3, average_daily_spend: 46.87, days_over_budget: 1, days_under_budget: 2, highest_category: 'Transportation', highest_category_amount: 59.30 },
}

// ─── Helpers ──────────────────────────────────────────────────────────
function getCategoryIcon(category: string) {
  const cat = category?.toLowerCase() ?? ''
  if (cat.includes('food') || cat.includes('dining')) return <RiRestaurantLine className="h-3.5 w-3.5" />
  if (cat.includes('transport')) return <RiCarLine className="h-3.5 w-3.5" />
  if (cat.includes('shop')) return <RiShoppingCartLine className="h-3.5 w-3.5" />
  return <RiMoneyDollarCircleLine className="h-3.5 w-3.5" />
}

function getCategoryColor(category: string): string {
  const cat = category?.toLowerCase() ?? ''
  if (cat.includes('food') || cat.includes('dining')) return 'bg-[hsl(142,65%,45%)] text-white'
  if (cat.includes('transport')) return 'bg-[hsl(180,55%,50%)] text-white'
  if (cat.includes('shop')) return 'bg-[hsl(120,50%,50%)] text-white'
  return 'bg-[hsl(200,50%,55%)] text-white'
}

function getProgressColor(pct: number): string {
  if (pct > 100) return 'bg-[hsl(0,63%,50%)]'
  if (pct > 80) return 'bg-[hsl(40,80%,55%)]'
  return 'bg-[hsl(160,70%,40%)]'
}

function formatCurrency(val: number | undefined | null): string {
  return '$' + (val ?? 0).toFixed(2)
}

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  try {
    const parts = dateStr.split('-')
    if (parts.length === 3) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      return `${months[parseInt(parts[1], 10) - 1]} ${parseInt(parts[2], 10)}, ${parts[0]}`
    }
    return dateStr
  } catch { return dateStr }
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0]
}

function thisMonthPrefix(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

// ─── Markdown Renderer ───────────────────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── Error Boundary ──────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Sidebar Component ───────────────────────────────────────────────
function Sidebar({ activeScreen, onNavigate }: { activeScreen: Screen; onNavigate: (s: Screen) => void }) {
  const navItems: { key: Screen; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <RiDashboardLine className="h-5 w-5" /> },
    { key: 'upload', label: 'Upload', icon: <RiUpload2Line className="h-5 w-5" /> },
    { key: 'expenses', label: 'Expenses', icon: <RiFileListLine className="h-5 w-5" /> },
    { key: 'settings', label: 'Settings', icon: <RiSettings4Line className="h-5 w-5" /> },
  ]

  return (
    <div className="flex flex-col flex-1">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-[hsl(160,22%,12%)]">
        <div className="w-9 h-9 rounded-xl bg-[hsl(160,70%,40%)] flex items-center justify-center">
          <RiWalletLine className="h-5 w-5 text-white" />
        </div>
        <span className="text-lg font-bold tracking-tight text-[hsl(160,20%,95%)]">ExpenseBot</span>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.key}
            onClick={() => onNavigate(item.key)}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
              activeScreen === item.key
                ? 'bg-[hsl(160,22%,12%)] text-[hsl(160,70%,40%)]'
                : 'text-[hsl(160,15%,60%)] hover:text-[hsl(160,20%,95%)] hover:bg-[hsl(160,22%,12%)/50]'
            )}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

// ─── Top Header ──────────────────────────────────────────────────────
function TopHeader({ title, dailyBudget }: { title: string; dailyBudget: number }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(160,22%,15%)] bg-[hsl(160,30%,5%)]">
      <h1 className="text-xl font-bold text-[hsl(160,20%,95%)] tracking-tight">{title}</h1>
      <Badge className="bg-[hsl(160,70%,40%)]/15 text-[hsl(160,70%,40%)] border border-[hsl(160,70%,40%)]/30 px-3 py-1 text-sm font-medium hover:bg-[hsl(160,70%,40%)]/15">
        <RiMoneyDollarCircleLine className="h-4 w-4 mr-1.5" />
        Daily Budget: {formatCurrency(dailyBudget)}
      </Badge>
    </div>
  )
}

// ─── Stat Card ───────────────────────────────────────────────────────
function StatCard({ title, value, icon, accent }: { title: string; value: string; icon: React.ReactNode; accent?: boolean }) {
  return (
    <Card className={cn('border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]', accent && 'border-[hsl(160,70%,40%)]/30')}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-[hsl(160,15%,60%)] uppercase tracking-wider mb-1.5">{title}</p>
            <p className="text-2xl font-bold text-[hsl(160,20%,95%)] tracking-tight">{value}</p>
          </div>
          <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', accent ? 'bg-[hsl(160,70%,40%)]/15 text-[hsl(160,70%,40%)]' : 'bg-[hsl(160,22%,15%)] text-[hsl(160,15%,60%)]')}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Budget Progress ─────────────────────────────────────────────────
function BudgetProgressBar({ spent, budget }: { spent: number; budget: number }) {
  const pct = budget > 0 ? Math.min((spent / budget) * 100, 150) : 0
  const displayPct = Math.min(pct, 100)
  return (
    <div className="w-full">
      <div className="h-2 bg-[hsl(160,22%,15%)] rounded-full overflow-hidden">
        <div className={cn('h-full rounded-full transition-all duration-500', getProgressColor(pct))} style={{ width: `${displayPct}%` }} />
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-xs text-[hsl(160,15%,60%)]">{formatCurrency(spent)}</span>
        <span className="text-xs text-[hsl(160,15%,60%)]">{pct.toFixed(0)}%</span>
      </div>
    </div>
  )
}

// ─── Category Badge ──────────────────────────────────────────────────
function CategoryBadge({ category }: { category: string }) {
  return (
    <Badge className={cn('text-xs px-2 py-0.5 gap-1 font-medium', getCategoryColor(category ?? ''))}>
      {getCategoryIcon(category)}
      {category ?? 'Other'}
    </Badge>
  )
}

// ─── Dashboard Screen ────────────────────────────────────────────────
function DashboardScreen({
  expenses,
  dailyBudget,
  analysisResult,
  analysisLoading,
  analysisError,
  onAnalyze,
  activeAgentId,
}: {
  expenses: Expense[]
  dailyBudget: number
  analysisResult: AnalysisResult | null
  analysisLoading: boolean
  analysisError: string
  onAnalyze: () => void
  activeAgentId: string | null
}) {
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({})

  const today = todayStr()
  const monthPrefix = thisMonthPrefix()

  const todayExpenses = expenses.filter(e => e.date === today)
  const todaySpend = todayExpenses.reduce((s, e) => s + (e.amount ?? 0), 0)
  const budgetRemaining = dailyBudget - todaySpend
  const monthExpenses = expenses.filter(e => (e.date ?? '').startsWith(monthPrefix))
  const monthSpend = monthExpenses.reduce((s, e) => s + (e.amount ?? 0), 0)

  const categoryCount: Record<string, number> = {}
  expenses.forEach(e => {
    const cat = e.category ?? 'Other'
    categoryCount[cat] = (categoryCount[cat] ?? 0) + (e.amount ?? 0)
  })
  const topCategory = Object.keys(categoryCount).sort((a, b) => (categoryCount[b] ?? 0) - (categoryCount[a] ?? 0))[0] ?? 'N/A'

  // Group expenses by date
  const dateGroups = useMemo(() => {
    const groups: Record<string, Expense[]> = {}
    expenses.forEach(e => {
      const d = e.date ?? 'unknown'
      if (!groups[d]) groups[d] = []
      groups[d].push(e)
    })
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a))
  }, [expenses])

  const toggleDate = (d: string) => setExpandedDates(prev => ({ ...prev, [d]: !prev[d] }))

  const overBudget = todaySpend > dailyBudget
  const nearBudget = todaySpend > dailyBudget * 0.8 && todaySpend <= dailyBudget

  const summaries = Array.isArray(analysisResult?.daily_summaries) ? analysisResult.daily_summaries : []
  const alerts = Array.isArray(analysisResult?.alerts) ? analysisResult.alerts : []
  const summary = analysisResult?.summary

  return (
    <ScrollArea className="flex-1 h-[calc(100vh-65px)]">
      <div className="p-6 space-y-6">
        {/* Budget Alert */}
        {overBudget && (
          <Alert className="bg-[hsl(0,63%,31%)]/15 border-[hsl(0,63%,31%)]/40 text-[hsl(0,70%,70%)]">
            <RiAlertLine className="h-4 w-4" />
            <AlertTitle className="font-semibold">Over Budget</AlertTitle>
            <AlertDescription>You have exceeded your daily budget by {formatCurrency(todaySpend - dailyBudget)}.</AlertDescription>
          </Alert>
        )}
        {nearBudget && (
          <Alert className="bg-[hsl(40,80%,55%)]/15 border-[hsl(40,80%,55%)]/40 text-[hsl(40,80%,65%)]">
            <RiAlertLine className="h-4 w-4" />
            <AlertTitle className="font-semibold">Budget Warning</AlertTitle>
            <AlertDescription>You have used {((todaySpend / dailyBudget) * 100).toFixed(0)}% of your daily budget.</AlertDescription>
          </Alert>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Today's Spend" value={formatCurrency(todaySpend)} icon={<RiMoneyDollarCircleLine className="h-5 w-5" />} accent />
          <StatCard title="Budget Remaining" value={formatCurrency(Math.max(budgetRemaining, 0))} icon={<RiWalletLine className="h-5 w-5" />} accent={budgetRemaining > 0} />
          <StatCard title="This Month" value={formatCurrency(monthSpend)} icon={<RiCalendarLine className="h-5 w-5" />} />
          <StatCard title="Top Category" value={topCategory} icon={<RiPieChartLine className="h-5 w-5" />} />
        </div>

        {/* Today's Budget Bar */}
        <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[hsl(160,20%,95%)]">Today's Budget Utilization</h3>
              <span className="text-sm text-[hsl(160,15%,60%)]">{formatCurrency(todaySpend)} / {formatCurrency(dailyBudget)}</span>
            </div>
            <BudgetProgressBar spent={todaySpend} budget={dailyBudget} />
          </CardContent>
        </Card>

        {/* Daily Summary List */}
        {dateGroups.length > 0 ? (
          <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Daily Expense History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {dateGroups.map(([date, exps]) => {
                const dayTotal = exps.reduce((s, e) => s + (e.amount ?? 0), 0)
                const isExpanded = expandedDates[date] ?? false
                return (
                  <div key={date} className="border-b border-[hsl(160,22%,15%)] last:border-b-0">
                    <button onClick={() => toggleDate(date)} className="w-full flex items-center justify-between px-5 py-3 hover:bg-[hsl(160,22%,15%)]/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <RiCalendarLine className="h-4 w-4 text-[hsl(160,15%,60%)]" />
                        <span className="text-sm font-medium text-[hsl(160,20%,95%)]">{formatDate(date)}</span>
                        <Badge className={cn('text-xs', dayTotal > dailyBudget ? 'bg-[hsl(0,63%,31%)]/20 text-[hsl(0,70%,70%)] hover:bg-[hsl(0,63%,31%)]/20' : 'bg-[hsl(160,70%,40%)]/15 text-[hsl(160,70%,40%)] hover:bg-[hsl(160,70%,40%)]/15')}>
                          {dayTotal > dailyBudget ? 'Over' : 'Under'}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{formatCurrency(dayTotal)}</span>
                        {isExpanded ? <RiArrowUpSLine className="h-4 w-4 text-[hsl(160,15%,60%)]" /> : <RiArrowDownSLine className="h-4 w-4 text-[hsl(160,15%,60%)]" />}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="px-5 pb-3 space-y-2">
                        <div className="mb-2">
                          <BudgetProgressBar spent={dayTotal} budget={dailyBudget} />
                        </div>
                        {exps.map(exp => (
                          <div key={exp.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-[hsl(160,22%,15%)]/40">
                            <div className="flex items-center gap-3">
                              <CategoryBadge category={exp.category} />
                              <div>
                                <p className="text-sm font-medium text-[hsl(160,20%,95%)]">{exp.vendor_name ?? 'Unknown'}</p>
                                <p className="text-xs text-[hsl(160,15%,60%)]">{exp.description ?? ''}</p>
                              </div>
                            </div>
                            <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{formatCurrency(exp.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        ) : (
          <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
            <CardContent className="py-12 flex flex-col items-center justify-center text-center">
              <RiFileListLine className="h-12 w-12 text-[hsl(160,15%,60%)] mb-3" />
              <p className="text-sm text-[hsl(160,15%,60%)] mb-1">No expenses recorded yet</p>
              <p className="text-xs text-[hsl(160,15%,60%)]">Upload a bill to get started</p>
            </CardContent>
          </Card>
        )}

        {/* Analyze Budget CTA */}
        <Card className="border-[hsl(160,70%,40%)]/20 bg-[hsl(160,30%,6%)]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[hsl(160,20%,95%)] mb-1">AI Budget Analysis</h3>
                <p className="text-xs text-[hsl(160,15%,60%)]">Get intelligent insights on your spending patterns and budget utilization</p>
              </div>
              <Button
                onClick={onAnalyze}
                disabled={analysisLoading || expenses.length === 0}
                className="bg-[hsl(160,70%,40%)] text-white hover:bg-[hsl(160,70%,35%)] disabled:opacity-50 gap-2"
              >
                {analysisLoading ? <RiLoader4Line className="h-4 w-4 animate-spin" /> : <RiBarChartLine className="h-4 w-4" />}
                {analysisLoading ? 'Analyzing...' : 'Analyze Budget'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Analysis Error */}
        {analysisError && (
          <Alert className="bg-[hsl(0,63%,31%)]/15 border-[hsl(0,63%,31%)]/40 text-[hsl(0,70%,70%)]">
            <RiAlertLine className="h-4 w-4" />
            <AlertTitle>Analysis Failed</AlertTitle>
            <AlertDescription>{analysisError}</AlertDescription>
          </Alert>
        )}

        {/* Analysis Loading Skeleton */}
        {analysisLoading && (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full bg-[hsl(160,22%,15%)]" />
            <div className="grid grid-cols-3 gap-4">
              <Skeleton className="h-20 bg-[hsl(160,22%,15%)]" />
              <Skeleton className="h-20 bg-[hsl(160,22%,15%)]" />
              <Skeleton className="h-20 bg-[hsl(160,22%,15%)]" />
            </div>
            <Skeleton className="h-40 w-full bg-[hsl(160,22%,15%)]" />
          </div>
        )}

        {/* Analysis Results */}
        {analysisResult && !analysisLoading && (
          <div className="space-y-4">
            {/* Alerts from analysis */}
            {alerts.length > 0 && (
              <div className="space-y-2">
                {alerts.map((alert, i) => (
                  <Alert key={i} className={cn(
                    (alert.type ?? '').includes('over') ? 'bg-[hsl(0,63%,31%)]/15 border-[hsl(0,63%,31%)]/40 text-[hsl(0,70%,70%)]' : 'bg-[hsl(40,80%,55%)]/15 border-[hsl(40,80%,55%)]/40 text-[hsl(40,80%,65%)]'
                  )}>
                    <RiAlertLine className="h-4 w-4" />
                    <AlertTitle className="font-semibold">{formatDate(alert.date ?? '')}</AlertTitle>
                    <AlertDescription>{alert.message ?? ''}</AlertDescription>
                  </Alert>
                ))}
              </div>
            )}

            {/* Summary */}
            {summary && (
              <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Analysis Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[hsl(160,15%,60%)] uppercase">Total Spent</p>
                      <p className="text-lg font-bold text-[hsl(160,20%,95%)]">{formatCurrency(summary.total_spent)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-[hsl(160,15%,60%)] uppercase">Avg Daily</p>
                      <p className="text-lg font-bold text-[hsl(160,20%,95%)]">{formatCurrency(summary.average_daily_spend)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-[hsl(160,15%,60%)] uppercase">Days Over Budget</p>
                      <p className="text-lg font-bold text-[hsl(0,70%,70%)]">{summary.days_over_budget ?? 0}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-[hsl(160,15%,60%)] uppercase">Days Under Budget</p>
                      <p className="text-lg font-bold text-[hsl(160,70%,40%)]">{summary.days_under_budget ?? 0}</p>
                    </div>
                  </div>
                  <Separator className="my-4 bg-[hsl(160,22%,15%)]" />
                  <div className="flex items-center gap-2">
                    <RiPieChartLine className="h-4 w-4 text-[hsl(160,70%,40%)]" />
                    <span className="text-sm text-[hsl(160,15%,60%)]">Highest Category:</span>
                    <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{summary.highest_category ?? 'N/A'}</span>
                    <span className="text-sm text-[hsl(160,15%,60%)]">({formatCurrency(summary.highest_category_amount)})</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Daily Summaries from Agent */}
            {summaries.length > 0 && (
              <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Daily Breakdown (AI Analysis)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {summaries.map((ds, i) => (
                    <div key={i} className="p-4 rounded-lg bg-[hsl(160,22%,15%)]/40 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{formatDate(ds.date ?? '')}</span>
                          <Badge className={cn('text-xs', (ds.budget_status ?? '').includes('over') ? 'bg-[hsl(0,63%,31%)]/20 text-[hsl(0,70%,70%)] hover:bg-[hsl(0,63%,31%)]/20' : (ds.budget_status ?? '').includes('warn') ? 'bg-[hsl(40,80%,55%)]/20 text-[hsl(40,80%,65%)] hover:bg-[hsl(40,80%,55%)]/20' : 'bg-[hsl(160,70%,40%)]/15 text-[hsl(160,70%,40%)] hover:bg-[hsl(160,70%,40%)]/15')}>
                            {ds.budget_status ?? 'unknown'}
                          </Badge>
                        </div>
                        <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{formatCurrency(ds.total_spent)} / {formatCurrency(ds.daily_budget)}</span>
                      </div>
                      <BudgetProgressBar spent={ds.total_spent ?? 0} budget={ds.daily_budget ?? dailyBudget} />
                      {ds.category_breakdown && (
                        <div className="flex gap-4 text-xs text-[hsl(160,15%,60%)]">
                          <span>Food: {formatCurrency(ds.category_breakdown.food_and_dining)}</span>
                          <span>Transport: {formatCurrency(ds.category_breakdown.transportation)}</span>
                          <span>Shopping: {formatCurrency(ds.category_breakdown.shopping)}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

// ─── Upload Screen ───────────────────────────────────────────────────
function UploadScreen({
  onSaveExpense,
  activeAgentId,
  setActiveAgentId,
}: {
  onSaveExpense: (expense: Expense) => void
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string>('')
  const [isDragging, setIsDragging] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [extractedData, setExtractedData] = useState<Partial<Expense> | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [editForm, setEditForm] = useState({ vendor_name: '', amount: '', currency: 'USD', date: '', category: '', description: '', confidence: '' })
  const [successMsg, setSuccessMsg] = useState('')
  const [overrideCategory, setOverrideCategory] = useState<string>('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file)
    setExtractedData(null)
    setExtractError('')
    setSuccessMsg('')
    setEditMode(false)
    const type = file.type ?? ''
    if (type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (ev) => setPreview((ev.target?.result as string) ?? '')
      reader.readAsDataURL(file)
    } else {
      setPreview('')
    }
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileSelect(file)
  }, [handleFileSelect])

  const handleExtract = async () => {
    if (!selectedFile) return
    setExtracting(true)
    setExtractError('')
    setExtractedData(null)
    setSuccessMsg('')
    setActiveAgentId(BILL_EXTRACTION_AGENT_ID)

    try {
      const uploadResult = await uploadFiles(selectedFile)
      if (!uploadResult.success || !Array.isArray(uploadResult.asset_ids) || uploadResult.asset_ids.length === 0) {
        setExtractError('Failed to upload file. ' + (uploadResult.error ?? uploadResult.message ?? ''))
        setExtracting(false)
        setActiveAgentId(null)
        return
      }

      const result = await callAIAgent(
        'Extract vendor name, amount, date, category, and description from this uploaded bill/receipt.',
        BILL_EXTRACTION_AGENT_ID,
        { assets: uploadResult.asset_ids }
      )

      if (result.success) {
        const data = result?.response?.result
        const extracted: Partial<Expense> = {
          vendor_name: data?.vendor_name ?? data?.result?.vendor_name ?? '',
          amount: Number(data?.amount ?? data?.result?.amount ?? 0),
          currency: data?.currency ?? data?.result?.currency ?? 'USD',
          date: data?.date ?? data?.result?.date ?? todayStr(),
          category: overrideCategory || data?.category ?? data?.result?.category ?? 'Food & Dining',
          description: data?.description ?? data?.result?.description ?? '',
          confidence: data?.confidence ?? data?.result?.confidence ?? 'medium',
        }
        setExtractedData(extracted)
        setEditForm({
          vendor_name: extracted.vendor_name ?? '',
          amount: String(extracted.amount ?? 0),
          currency: extracted.currency ?? 'USD',
          date: extracted.date ?? '',
          category: extracted.category ?? '',
          description: extracted.description ?? '',
          confidence: extracted.confidence ?? '',
        })
      } else {
        setExtractError(result?.error ?? result?.response?.message ?? 'Extraction failed. Please try again.')
      }
    } catch (err) {
      setExtractError('An unexpected error occurred during extraction.')
    }

    setExtracting(false)
    setActiveAgentId(null)
  }

  const handleSave = () => {
    const data = editMode ? editForm : {
      vendor_name: extractedData?.vendor_name ?? '',
      amount: String(extractedData?.amount ?? 0),
      currency: extractedData?.currency ?? 'USD',
      date: extractedData?.date ?? '',
      category: extractedData?.category ?? '',
      description: extractedData?.description ?? '',
      confidence: extractedData?.confidence ?? '',
    }

    const expense: Expense = {
      id: generateId(),
      vendor_name: data.vendor_name,
      amount: parseFloat(data.amount) || 0,
      currency: data.currency,
      date: data.date || todayStr(),
      category: data.category || 'Food & Dining',
      description: data.description,
      confidence: data.confidence,
      created_at: new Date().toISOString(),
    }

    onSaveExpense(expense)
    setSuccessMsg(`Expense from "${expense.vendor_name}" for ${formatCurrency(expense.amount)} saved successfully!`)
    setExtractedData(null)
    setSelectedFile(null)
    setPreview('')
    setEditMode(false)
    setOverrideCategory('')
  }

  return (
    <ScrollArea className="flex-1 h-[calc(100vh-65px)]">
      <div className="p-6 space-y-6 max-w-2xl mx-auto">
        {/* Success message */}
        {successMsg && (
          <Alert className="bg-[hsl(160,70%,40%)]/15 border-[hsl(160,70%,40%)]/40 text-[hsl(160,70%,50%)]">
            <RiCheckLine className="h-4 w-4" />
            <AlertTitle>Saved</AlertTitle>
            <AlertDescription>{successMsg}</AlertDescription>
          </Alert>
        )}

        {/* File Dropzone */}
        <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Upload Bill or Receipt</CardTitle>
            <CardDescription className="text-[hsl(160,15%,60%)]">Drop an image (JPG, PNG) or PDF of your receipt to extract expense data</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                'relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200',
                isDragging ? 'border-[hsl(160,70%,40%)] bg-[hsl(160,70%,40%)]/10' : 'border-[hsl(160,22%,20%)] hover:border-[hsl(160,70%,40%)]/50 hover:bg-[hsl(160,22%,15%)]/30'
              )}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleFileSelect(f)
                }}
              />
              {selectedFile ? (
                <div className="space-y-3">
                  {preview ? (
                    <img src={preview} alt="Receipt preview" className="max-h-48 mx-auto rounded-lg object-contain" />
                  ) : (
                    <RiFileUploadLine className="h-12 w-12 mx-auto text-[hsl(160,70%,40%)]" />
                  )}
                  <p className="text-sm font-medium text-[hsl(160,20%,95%)]">{selectedFile.name}</p>
                  <p className="text-xs text-[hsl(160,15%,60%)]">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                  <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setPreview(''); setExtractedData(null) }} className="border-[hsl(160,22%,20%)] text-[hsl(160,15%,60%)] hover:bg-[hsl(160,22%,15%)] hover:text-[hsl(160,20%,95%)]">
                    <RiCloseLine className="h-4 w-4 mr-1" /> Remove
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <RiUpload2Line className="h-12 w-12 mx-auto text-[hsl(160,15%,60%)]" />
                  <p className="text-sm text-[hsl(160,15%,60%)]">Drag and drop your bill here, or click to browse</p>
                  <p className="text-xs text-[hsl(160,15%,60%)]">Accepts JPG, PNG, PDF</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Category Override */}
        <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-[hsl(160,20%,95%)]">Category (optional override)</CardTitle>
            <CardDescription className="text-xs text-[hsl(160,15%,60%)]">The AI auto-detects category, but you can pre-select one</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setOverrideCategory(overrideCategory === cat ? '' : cat)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 border',
                    overrideCategory === cat
                      ? 'bg-[hsl(160,70%,40%)] text-white border-[hsl(160,70%,40%)]'
                      : 'bg-transparent text-[hsl(160,15%,60%)] border-[hsl(160,22%,20%)] hover:border-[hsl(160,70%,40%)]/50'
                  )}
                >
                  {getCategoryIcon(cat)}
                  {cat}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Extract CTA */}
        <Button
          onClick={handleExtract}
          disabled={!selectedFile || extracting}
          className="w-full bg-[hsl(160,70%,40%)] text-white hover:bg-[hsl(160,70%,35%)] disabled:opacity-50 h-12 text-base gap-2"
        >
          {extracting ? <RiLoader4Line className="h-5 w-5 animate-spin" /> : <RiImageLine className="h-5 w-5" />}
          {extracting ? 'Extracting data...' : 'Extract & File Expense'}
        </Button>

        {/* Extract Error */}
        {extractError && (
          <Alert className="bg-[hsl(0,63%,31%)]/15 border-[hsl(0,63%,31%)]/40 text-[hsl(0,70%,70%)]">
            <RiAlertLine className="h-4 w-4" />
            <AlertTitle>Extraction Error</AlertTitle>
            <AlertDescription>{extractError}</AlertDescription>
          </Alert>
        )}

        {/* Extraction Loading Skeleton */}
        {extracting && (
          <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
            <CardContent className="p-5 space-y-4">
              <Skeleton className="h-5 w-40 bg-[hsl(160,22%,15%)]" />
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-10 bg-[hsl(160,22%,15%)]" />
                <Skeleton className="h-10 bg-[hsl(160,22%,15%)]" />
                <Skeleton className="h-10 bg-[hsl(160,22%,15%)]" />
                <Skeleton className="h-10 bg-[hsl(160,22%,15%)]" />
              </div>
              <Skeleton className="h-16 bg-[hsl(160,22%,15%)]" />
            </CardContent>
          </Card>
        )}

        {/* Extracted Data Preview */}
        {extractedData && !extracting && (
          <Card className="border-[hsl(160,70%,40%)]/30 bg-[hsl(160,30%,6%)]">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Extracted Data</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge className={cn('text-xs', (extractedData.confidence ?? '') === 'high' ? 'bg-[hsl(160,70%,40%)]/15 text-[hsl(160,70%,40%)] hover:bg-[hsl(160,70%,40%)]/15' : (extractedData.confidence ?? '') === 'medium' ? 'bg-[hsl(40,80%,55%)]/15 text-[hsl(40,80%,65%)] hover:bg-[hsl(40,80%,55%)]/15' : 'bg-[hsl(0,63%,31%)]/15 text-[hsl(0,70%,70%)] hover:bg-[hsl(0,63%,31%)]/15')}>
                    {(extractedData.confidence ?? 'unknown')} confidence
                  </Badge>
                  <Button variant="outline" size="sm" onClick={() => setEditMode(!editMode)} className="border-[hsl(160,22%,20%)] text-[hsl(160,15%,60%)] hover:bg-[hsl(160,22%,15%)] hover:text-[hsl(160,20%,95%)] gap-1">
                    <RiEditLine className="h-3.5 w-3.5" />
                    {editMode ? 'Cancel Edit' : 'Edit'}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {editMode ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">Vendor Name</Label>
                      <Input value={editForm.vendor_name} onChange={(e) => setEditForm(prev => ({ ...prev, vendor_name: e.target.value }))} className="bg-[hsl(160,22%,15%)] border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] focus:border-[hsl(160,70%,40%)]" />
                    </div>
                    <div>
                      <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">Amount</Label>
                      <Input type="number" step="0.01" value={editForm.amount} onChange={(e) => setEditForm(prev => ({ ...prev, amount: e.target.value }))} className="bg-[hsl(160,22%,15%)] border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] focus:border-[hsl(160,70%,40%)]" />
                    </div>
                    <div>
                      <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">Date</Label>
                      <Input type="date" value={editForm.date} onChange={(e) => setEditForm(prev => ({ ...prev, date: e.target.value }))} className="bg-[hsl(160,22%,15%)] border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] focus:border-[hsl(160,70%,40%)]" />
                    </div>
                    <div>
                      <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">Category</Label>
                      <select
                        value={editForm.category}
                        onChange={(e) => setEditForm(prev => ({ ...prev, category: e.target.value }))}
                        className="w-full h-10 px-3 rounded-md bg-[hsl(160,22%,15%)] border border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] text-sm focus:outline-none focus:border-[hsl(160,70%,40%)]"
                      >
                        {ALL_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">Description</Label>
                    <Input value={editForm.description} onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))} className="bg-[hsl(160,22%,15%)] border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] focus:border-[hsl(160,70%,40%)]" />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-[hsl(160,22%,15%)]/40">
                      <p className="text-xs text-[hsl(160,15%,60%)] mb-0.5">Vendor</p>
                      <p className="text-sm font-medium text-[hsl(160,20%,95%)]">{extractedData.vendor_name ?? 'Unknown'}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-[hsl(160,22%,15%)]/40">
                      <p className="text-xs text-[hsl(160,15%,60%)] mb-0.5">Amount</p>
                      <p className="text-sm font-medium text-[hsl(160,20%,95%)]">{formatCurrency(extractedData.amount)} {extractedData.currency ?? 'USD'}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-[hsl(160,22%,15%)]/40">
                      <p className="text-xs text-[hsl(160,15%,60%)] mb-0.5">Date</p>
                      <p className="text-sm font-medium text-[hsl(160,20%,95%)]">{formatDate(extractedData.date ?? '')}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-[hsl(160,22%,15%)]/40">
                      <p className="text-xs text-[hsl(160,15%,60%)] mb-0.5">Category</p>
                      <CategoryBadge category={extractedData.category ?? ''} />
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[hsl(160,22%,15%)]/40">
                    <p className="text-xs text-[hsl(160,15%,60%)] mb-0.5">Description</p>
                    <p className="text-sm text-[hsl(160,20%,95%)]">{extractedData.description ?? 'No description'}</p>
                  </div>
                </div>
              )}

              <Button onClick={handleSave} className="w-full bg-[hsl(160,70%,40%)] text-white hover:bg-[hsl(160,70%,35%)] gap-2">
                <RiCheckLine className="h-4 w-4" />
                Save Expense
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  )
}

// ─── Expenses Screen ─────────────────────────────────────────────────
function ExpensesScreen({
  expenses,
  onDelete,
  dailyBudget,
}: {
  expenses: Expense[]
  onDelete: (id: string) => void
  dailyBudget: number
}) {
  const [filterCategory, setFilterCategory] = useState<string>('All')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const filteredExpenses = useMemo(() => {
    let filtered = [...expenses]
    if (filterCategory !== 'All') {
      filtered = filtered.filter(e => (e.category ?? '') === filterCategory)
    }
    if (dateFrom) {
      filtered = filtered.filter(e => (e.date ?? '') >= dateFrom)
    }
    if (dateTo) {
      filtered = filtered.filter(e => (e.date ?? '') <= dateTo)
    }
    return filtered
  }, [expenses, filterCategory, dateFrom, dateTo])

  const dateGroups = useMemo(() => {
    const groups: Record<string, Expense[]> = {}
    filteredExpenses.forEach(e => {
      const d = e.date ?? 'unknown'
      if (!groups[d]) groups[d] = []
      groups[d].push(e)
    })
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a))
  }, [filteredExpenses])

  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({})
  const toggleDate = (d: string) => setExpandedDates(prev => ({ ...prev, [d]: !prev[d] }))

  return (
    <ScrollArea className="flex-1 h-[calc(100vh-65px)]">
      <div className="p-6 space-y-6">
        {/* Filter Bar */}
        <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[140px]">
                <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">From</Label>
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="bg-[hsl(160,22%,15%)] border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] focus:border-[hsl(160,70%,40%)]" />
              </div>
              <div className="flex-1 min-w-[140px]">
                <Label className="text-xs text-[hsl(160,15%,60%)] mb-1">To</Label>
                <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="bg-[hsl(160,22%,15%)] border-[hsl(160,22%,20%)] text-[hsl(160,20%,95%)] focus:border-[hsl(160,70%,40%)]" />
              </div>
              <div className="flex flex-wrap gap-2">
                {['All', ...ALL_CATEGORIES].map(cat => (
                  <button
                    key={cat}
                    onClick={() => setFilterCategory(cat)}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium transition-all duration-200 border',
                      filterCategory === cat
                        ? 'bg-[hsl(160,70%,40%)] text-white border-[hsl(160,70%,40%)]'
                        : 'bg-transparent text-[hsl(160,15%,60%)] border-[hsl(160,22%,20%)] hover:border-[hsl(160,70%,40%)]/50'
                    )}
                  >
                    {cat !== 'All' && getCategoryIcon(cat)}
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Expenses List */}
        {dateGroups.length > 0 ? (
          <div className="space-y-3">
            {dateGroups.map(([date, exps]) => {
              const dayTotal = exps.reduce((s, e) => s + (e.amount ?? 0), 0)
              const isExpanded = expandedDates[date] !== false
              const statusColor = dayTotal > dailyBudget ? 'text-[hsl(0,70%,70%)]' : 'text-[hsl(160,70%,40%)]'
              return (
                <Card key={date} className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)] overflow-hidden">
                  <button onClick={() => toggleDate(date)} className="w-full flex items-center justify-between px-5 py-4 hover:bg-[hsl(160,22%,15%)]/20 transition-colors">
                    <div className="flex items-center gap-3">
                      <RiCalendarLine className="h-4 w-4 text-[hsl(160,15%,60%)]" />
                      <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{formatDate(date)}</span>
                      <span className="text-xs text-[hsl(160,15%,60%)]">{exps.length} expense{exps.length !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={cn('text-sm font-bold', statusColor)}>{formatCurrency(dayTotal)}</span>
                      <div className={cn('w-2 h-2 rounded-full', dayTotal > dailyBudget ? 'bg-[hsl(0,63%,50%)]' : 'bg-[hsl(160,70%,40%)]')} />
                      {isExpanded ? <RiArrowUpSLine className="h-4 w-4 text-[hsl(160,15%,60%)]" /> : <RiArrowDownSLine className="h-4 w-4 text-[hsl(160,15%,60%)]" />}
                    </div>
                  </button>
                  {isExpanded && (
                    <div className="border-t border-[hsl(160,22%,15%)]">
                      {exps.map(exp => (
                        <div key={exp.id} className="flex items-center justify-between px-5 py-3 border-b border-[hsl(160,22%,15%)]/50 last:border-b-0 hover:bg-[hsl(160,22%,15%)]/20 transition-colors">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <CategoryBadge category={exp.category} />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[hsl(160,20%,95%)] truncate">{exp.vendor_name ?? 'Unknown'}</p>
                              <p className="text-xs text-[hsl(160,15%,60%)] truncate">{exp.description ?? ''}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 ml-3">
                            <span className="text-sm font-semibold text-[hsl(160,20%,95%)]">{formatCurrency(exp.amount)}</span>
                            <button onClick={(e) => { e.stopPropagation(); onDelete(exp.id) }} className="p-1.5 rounded-md text-[hsl(160,15%,60%)] hover:text-[hsl(0,70%,70%)] hover:bg-[hsl(0,63%,31%)]/15 transition-colors">
                              <RiDeleteBinLine className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        ) : (
          <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
            <CardContent className="py-16 flex flex-col items-center justify-center text-center">
              <RiFileListLine className="h-14 w-14 text-[hsl(160,15%,60%)] mb-4" />
              <p className="text-base font-medium text-[hsl(160,20%,95%)] mb-1">No expenses found</p>
              <p className="text-sm text-[hsl(160,15%,60%)]">
                {expenses.length === 0 ? 'Upload your first bill to start tracking expenses' : 'Try adjusting your filters'}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Total bar */}
        {filteredExpenses.length > 0 && (
          <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
            <CardContent className="p-4 flex items-center justify-between">
              <span className="text-sm text-[hsl(160,15%,60%)]">{filteredExpenses.length} expense{filteredExpenses.length !== 1 ? 's' : ''} shown</span>
              <span className="text-base font-bold text-[hsl(160,20%,95%)]">Total: {formatCurrency(filteredExpenses.reduce((s, e) => s + (e.amount ?? 0), 0))}</span>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  )
}

// ─── Settings Screen ─────────────────────────────────────────────────
function SettingsScreen({
  dailyBudget,
  onSaveBudget,
  activeCategories,
  onToggleCategory,
}: {
  dailyBudget: number
  onSaveBudget: (budget: number) => void
  activeCategories: string[]
  onToggleCategory: (cat: string) => void
}) {
  const [budgetInput, setBudgetInput] = useState(String(dailyBudget))
  const [savedMsg, setSavedMsg] = useState('')

  const handleSave = () => {
    const val = parseFloat(budgetInput)
    if (isNaN(val) || val <= 0) return
    onSaveBudget(val)
    setSavedMsg('Settings saved successfully!')
    setTimeout(() => setSavedMsg(''), 3000)
  }

  return (
    <ScrollArea className="flex-1 h-[calc(100vh-65px)]">
      <div className="p-6 space-y-6 max-w-xl mx-auto">
        {savedMsg && (
          <Alert className="bg-[hsl(160,70%,40%)]/15 border-[hsl(160,70%,40%)]/40 text-[hsl(160,70%,50%)]">
            <RiCheckLine className="h-4 w-4" />
            <AlertTitle>Saved</AlertTitle>
            <AlertDescription>{savedMsg}</AlertDescription>
          </Alert>
        )}

        {/* Daily Budget */}
        <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Daily Budget</CardTitle>
            <CardDescription className="text-[hsl(160,15%,60%)]">Set your daily spending limit to track budget utilization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0 bg-[hsl(160,22%,15%)] rounded-lg border border-[hsl(160,22%,20%)] overflow-hidden focus-within:border-[hsl(160,70%,40%)]">
                <span className="px-3 py-2 text-sm font-medium text-[hsl(160,15%,60%)] bg-[hsl(160,22%,12%)] border-r border-[hsl(160,22%,20%)]">$</span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  className="w-32 px-3 py-2 bg-transparent text-[hsl(160,20%,95%)] text-sm focus:outline-none"
                />
              </div>
              <span className="text-sm text-[hsl(160,15%,60%)]">per day</span>
            </div>
          </CardContent>
        </Card>

        {/* Category Management */}
        <Card className="border-[hsl(160,22%,15%)] bg-[hsl(160,30%,6%)]">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-[hsl(160,20%,95%)]">Categories</CardTitle>
            <CardDescription className="text-[hsl(160,15%,60%)]">Toggle active expense categories</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {ALL_CATEGORIES.map(cat => (
              <div key={cat} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center', getCategoryColor(cat))}>
                    {getCategoryIcon(cat)}
                  </div>
                  <span className="text-sm font-medium text-[hsl(160,20%,95%)]">{cat}</span>
                </div>
                <Switch
                  checked={activeCategories.includes(cat)}
                  onCheckedChange={() => onToggleCategory(cat)}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Save */}
        <Button onClick={handleSave} className="w-full bg-[hsl(160,70%,40%)] text-white hover:bg-[hsl(160,70%,35%)] gap-2">
          <RiCheckLine className="h-4 w-4" />
          Save Settings
        </Button>
      </div>
    </ScrollArea>
  )
}

// ─── Agent Status ────────────────────────────────────────────────────
function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: BILL_EXTRACTION_AGENT_ID, name: 'Bill Extraction Agent', purpose: 'Extracts vendor, amount, date, and category from uploaded bills' },
    { id: BUDGET_ANALYZER_AGENT_ID, name: 'Budget Analyzer Agent', purpose: 'Analyzes spending patterns and budget utilization across dates' },
  ]
  return (
    <div className="px-5 py-3 border-t border-[hsl(160,22%,15%)] bg-[hsl(160,30%,5%)]">
      <p className="text-xs font-medium text-[hsl(160,15%,60%)] uppercase tracking-wider mb-2">AI Agents</p>
      <div className="space-y-2">
        {agents.map(a => (
          <div key={a.id} className="flex items-center gap-2">
            <div className={cn('w-1.5 h-1.5 rounded-full', activeAgentId === a.id ? 'bg-[hsl(160,70%,40%)] animate-pulse' : 'bg-[hsl(160,22%,20%)]')} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[hsl(160,20%,95%)] truncate">{a.name}</p>
              <p className="text-[10px] text-[hsl(160,15%,60%)] truncate">{a.purpose}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────
export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [dailyBudget, setDailyBudget] = useState(50)
  const [activeCategories, setActiveCategories] = useState<string[]>([...ALL_CATEGORIES])
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSample, setShowSample] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  // Load from localStorage
  useEffect(() => {
    try {
      const savedExpenses = localStorage.getItem('expensebot_expenses')
      if (savedExpenses) {
        const parsed = JSON.parse(savedExpenses)
        if (Array.isArray(parsed)) setExpenses(parsed)
      }
      const savedBudget = localStorage.getItem('expensebot_budget')
      if (savedBudget) {
        const val = parseFloat(savedBudget)
        if (!isNaN(val) && val > 0) setDailyBudget(val)
      }
      const savedCats = localStorage.getItem('expensebot_categories')
      if (savedCats) {
        const parsed = JSON.parse(savedCats)
        if (Array.isArray(parsed)) setActiveCategories(parsed)
      }
      const savedAnalysis = localStorage.getItem('expensebot_analysis')
      if (savedAnalysis) {
        const parsed = JSON.parse(savedAnalysis)
        if (parsed) setAnalysisResult(parsed)
      }
    } catch {}
    setHydrated(true)
  }, [])

  // Save to localStorage
  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem('expensebot_expenses', JSON.stringify(expenses))
  }, [expenses, hydrated])

  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem('expensebot_budget', String(dailyBudget))
  }, [dailyBudget, hydrated])

  useEffect(() => {
    if (!hydrated) return
    localStorage.setItem('expensebot_categories', JSON.stringify(activeCategories))
  }, [activeCategories, hydrated])

  useEffect(() => {
    if (!hydrated) return
    if (analysisResult) {
      localStorage.setItem('expensebot_analysis', JSON.stringify(analysisResult))
    }
  }, [analysisResult, hydrated])

  const displayExpenses = showSample ? generateSampleExpenses() : expenses
  const displayAnalysis = showSample ? SAMPLE_ANALYSIS : analysisResult

  const handleSaveExpense = useCallback((expense: Expense) => {
    setExpenses(prev => [expense, ...prev])
  }, [])

  const handleDeleteExpense = useCallback((id: string) => {
    setExpenses(prev => prev.filter(e => e.id !== id))
  }, [])

  const handleSaveBudget = useCallback((budget: number) => {
    setDailyBudget(budget)
  }, [])

  const handleToggleCategory = useCallback((cat: string) => {
    setActiveCategories(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat])
  }, [])

  const handleAnalyze = useCallback(async () => {
    const exps = showSample ? generateSampleExpenses() : expenses
    if (exps.length === 0) return
    setAnalysisLoading(true)
    setAnalysisError('')
    setActiveAgentId(BUDGET_ANALYZER_AGENT_ID)

    try {
      const payload = JSON.stringify({
        daily_budget: dailyBudget,
        expenses: exps.map(e => ({
          vendor_name: e.vendor_name,
          amount: e.amount,
          date: e.date,
          category: e.category,
          description: e.description,
        })),
      })

      const result = await callAIAgent(
        `Analyze these expenses against a daily budget of $${dailyBudget}: ${payload}`,
        BUDGET_ANALYZER_AGENT_ID
      )

      if (result.success) {
        const data = result?.response?.result
        const parsed: AnalysisResult = {
          daily_summaries: Array.isArray(data?.daily_summaries) ? data.daily_summaries : (Array.isArray(data?.result?.daily_summaries) ? data.result.daily_summaries : []),
          alerts: Array.isArray(data?.alerts) ? data.alerts : (Array.isArray(data?.result?.alerts) ? data.result.alerts : []),
          summary: data?.summary ?? data?.result?.summary ?? { total_spent: 0, total_days: 0, average_daily_spend: 0, days_over_budget: 0, days_under_budget: 0, highest_category: '', highest_category_amount: 0 },
        }
        setAnalysisResult(parsed)
      } else {
        setAnalysisError(result?.error ?? result?.response?.message ?? 'Analysis failed. Please try again.')
      }
    } catch {
      setAnalysisError('An unexpected error occurred during analysis.')
    }

    setAnalysisLoading(false)
    setActiveAgentId(null)
  }, [expenses, dailyBudget, showSample])

  const screenTitle: Record<Screen, string> = {
    dashboard: 'Dashboard',
    upload: 'Upload & Extract',
    expenses: 'Expenses',
    settings: 'Settings',
  }

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-[hsl(160,30%,4%)] text-[hsl(160,20%,95%)] font-sans flex">
        {/* Sidebar */}
        <div className="w-[240px] flex-shrink-0 flex flex-col h-screen sticky top-0 border-r border-[hsl(160,22%,12%)] bg-[hsl(160,30%,5%)]">
          <Sidebar activeScreen={activeScreen} onNavigate={setActiveScreen} />
          <AgentStatusPanel activeAgentId={activeAgentId} />
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-screen">
          {/* Header with Sample Data toggle */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[hsl(160,22%,15%)] bg-[hsl(160,30%,5%)]">
            <h1 className="text-xl font-bold text-[hsl(160,20%,95%)] tracking-tight">{screenTitle[activeScreen]}</h1>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-[hsl(160,15%,60%)] cursor-pointer">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
              </div>
              <Badge className="bg-[hsl(160,70%,40%)]/15 text-[hsl(160,70%,40%)] border border-[hsl(160,70%,40%)]/30 px-3 py-1 text-sm font-medium hover:bg-[hsl(160,70%,40%)]/15">
                <RiMoneyDollarCircleLine className="h-4 w-4 mr-1.5" />
                Daily Budget: {formatCurrency(dailyBudget)}
              </Badge>
            </div>
          </div>

          {/* Screens */}
          {activeScreen === 'dashboard' && (
            <DashboardScreen
              expenses={displayExpenses}
              dailyBudget={dailyBudget}
              analysisResult={displayAnalysis}
              analysisLoading={analysisLoading}
              analysisError={analysisError}
              onAnalyze={handleAnalyze}
              activeAgentId={activeAgentId}
            />
          )}
          {activeScreen === 'upload' && (
            <UploadScreen
              onSaveExpense={handleSaveExpense}
              activeAgentId={activeAgentId}
              setActiveAgentId={setActiveAgentId}
            />
          )}
          {activeScreen === 'expenses' && (
            <ExpensesScreen
              expenses={displayExpenses}
              onDelete={handleDeleteExpense}
              dailyBudget={dailyBudget}
            />
          )}
          {activeScreen === 'settings' && (
            <SettingsScreen
              dailyBudget={dailyBudget}
              onSaveBudget={handleSaveBudget}
              activeCategories={activeCategories}
              onToggleCategory={handleToggleCategory}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  )
}
