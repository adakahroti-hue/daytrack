"use client"

import { Fragment, useEffect, useMemo, useState } from 'react'
import { Pencil, Trash2, CalendarDays, Banknote } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn, formatRupiah } from '@/lib/utils'
import { useIncomeAll, useSaveIncome, useDeleteIncome } from '@/hooks/useIncome'
import type { IncomeEntry } from '@/app/actions/income'
import { useRealtime } from '@/hooks/useRealtime'
import { useHeaderControls } from '@/components/layout/HeaderControls'

const TABLE_BORDER = 'border-slate-900'

interface EditState {
  id: string | null // null = tambah baru
  tanggal: string
  sumber: string
  nominal: string
}

const fmtTanggal = (iso?: string | null) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function IncomePage() {
  // Income = journal pemasukan: tampilkan seluruh entri, tanpa filter periode
  const { data: logs = [], isLoading, error } = useIncomeAll()
  useRealtime({ table: 'income', queryKeys: [['income', 'all']] })

  const saveIncome = useSaveIncome()
  const deleteIncome = useDeleteIncome()

  const [editState, setEditState] = useState<EditState | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  const entries = useMemo(() => [...(logs as IncomeEntry[])], [logs])

  const todayISO = () => new Date().toISOString().slice(0, 10)
  const openAdd = () => {
    setDialogError(null)
    setEditState({ id: null, tanggal: todayISO(), sumber: '', nominal: '' })
  }

  // Tombol "Tambah" di header kanan atas
  const { setHeaderAddAction } = useHeaderControls()
  useEffect(() => {
    setHeaderAddAction(() => openAdd)
    return () => setHeaderAddAction(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setHeaderAddAction])

  const openEdit = (e: IncomeEntry) => {
    setDialogError(null)
    setEditState({
      id: e.id,
      tanggal: (e.tanggal || todayISO()).slice(0, 10),
      sumber: e.sumber || '',
      nominal: String(e.nominal ?? ''),
    })
  }

  const handleSave = async () => {
    if (!editState) return
    const nominal = Number(editState.nominal || 0)
    if (!Number.isFinite(nominal) || nominal < 0) return
    if (!editState.tanggal) return
    if (!editState.sumber.trim()) {
      setDialogError('Sumber income wajib diisi.')
      return
    }
    const res = await saveIncome.mutateAsync({
      id: editState.id,
      data: { tanggal: editState.tanggal, sumber: editState.sumber.trim(), nominal },
    })
    if (res.error) {
      setDialogError(res.error)
      return
    }
    setDialogError(null)
    setEditState(null)
  }

  const handleDeleteEntry = async (id: string) => {
    const res = await deleteIncome.mutateAsync(id)
    setListError(res.error)
  }

  const handleDelete = async () => {
    if (!editState?.id) return
    const res = await deleteIncome.mutateAsync(editState.id)
    if (res.error) {
      setDialogError(res.error)
      return
    }
    setEditState(null)
  }

  const colSpan = 5

  return (
    <div className="max-w-[1440px] mx-auto py-4 sm:py-6 lg:pt-2 space-y-4">
      {listError && (
        <p className="text-xs sm:text-sm text-red-600">{listError}</p>
      )}

      <div className={cn('relative overflow-x-auto rounded-lg border bg-white', TABLE_BORDER)}>
        <table className="w-full border-collapse text-xs sm:text-sm">
          <thead className={cn('hidden sm:table-header-group sticky top-0 z-20 bg-white')}>
            <tr className={cn('border-b', TABLE_BORDER)}>
              <th className={cn('px-2 sm:px-3 py-2 text-center font-semibold text-slate-700 border-r min-w-[46px] sm:min-w-[56px]', TABLE_BORDER)}>
                <div className="flex items-center justify-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-slate-500" />No</div>
              </th>
              <th className={cn('px-2 sm:px-3 py-2 text-center font-semibold text-slate-700 border-r min-w-[110px]', TABLE_BORDER)}>Tanggal</th>
              <th className={cn('px-2 sm:px-3 py-2 text-center font-semibold text-slate-700 border-r min-w-[140px]', TABLE_BORDER)}>Sumber Income</th>
              <th className={cn('px-2 sm:px-3 py-2 text-center font-semibold text-slate-700 border-r min-w-[110px]', TABLE_BORDER)}>Nominal</th>
              <th className={cn('px-2 sm:px-3 py-2 text-center font-semibold text-slate-700 min-w-[110px]', TABLE_BORDER)}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={colSpan} className="text-center py-12 text-slate-400">
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-slate-300 border-t-slate-600" />
                    <span className="text-sm">Memuat data...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={colSpan} className="text-center py-12 text-red-500 text-xs sm:text-sm">
                  Gagal memuat data (pastikan migrasi SQL 20261217000001 sudah dijalankan): {error.message}
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="text-center py-12 text-slate-400 text-sm">Belum ada pencatatan income.</td>
              </tr>
            ) : (
              entries.map((entry, rowIdx) => (
                <Fragment key={entry.id}>
                  {/* Mobile: kartu ringkas */}
                  <tr className={cn('sm:hidden border-b', TABLE_BORDER, rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30')}>
                    <td colSpan={colSpan} className={cn('px-3 py-3', TABLE_BORDER)}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="text-sm font-bold text-slate-900 tabular-nums">{formatRupiah(entry.nominal)}</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">{fmtTanggal(entry.tanggal)}</p>
                          <p className="mt-0.5 text-xs text-slate-600 break-words">{entry.sumber || '—'}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button size="icon" aria-label="Edit income" onClick={() => openEdit(entry)}
                            className="h-6 w-6 p-0 bg-slate-600 hover:bg-slate-700 text-white">
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button size="icon" aria-label="Hapus income" onClick={() => handleDeleteEntry(entry.id)}
                            className="h-6 w-6 p-0 bg-red-600 hover:bg-red-700 text-white">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </td>
                  </tr>
                  {/* Desktop: tabel penuh */}
                  <tr className={cn('hidden sm:table-row border-b transition-colors', TABLE_BORDER, rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30', 'hover:bg-slate-50')}>
                    <td className={cn('px-2 sm:px-3 py-2 text-center text-slate-700 border-r font-medium tabular-nums', TABLE_BORDER)}>{rowIdx + 1}</td>
                    <td className={cn('px-2 sm:px-3 py-2 text-center border-r text-slate-700 whitespace-nowrap', TABLE_BORDER)}>{fmtTanggal(entry.tanggal)}</td>
                    <td className={cn('px-2 sm:px-3 py-2 border-r text-slate-700 break-words', TABLE_BORDER)}>
                      <span className="inline-flex items-center gap-1.5">
                        <Banknote className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="break-words">{entry.sumber || '—'}</span>
                      </span>
                    </td>
                    <td className={cn('px-2 sm:px-3 py-2 text-right border-r font-semibold tabular-nums text-slate-900', TABLE_BORDER)}>{formatRupiah(entry.nominal)}</td>
                    <td className={cn('px-2 sm:px-3 py-2', TABLE_BORDER)}>
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        <Button size="sm" aria-label="Edit income" onClick={() => openEdit(entry)}
                          className="h-6 gap-1 bg-slate-600 hover:bg-slate-700 text-white text-[11px] px-1.5">
                          <Pencil className="h-3 w-3" /> Edit
                        </Button>
                        <Button size="sm" aria-label="Hapus income" onClick={() => handleDeleteEntry(entry.id)}
                          className="h-6 gap-1 bg-red-600 hover:bg-red-700 text-white text-[11px] px-1.5">
                          <Trash2 className="h-3 w-3" /> Hapus
                        </Button>
                      </div>
                    </td>
                  </tr>
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Dialog tambah / edit */}
      <Dialog open={!!editState} onOpenChange={(open) => { if (!open) setEditState(null) }}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editState?.id ? 'Edit Income' : 'Tambah Income'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label htmlFor="in-tanggal">Tanggal</Label>
                <Input id="in-tanggal" type="date"
                  value={editState?.tanggal ?? ''}
                  onChange={(e) => setEditState(prev => prev ? { ...prev, tanggal: e.target.value } : prev)} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="in-sumber">Sumber Income</Label>
                <Input id="in-sumber" placeholder="mis. Gaji, Freelance, Jualan, ..."
                  value={editState?.sumber ?? ''}
                  onChange={(e) => setEditState(prev => prev ? { ...prev, sumber: e.target.value } : prev)} />
              </div>
              <div className="space-y-2 sm:col-span-3">
                <Label htmlFor="in-nominal">Nominal</Label>
                <Input id="in-nominal" type="number" min="0" inputMode="numeric" placeholder="0"
                  value={editState?.nominal ?? ''}
                  onChange={(e) => setEditState(prev => prev ? { ...prev, nominal: e.target.value } : prev)} />
              </div>
            </div>

            {dialogError && <p className="text-xs text-red-600">{dialogError}</p>}

            <div className="flex items-center justify-between gap-2 pt-1">
              {editState?.id ? (
                <Button variant="destructive" size="sm" onClick={handleDelete}>Hapus</Button>
              ) : <span />}
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditState(null)}>Batal</Button>
                <Button size="sm" onClick={handleSave} disabled={saveIncome.isPending}>Simpan</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
