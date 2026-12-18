import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getIncomeAll,
  saveIncome,
  deleteIncome,
  type IncomeFormData,
} from "@/app/actions/income"

const KEY = ["income"]

export function useIncomeAll() {
  return useQuery({
    queryKey: [...KEY, "all"],
    // staleTime + placeholderData: buka tab lagi tak bikin spinner/flicker
    staleTime: 30000,
    placeholderData: (prev) => prev,
    // Action tidak throw (prod menyembunyikan pesannya) → lempar ulang di sini
    // supaya error.message yang tampil di halaman adalah pesan sebenarnya.
    queryFn: async () => {
      const res = await getIncomeAll()
      if (res.error) throw new Error(res.error)
      return res.entries
    },
  })
}

export function useSaveIncome() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string | null; data: IncomeFormData }) =>
      saveIncome(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}

export function useDeleteIncome() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteIncome(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  })
}
