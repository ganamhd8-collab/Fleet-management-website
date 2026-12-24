<template>
  <section
    class="scc-card"
    aria-label="Summary Cards Controls"
    data-testid="summary-cards-controls"
  >
    <div class="scc-head">
      <span class="scc-label">{{ isRtl ? 'عناصر تحكم بطاقات الملخص' : 'SUMMARY CARDS CONTROLS' }}</span>
      <div class="scc-period-tabs" role="tablist" aria-label="Reporting period" data-testid="reporting-period-tabs">
        <button
          v-for="tab in REPORTING_PERIODS"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="reportingPeriod === tab.id"
          class="scc-period-tab"
          :class="{ active: reportingPeriod === tab.id }"
          :data-period-tab="tab.id"
          @click="emit('update:reportingPeriod', tab.id)"
        >
          {{ isRtl ? tab.labelAr : tab.labelEn }}
        </button>
      </div>
    </div>

    <div class="scc-row">
      <div class="scc-left">
        <!-- 1. Date & Time Period Selector (Exact Fuel Monitoring DateTimePeriodPicker) -->
        <div ref="pickerRef" class="scc-rel">
          <button
            type="button"
            class="scc-picker-btn"
            :aria-expanded="pickerOpen"
            aria-haspopup="dialog"
            aria-label="Select date and time period"
            data-testid="date-time-period-trigger"
            @click="pickerOpen = !pickerOpen"
          >
            <!-- CalendarClock icon -->
            <svg class="scc-ico-ocean" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5" />
              <path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h5" />
              <path d="M17.5 17.5 16 16.3V14" /><circle cx="16" cy="16" r="6" />
            </svg>
            <span class="scc-picker-text">{{ formattedPeriod }}</span>
            <svg class="scc-chevron" :class="{ open: pickerOpen }" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <!-- Date & Time Period Dropdown Dialog -->
          <div
            v-if="pickerOpen"
            role="dialog"
            aria-label="Date and time period selector"
            class="scc-popover"
            data-testid="date-time-period-dialog"
          >
            <p class="scc-pop-title">{{ isRtl ? 'فترات زمنية سريعة' : 'QUICK TIME PERIODS' }}</p>
            <div class="scc-presets">
              <button
                v-for="p in PERIOD_PRESETS"
                :key="p.id"
                type="button"
                class="scc-preset-pill"
                :class="{ selected: activePreset === p.id }"
                :data-preset-id="p.id"
                @click="selectPreset(p)"
              >
                {{ isRtl ? p.labelAr : p.labelEn }}
              </button>
            </div>

            <div class="scc-custom-sec">
              <p class="scc-pop-title">{{ isRtl ? 'اختر الشهر' : 'SELECT MONTH' }}</p>
              <div class="scc-custom-fields" style="flex-direction:row;align-items:center;gap:8px;">
                <input
                  v-model="draftMonth"
                  type="month"
                  :max="currentCairoMonth"
                  data-testid="month-picker-input"
                  style="flex:1;height:32px;border:1px solid #DDE3EA;border-radius:8px;padding:0 8px;font-size:12px;color:#14213D;background:#fff;"
                />
                <button type="button" class="scc-btn-apply" data-testid="month-apply-btn" @click="applyMonth">
                  {{ isRtl ? 'عرض الشهر' : 'Load Month' }}
                </button>
              </div>
            </div>

            <div class="scc-custom-sec">
              <p class="scc-pop-title">{{ isRtl ? 'فترة مخصصة' : 'CUSTOM PERIOD' }}</p>
              <div class="scc-custom-fields">
                <label class="scc-dt-field">
                  <span>{{ isRtl ? 'من (التاريخ والوقت)' : 'From (Date & Time)' }}</span>
                  <input v-model="draftStart" type="datetime-local" />
                </label>
                <label class="scc-dt-field">
                  <span>{{ isRtl ? 'إلى (التاريخ والوقت)' : 'To (Date & Time)' }}</span>
                  <input v-model="draftEnd" type="datetime-local" />
                </label>
              </div>
              <div class="scc-pop-actions">
                <button type="button" class="scc-btn-cancel" @click="pickerOpen = false">
                  {{ isRtl ? 'إلغاء' : 'Cancel' }}
                </button>
                <button type="button" class="scc-btn-apply" @click="applyCustom">
                  {{ isRtl ? 'تطبيق الفترة' : 'Apply Period' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Group Selector (All Groups) -->
        <div class="scc-select-wrap">
          <select
            :value="selectedGroup"
            aria-label="All Groups"
            data-testid="group-selector"
            class="scc-select"
            @change="emit('update:selectedGroup', $event.target.value)"
          >
            <option value="all">{{ isRtl ? 'جميع المجموعات' : 'All Groups' }}</option>
            <option v-for="g in groupOptions" :key="g" :value="g">{{ g }}</option>
          </select>
          <svg class="scc-sel-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>

        <!-- 3. Vehicle Selector (All Vehicles) -->
        <div class="scc-select-wrap">
          <select
            :value="selectedVehicle"
            aria-label="All Vehicles"
            data-testid="vehicle-selector"
            class="scc-select"
            @change="emit('update:selectedVehicle', $event.target.value)"
          >
            <option value="all">
              {{ selectedGroup === 'all' ? (isRtl ? 'جميع المركبات' : 'All Vehicles') : `All in ${selectedGroup}` }}
            </option>
            <option v-for="v in vehicleOptions" :key="v.imei" :value="v.imei">
              {{ v.name }}
            </option>
          </select>
          <svg class="scc-sel-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>

        <!-- 4. Active Vehicles Indicator (Exact Fuel Monitoring light-blue pill + pulsing dot + Truck icon) -->
        <div
          class="scc-active-pill"
          :aria-label="`Active Vehicles ${activeVehiclesLabel}`"
          data-testid="active-vehicles-indicator"
        >
          <span class="scc-ping-wrap" aria-hidden="true">
            <span class="scc-ping-ring"></span>
            <span class="scc-ping-dot"></span>
          </span>
          <svg class="scc-ico-ocean" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
            <path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
            <circle cx="17" cy="18" r="2" /><circle cx="7" cy="18" r="2" />
          </svg>
          <span class="scc-active-lbl">{{ isRtl ? 'المركبات النشطة' : 'Active Vehicles' }}</span>
          <span class="scc-active-val">{{ activeVehiclesLabel }}</span>
        </div>

        <!-- Optional Reset button (appears when scope is modified) -->
        <button
          v-if="hasActiveScope"
          type="button"
          class="scc-reset-btn"
          @click="emit('reset')"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>{{ isRtl ? 'إعادة ضبط' : 'Reset' }}</span>
        </button>
      </div>

      <!-- 5. Export Report Dropdown Button -->
      <div ref="exportRef" class="scc-rel">
        <button
          type="button"
          class="scc-export-btn"
          :disabled="exportDisabled || exportLoading"
          :aria-expanded="exportOpen"
          aria-haspopup="menu"
          data-testid="export-report-btn"
          @click="exportOpen = !exportOpen"
        >
          <svg v-if="exportedFmt" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" x2="12" y1="15" y2="3" />
          </svg>
          <span>
            {{
              exportLoading
                ? (isRtl ? 'جارٍ إنشاء PDF...' : 'Generating PDF...')
                : exportedFmt === 'csv'
                  ? (isRtl ? 'تم تصدير CSV' : 'Exported CSV')
                  : exportedFmt
                    ? (isRtl ? 'تم تنزيل PDF' : 'PDF Downloaded')
                    : (isRtl ? 'تصدير التقرير' : 'Export Report')
            }}
          </span>
          <svg class="scc-export-chev" :class="{ open: exportOpen }" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <div v-if="exportOpen" role="menu" class="scc-export-menu" data-testid="export-report-menu" style="min-width:230px;">
          <button type="button" role="menuitem" class="scc-export-item" data-export-mode="full-pdf" @click="triggerExport('full-pdf')">
            <span>{{ isRtl ? 'التقرير الكامل (PDF)' : 'Full Report (PDF)' }}</span>
            <small>.pdf</small>
          </button>
          <button type="button" role="menuitem" class="scc-export-item" data-export-mode="charts-pdf" @click="triggerExport('charts-pdf')">
            <span>{{ isRtl ? 'الرسوم البيانية فقط (PDF)' : 'Charts Only (PDF)' }}</span>
            <small>.pdf</small>
          </button>
          <button type="button" role="menuitem" class="scc-export-item" data-export-mode="tables-pdf" @click="triggerExport('tables-pdf')">
            <span>{{ isRtl ? 'الجداول فقط (PDF)' : 'Tables Only (PDF)' }}</span>
            <small>.pdf</small>
          </button>
          <button type="button" role="menuitem" class="scc-export-item" data-export-mode="current-pdf" @click="triggerExport('current-pdf')">
            <span>{{ isRtl ? 'التقرير الحالي (PDF)' : 'Current Report (PDF)' }}</span>
            <small>.pdf</small>
          </button>
          <button type="button" role="menuitem" class="scc-export-item" data-export-mode="csv" @click="triggerExport('csv')">
            <span>{{ isRtl ? 'تصدير CSV' : 'Export as CSV' }}</span>
            <small>.csv</small>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { cairoDaysAgoDateStr, cairoTodayDateStr, getCairoDateParts } from '../utils/gpsReportAnalytics.js';

const props = defineProps({
  startDateTime: { type: String, required: true }, // yyyy-MM-ddTHH:mm
  endDateTime: { type: String, required: true },   // yyyy-MM-ddTHH:mm
  activePreset: { type: String, default: 'last-7d' },
  reportingPeriod: { type: String, default: 'daily' }, // 'daily' | 'monthly' | 'annual'
  anchorEndTs: { type: Number, required: true },
  selectedGroup: { type: String, default: 'all' },
  groupOptions: { type: Array, default: () => [] },
  selectedVehicle: { type: String, default: 'all' },
  vehicleOptions: { type: Array, default: () => [] },
  activeVehiclesLabel: { type: String, default: '0' },
  hasActiveScope: { type: Boolean, default: false },
  exportDisabled: { type: Boolean, default: false },
  exportLoading: { type: Boolean, default: false },
  exportedFmt: { type: String, default: null },
  isRtl: { type: Boolean, default: false },
});

const emit = defineEmits([
  'update:period',
  'update:reportingPeriod',
  'update:selectedGroup',
  'update:selectedVehicle',
  'reset',
  'export-csv',
  'export-pdf',
]);

const REPORTING_PERIODS = [
  { id: 'daily', labelEn: 'Daily', labelAr: 'يومي' },
  { id: 'monthly', labelEn: 'Monthly', labelAr: 'شهري' },
  { id: 'annual', labelEn: 'Annual', labelAr: 'سنوي' },
];

const pickerOpen = ref(false);
const exportOpen = ref(false);
const pickerRef = ref(null);
const exportRef = ref(null);
const draftStart = ref(props.startDateTime);
const draftEnd = ref(props.endDateTime);
const currentCairoMonth = computed(() => {
  const p = getCairoDateParts(new Date(props.anchorEndTs));
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
});
const draftMonth = ref(String(props.endDateTime || '').slice(0, 7) || currentCairoMonth.value);

watch(() => [props.startDateTime, props.endDateTime], ([s, e]) => {
  draftStart.value = s;
  draftEnd.value = e;
  if (e && /^\d{4}-\d{2}/.test(e)) {
    draftMonth.value = e.slice(0, 7);
  }
});

function toCairoInputDt(ts) {
  const p = getCairoDateParts(new Date(ts));
  const pad = (n) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

const PERIOD_PRESETS = [
  {
    id: 'today', labelEn: 'Today', labelAr: 'اليوم',
    getRange: (endTs) => {
      const todayStr = cairoTodayDateStr(new Date(endTs));
      return { start: `${todayStr}T00:00`, end: toCairoInputDt(endTs) };
    },
  },
  {
    id: 'yesterday', labelEn: 'Yesterday', labelAr: 'أمس',
    getRange: (endTs) => {
      const yesterdayStr = cairoDaysAgoDateStr(1, new Date(endTs));
      return { start: `${yesterdayStr}T00:00:00`, end: `${yesterdayStr}T23:59:59` };
    },
  },
  {
    id: 'last-6h', labelEn: 'Last 6 Hours', labelAr: 'آخر 6 ساعات',
    getRange: (endTs) => ({ start: toCairoInputDt(endTs - 6 * 3600000), end: toCairoInputDt(endTs) }),
  },
  {
    id: 'last-24h', labelEn: 'Last 24 Hours', labelAr: 'آخر 24 ساعة',
    getRange: (endTs) => ({ start: toCairoInputDt(endTs - 24 * 3600000), end: toCairoInputDt(endTs) }),
  },
  {
    id: 'last-7d', labelEn: 'Last 7 Days', labelAr: 'آخر 7 أيام',
    getRange: (endTs) => {
      const startStr = cairoDaysAgoDateStr(6, new Date(endTs));
      return { start: `${startStr}T00:00`, end: toCairoInputDt(endTs) };
    },
  },
  {
    id: 'last-30d', labelEn: 'Last 30 Days', labelAr: 'آخر 30 يومًا',
    getRange: (endTs) => ({ start: toCairoInputDt(endTs - 30 * 86400000), end: toCairoInputDt(endTs) }),
  },
  {
    id: 'this-month', labelEn: 'This Month', labelAr: 'هذا الشهر',
    getRange: (endTs) => {
      const p = getCairoDateParts(new Date(endTs));
      const pad = (n) => String(n).padStart(2, '0');
      return { start: `${p.year}-${pad(p.month)}-01T00:00`, end: toCairoInputDt(endTs) };
    },
  },
];

function fmtPart(str, withTime = true) {
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  const day = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  if (!withTime) return day;
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${day}, ${time}`;
}

const formattedPeriod = computed(() => {
  if (!props.startDateTime || !props.endDateTime) return 'Current Period';
  const s = new Date(props.startDateTime);
  const e = new Date(props.endDateTime);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return `${props.startDateTime} – ${props.endDateTime}`;
  const sameDay = s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth() && s.getDate() === e.getDate();
  if (sameDay) {
    const day = s.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const st = s.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const et = e.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${day} · ${st} – ${et}`;
  }
  return `${fmtPart(props.startDateTime)} – ${fmtPart(props.endDateTime)}`;
});

function selectPreset(preset) {
  const { start, end } = preset.getRange(props.anchorEndTs);
  draftStart.value = start;
  draftEnd.value = end;
  emit('update:period', { start, end, presetId: preset.id });
  pickerOpen.value = false;
}

function applyCustom() {
  if (draftStart.value && draftEnd.value) {
    const [start, end] = draftStart.value <= draftEnd.value ? [draftStart.value, draftEnd.value] : [draftEnd.value, draftStart.value];
    emit('update:period', { start, end, presetId: 'custom' });
  }
  pickerOpen.value = false;
}

function applyMonth() {
  const m = /^\d{4}-\d{2}$/.test(String(draftMonth.value || '').trim())
    ? String(draftMonth.value).trim()
    : currentCairoMonth.value;
  const [yr, mo] = m.split('-').map(Number);
  const lastDay = new Date(yr, mo, 0).getDate();
  const start = `${m}-01T00:00:00`;
  const end = m === currentCairoMonth.value
    ? toCairoInputDt(props.anchorEndTs)
    : `${m}-${String(lastDay).padStart(2, '0')}T23:59:59`;
  draftStart.value = start;
  draftEnd.value = end;
  emit('update:period', { start, end, presetId: 'month' });
  pickerOpen.value = false;
}

function triggerExport(fmt) {
  exportOpen.value = false;
  if (fmt === 'csv') emit('export-csv');
  else emit('export-pdf', fmt);
}

function handleOutside(e) {
  if (pickerOpen.value && pickerRef.value && !pickerRef.value.contains(e.target)) pickerOpen.value = false;
  if (exportOpen.value && exportRef.value && !exportRef.value.contains(e.target)) exportOpen.value = false;
}
function handleKey(e) {
  if (e.key === 'Escape') { pickerOpen.value = false; exportOpen.value = false; }
}
onMounted(() => {
  document.addEventListener('mousedown', handleOutside);
  document.addEventListener('keydown', handleKey);
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleOutside);
  document.removeEventListener('keydown', handleKey);
});
</script>

