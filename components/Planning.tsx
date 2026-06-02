'use client'

import { useState, useRef, useEffect, useCallback } from 'react'

// ── Types ──────────────────────────────────────────────────────────────────
type GammeId = 1 | 2 | 3 | 4

interface Label {
  id: string
  gammeId: GammeId
  title: string
  date: string
}

interface PopupState {
  date: string
  top: number
  left: number
}

// ── Constants ──────────────────────────────────────────────────────────────
const GAMMES = [
  {
    id: 1 as GammeId,
    name: 'Gamme 1',
    bg: '#EFF6FF',
    text: '#1D4ED8',
    border: '#BFDBFE',
    dot: '#3B82F6',
    hoverBg: '#DBEAFE',
  },
  {
    id: 2 as GammeId,
    name: 'Gamme 2',
    bg: '#F0FDF4',
    text: '#15803D',
    border: '#BBF7D0',
    dot: '#22C55E',
    hoverBg: '#DCFCE7',
  },
  {
    id: 3 as GammeId,
    name: 'Gamme 3',
    bg: '#FFFBEB',
    text: '#B45309',
    border: '#FDE68A',
    dot: '#F59E0B',
    hoverBg: '#FEF3C7',
  },
  {
    id: 4 as GammeId,
    name: 'Gamme 4',
    bg: '#FFF1F2',
    text: '#BE123C',
    border: '#FECDD3',
    dot: '#F43F5E',
    hoverBg: '#FFE4E6',
  },
]

const DAY_SHORT = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven']
const DAY_FULL = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi']
const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

// ── Date utilities ─────────────────────────────────────────────────────────
function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7)
}

function getISOWeekYear(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  return d.getUTCFullYear()
}

function getMondayOfISOWeek(year: number, week: number): Date {
  const jan4 = new Date(year, 0, 4)
  const dow = jan4.getDay() || 7
  const monday = new Date(jan4)
  monday.setDate(jan4.getDate() - (dow - 1) + (week - 1) * 7)
  return monday
}

function toKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

interface WeekInfo {
  weekNum: number
  weekYear: number
  days: Date[]
}

function getWeekByOffset(today: Date, offset: number): WeekInfo {
  const baseMonday = getMondayOfISOWeek(getISOWeekYear(today), getISOWeek(today))
  const monday = new Date(baseMonday)
  monday.setDate(baseMonday.getDate() + offset * 7)
  const days: Date[] = []
  for (let i = 0; i < 5; i++) {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    days.push(d)
  }
  return {
    weekNum: getISOWeek(monday),
    weekYear: getISOWeekYear(monday),
    days,
  }
}

