<script setup>
const { entries, addEntry, updateEntry, removeEntry, entriesTotalAmount } = useCustomerEntries()
const { customers } = useCustomers()
const { formatJalaliPersian, isJalaliDateValid } = useJalali()
const { formatRial, formatGrouped, parseRialDigits, onGroupedPriceInput } = useRialInput()

const mainDialogRef = ref(null)
const dateDialogRef = ref(null)
const datePickEntryId = ref(null)

const amountDraftById = ref({})
const activeAmountId = ref(null)

const sortedEntries = computed(() =>
  [...entries.value].sort((a, b) => {
    const da = `${a.jalaliY ?? ''}-${a.jalaliM ?? ''}-${a.jalaliD ?? ''}`
    const db = `${b.jalaliY ?? ''}-${b.jalaliM ?? ''}-${b.jalaliD ?? ''}`
    if (da !== db) return db.localeCompare(da)
    return (b.createdAt || 0) - (a.createdAt || 0)
  })
)

const totalAmount = computed(() => entriesTotalAmount(entries.value))

const customerOptions = computed(() => customers.value.map((c) => ({ value: c.id, label: c.name })))

function customerName(entry) {
  return customers.value.find((c) => c.id === entry.customerId)?.name ?? ''
}

function onCustomerChange(entry, customerId) {
  updateEntry(entry.id, { customerId })
}

function entryDateLabel(entry) {
  if (!isJalaliDateValid(entry.jalaliY, entry.jalaliM, entry.jalaliD)) return '—'
  return formatJalaliPersian(entry.jalaliY, entry.jalaliM, entry.jalaliD)
}

function getAmountDisplay(entry) {
  return amountDraftById.value[entry.id] ?? formatGrouped(entry.amount)
}

function onAmountFocus(entry) {
  activeAmountId.value = entry.id
  amountDraftById.value = {
    ...amountDraftById.value,
    [entry.id]: formatGrouped(entry.amount),
  }
}

function onAmountInput(entry, e) {
  const draft = ref(getAmountDisplay(entry))
  onGroupedPriceInput(e, draft)
  amountDraftById.value = {
    ...amountDraftById.value,
    [entry.id]: draft.value,
  }
}

function commitAmount(entry) {
  const draft = amountDraftById.value[entry.id]
  if (draft != null) {
    updateEntry(entry.id, { amount: parseRialDigits(draft) })
  }
  const next = { ...amountDraftById.value }
  delete next[entry.id]
  amountDraftById.value = next
  if (activeAmountId.value === entry.id) activeAmountId.value = null
}

function openDatePick(entry) {
  datePickEntryId.value = entry.id
  dateDialogRef.value?.showModal()
}

const datePickEntry = computed(() => entries.value.find((e) => e.id === datePickEntryId.value) ?? null)

function onDatePicked(v) {
  const id = datePickEntryId.value
  if (id) updateEntry(id, { jalaliY: v.jy, jalaliM: v.jm, jalaliD: v.jd })
  dateDialogRef.value?.close()
  datePickEntryId.value = null
}

function confirmRemove(entry) {
  const label = customerName(entry) || 'این ردیف'
  if (!window.confirm(`«${label}» حذف شود؟`)) return
  if (activeAmountId.value === entry.id) activeAmountId.value = null
  const next = { ...amountDraftById.value }
  delete next[entry.id]
  amountDraftById.value = next
  removeEntry(entry.id)
}

function addBlankRow() {
  addEntry()
}

function open() {
  mainDialogRef.value?.showModal()
}

defineExpose({ open })
</script>

<template>
  <dialog ref="mainDialogRef" class="modal">
    <div class="modal-box flex max-h-[90vh] max-w-3xl flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <div class="flex shrink-0 flex-wrap items-start justify-between gap-2 border-b border-base-300 pb-3">
        <div dir="rtl">
          <h3 class="text-lg font-bold">جدول مبالغ</h3>
          <p class="text-sm text-base-content/70">تاریخ، مشتری و مبلغ هر ردیف را ویرایش کنید یا ردیف را حذف کنید.</p>
        </div>
        <form method="dialog">
          <button type="submit" class="btn btn-sm">بستن</button>
        </form>
      </div>

      <div class="min-h-0 flex-1 overflow-x-auto overflow-y-auto rounded-box border border-base-300">
        <table class="table table-sm">
          <thead>
            <tr>
              <th dir="rtl">تاریخ</th>
              <th dir="rtl">مشتری</th>
              <th class="text-end" dir="rtl">مبلغ (تومن)</th>
              <th class="w-24"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!sortedEntries.length">
              <td colspan="4" class="text-center text-sm text-base-content/60" dir="rtl">هنوز ردیفی نیست. «ردیف جدید» را بزنید.</td>
            </tr>
            <tr v-for="entry in sortedEntries" :key="entry.id">
              <td>
                <button
                  type="button"
                  class="btn btn-ghost btn-xs h-auto min-h-0 whitespace-nowrap px-2 py-1 font-normal"
                  dir="ltr"
                  lang="fa"
                  @click="openDatePick(entry)"
                >
                  {{ entryDateLabel(entry) }}
                </button>
              </td>
              <td>
                <SearchableSelect
                  :model-value="entry.customerId"
                  size="sm"
                  class="min-w-[10rem]"
                  :options="customerOptions"
                  placeholder="مشتری را جستجو کنید…"
                  @update:model-value="onCustomerChange(entry, $event)"
                />
              </td>
              <td class="text-end">
                <input
                  type="text"
                  inputmode="numeric"
                  autocomplete="off"
                  class="input input-bordered input-sm w-full min-w-[7rem] text-end tabular-nums"
                  :value="activeAmountId === entry.id ? getAmountDisplay(entry) : formatGrouped(entry.amount)"
                  @focus="onAmountFocus(entry)"
                  @input="onAmountInput(entry, $event)"
                  @blur="commitAmount(entry)"
                />
              </td>
              <td>
                <button type="button" class="btn btn-ghost btn-xs text-error" @click="confirmRemove(entry)">حذف</button>
              </td>
            </tr>
          </tbody>
          <tfoot v-if="sortedEntries.length">
            <tr class="font-semibold">
              <td colspan="2" class="text-end" dir="rtl">جمع مبالغ:</td>
              <td class="text-end tabular-nums">{{ formatRial(totalAmount) }}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p v-if="!customers.length" class="shrink-0 text-sm text-warning" dir="rtl">ابتدا از بالای صفحه یک مشتری اضافه کنید.</p>

      <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-base-300 pt-3">
        <button type="button" class="btn btn-outline btn-sm" :disabled="!customers.length" @click="addBlankRow">ردیف جدید</button>
        <p v-if="sortedEntries.length" class="text-sm font-medium" dir="rtl">
          جمع:
          <span class="ms-1 tabular-nums">{{ formatRial(totalAmount) }}</span>
        </p>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button type="submit" aria-label="بستن"> </button>
    </form>
  </dialog>

  <dialog ref="dateDialogRef" class="modal z-[60]">
    <div class="modal-box max-w-md">
      <h3 class="text-lg font-bold" dir="rtl">انتخاب تاریخ</h3>
      <JalaliDatePicker
        v-if="datePickEntry"
        compact
        :model-value="{
          jy: datePickEntry.jalaliY,
          jm: datePickEntry.jalaliM,
          jd: datePickEntry.jalaliD,
        }"
        @update:model-value="onDatePicked"
      />
      <div class="modal-action">
        <form method="dialog">
          <button type="submit" class="btn">بستن</button>
        </form>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop">
      <button type="submit" aria-label="بستن"> </button>
    </form>
  </dialog>
</template>
