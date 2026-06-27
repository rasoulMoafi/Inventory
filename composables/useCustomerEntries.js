const STORAGE_KEY = 'sigar-customer-entries'

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

function loadFromStorage() {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function normalizeJalaliPart(v) {
  if (v === null || v === undefined || v === '') return null
  const n = Math.trunc(Number(v))
  return Number.isFinite(n) ? n : null
}

function normalizeEntry(row) {
  return {
    id: row.id ?? uid(),
    jalaliY: normalizeJalaliPart(row.jalaliY),
    jalaliM: normalizeJalaliPart(row.jalaliM),
    jalaliD: normalizeJalaliPart(row.jalaliD),
    customerId: String(row.customerId ?? '').trim(),
    amount: Math.max(0, Number(row.amount) || 0),
    createdAt: Number(row.createdAt) || Date.now(),
  }
}

function migrateEntry(row, customerList) {
  const base = normalizeEntry(row)
  if (base.customerId) return base
  const legacyName = String(row.user ?? '').trim()
  if (!legacyName) return base
  const match = customerList.find((c) => c.name === legacyName)
  if (match) return { ...base, customerId: match.id }
  return base
}

export function useCustomerEntries() {
  const { todayJalali } = useJalali()
  const { customers } = useCustomers()

  const entries = useState('sigar-customer-entries', () =>
    loadFromStorage().map((row) => migrateEntry(row, customers.value))
  )

  watch(
    entries,
    (list) => {
      if (typeof localStorage === 'undefined') return
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
    },
    { deep: true }
  )

  function blankEntry() {
    const t = todayJalali()
    return normalizeEntry({
      id: uid(),
      jalaliY: t.jy,
      jalaliM: t.jm,
      jalaliD: t.jd,
      customerId: '',
      amount: 0,
      createdAt: Date.now(),
    })
  }

  function addEntry(partial = {}) {
    const row = normalizeEntry({ ...blankEntry(), ...partial, id: uid() })
    entries.value.push(row)
    return row.id
  }

  function updateEntry(id, patch) {
    const idx = entries.value.findIndex((e) => e.id === id)
    if (idx === -1) return { ok: false, error: 'ردیف یافت نشد' }
    const next = normalizeEntry({ ...entries.value[idx], ...patch, id })
    entries.value[idx] = next
    return { ok: true }
  }

  function removeEntry(id) {
    entries.value = entries.value.filter((e) => e.id !== id)
  }

  function entriesTotalAmount(list = entries.value) {
    return list.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
  }

  return {
    entries,
    blankEntry,
    addEntry,
    updateEntry,
    removeEntry,
    entriesTotalAmount,
  }
}