// ── Main component ─────────────────────────────────────────────────────────
export default function Planning() {
  const today = new Date()
  const [weekOffset, setWeekOffset] = useState(0)
  const [labels, setLabels] = useState<Label[]>([])
  const [popup, setPopup] = useState<PopupState | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [selectedGamme, setSelectedGamme] = useState<GammeId>(1)
  const [hoveredCell, setHoveredCell] = useState<string | null>(null)
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverDate, setDragOverDate] = useState<string | null>(null)
  const [selectedLabel, setSelectedLabel] = useState<Label | null>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const todayKey = toKey(today)
  const todayWeek = getISOWeek(today)
  const todayWeekYear = getISOWeekYear(today)

  const week = getWeekByOffset(today, weekOffset)
  const isCurrent = week.weekNum === todayWeek && week.weekYear === todayWeekYear

  // Focus input when popup opens
  useEffect(() => {
    if (popup) {
      setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [popup])

  // Close modal on Escape
  useEffect(() => {
    if (!selectedLabel) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelectedLabel(null) }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [selectedLabel])

  // Close popup on outside click
  useEffect(() => {
    if (!popup) return
    const handler = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setPopup(null)
        setNewTitle('')
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [popup])

  const openPopup = useCallback((dateKey: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const rect = (e.currentTarget as HTMLElement).closest('[data-cell]')?.getBoundingClientRect()
    if (!rect) return
    const popupWidth = 288
    const popupHeight = 200
    let top = rect.bottom + 6
    let left = rect.left
    if (top + popupHeight > window.innerHeight - 8) top = rect.top - popupHeight - 6
    if (left + popupWidth > window.innerWidth - 8) left = window.innerWidth - popupWidth - 8
    if (left < 8) left = 8
    setSelectedGamme(1)
    setNewTitle('')
    setPopup({ date: dateKey, top, left })
  }, [])

  const addLabel = useCallback(() => {
    if (!popup || !newTitle.trim()) return
    setLabels(prev => [...prev, {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      gammeId: selectedGamme,
      title: newTitle.trim(),
      date: popup.date,
    }])
    setNewTitle('')
    setPopup(null)
  }, [popup, newTitle, selectedGamme])

  const removeLabel = useCallback((id: string) => {
    setLabels(prev => prev.filter(l => l.id !== id))
  }, [])

  const moveLabel = useCallback((id: string, newDate: string) => {
    setLabels(prev => prev.map(l => l.id === id ? { ...l, date: newDate } : l))
  }, [])

  const labelsForDate = useCallback((dateKey: string) =>
    labels.filter(l => l.date === dateKey), [labels])

  const fmt = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
  const mon = week.days[0]
  const fri = week.days[4]

  return (
    <div className="h-screen flex flex-col bg-slate-50">

      {/* ── Header ─────────────────────────────────────────────────── */}
      <header className="flex-shrink-0 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between shadow-sm z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-slate-900 rounded-xl flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-900 leading-tight">Planning Production</h1>
            <p className="text-xs text-slate-400 leading-tight">Gestion hebdomadaire des gammes</p>
          </div>
        </div>

        <div className="flex items-center gap-5">
          {/* Legend */}
          <div className="hidden lg:flex items-center gap-4">
            {GAMMES.map(g => (
              <div key={g.id} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: g.dot }} />
                <span className="text-xs text-slate-500 font-medium">{g.name}</span>
              </div>
            ))}
          </div>

          <div className="h-5 w-px bg-slate-200 hidden lg:block" />

          {/* Week navigation */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setWeekOffset(o => o - 1)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
              aria-label="Semaine précédente"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="flex flex-col items-center px-2 min-w-[120px]">
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                S{String(week.weekNum).padStart(2, '0')} · {week.weekYear}
              </span>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {fmt(mon)} – {fmt(fri)}
              </span>
            </div>
            <button
              onClick={() => setWeekOffset(o => o + 1)}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
              aria-label="Semaine suivante"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {weekOffset !== 0 && (
            <button
              onClick={() => setWeekOffset(0)}
              className="text-xs px-3 py-1.5 bg-slate-900 text-white rounded-lg hover:bg-slate-700 transition-colors font-medium"
            >
              Aujourd'hui
            </button>
          )}
        </div>
      </header>

      {/* ── Grid ───────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-auto">
        <div className="min-w-[760px] px-6 pb-8 pt-5">

          {/* Column headers */}
          <div className="grid gap-px mb-2" style={{ gridTemplateColumns: '72px repeat(5, 1fr)' }}>
            <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-widest">Sem.</div>
            {DAY_FULL.map((day, i) => (
              <div key={day} className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-widest text-center">
                <span className="hidden md:inline">{day}</span>
                <span className="md:hidden">{DAY_SHORT[i]}</span>
              </div>
            ))}
          </div>
          <div className="h-px bg-slate-200 mb-3" />

          {/* Week row */}
          <div
            className="grid gap-px"
            style={{ gridTemplateColumns: '72px repeat(5, 1fr)' }}
          >
            {/* Week number cell */}
            <div
              className={`flex flex-col items-center pt-4 pb-3 rounded-l-xl select-none ${
                isCurrent ? 'bg-slate-900' : 'bg-white'
              }`}
            >
              <span className={`text-[10px] font-bold uppercase tracking-widest leading-none ${isCurrent ? 'text-slate-400' : 'text-slate-300'}`}>
                S
              </span>
              <span className={`text-3xl font-bold leading-tight tabular-nums mt-0.5 ${isCurrent ? 'text-white' : 'text-slate-700'}`}>
                {String(week.weekNum).padStart(2, '0')}
              </span>
              <span className={`text-[9px] leading-none mt-2 text-center px-1 ${isCurrent ? 'text-slate-500' : 'text-slate-300'}`}>
                {fmt(mon)}
                {' –'}
                <br />
                {fmt(fri)}
              </span>
            </div>

            {/* Day cells */}
            {week.days.map((day, di) => {
              const dateKey = toKey(day)
              const isToday = dateKey === todayKey
              const dayLabels = labelsForDate(dateKey)
              const isHovered = hoveredCell === dateKey
              const isLast = di === 4
              const isDragOver = dragOverDate === dateKey && draggingId !== null

              return (
                <div
                  key={dateKey}
                  data-cell
                  onMouseEnter={() => setHoveredCell(dateKey)}
                  onMouseLeave={() => setHoveredCell(null)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    if (dragOverDate !== dateKey) setDragOverDate(dateKey)
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverDate(null)
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    const id = e.dataTransfer.getData('text/plain')
                    if (id) moveLabel(id, dateKey)
                    setDragOverDate(null)
                    setDraggingId(null)
                  }}
                  className={`relative flex flex-col gap-1.5 px-3 py-3 min-h-[200px] transition-colors duration-100 ${isLast ? 'rounded-r-xl' : ''} ${
                    isDragOver
                      ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-300'
                      : isToday
                      ? 'bg-blue-50'
                      : isHovered
                      ? 'bg-slate-50'
                      : 'bg-white'
                  }`}
                >
                  {/* Date number */}
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-sm font-bold tabular-nums leading-none ${
                        isToday ? 'text-blue-600' : 'text-slate-500'
                      }`}
                    >
                      {String(day.getDate()).padStart(2, '0')}
                      <span className={`ml-1.5 text-xs font-normal ${isToday ? 'text-blue-400' : 'text-slate-300'}`}>
                        {MONTHS[day.getMonth()].slice(0, 3)}
                      </span>
                    </span>
                    {isToday && (
                      <span className="text-[9px] font-semibold text-blue-400 uppercase tracking-wide bg-blue-100 px-1.5 py-0.5 rounded-md">
                        Auj.
                      </span>
                    )}
                  </div>

                  {/* Labels */}
                  <div className="flex flex-col gap-1 flex-1">
                    {dayLabels.map(label => {
                      const g = GAMMES.find(g => g.id === label.gammeId)!
                      const isLabelHovered = hoveredLabel === label.id
                      return (
                        <div
                          key={label.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggingId(label.id)
                            e.dataTransfer.setData('text/plain', label.id)
                            e.dataTransfer.effectAllowed = 'move'
                          }}
                          onDragEnd={() => {
                            setDraggingId(null)
                            setDragOverDate(null)
                          }}
                          onClick={(e) => { e.stopPropagation(); setSelectedLabel(label) }}
                          onMouseEnter={() => setHoveredLabel(label.id)}
                          onMouseLeave={() => setHoveredLabel(null)}
                          className="group flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium leading-tight"
                          style={{
                            backgroundColor: isLabelHovered ? g.hoverBg : g.bg,
                            color: g.text,
                            border: `1px solid ${g.border}`,
                            opacity: draggingId === label.id ? 0.4 : 1,
                            cursor: 'grab',
                          }}
                        >
                          <span className="truncate">{label.title}</span>
                          <button
                            onClick={(e) => { e.stopPropagation(); removeLabel(label.id) }}
                            className="ml-1.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity rounded hover:bg-white/50 p-0.5"
                            style={{ color: g.text }}
                            title="Supprimer"
                          >
                            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      )
                    })}
                  </div>

                  {/* Add label button */}
                  <button
                    onClick={(e) => openPopup(dateKey, e)}
                    className={`mt-auto self-start transition-opacity rounded-md p-0.5 text-slate-300 hover:text-slate-500 hover:bg-slate-100 ${
                      isHovered ? 'opacity-100' : 'opacity-0'
                    }`}
                    title={`Ajouter une étiquette — ${DAY_FULL[di]} ${day.getDate()} ${MONTHS[day.getMonth()]}`}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                  </button>
                </div>
              )
            })}
          </div>

        </div>
      </main>

      {/* ── Order detail modal ─────────────────────────────────────── */}
      {selectedLabel && (() => {
        const g = GAMMES.find(g => g.id === selectedLabel.gammeId)!
        // Données simulées — seront remplacées par un appel API (id: selectedLabel.id)
        const order = {
          reference: 'C26_03807',
          client: '3C AGENCEMENT - INTENSITE BAT E (34 - PEROLS)',
          deliveryDate: '29/06/2026',
          notes: [
            'Livraison des cadres S27.',
            'Livraison des portes S35.',
            'imposte filante / joint creux /',
          ],
          lines: [
            { designation: 'FGCA22 NF PIN_LCA AI', qty: 36 },
            { designation: 'FGCA22 NF PIN_LCA SI', qty: 6 },
            { designation: '1 VTL', qty: 42 },
            { designation: 'VTX', qty: 42 },
          ],
          weights: [
            { label: 'Poids CADRES GAINE', value: 274 },
            { label: 'Poids PORTES GAINE', value: 1333 },
            { label: 'Poids TOTAL GAINE + PORTE', value: 1606 },
          ],
        }
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
            onClick={() => setSelectedLabel(null)}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden max-h-[90vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal header */}
              <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-slate-100 flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0 mt-0.5"
                    style={{ backgroundColor: g.dot }}
                  />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 leading-none mb-1">
                      {g.name}
                    </p>
                    <h2 className="text-base font-bold text-slate-900 leading-tight">
                      SF : {order.reference}
                    </h2>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedLabel(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex-shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Scrollable body */}
              <div className="overflow-y-auto flex-1">

                {/* Client + date */}
                <div className="px-6 py-4 flex items-center justify-between border-b border-slate-100">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-0.5">Client</p>
                    <p className="text-sm font-semibold text-slate-800">{order.client}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-0.5">Date</p>
                    <p className="text-sm font-semibold text-slate-800 tabular-nums">{order.deliveryDate}</p>
                  </div>
                </div>

                {/* Notes */}
                {order.notes.length > 0 && (
                  <div className="px-6 py-4 border-b border-slate-100">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-2">Notes</p>
                    <ul className="space-y-1">
                      {order.notes.map((note, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                          <span className="mt-1.5 w-1 h-1 rounded-full bg-slate-300 flex-shrink-0" />
                          {note}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Product lines */}
                <div className="px-6 py-4 border-b border-slate-100">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-3">Références</p>
                  <div className="rounded-xl border border-slate-100 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-100">
                          <th className="text-left px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Désignation</th>
                          <th className="text-right px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Qté</th>
                        </tr>
                      </thead>
                      <tbody>
                        {order.lines.map((line, i) => (
                          <tr key={i} className={i < order.lines.length - 1 ? 'border-b border-slate-50' : ''}>
                            <td className="px-3 py-2.5 text-slate-700 font-medium">{line.designation}</td>
                            <td className="px-3 py-2.5 text-slate-800 font-bold text-right tabular-nums">{line.qty}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Weights */}
                <div className="px-6 py-4">
                  {order.weights.map((w, i) => {
                    const isTotal = i === order.weights.length - 1
                    return (
                      <div
                        key={i}
                        className={`flex items-center justify-between ${isTotal ? 'pt-2 mt-1 border-t border-slate-100' : 'py-1'}`}
                      >
                        <span className={`text-xs ${isTotal ? 'font-semibold text-slate-700' : 'text-slate-400'}`}>
                          {w.label}
                        </span>
                        <span className={`tabular-nums ${isTotal ? 'text-lg font-bold text-slate-900' : 'text-sm font-semibold text-slate-600'}`}>
                          {w.value} <span className={`font-normal ${isTotal ? 'text-sm text-slate-400' : 'text-xs text-slate-300'}`}>Kg</span>
                        </span>
                      </div>
                    )
                  })}
                </div>

              </div>
            </div>
          </div>
        )
      })()}

      {/* ── Add label popup ─────────────────────────────────────────── */}
      {popup && (
        <div
          ref={popupRef}
          className="fixed z-50 bg-white rounded-2xl shadow-xl border border-slate-200/80 p-5 w-72"
          style={{ top: popup.top, left: popup.left }}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Nouvelle étiquette</h3>
            <button
              onClick={() => { setPopup(null); setNewTitle('') }}
              className="text-slate-400 hover:text-slate-600 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Gamme picker */}
          <div className="grid grid-cols-2 gap-1.5 mb-4">
            {GAMMES.map(g => (
              <button
                key={g.id}
                onClick={() => setSelectedGamme(g.id)}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-all text-left"
                style={{
                  backgroundColor: selectedGamme === g.id ? g.hoverBg : g.bg,
                  color: g.text,
                  border: selectedGamme === g.id ? `2px solid ${g.dot}` : `1px solid ${g.border}`,
                  boxShadow: selectedGamme === g.id ? `0 0 0 3px ${g.dot}20` : 'none',
                }}
              >
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: g.dot }} />
                {g.name}
                {selectedGamme === g.id && (
                  <svg className="w-3 h-3 ml-auto flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </button>
            ))}
          </div>

          {/* Text input */}
          <input
            ref={inputRef}
            type="text"
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') addLabel()
              if (e.key === 'Escape') { setPopup(null); setNewTitle('') }
            }}
            placeholder="Libellé de l'étiquette..."
            maxLength={60}
            className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/20 focus:border-slate-400 placeholder-slate-400 transition-all"
          />

          <div className="flex items-center justify-between mt-3">
            <span className="text-xs text-slate-300">{newTitle.length}/60</span>
            <div className="flex gap-2">
              <button
                onClick={() => { setPopup(null); setNewTitle('') }}
                className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors font-medium"
              >
                Annuler
              </button>
              <button
                onClick={addLabel}
                disabled={!newTitle.trim()}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                Ajouter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
