<template>
  <section class="mc-card" :dir="isRtl ? 'rtl' : 'ltr'" data-testid="mileage-calendar-view">
    <div class="mc-head">
      <div>
        <div class="mc-title-row">
          <h3>{{ isRtl ? 'تقويم المسافات الشهري (أيام 1–31)' : 'Monthly Mileage Calendar (Day 1–31)' }}</h3>
          <span v-if="!isLive" class="mc-sample-pill">{{ isRtl ? 'بيانات تجريبية' : 'Sample Data' }}</span>
          <span v-else class="mc-sample-pill" style="background:var(--awa-success-bg,#E8F6F0);color:var(--awa-success-ink,#1B6346);border-color:var(--awa-success-border,#B4E3CE);">{{ isRtl ? 'بيانات GPS الفعلية' : 'Live GPS Telemetry' }}</span>
        </div>
        <p class="mc-sub">
          {{ isRtl
            ? 'المسافة اليومية لكل مركبة خلال الشهر المحدد مع قراءة العداد التقديرية وإجمالي الشهر.'
            : 'Daily driven distance per vehicle across the selected month, with estimated start/end odometer and monthly totals.' }}
        </p>
      </div>
      <div class="mc-controls">
        <label class="mc-month-pick">
          <span>{{ isRtl ? 'الشهر:' : 'Month:' }}</span>
          <select :value="selectedMonth" data-testid="mileage-calendar-month" @change="emit('update:selected-month', $event.target.value)">
            <option v-for="m in availableMonths" :key="m" :value="m">{{ m }}</option>
          </select>
        </label>
      </div>
    </div>

    <div class="mc-table-wrap">
      <table class="mc-table">
        <thead>
          <tr>
            <th class="sticky-col">{{ isRtl ? 'المركبة' : 'Vehicle' }}</th>
            <th v-for="d in calendar.days" :key="d" class="day-col">{{ d }}</th>
            <th class="sum-col">{{ isRtl ? 'أيام نشطة' : 'Active' }}</th>
            <th class="sum-col">{{ isRtl ? `الإجمالي (${distUnit})` : `Total (${distUnit})` }}</th>
            <th class="sum-col">{{ isRtl ? 'بداية العداد' : 'Start Odo' }}</th>
            <th class="sum-col">{{ isRtl ? 'نهاية العداد' : 'End Odo' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in calendar.rows" :key="row.imei">
            <td class="sticky-col">
              <div class="mc-veh">
                <b>{{ row.vehicle }}</b>
                <small>{{ row.plate }}</small>
              </div>
            </td>
            <td
              v-for="(val, idx) in row.cells"
              :key="idx"
              class="day-cell"
              :class="cellTone(val)"
              :title="`${row.vehicle} · ${calendar.yearMonth}-${String(idx + 1).padStart(2, '0')}: ${val} ${distUnit}`"
            >
              <span v-if="val > 0">{{ Math.round(val) }}</span>
              <span v-else class="mc-zero">·</span>
            </td>
            <td class="sum-cell">{{ row.activeDays }}d</td>
            <td class="sum-cell strong">{{ row.total.toLocaleString('en-US', { maximumFractionDigits: 1 }) }}</td>
            <td class="sum-cell muted">{{ row.startOdo.toLocaleString('en-US') }}</td>
            <td class="sum-cell muted">{{ row.endOdo.toLocaleString('en-US') }}</td>
          </tr>
          <tr v-if="!calendar.rows.length">
            <td :colspan="calendar.days.length + 5" class="mc-empty">No vehicles in the selected scope.</td>
          </tr>
        </tbody>
        <tfoot v-if="calendar.rows.length">
          <tr>
            <td class="sticky-col foot-lbl">{{ isRtl ? 'إجمالي الأسطول اليومي' : 'Fleet Daily Total' }}</td>
            <td v-for="(tot, idx) in calendar.dailyFleetTotals" :key="idx" class="day-cell foot-cell">
              {{ tot > 0 ? Math.round(tot) : '—' }}
            </td>
            <td class="sum-cell foot-cell">—</td>
            <td class="sum-cell foot-cell strong">{{ calendar.grandTotal.toLocaleString('en-US', { maximumFractionDigits: 1 }) }}</td>
            <td class="sum-cell foot-cell">—</td>
            <td class="sum-cell foot-cell">—</td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div class="mc-legend">
      <span>{{ isRtl ? 'شدة المسافة اليومية:' : 'Daily distance intensity:' }}</span>
      <span class="mc-leg-item"><i class="l0"></i> 0</span>
      <span class="mc-leg-item"><i class="l1"></i> Low</span>
      <span class="mc-leg-item"><i class="l2"></i> Moderate</span>
      <span class="mc-leg-item"><i class="l3"></i> High</span>
      <span class="mc-leg-item"><i class="l4"></i> Peak</span>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  calendar: { type: Object, required: true },
  availableMonths: { type: Array, required: true },
  selectedMonth: { type: String, required: true },
  distUnit: { type: String, default: 'km' },
  isRtl: { type: Boolean, default: false },
  isLive: { type: Boolean, default: false },
});

