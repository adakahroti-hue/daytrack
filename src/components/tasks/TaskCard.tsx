"use client"

import { memo, useEffect, useState } from 'react'
import { format, isBefore, startOfDay, differenceInDays } from 'date-fns'
import { id } from 'date-fns/locale'
import { Play, Check, CheckCircle2, MoreHorizontal, Edit, Trash2, Layers, Clock, Calendar, AlertTriangle, ArrowLeft, ArrowRight, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Checkbox } from '@/components/ui/checkbox'
import { cn, getEstimasiText, getMissionStatusColor, getMissionPriorityColor, BRAND_COLORS, getActualDurationText, compareEstimasiVsActual, getLiveDurationText, PRIORITY_CARD_COLORS, STATUS_SHORT_LABELS, CARD_BASE, CARD_HOVER } from '@/lib/utils'
import { TaskGroupRibbon } from '@/components/tasks/task-group'

export type TaskCardStatus = 'belum' | 'proses' | 'selesai'

export type TaskCardTask = {
  id: string
  user_id: string
  nama: string
  tanggal: string | null
  estimasi_menit: number
  prioritas: 'p1' | 'p2' | 'p3' | 'p4'
  status: TaskCardStatus
  created_at: string
  updated_at: string
  started_at: string | null
  completed_at: string | null
  accumulated_seconds?: number | null
  terlewat_tanggal?: string | null
  // Tab Prioritas: kelompok tugas — primer (inti) vs sekunder (pendukung)
  jenjang?: 'primer' | 'sekunder' | null
  group_id?: string | null
  group_order?: number | null
}

// TaskCard hanya untuk tabel tugas (status: belum/proses/selesai).
// Ide sudah pindah ke tabel bank_ide (lihat src/components/bank-ide/IdeaCard.tsx).

// Komponen di module scope — kalau didefinisikan di dalam render, React
//anggap tipe baru tiap render → memo() jadi percuma.
function PrimaryButtonIcon({ isPending, isInProgress }: { isPending: boolean; isInProgress: boolean }) {
  if (isPending) return <Play className="h-3.5 w-3.5" />
  if (isInProgress) return <Check className="h-3.5 w-3.5" />
  return <CheckCircle2 className="h-3.5 w-3.5" />
}

// Timer live — berdetik tiap detik untuk tugas status 'proses' (tab Prioritas).
// Dipisah jadi komponen supaya hanya kartu proses yang re-render tiap detik.
function LiveTimer({ startedAt, accumulatedSeconds }: { startedAt: string; accumulatedSeconds?: number | null }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const base = accumulatedSeconds || 0
  const elapsed = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000))
  const total = base + elapsed
  const hh = Math.floor(total / 3600)
  const mm = Math.floor((total % 3600) / 60)
  const ss = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  const label = hh > 0 ? `${hh}:${pad(mm)}:${pad(ss)}` : `${pad(mm)}:${pad(ss)}`
  return (
    <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-amber-700 dark:text-amber-300">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
      </span>
      {label}
    </div>
  )
}