<style scoped>
/* Exact AWA Intelligent Fuel Monitoring tokens from Fuel/tailwind.config.ts */
.scc-card {
  background: #ffffff;
  border: 1px solid rgba(221, 227, 234, 0.85);
  border-radius: 14px;
  padding: 16px;
  box-shadow: 0 1px 2px rgba(20, 33, 61, 0.04), 0 10px 28px -12px rgba(20, 33, 61, 0.14);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.scc-label {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #4A5872;
}

.scc-period-tabs {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: #F5F7FA;
  border: 1px solid #DDE3EA;
  border-radius: 10px;
  padding: 2px;
}

.scc-period-tab {
  border: 0;
  background: transparent;
  border-radius: 8px;
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #4A5872;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.scc-period-tab:hover {
  color: #14213D;
}

.scc-period-tab.active {
  background: #236CA6;
  color: #ffffff;
  box-shadow: 0 1px 2px rgba(20, 33, 61, 0.14);
}

.scc-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.scc-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.scc-rel {
  position: relative;
  display: inline-block;
}

/* Date & Time Period Picker Trigger */
.scc-picker-btn {
  display: inline-flex;
  height: 40px;
  align-items: center;
  gap: 7px;
  border-radius: 12px;
  border: 1px solid #DDE3EA;
  background: #ffffff;
  padding: 0 11px;
  font-size: 13px;
  font-weight: 500;
  color: #14213D;
  box-shadow: 0 1px 2px rgba(20, 33, 61, 0.05);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.scc-picker-btn:hover {
  border-color: #8493A5;
  background: #F5F7FA;
}

.scc-picker-text {
  white-space: nowrap;
}

.scc-ico-ocean {
  color: #236CA6;
  flex-shrink: 0;
}

.scc-chevron {
  color: #8493A5;
  flex-shrink: 0;
  transition: transform 0.15s ease;
}

.scc-chevron.open,
.scc-export-chev.open {
  transform: rotate(180deg);
}

/* Date & Time Dropdown Dialog */
.scc-popover {
  position: absolute;
  inset-inline-start: 0;
  top: calc(100% + 8px);
  z-index: 900;
  width: 26rem;
  max-width: calc(100vw - 2rem);
  border-radius: 14px;
  border: 1px solid #DDE3EA;
  background: #ffffff;
  padding: 16px;
  box-shadow: 0 2px 4px rgba(20, 33, 61, 0.05), 0 24px 48px -20px rgba(20, 33, 61, 0.28);
  animation: sccFadeIn 180ms ease-out;
}

@keyframes sccFadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

.scc-pop-title {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #4A5872;
}

.scc-presets {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.scc-preset-pill {
  border: 0;
  border-radius: 12px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 500;
  background: #F5F7FA;
  color: #4A5872;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.scc-preset-pill:hover {
  background: #EEF2F6;
  color: #14213D;
}

.scc-preset-pill.selected {
  background: #EDF5FB;
  color: #236CA6;
  box-shadow: inset 0 0 0 1px #AED2EE;
}

.scc-custom-sec {
  margin-top: 16px;
  border-top: 1px solid rgba(221, 227, 234, 0.7);
  padding-top: 12px;
}

.scc-custom-fields {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.scc-dt-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 500;
  color: #4A5872;
}

.scc-dt-field input {
  height: 36px;
  border-radius: 12px;
  border: 1px solid #DDE3EA;
  background: #ffffff;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 500;
  color: #14213D;
  outline: none;
}

.scc-dt-field input:focus {
  border-color: #2A7EBD;
  box-shadow: 0 0 0 2px rgba(42, 126, 189, 0.2);
}

.scc-pop-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.scc-btn-cancel {
  border: 0;
  border-radius: 12px;
  background: transparent;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 500;
  color: #4A5872;
  cursor: pointer;
}

.scc-btn-cancel:hover {
  background: #EEF2F6;
  color: #14213D;
}

.scc-btn-apply {
  border: 0;
  border-radius: 12px;
  background: #236CA6;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 600;
  color: #ffffff;
  cursor: pointer;
}

.scc-btn-apply:hover {
  background: #283A88;
}

/* Group & Vehicle Selectors (Exact Fuel Monitoring Select) */
.scc-select-wrap {
  position: relative;
  width: 152px;
}

.scc-select {
  width: 100%;
  height: 40px;
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;
  background-image: none !important;
  border-radius: 12px;
  border: 1px solid #DDE3EA;
  background-color: #ffffff;
  padding-inline-start: 12px;
  padding-inline-end: 30px;
  font-size: 13px;
  font-weight: 500;
  color: #14213D;
  box-shadow: 0 1px 2px rgba(20, 33, 61, 0.05);
  cursor: pointer;
  outline: none;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.scc-select:hover {
  border-color: #8493A5;
  background-color: #F5F7FA;
}

.scc-select:focus {
  border-color: #2A7EBD;
  box-shadow: 0 0 0 2px rgba(42, 126, 189, 0.2);
}

.scc-sel-chev {
  position: absolute;
  inset-inline-end: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: #8493A5;
  pointer-events: none;
}

/* Active Vehicles Indicator (Exact Fuel Monitoring light-blue pill) */
.scc-active-pill {
  display: inline-flex;
  height: 40px;
  align-items: center;
  gap: 8px;
  border-radius: 12px;
  border: 1px solid rgba(42, 126, 189, 0.22);
  background: rgba(237, 245, 251, 0.78);
  padding: 0 12px;
}

.scc-ping-wrap {
  position: relative;
  display: inline-flex;
  width: 10px;
  height: 10px;
  flex-shrink: 0;
}

.scc-ping-ring {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: #7FC4A5;
  opacity: 0.75;
  animation: sccPing 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
}

.scc-ping-dot {
  position: relative;
  display: inline-flex;
  width: 10px;
  height: 10px;
  border-radius: 9999px;
  background: #1E6A4C;
}

@keyframes sccPing {
  75%, 100% { transform: scale(2); opacity: 0; }
}

.scc-active-lbl {
  font-size: 12px;
  font-weight: 500;
  color: #4A5872;
  white-space: nowrap;
}

.scc-active-val {
  font-size: 14px;
  font-weight: 700;
  color: #14213D;
  white-space: nowrap;
}

.scc-reset-btn {
  display: inline-flex;
  height: 36px;
  align-items: center;
  gap: 6px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 500;
  color: #4A5872;
  cursor: pointer;
}

.scc-reset-btn:hover {
  background: #EEF2F6;
  color: #14213D;
}

/* Export Report Blue Dropdown Button */
.scc-export-btn {
  display: inline-flex;
  height: 40px;
  align-items: center;
  gap: 7px;
  border: 0;
  border-radius: 12px;
  background: #236CA6;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 600;
  color: #ffffff;
  box-shadow: 0 1px 2px rgba(20, 33, 61, 0.12);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease;
}

.scc-export-btn:hover:not(:disabled) {
  background: #283A88;
}

.scc-export-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.scc-export-chev {
  opacity: 0.9;
  transition: transform 0.15s ease;
}

.scc-export-menu {
  position: absolute;
  inset-inline-end: 0;
  top: calc(100% + 8px);
  z-index: 900;
  min-width: 190px;
  border-radius: 12px;
  border: 1px solid #DDE3EA;
  background: #ffffff;
  padding: 6px;
  box-shadow: 0 2px 4px rgba(20, 33, 61, 0.05), 0 24px 48px -20px rgba(20, 33, 61, 0.28);
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: sccFadeIn 150ms ease-out;
}
:global([dir='rtl']) .scc-export-menu {
  inset-inline-end: auto;
  right: 0;
}

.scc-export-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  padding: 9px 10px;
  font-size: 13px;
  font-weight: 500;
  color: #14213D;
  cursor: pointer;
  text-align: start;
}

.scc-export-item:hover {
  background: #EDF5FB;
  color: #236CA6;
}

.scc-export-item small {
  margin-inline-start: auto;
  font-size: 11px;
  color: #8493A5;
}

@media (max-width: 640px) {
  .scc-select-wrap { width: 100%; }
  .scc-picker-btn { width: 100%; justify-content: space-between; }
}
</style>