const emit = defineEmits(['update:selected-month']);

function cellTone(val) {
  if (!val || val <= 0) return 'l0';
  const ratio = val / (props.calendar.maxCellKm || 1);
  if (ratio >= 0.75) return 'l4';
  if (ratio >= 0.5) return 'l3';
  if (ratio >= 0.25) return 'l2';
  return 'l1';
}
</script>

<style scoped>
.mc-card {
  background: var(--awa-surface, #FFFFFF);
  border: 1px solid var(--awa-line, #E6EBF1);
  border-radius: var(--awa-radius-card, 14px);
  padding: 18px 20px;
  box-shadow: var(--awa-shadow-card);
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex-shrink: 0;
}
.mc-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
.mc-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.mc-title-row h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--awa-ink, #14213D); letter-spacing: -0.01em; }
.mc-sample-pill { font-size: 11px; font-weight: 500; padding: 2px 9px; border-radius: 999px; background: var(--awa-warning-bg, #FEF6E6); color: var(--awa-warning-ink, #8C5A08); border: 1px solid var(--awa-warning-border, #F3D497); }
.mc-sub { margin: 3px 0 0; font-size: 12.5px; color: var(--awa-ink-muted, #52617A); }
.mc-month-pick { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 500; color: var(--awa-ink-muted, #52617A); }
.mc-month-pick select { height: 34px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface, #FFFFFF); color: var(--awa-ink, #14213D); font-size: 12.5px; font-weight: 600; }

.mc-table-wrap { overflow-x: auto; border: 1px solid var(--awa-line, #E6EBF1); border-radius: 10px; }
.mc-table { width: 100%; border-collapse: collapse; font-size: 11.5px; font-variant-numeric: tabular-nums; }
.mc-table th, .mc-table td { border-bottom: 1px solid var(--awa-line-soft, #EFF3F7); padding: 7px 5px; text-align: center; white-space: nowrap; }
.mc-table th { background: var(--awa-surface-soft, #F4F6F9); color: var(--awa-ink-muted, #52617A); font-weight: 500; font-size: 11px; }
.mc-table .sticky-col { position: sticky; inset-inline-start: 0; background: var(--awa-surface, #FFFFFF); text-align: start; padding: 7px 12px; min-width: 170px; max-width: 210px; border-inline-end: 1px solid var(--awa-line, #E6EBF1); z-index: 2; }
.mc-table thead .sticky-col { background: var(--awa-surface-soft, #F4F6F9); }
.mc-veh { display: flex; flex-direction: column; gap: 1px; }
.mc-veh b { font-size: 12px; font-weight: 600; color: var(--awa-ink, #14213D); overflow: hidden; text-overflow: ellipsis; }
.mc-veh small { font-size: 10.5px; color: var(--awa-slate, #7B8A9E); }

.day-col { min-width: 31px; }
.day-cell { min-width: 31px; border-inline-start: 1px solid var(--awa-line-soft, #EFF3F7); font-weight: 500; color: var(--awa-ink, #14213D); }
.day-cell.l0 { background: transparent; color: var(--awa-slate, #7B8A9E); }
.day-cell.l1 { background: rgba(42, 126, 189, 0.10); }
.day-cell.l2 { background: rgba(42, 126, 189, 0.22); }
.day-cell.l3 { background: rgba(35, 108, 166, 0.36); font-weight: 600; }
.day-cell.l4 { background: rgba(35, 108, 166, 0.54); color: #FFFFFF; font-weight: 600; }
.mc-zero { opacity: 0.4; }

.sum-col { padding: 7px 10px !important; border-inline-start: 1px solid var(--awa-line, #E6EBF1); }
.sum-cell { padding: 7px 10px !important; border-inline-start: 1px solid var(--awa-line, #E6EBF1); font-weight: 500; color: var(--awa-ink, #14213D); }
.sum-cell.strong { font-weight: 600; color: var(--awa-ocean-strong, #236CA6); }
.sum-cell.muted { color: var(--awa-ink-muted, #52617A); }
.foot-lbl { font-weight: 600; color: var(--awa-ink, #14213D); background: var(--awa-surface-soft, #F4F6F9) !important; }
.foot-cell { background: var(--awa-surface-soft, #F4F6F9); font-weight: 600; color: var(--awa-ink, #14213D); }
.mc-empty { padding: 24px !important; color: var(--awa-slate, #7B8A9E); }

.mc-legend { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 11.5px; color: var(--awa-ink-muted, #52617A); }
.mc-leg-item { display: inline-flex; align-items: center; gap: 5px; }
.mc-leg-item i { width: 12px; height: 12px; border-radius: 3px; border: 1px solid var(--awa-line, #E6EBF1); display: inline-block; }
.mc-leg-item i.l0 { background: transparent; }
.mc-leg-item i.l1 { background: rgba(42, 126, 189, 0.14); }
.mc-leg-item i.l2 { background: rgba(42, 126, 189, 0.28); }
.mc-leg-item i.l3 { background: rgba(35, 108, 166, 0.44); }
.mc-leg-item i.l4 { background: rgba(35, 108, 166, 0.68); }
</style>