function TaskCardComponent({
  task,
  onEdit,
  onDelete,
  onStatusChange,
  onStop,
  selectionMode,
  selected,
  onToggleSelect,
  onSetGroup,
  onSetJenjang,
  hideDateDuration,
  cardColor,
}: {
  task: TaskCardTask
  onEdit: (task: TaskCardTask) => void
  onDelete: (id: string) => void
  onStatusChange: (id: string, status: TaskCardStatus) => void
  /** Tombol Stop — hanya dikirim tab Daftar Tugas (status 'proses' → 'belum') */
  onStop?: (id: string) => void
  selectionMode?: boolean
  selected?: boolean
  onToggleSelect?: (id: string) => void
  onSetGroup?: (task: TaskCardTask) => void
  onSetJenjang?: (task: TaskCardTask) => void
  /** Sembunyikan baris tanggal & durasi (tab Prioritas=jalan, lainnya tampil) */
  hideDateDuration?: boolean
  /** Override warna latar card (mis. kolom Sekunder= kuning) — menimpa warna per-prioritas */
  cardColor?: string
}) {
  const isCompleted = task.status === 'selesai'
  const isInProgress = task.status === 'proses'
  const isPending = task.status === 'belum'

  const handlePrimaryAction = () => {
    if (isPending) {
      onStatusChange(task.id, 'proses')
    } else if (isInProgress) {
      onStatusChange(task.id, 'selesai')
    }
  }

  const primaryButtonText = isPending ? 'Mulai' : 'Selesai'
  const primaryButtonDisabled = isCompleted

  const taskDate = task.tanggal ? new Date(task.tanggal) : null
  const today = startOfDay(new Date())
  const isOverdue = taskDate ? (isBefore(taskDate, today) && !isCompleted) : false
  const daysOverdue = isOverdue ? differenceInDays(today, taskDate!) : 0

  const statusBadgeClass = cn(
    'text-xs font-medium px-2.5 py-1 rounded-lg border',
    getMissionStatusColor(task.status)
  )
  const priorityBadgeClass = cn(
    'text-xs font-medium px-2.5 py-1 rounded-lg border flex items-center gap-1',
    getMissionPriorityColor(task.prioritas)
  )

  return (
    <Card
      className={cn(
        'group relative overflow-hidden transition-all duration-200',
        isCompleted
          ? CARD_BASE
          : cn(
              'rounded-xl transition-colors duration-200',
              isInProgress
                ? 'bg-blue-50 border-blue-300 hover:border-blue-400 dark:bg-blue-950/40 dark:border-blue-800'
                : cardColor
                  ? cardColor
                  : PRIORITY_CARD_COLORS[task.prioritas]
            ),
        CARD_HOVER,
        isCompleted && 'opacity-60',
        isOverdue && !isCompleted && 'border-l-3 border-l-red-400 dark:border-l-red-500',
        isInProgress && 'border-l-3 border-l-amber-400 dark:border-l-amber-500'
      )}
    >
      {task.group_id && task.group_order != null && (
        <TaskGroupRibbon groupId={task.group_id} order={task.group_order} />
      )}
      <CardContent className="px-4 pt-4 pb-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0 relative z-20">
            {selectionMode && (
              <Checkbox
                checked={selected}
                onCheckedChange={() => onToggleSelect?.(task.id)}
                className="h-4 w-4 shrink-0"
                aria-label="Pilih tugas"
              />
            )}
            <h3 className={cn("font-medium text-base leading-tight capitalize flex-1", task.group_id && "pl-7")}>{task.nama}</h3>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 -mt-1 -mr-1.5 shrink-0 opacity-70"
                aria-label="Menu tugas"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onClick={() => onEdit(task)}
                className="flex items-center gap-2"
                inset={false}
              >
                <Edit className="h-4 w-4" />Edit Tugas
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onSetGroup?.(task)}
                className="flex items-center gap-2"
                inset={false}
              >
                <Layers className="h-4 w-4" />Penanda Paket
              </DropdownMenuItem>
              {/* Tab Prioritas: pindah tugas antar kolom (Primer <-> Sekunder) */}
              {onSetJenjang && (
                <DropdownMenuItem
                  onClick={() => onSetJenjang(task)}
                  className="flex items-center gap-2"
                  inset={false}
                >
                  {task.jenjang === 'sekunder'
                    ? <><ArrowLeft className="h-4 w-4" />Jadikan Primer</>
                    : <><ArrowRight className="h-4 w-4" />Jadikan Sekunder</>}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(task.id)}
                className="flex items-center gap-2 text-destructive focus:text-destructive"
                inset={false}
              >
                <Trash2 className="h-4 w-4" />Hapus Tugas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {task.terlewat_tanggal && task.status !== 'selesai' && (
          <div className="flex items-center gap-1.5 w-fit text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Terlewat — dijadwal ulang dari {format(new Date(task.terlewat_tanggal + 'T00:00:00'), 'd MMMM', { locale: id })}</span>
          </div>
        )}

        {!hideDateDuration && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">{getEstimasiText(task.estimasi_menit)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span className={cn('whitespace-nowrap', isOverdue && 'text-destructive font-medium')}>
                {task.tanggal ? format(taskDate!, 'd MMM yyyy', { locale: id }) : 'Belum ditentukan'}
              </span>
            </div>
            {isOverdue && !isCompleted && (
              <Badge variant="outline" className="text-xs px-2 py-0.5 gap-1 h-5 text-destructive border-destructive/30 bg-destructive/10">
                <AlertTriangle className="h-3 w-3" />
                Terlambat {daysOverdue} hari
              </Badge>
            )}
          </div>

          {!hideDateDuration && task.status === 'selesai' && task.started_at && task.completed_at && (
            <div className="space-y-1 pl-6 border-l border-border/50">
              <div className="flex items-center gap-1 text-sm text-slate-700 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5" />
                <span>Real: {getActualDurationText(task.started_at, task.completed_at)}</span>
              </div>
              <div className="flex items-center gap-1 text-xs">
                {(() => {
                  const cmp = compareEstimasiVsActual(task.estimasi_menit, task.started_at, task.completed_at)
                  if (cmp.status === 'unknown') return <span className="text-muted-foreground">Belum ada data</span>
                  const icon = cmp.status === 'lebih-cepat' ? '🟢' : cmp.status === 'lebih-lama' ? '🔴' : '⚪'
                  const label = cmp.status === 'lebih-cepat' ? 'Lebih cepat' : cmp.status === 'lebih-lama' ? 'Lebih lama' : 'Pas'
                  return (
                    <span className={`flex items-center gap-1 px-2 py-0.5 rounded ${cmp.status === 'lebih-cepat' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : cmp.status === 'lebih-lama' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300'}`}>
                      {icon} {label} {cmp.selisihText}
                    </span>
                  )
                })()}
              </div>
            </div>
          )}

          {!hideDateDuration && task.status === 'proses' && task.started_at && (
            <div className="flex items-center gap-1 text-sm text-amber-700 dark:text-amber-300 animate-pulse pl-6 border-l border-amber-400/50">
              <Clock className="h-3.5 w-3.5" />
              <span>Sedang: {getLiveDurationText(task.started_at)}</span>
            </div>
          )}
        </div>
        )}

        {/* Timer berjalan — tugas status 'proses' (tampil di semua tab yang pakai kartu ini) */}
        {task.status === 'proses' && task.started_at && (
          <LiveTimer startedAt={task.started_at} accumulatedSeconds={task.accumulated_seconds} />
        )}

        {/* Bottom Row: Status Badge + Primary Action - Fixed at bottom */}
        <div className="flex items-center justify-between pt-2 border-t border-border/50">
          <Badge variant="outline" className={statusBadgeClass}>
            {STATUS_SHORT_LABELS[task.status]}
          </Badge>
          <div className="flex items-center gap-1.5">
            {/* Stop — tampil hanya saat tugas sedang berjalan (permintaan Aldy) */}
            {isInProgress && onStop && (
              <Button
                variant="outline"
                size="sm"
                aria-label="Stop tugas"
                title="Stop tugas"
                className="h-8 w-8 p-0 shrink-0 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => onStop(task.id)}
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </Button>
            )}
            <Button
              variant={isCompleted ? 'outline' : 'default'}
              size="sm"
              aria-label={primaryButtonText}
              title={primaryButtonText}
              className={cn(
                'h-8 w-8 p-0 shrink-0',
                isCompleted && 'bg-muted text-muted-foreground hover:bg-muted/80 border-border',
                isPending && `${BRAND_COLORS.primary} ${BRAND_COLORS.primaryHover} shadow-sm`,
                isInProgress && 'bg-green-600 hover:bg-green-700 text-white shadow-sm'
              )}
              onClick={handlePrimaryAction}
              disabled={primaryButtonDisabled}
            >
              <PrimaryButtonIcon isPending={isPending} isInProgress={isInProgress} />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export const TaskCard = memo(TaskCardComponent)
