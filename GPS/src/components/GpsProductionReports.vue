<template>
  <div class="gr-report-body" :dir="isRtl ? 'rtl' : 'ltr'" data-testid="gps-production-reports">
    <!-- Standardized Summary Cards Controls -->
    <GpsSummaryCardsControls
      v-if="showControls"
      :start-date-time="startDateTime"
      :end-date-time="endDateTime"
      :active-preset="activePreset"
      :reporting-period="reportingPeriod"
      :anchor-end-ts="anchorEndTs"
      :selected-group="selectedGroup"
      :group-options="availableGroups"
      :selected-vehicle="selectedImei"
      :vehicle-options="controlVehicles"
      :active-vehicles-label="String(scopeVehicles.length)"
      :has-active-scope="selectedGroup !== 'all' || selectedImei !== 'all'"
      :export-loading="exportLoading"
      :exported-fmt="exportedFmt"
      :is-rtl="isRtl"
      @update:period="({ start, end, presetId }) => { startDateTime = start; endDateTime = end; activePreset = presetId || 'custom'; }"
      @update:reporting-period="(p) => { reportingPeriod = p; }"
      @update:selected-group="(g) => { selectedGroup = g; selectedImei = 'all'; }"
      @update:selected-vehicle="(v) => { selectedImei = v; }"
      @reset="() => { selectedGroup = 'all'; selectedImei = 'all'; startDateTime = `${defaultStart}T00:00`; endDateTime = `${today}T23:59`; activePreset = 'last-7d'; }"
      @export-csv="handleExport('csv')"
      @export-pdf="(mode) => handleExport(mode || 'full-pdf')"
    />

    <div
      v-if="exportFeedback"
      class="gr-info-banner"
      role="status"
      data-testid="export-feedback-banner"
      :style="exportFeedback.type === 'error' ? 'border-color:#fca5a5;background:#fef2f2;color:#991b1b;' : 'border-color:#86efac;background:#f0fdf4;color:#166534;'"
    >
      <span>{{ exportFeedback.message }}</span>
    </div>

    <!-- Live Backend Status / Unavailable Notice -->
    <div v-if="unavailableReason" class="gr-info-banner sample" role="status" data-testid="report-unavailable-banner">
      <GpsIcon name="bell" :size="16" class="gr-info-ico" />
      <div>
        <b>{{ isRtl ? 'بيانات الخادم المباشرة غير متوفرة لهذا التقرير' : 'Live Backend Data Unavailable' }}</b>
        <span>{{ unavailableReason }}</span>
      </div>
    </div>

    <template v-else>
      <!-- Explicit Backend / Zero-Record Status Banner -->
      <div v-if="trackLoading || statusNotice" class="gr-info-banner" :class="{ sample: !!partialApiNotice }">
        <GpsIcon :name="partialApiNotice ? 'bell' : 'clock'" :size="16" class="gr-info-ico" />
        <div style="flex:1;">
          <b>
            {{ trackLoading
              ? (isRtl ? 'جاري تحميل بيانات التتبع الفعلية...' : 'Loading live GPS track telemetry...')
              : partialApiNotice
                ? (isRtl ? 'تنبيه توفر بيانات الخادم' : 'Backend Data Availability Notice')
                : (isRtl ? 'حالة بيانات المركبات' : 'Vehicle Data Status') }}
          </b>
          <span v-if="!trackLoading && statusNotice">{{ statusNotice }}</span>
        </div>
        <button type="button" class="gr-btn sm primary" :disabled="trackLoading" @click="loadTrack(true)">
          {{ isRtl ? 'إعادة المحاولة' : 'Retry' }}
        </button>
      </div>

      <!-- KPI Ribbon -->
      <section v-if="kpis.length" class="gr-kpis" :class="{ 'cols-6': kpis.length === 6 }">
        <div v-for="k in kpis" :key="k.label" class="gr-kpi" :class="k.tone || ''">
          <div class="gr-kpi-top">
            <small>{{ k.label }}</small>
            <GpsIcon :name="k.icon || 'activity'" :size="15" class="gr-kpi-ico" />
          </div>
          <b>{{ k.val }}</b>
          <span>{{ k.sub }}</span>
        </div>
      </section>

      <!-- Monthly Mileage Calendar (Day 1-31 from real TrackSolid/Fuel data) -->
      <GpsMileageCalendar
        v-if="activeReport === 'mileage'"
        :calendar="mileageCalendarData"
        :available-months="availableCalendarMonths"
        :selected-month="mileageCalendarData.yearMonth"
        :dist-unit="distUnit"
        :is-rtl="isRtl"
        :is-live="true"
        @update:selected-month="selectCalendarMonth"
      />

      <!-- Charts + Trip Route Map -->
      <div v-if="charts.length || activeReport === 'trips'" class="gr-charts" :class="{ 'trips-split': activeReport === 'trips', one: charts.length === 1 && activeReport !== 'trips' }">
        <div v-for="c in charts" :key="c.key" class="gr-card">
          <div class="gr-card-head">
            <div>
              <h3>{{ c.title }}</h3>
              <small v-if="c.sub" class="gr-muted">{{ c.sub }}</small>
            </div>
            <div v-if="c.summaryBadges && c.summaryBadges.length" class="gr-chart-badges">
              <span v-for="b in c.summaryBadges" :key="b.label" class="gr-chart-badge" :style="{ borderColor: b.color }">
                <i class="gr-swatch" :style="{ background: b.color }"></i>
                <b>{{ b.label }}:</b> {{ b.text }}
              </span>
            </div>
          </div>

          <div v-if="c.unavailableMessage" class="gr-chart-empty" data-testid="chart-unavailable-state">
            <GpsIcon name="bell" :size="20" class="gr-muted" />
            <b>{{ isRtl ? 'البيانات غير متوفرة لهذا النطاق' : 'Chart Data Unavailable' }}</b>
            <span>{{ c.unavailableMessage }}</span>
          </div>
          <div v-else class="gr-chart"><canvas :ref="(el) => setCanvas(c.key, el)"></canvas></div>
        </div>

        <div v-if="activeReport === 'trips'" class="gr-card">
          <div class="gr-card-head">
            <h3>
              {{ selectedTrip ? `${selectedTrip.vehicleName} · Trip #${selectedTrip.index}` : 'Trip Route Map' }}
              <small v-if="selectedTrip"> · {{ (selectedTrip.distanceKm * distFactor).toFixed(1) }} {{ distUnit }}</small>
            </h3>
            <button v-if="selectedTrip" type="button" class="gr-btn sm secondary" @click="emit('open-playback', selectedTrip.imei || scopeVehicles[0]?.imei)">
              <GpsIcon name="play" :size="13" />
              <span>{{ isRtl ? 'تشغيل المسار' : 'Playback' }}</span>
            </button>
          </div>
          <div ref="tripMapEl" class="gr-map"></div>
        </div>
      </div>

      <!-- Data Table -->
      <div class="gr-card">
        <div class="gr-card-head">
          <h3>{{ tableTitle }} <small>({{ filteredRows.length }})</small></h3>
          <button type="button" class="gr-btn sm secondary" :disabled="trackLoading" @click="loadTrack(true)">
            <GpsIcon name="reset" :size="13" />
            <span>{{ isRtl ? 'تحديث البيانات' : 'Refresh Live Data' }}</span>
          </button>
        </div>

        <div class="gr-table-wrap">
          <table class="gr-table">
            <thead>
              <tr>
                <th v-for="c in columns" :key="c.key">{{ c.label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(r, idx) in pagedRows"
                :key="idx"
                :class="{ clickable: !!r._trip, sel: selectedTrip && r._trip && selectedTrip.uid === r._trip.uid }"
                @click="r._trip && selectTrip(r._trip)"
              >
                <td v-for="c in columns" :key="c.key">
                  <span v-if="c.tag" class="gr-tag" :class="String(r[c.key] || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-')">{{ r[c.key] }}</span>
                  <template v-else>{{ r[c.key] }}</template>
                </td>
              </tr>
              <tr v-if="!pagedRows.length">
                <td :colspan="Math.max(1, columns.length)" class="gr-empty">
                  {{ trackLoading ? 'Loading...' : emptyTableMessage }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="pageCount > 1" class="gr-pager">
          <button type="button" class="gr-btn sm secondary" :disabled="page <= 0" @click="page--">Prev</button>
          <span>Page {{ page + 1 }} / {{ pageCount }}</span>
          <button type="button" class="gr-btn sm secondary" :disabled="page >= pageCount - 1" @click="page++">Next</button>
        </div>
      </div>

      <!-- Distance Reconciliation Strip & Separate Micro-Movements Card (Trips & Routes) -->
      <div v-if="activeReport === 'trips' && combined.trips.length > 0" class="gr-card" data-testid="trips-reconciliation-card">
        <div class="gr-card-head">
          <div>
            <h3>{{ isRtl ? 'مطابقة المسافة والحركات القصيرة' : 'Distance Reconciliation & Short Maneuvers' }}</h3>
            <small class="gr-muted">
              {{ isRtl ? 'توزيع المسافة الإجمالية بين الرحلات المنتظمة والحركات القصيرة ومسافة الانتقال الحدودية' : 'Exact breakdown of authoritative total mileage across regular trips, micro-movements, and boundary transitions' }}
            </small>
          </div>
        </div>

        <div class="gr-reconcile-strip" data-testid="distance-reconciliation-strip" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:12px;font-size:12.5px;">
          <span><b>{{ isRtl ? 'الرحلات المنتظمة' : 'Regular Trips' }} ({{ combined.regularTrips.length }}):</b> {{ (combined.regularTripsDistanceKm * distFactor).toFixed(2) }} {{ distUnit }}</span>
          <span class="gr-muted">+</span>
          <span><b>{{ isRtl ? 'حركات قصيرة' : 'Micro-Movements' }} ({{ combined.microMovements.length }}):</b> {{ (combined.microMovementsDistanceKm * distFactor).toFixed(2) }} {{ distUnit }}</span>
          <span class="gr-muted">+</span>
          <span><b>{{ isRtl ? 'مسافة انتقال غير معيّنة' : 'Unassigned Transition Distance' }}:</b> {{ (combined.unassignedTransitionKm * distFactor).toFixed(2) }} {{ distUnit }}</span>
          <span class="gr-muted">=</span>
          <span style="color:#0f2942;font-weight:700;">{{ isRtl ? 'إجمالي المسافة المعتمد' : 'Authoritative Total Mileage' }}: {{ (combined.totalDistanceKm * distFactor).toFixed(2) }} {{ distUnit }}</span>
        </div>

        <div v-if="combined.microMovements.length" class="gr-table-wrap" data-testid="micro-movements-table">
          <h4 style="margin:0 0 8px;font-size:13px;color:#475569;">
            {{ isRtl ? 'الحركات القصيرة / المناورات الموضعية' : 'Micro-Movements / Short Maneuvers' }} ({{ combined.microMovements.length }})
          </h4>
          <table class="gr-table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Trip #</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Duration</th>
                <th>Distance</th>
                <th>Max Speed</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="m in combined.microMovements"
                :key="m.uid"
                class="clickable"
                :class="{ sel: selectedTrip && selectedTrip.uid === m.uid }"
                @click="selectTrip(m)"
              >
                <td>{{ m.vehicleName }}</td>
                <td>Trip #{{ m.index }}</td>
                <td>{{ m.startTime }}</td>
                <td>{{ m.endTime }}</td>
                <td>{{ formatDurationSec(m.durationSec) }}</td>
                <td>{{ (m.distanceKm * distFactor).toFixed(2) }} {{ distUnit }}</td>
                <td>{{ fmtSpd(m.maxSpeedKmh) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Chart from 'chart.js/auto';
import L from 'leaflet';
import GpsIcon from './GpsIcon.vue';
import GpsSummaryCardsControls from './GpsSummaryCardsControls.vue';
import GpsMileageCalendar from './GpsMileageCalendar.vue';
import { downloadStructuredReportPdf } from '../utils/gpsReportPdfExport.js';
import {
  analyzeTrackData,
  formatDurationCompact,
  formatUtcDateForTrackSolid,
  cairoLocalToUtcDate,
  cairoTodayDateStr,
  cairoDaysAgoDateStr,
  haversineKm,
} from '../utils/gpsReportAnalytics.js';

const formatDurationSec = (sec) => formatDurationCompact(Math.round(Number(sec || 0)), props.isRtl);
const formatHoursMinutes = (sec) => {
  const totalMin = Math.max(0, Math.round(Number(sec || 0) / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${m}m`;
};

const JUMBO_PROTRACK_IMEI = '865116081389155';
const JUMBO_TRACKSOLID_IMEI = '863379051098618';
const TRAILER_TRACKSOLID_IMEI = '863379051116451';

const VEHICLE_COLORS = {
  [JUMBO_PROTRACK_IMEI]: '#236CA6',
  [JUMBO_TRACKSOLID_IMEI]: '#236CA6',
  [TRAILER_TRACKSOLID_IMEI]: '#16A34A',
};
const FALLBACK_COLORS = ['#236CA6', '#16A34A', '#D97706', '#7C3AED'];

const props = defineProps({
  activeReport: { type: String, required: true },
  isRtl: { type: Boolean, default: false },
  vehicles: { type: Array, default: () => [] },
  settings: {
    type: Object,
    default: () => ({
      speedLimit: 90,
      minStopMin: 3,
      nightStartHour: 22,
      nightEndHour: 5,
      overloadKmLimit: 350,
      overloadHoursLimit: 10,
      distanceUnit: 'km',
      theme: 'light',
      csvIncludeBom: true,
      includeDateInFilename: true,
    }),
  },
  resolveApiUrl: { type: Function, required: true },
  isDemoMode: { type: Boolean, default: false },
});

const emit = defineEmits(['open-playback', 'locate-vehicle']);

const today = cairoTodayDateStr();
const defaultStart = cairoDaysAgoDateStr(6);
const startDateTime = ref(`${defaultStart}T00:00`);
const endDateTime = ref(`${today}T23:59`);
const activePreset = ref('last-7d');
const reportingPeriod = ref('daily');
const anchorEndTs = Date.now();
const selectedGroup = ref('all');
const selectedImei = ref('all');
const search = ref('');
const exportedFmt = ref(null);
const exportLoading = ref(false);
const exportFeedback = ref(null);
const page = ref(0);
const PAGE_SIZE = 20;

const trackLoading = ref(false);
const trackError = ref('');
const vehicleTrackState = ref({});
const trackCache = new Map();
const selectedTrip = ref(null);

const distFactor = computed(() => (props.settings?.distanceUnit === 'mi' ? 0.621371 : 1));
const distUnit = computed(() => (props.settings?.distanceUnit === 'mi' ? 'mi' : 'km'));
const speedUnit = computed(() => (props.settings?.distanceUnit === 'mi' ? 'mph' : 'km/h'));

const AUTHORIZED_LIVE_VEHICLES = [
  {
    imei: JUMBO_PROTRACK_IMEI,
    name: 'نبيل عبد العال (جامبو)',
    plate: '١٣٧٥ جامبو',
    driverName: 'نبيل عبد العال',
    accountName: 'Jumbo',
    group: 'Jumbo',
  },
  {
    imei: TRAILER_TRACKSOLID_IMEI,
    name: '3272 محمد عبدالغفار',
    plate: '3272',
    driverName: 'محمد عبدالغفار',
    accountName: 'Trailer',
    group: 'Trailer',
  },
];

const trackableVehicles = computed(() => {
  const filtered = (props.vehicles || []).filter((v) => {
    const imei = String(v?.imei || '').trim();
    if (!/^\d{10,20}$/.test(imei)) return false;
    if (!props.isDemoMode) {
      return imei === JUMBO_PROTRACK_IMEI || imei === JUMBO_TRACKSOLID_IMEI || imei === TRAILER_TRACKSOLID_IMEI;
    }
    return true;
  });
  if (props.isDemoMode) return filtered;
  const byImei = new Map(filtered.map((v) => [String(v.imei).trim(), v]));
  return AUTHORIZED_LIVE_VEHICLES.map((fallback) => ({
    ...fallback,
    ...(byImei.get(fallback.imei) || {}),
  }));
});

const availableGroups = computed(() => [...new Set(trackableVehicles.value.map((v) => v.accountName || v.group || 'Fleet').filter(Boolean))]);
const controlVehicles = computed(() =>
  trackableVehicles.value.map((v) => ({
    imei: v.imei,
    name: v.name,
    plate: v.plate || v.imei.slice(-4),
    driverName: v.driverName || '',
    group: v.accountName || v.group || 'Fleet',
  }))
);

const scopeVehicles = computed(() => {
  let list = trackableVehicles.value;
  if (selectedGroup.value && selectedGroup.value !== 'all') {
    list = list.filter((v) => (v.accountName || v.group || 'Fleet') === selectedGroup.value);
  }
  if (selectedImei.value && selectedImei.value !== 'all') {
    list = list.filter((v) => v.imei === selectedImei.value);
  }
  return list;
});

const dateRangeList = computed(() => {
  const sStr = String(startDateTime.value || '').slice(0, 10) || defaultStart;
  const eStr = String(endDateTime.value || '').slice(0, 10) || today;
  const out = [];
  const s = new Date(`${sStr}T12:00:00Z`);
  const e = new Date(`${eStr}T12:00:00Z`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return [today];
  for (let d = new Date(s); d <= e && out.length < 31; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
});

const NO_API_REPORTS = new Set(['alerts', 'geofences', 'mobile-usage']);
const showControls = computed(() => !NO_API_REPORTS.has(props.activeReport) && props.activeReport !== 'connectivity');

const unavailableReason = computed(() => {
  if (props.activeReport === 'alerts') {
    return props.isRtl
      ? 'لا توجد واجهة برمجة تطبيقات خلفية لسجل التنبيهات التاريخي في هذا الإصدار. لا يتم عرض بيانات وهمية في الإنتاج.'
      : 'No live backend API is configured for historical alert logs. Zero mock or sample data is displayed in production.';
  }
  if (props.activeReport === 'geofences') {
    return props.isRtl
      ? 'لا توجد واجهة برمجة تطبيقات خلفية لحفظ السياج الجغرافي أو سجل الدخول/الخروج على الخادم.'
      : 'No live backend API is configured for server-side geofence definitions or entry/exit history.';
  }
  if (props.activeReport === 'mobile-usage') {
    return props.isRtl
      ? 'لا توجد واجهة برمجة تطبيقات خلفية لاستهلاك بيانات شريحة SIM. لا يتم عرض بيانات وهمية في الإنتاج.'
      : 'No live SIM data-usage backend API is configured. Zero mock or sample data is displayed in production.';
  }
  return '';
});

async function fetchSingleVehicleTrack(imei, beginTime, endTime, forceRefresh) {
  const useFuelRoute = !props.isDemoMode && imei === JUMBO_PROTRACK_IMEI;
  const endpointBase = useFuelRoute ? '/api/fuel/gps/device-track' : '/api/tracksolid/device-track';
  const cacheKey = `${endpointBase}|${imei}|${beginTime}|${endTime}`;
  if (!forceRefresh && trackCache.has(cacheKey)) {
    return { status: 'ok', error: '', rawPoints: trackCache.get(cacheKey) };
  }
  try {
    const qs = new URLSearchParams({ imei, beginTime, endTime });
    const res = await fetch(props.resolveApiUrl(`${endpointBase}?${qs.toString()}`), {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { status: 'error', error: data?.error || `HTTP ${res.status}`, rawPoints: [] };
    }
    const pts = Array.isArray(data?.result) ? data.result : Array.isArray(data?.data) ? data.data : [];
    trackCache.set(cacheKey, pts);
    return { status: 'ok', error: '', rawPoints: pts };
  } catch (err) {
    return { status: 'error', error: String(err?.message || 'Track request failed'), rawPoints: [] };
  }
}

async function loadTrack(forceRefresh = false) {
  if (NO_API_REPORTS.has(props.activeReport) || props.activeReport === 'connectivity') return;
  const targets = scopeVehicles.value;
  if (!targets.length) return;

  trackError.value = '';
  const startDate = String(startDateTime.value || '').slice(0, 10) || defaultStart;
  const endDate = String(endDateTime.value || '').slice(0, 10) || today;
  const startUtc = cairoLocalToUtcDate(startDate, '00:00:00');
  const endUtc = cairoLocalToUtcDate(endDate, '23:59:59');
  if (!startUtc || !endUtc || endUtc.getTime() <= startUtc.getTime()) {
    trackError.value = props.isRtl ? 'نطاق التاريخ غير صالح.' : 'Invalid date range.';
    return;
  }
  const MAX_CHUNK_MS = 7 * 24 * 60 * 60 * 1000 - 1000;
  if (endUtc.getTime() - startUtc.getTime() > 32 * 24 * 60 * 60 * 1000) {
    trackError.value = props.isRtl
      ? 'الحد الأقصى للنطاق التاريخي هو 31 يومًا.'
      : 'Historical report range supports a maximum of 31 days.';
    return;
  }

  // Split ranges > 7 days into <= 7-day UTC chunks so TrackSolid & ProTrack return full history
  const chunks = [];
  for (let cur = startUtc.getTime(); cur <= endUtc.getTime(); cur += MAX_CHUNK_MS + 1000) {
    const chunkEnd = Math.min(endUtc.getTime(), cur + MAX_CHUNK_MS);
    chunks.push([
      formatUtcDateForTrackSolid(new Date(cur)),
      formatUtcDateForTrackSolid(new Date(chunkEnd)),
    ]);
  }

  trackLoading.value = true;
  try {
    const entries = await Promise.all(
      targets.map(async (v) => {
        const merged = [];
        let lastErr = '';
        let okCount = 0;
        let failedRanges = [];
        for (const [bTime, eTime] of chunks) {
          const res = await fetchSingleVehicleTrack(v.imei, bTime, eTime, forceRefresh);
          if (res.status === 'ok') {
            okCount += 1;
            merged.push(...res.rawPoints);
          } else {
            failedRanges.push(`${bTime.slice(0, 10)}..${eTime.slice(0, 10)}`);
            lastErr = res.error || 'Track request failed';
          }
        }
        if (okCount === 0) return [v.imei, { status: 'error', error: lastErr, rawPoints: [] }];
        if (failedRanges.length > 0) {
          return [v.imei, { status: 'error', error: `Incomplete data (${failedRanges.length}/${chunks.length} chunks failed: ${failedRanges.join(', ')}) — ${lastErr}`, rawPoints: merged }];
        }
        return [v.imei, { status: 'ok', error: '', rawPoints: merged }];
      })
    );
    const nextState = { ...vehicleTrackState.value };
    for (const [imei, st] of entries) {
      nextState[imei] = st;
    }
    vehicleTrackState.value = nextState;
  } finally {
    trackLoading.value = false;
  }
}

watch(() => props.activeReport, (rep) => {
  if (rep === 'monthly-report' && activePreset.value === 'last-7d') {
    selectCalendarMonth(today.slice(0, 7));
  }
});

watch([() => scopeVehicles.value.map((v) => v.imei).join(','), startDateTime, endDateTime, () => props.activeReport], () => {
  page.value = 0;
  selectedTrip.value = null;
  loadTrack(false);
}, { immediate: true });

const perVehicleAnalysis = computed(() => {
  const opts = {
    minStopMinutes: Number(props.settings?.minStopMin) || 3,
    speedLimitKmh: Number(props.settings?.speedLimit) || 90,
  };
  const out = {};
  for (const v of scopeVehicles.value) {
    const st = vehicleTrackState.value[v.imei];
    if (!st) {
      out[v.imei] = { status: 'loading', error: '', analysis: analyzeTrackData([], opts), vehicle: v };
    } else {
      out[v.imei] = { status: st.status, error: st.error, analysis: analyzeTrackData(st.rawPoints, opts), vehicle: v };
    }
  }
  return out;
});

const partialApiNotice = computed(() => {
  const failed = Object.values(perVehicleAnalysis.value).filter((x) => x.status === 'error');
  if (!failed.length) return '';
  return failed.map((x) => `${x.vehicle.name} (${x.vehicle.plate}): ${x.error}`).join(' · ');
});

const zeroDataNotice = computed(() => {
  const list = Object.values(perVehicleAnalysis.value);
  if (!list.length || list.some((x) => x.status === 'loading')) return '';
  const emptyOk = list.filter((x) => x.status === 'ok' && x.analysis.points.length === 0);
  if (!emptyOk.length) return '';
  return emptyOk.map((x) => `${x.vehicle.name} (${x.vehicle.plate}): 0 GPS records returned for selected period`).join(' · ');
});

const statusNotice = computed(() => {
  if (trackError.value) return trackError.value;
  return [partialApiNotice.value, zeroDataNotice.value].filter(Boolean).join(' | ');
});

const emptyTableMessage = computed(() => {
  if (trackError.value || partialApiNotice.value) {
    return `Backend data unavailable: ${trackError.value || partialApiNotice.value}`;
  }
  const c = combined.value;
  if (c.points.length > 0) {
    const itemWord = props.activeReport === 'trips' ? 'completed trips' : props.activeReport === 'stops' ? 'stop events' : 'matching events';
    return `GPS telemetry received (${c.points.length} points), but no ${itemWord} were detected in this period.`;
  }
  return zeroDataNotice.value || 'No real GPS records found for the selected vehicles and period.';
});

function formatReadableDate(isoOrDate) {
  const dStr = String(isoOrDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) return String(isoOrDate || '--');
  const [y, m, d] = dStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function makeVehicleMeta(v, metricLabel, unit, status, error = '') {
  return {
    name: v.name,
    plate: v.plate || v.imei.slice(-4),
    driverName: v.driverName || '',
    metricLabel,
    unit,
    status,
    error,
  };
}

const combined = computed(() => {
  const list = Object.values(perVehicleAnalysis.value);
  const okList = list.filter((x) => x.status === 'ok');
  const points = [];
  const trips = [];
  const stops = [];
  const overspeedEvents = [];
  const dailyRows = [];
  const nightStats = [];

  const nStart = Number(props.settings?.nightStartHour ?? 22);
  const nEnd = Number(props.settings?.nightEndHour ?? 5);
  const isNightHour = (h) => (nStart > nEnd ? (h >= nStart || h < nEnd) : (h >= nStart && h < nEnd));
  const kmLimit = Number(props.settings?.overloadKmLimit ?? 350);
  const hrLimit = Number(props.settings?.overloadHoursLimit ?? 10);

  let totalDistanceKm = 0;
  let totalDrivingSec = 0;
  let totalStoppedSec = 0;
  let maxSpeedKmh = 0;
  let avgSpeedWeightedSum = 0;
  let avgSpeedCount = 0;
  let nightDistanceKm = 0;
  let dayDistanceKm = 0;
  let nightPoints = 0;
  let overloadDays = 0;

  for (const item of okList) {
    const a = item.analysis;
    const v = item.vehicle;
    totalDistanceKm += a.summary.totalDistanceKm;
    totalDrivingSec += a.summary.totalDrivingSec;
    totalStoppedSec += a.summary.totalStoppedSec;
    if (a.summary.maxSpeedKmh > maxSpeedKmh) maxSpeedKmh = a.summary.maxSpeedKmh;
    if (a.summary.avgMovingSpeedKmh > 0) {
      avgSpeedWeightedSum += a.summary.avgMovingSpeedKmh;
      avgSpeedCount += 1;
    }

    for (const p of a.points) points.push({ ...p, imei: v.imei, vehicleName: v.name, plate: v.plate, driverName: v.driverName });
    for (const tr of a.trips) trips.push({ ...tr, uid: `${v.imei}-${tr.index}`, imei: v.imei, vehicleName: v.name, plate: v.plate, driverName: v.driverName });
    for (const st of a.stops) stops.push({ ...st, imei: v.imei, vehicleName: v.name });
    for (const ov of a.overspeedEvents) overspeedEvents.push({ ...ov, imei: v.imei, vehicleName: v.name });

    const dayNightMap = new Map();
    for (let i = 0; i < a.points.length; i++) {
      const p = a.points[i];
      const hour = Number(String(p.cairoTime || p.gpsTime || '').slice(11, 13));
      const dateStr = String(p.cairoTime || p.gpsTime || '').slice(0, 10);
      const isNight = Number.isFinite(hour) && isNightHour(hour);
      if (isNight) nightPoints += 1;
      if (i > 0 && dateStr) {
        const prev = a.points[i - 1];
        const dtSec = Math.max(0, (p.ts - prev.ts) / 1000);
        const segKm = haversineKm(prev.lat, prev.lng, p.lat, p.lng);
        const impliedKmh = dtSec > 0 ? segKm / (dtSec / 3600) : 0;
        const isEndpointMoving = p.speed >= 2 || prev.speed >= 2;
        const isMovingSeg = dtSec > 180
          ? (dtSec <= 1800 && isEndpointMoving && impliedKmh >= 2)
          : isEndpointMoving;
        if (isMovingSeg) {
          const rec = dayNightMap.get(dateStr) || { dayKm: 0, nightKm: 0 };
          if (isNight) { rec.nightKm += segKm; nightDistanceKm += segKm; }
          else { rec.dayKm += segKm; dayDistanceKm += segKm; }
          dayNightMap.set(dateStr, rec);
        }
      }
    }

    for (const d of a.dailyMileage) {
      const dn = dayNightMap.get(d.date) || { dayKm: 0, nightKm: 0 };
      const hrs = d.drivingSec / 3600;
      const isOverload = d.distanceKm > kmLimit || hrs > hrLimit;
      if (isOverload) overloadDays += 1;
      dailyRows.push({
        ...d,
        imei: v.imei,
        vehicleName: v.name,
        dayKm: Number(dn.dayKm.toFixed(2)),
        nightKm: Number(dn.nightKm.toFixed(2)),
        isOverload,
      });
      nightStats.push({
        date: d.date,
        vehicleName: v.name,
        dayKm: Number(dn.dayKm.toFixed(2)),
        nightKm: Number(dn.nightKm.toFixed(2)),
        totalKm: d.distanceKm,
        drivingSec: d.drivingSec,
        status: isOverload ? 'Overload' : 'Normal',
      });
    }
  }

  trips.sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));
  stops.sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));
  overspeedEvents.sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));
  dailyRows.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.vehicleName || '').localeCompare(String(b.vehicleName || '')));
  nightStats.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.vehicleName || '').localeCompare(String(b.vehicleName || '')));

  const isMicroMovement = (tr) => Number(tr?.durationSec || 0) <= 30 && Number(tr?.distanceKm || 0) < 0.10;
  const regularTrips = trips.filter((tr) => !isMicroMovement(tr));
  const microMovements = trips.filter((tr) => isMicroMovement(tr));
  const regularTripsDistanceKm = Number(regularTrips.reduce((s, tr) => s + Number(tr.distanceKm || 0), 0).toFixed(2));
  const microMovementsDistanceKm = Number(microMovements.reduce((s, tr) => s + Number(tr.distanceKm || 0), 0).toFixed(2));
  const assignedTripsDistanceKm = Number((regularTripsDistanceKm + microMovementsDistanceKm).toFixed(2));
  const totalDistanceRounded = Number(totalDistanceKm.toFixed(2));
  const unassignedTransitionKm = Math.max(0, Number((totalDistanceRounded - assignedTripsDistanceKm).toFixed(2)));

  return {
    okCount: okList.length,
    points,
    trips,
    regularTrips,
    microMovements,
    regularTripsDistanceKm,
    microMovementsDistanceKm,
    assignedTripsDistanceKm,
    unassignedTransitionKm,
    stops,
    overspeedEvents,
    dailyRows,
    nightStats,
    totalDistanceKm: totalDistanceRounded,
    totalDrivingSec,
    totalStoppedSec,
    maxSpeedKmh,
    avgMovingSpeedKmh: avgSpeedCount ? Number((avgSpeedWeightedSum / avgSpeedCount).toFixed(1)) : 0,
    nightDistanceKm: Number(nightDistanceKm.toFixed(2)),
    dayDistanceKm: Number(dayDistanceKm.toFixed(2)),
    nightPoints,
    overloadDays,
  };
});

const fmtDist = (km) => `${(Number(km || 0) * distFactor.value).toFixed(1)} ${distUnit.value}`;
const fmtSpd = (kmh) => `${Math.round(Number(kmh || 0) * distFactor.value)} ${speedUnit.value}`;
const vehicleColor = (imei, idx = 0) => VEHICLE_COLORS[imei] || FALLBACK_COLORS[idx % FALLBACK_COLORS.length];

const mileageCalendarData = computed(() => {
  const refDate = String(endDateTime.value || today).slice(0, 10);
  const [yr, mo] = refDate.split('-').map(Number);
  const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
  const yearMonth = `${yr}-${String(mo).padStart(2, '0')}`;
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  let maxCellKm = 0;
  const dailyFleetTotals = new Array(daysInMonth).fill(0);

  const rows = scopeVehicles.value.map((v) => {
    const item = perVehicleAnalysis.value[v.imei];
    const map = new Map(((item?.analysis?.dailyMileage) || []).map((d) => [d.date, d]));
    const cells = days.map((d, idx) => {
      const iso = `${yearMonth}-${String(d).padStart(2, '0')}`;
      const rec = map.get(iso);
      const val = rec ? +(rec.distanceKm * distFactor.value).toFixed(1) : 0;
      if (val > maxCellKm) maxCellKm = val;
      dailyFleetTotals[idx] = +(dailyFleetTotals[idx] + val).toFixed(1);
      return val;
    });
    return {
      imei: v.imei,
      vehicle: v.name,
      plate: v.plate || v.imei.slice(-4),
      cells,
      activeDays: cells.filter((x) => x > 0).length,
      total: +cells.reduce((s, x) => s + x, 0).toFixed(1),
      startOdo: '--',
      endOdo: '--',
    };
  });

  return { yearMonth, days, maxCellKm: maxCellKm || 1, grandTotal: +dailyFleetTotals.reduce((s, x) => s + x, 0).toFixed(1), dailyFleetTotals, rows };
});

const availableCalendarMonths = computed(() => {
  const [curYr, curMo] = today.split('-').map(Number);
  const out = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(Date.UTC(curYr, curMo - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  const activeYm = mileageCalendarData.value?.yearMonth;
  if (activeYm && !out.includes(activeYm)) out.push(activeYm);
  return out;
});

function selectCalendarMonth(ym) {
  if (!/^\d{4}-\d{2}$/.test(String(ym || '').trim())) return;
  const [yr, mo] = ym.split('-').map(Number);
  const lastDay = new Date(yr, mo, 0).getDate();
  const curYm = today.slice(0, 7);
  startDateTime.value = `${ym}-01T00:00:00`;
  endDateTime.value = ym === curYm
    ? `${today}T23:59:59`
    : `${ym}-${String(lastDay).padStart(2, '0')}T23:59:59`;
  activePreset.value = 'month';
}

const kpis = computed(() => {
  const c = combined.value;
  if (props.activeReport === 'connectivity') {
    const list = trackableVehicles.value;
    const online = list.filter((v) => v.online).length;
    return [
      { label: 'Tracked Vehicles', val: String(list.length), sub: 'Strict live allowlist', icon: 'truck', tone: 'blue' },
      { label: 'Currently Online', val: String(online), sub: 'Live GPS feed active', icon: 'wifi', tone: 'green' },
      { label: 'Currently Offline', val: String(list.length - online), sub: 'No active GPS ping', icon: 'bell', tone: list.length - online > 0 ? 'red' : 'green' },
      { label: 'Fleet Uptime', val: list.length ? `${Math.round((online / list.length) * 100)}%` : '0%', sub: 'Current snapshot', icon: 'activity', tone: 'blue' },
    ];
  }
  if (props.activeReport === 'driving') {
    return [
      { label: 'Max Speed', val: fmtSpd(c.maxSpeedKmh), sub: 'Peak recorded GPS speed', icon: 'gauge', tone: c.maxSpeedKmh > (props.settings?.speedLimit || 90) ? 'red' : 'blue' },
      { label: 'Avg Moving Speed', val: fmtSpd(c.avgMovingSpeedKmh), sub: 'While in motion', icon: 'activity', tone: 'blue' },
      { label: 'Overspeed Events', val: String(c.overspeedEvents.length), sub: `Limit: ${fmtSpd(props.settings?.speedLimit || 90)}`, icon: 'bell', tone: c.overspeedEvents.length ? 'red' : 'green' },
      { label: 'Total Distance', val: fmtDist(c.totalDistanceKm), sub: 'Across selected vehicles', icon: 'mileage', tone: 'green' },
    ];
  }
  if (props.activeReport === 'stops') {
    return [
      { label: 'Total Stops', val: String(c.stops.length), sub: `Min ${props.settings?.minStopMin || 3} min`, icon: 'parking', tone: 'amber' },
      { label: 'Stopped Time', val: formatDurationSec(c.totalStoppedSec), sub: 'Stationary duration', icon: 'clock', tone: 'amber' },
      { label: 'Moving Time', val: formatDurationSec(c.totalDrivingSec), sub: 'Active driving', icon: 'route', tone: 'green' },
      { label: 'GPS Points', val: String(c.points.length), sub: 'Raw telemetry points', icon: 'activity', tone: 'blue' },
    ];
  }
  if (props.activeReport === 'engine') {
    const totalSec = c.totalDrivingSec + c.totalStoppedSec;
    const ratio = totalSec > 0 ? Math.round((c.totalDrivingSec / totalSec) * 100) : 0;
    return [
      { label: 'Driving Hours', val: formatDurationSec(c.totalDrivingSec), sub: 'Active movement time', icon: 'power', tone: 'green' },
      { label: 'Stopped / Idle Time', val: formatDurationSec(c.totalStoppedSec), sub: `${c.stops.length} stationary intervals`, icon: 'parking', tone: 'amber' },
      { label: 'Active Work Ratio', val: `${ratio}%`, sub: 'Driving vs total span', icon: 'activity', tone: 'blue' },
      { label: 'Tracked Days', val: String(new Set(c.dailyRows.map((d) => d.date)).size), sub: 'Days with telemetry', icon: 'clock', tone: 'blue' },
    ];
  }
  if (props.activeReport === 'utilization') {
    const activeVehicleDays = c.dailyRows.filter((d) => d.distanceKm > 0).length;
    const possibleDays = scopeVehicles.value.length * dateRangeList.value.length;
    return [
      { label: 'Active Vehicle-Days', val: `${activeVehicleDays} / ${possibleDays}`, sub: `${dateRangeList.value.length}-day window`, icon: 'truck', tone: 'blue' },
      { label: 'Night Distance', val: fmtDist(c.nightDistanceKm), sub: `${props.settings?.nightStartHour ?? 22}:00–${props.settings?.nightEndHour ?? 5}:00 window`, icon: 'moon', tone: c.nightDistanceKm > 0 ? 'amber' : 'green' },
      { label: 'Daytime Distance', val: fmtDist(c.dayDistanceKm), sub: 'Normal operating hours', icon: 'route', tone: 'green' },
      { label: 'Overload Days', val: String(c.overloadDays), sub: `>${props.settings?.overloadKmLimit ?? 350} km or >${props.settings?.overloadHoursLimit ?? 10}h`, icon: 'bell', tone: c.overloadDays > 0 ? 'red' : 'green' },
    ];
  }
  return [
    { label: 'Total Distance', val: fmtDist(c.totalDistanceKm), sub: `${scopeVehicles.value.length} vehicle(s) in scope`, icon: 'mileage', tone: 'blue' },
    { label: 'Trips', val: String(c.regularTrips.length), sub: c.microMovements.length ? `+${c.microMovements.length} micro-movements (${c.trips.length} total)` : 'Detected movement trips', icon: 'route', tone: 'green' },
    { label: 'Driving Time', val: formatDurationSec(c.totalDrivingSec), sub: 'In motion', icon: 'clock', tone: 'green' },
    { label: 'Stopped Time', val: formatDurationSec(c.totalStoppedSec), sub: `${c.stops.length} stops`, icon: 'parking', tone: 'amber' },
    { label: 'Max Speed', val: fmtSpd(c.maxSpeedKmh), sub: `Avg ${fmtSpd(c.avgMovingSpeedKmh)}`, icon: 'gauge', tone: 'blue' },
    { label: 'GPS Points', val: String(c.points.length), sub: 'Real telemetry records', icon: 'activity' },
  ];
});

function buildDailyComparisonChart() {
  const dates = dateRangeList.value;
  const datasets = [];
  const summaryBadges = [];
  let anyOk = false;

  scopeVehicles.value.forEach((v, idx) => {
    const color = vehicleColor(v.imei, idx);
    const st = perVehicleAnalysis.value[v.imei];
    const isOk = st && st.status === 'ok';
    if (isOk) anyOk = true;
    const dayMap = new Map(((st?.analysis?.dailyMileage) || []).map((d) => [d.date, d]));
    const data = dates.map((dt) => {
      if (!isOk) return null;
      const rec = dayMap.get(dt);
      if (!rec || (rec.points || 0) === 0) return null;
      return +(rec.distanceKm * distFactor.value).toFixed(2);
    });
    const perBarMeta = dates.map((dt) => {
      const rec = dayMap.get(dt);
      const hasPts = isOk && rec && (rec.points || 0) > 0;
      return {
        name: v.name,
        plate: v.plate || v.imei.slice(-4),
        driverName: v.driverName || '',
        date: dt,
        metricLabel: 'Daily Distance',
        unit: distUnit.value,
        status: !isOk ? 'error' : !hasPts ? 'empty' : 'ok',
        error: !isOk ? (st?.error || 'API failed') : !hasPts ? 'No GPS records for this date' : '',
      };
    });
    const total = isOk ? +(data.reduce((s, x) => s + (x || 0), 0)).toFixed(1) : null;
    const validDays = isOk ? data.filter((x) => x !== null).length : 0;
    const avg = isOk && validDays ? +(total / validDays).toFixed(1) : null;
    summaryBadges.push({
      label: v.name,
      color,
      text: isOk ? `${total} ${distUnit.value} (${validDays}/${dates.length} days, avg ${avg ?? 0}/day)` : 'Unavailable',
    });
    datasets.push({
      label: `${v.name} (${v.plate})`,
      data,
      backgroundColor: color,
      borderRadius: 6,
      maxBarThickness: 36,
      _perBarMeta: perBarMeta,
    });
  });

  if (!trackLoading.value && !anyOk) {
    return {
      key: 'daily-dist',
      type: 'bar',
      title: `Daily Distance Comparison (${distUnit.value})`,
      sub: `${dates[0]} to ${dates[dates.length - 1]}`,
      summaryBadges,
      unavailableMessage: statusNotice.value || 'The GPS backend did not return daily track data for the selected period.',
      labels: dates,
      datasets: [],
    };
  }

  return {
    key: 'daily-dist',
    type: 'bar',
    title: `Daily Distance Comparison (${distUnit.value})`,
    sub: scopeVehicles.value.length > 1
      ? 'Side-by-side daily distance comparison across selected vehicles'
      : `Daily distance for ${scopeVehicles.value[0]?.name || 'selected vehicle'}`,
    summaryBadges,
    labels: dates,
    datasets,
  };
}

const charts = computed(() => {
  const c = combined.value;
  if (props.activeReport === 'connectivity') return [];

  if (props.activeReport === 'driving') {
    const datasets = [];
    const timeSet = new Set();
    const perVehPts = {};
    scopeVehicles.value.forEach((v) => {
      const st = perVehicleAnalysis.value[v.imei];
      const allPts = st?.analysis?.points || [];
      const stride = Math.max(1, Math.ceil(allPts.length / 120));
      const pts = allPts.filter((_, idx) => idx % stride === 0 || idx === allPts.length - 1).slice(0, 120);
      perVehPts[v.imei] = new Map();
      for (const p of pts) {
        const lbl = String(p.cairoTime || p.gpsTime || '').slice(5, 16);
        if (!lbl) continue;
        timeSet.add(lbl);
        perVehPts[v.imei].set(lbl, { speed: Math.round((p.speed || 0) * distFactor.value), date: String(p.cairoTime || p.gpsTime || '').slice(0, 10) });
      }
    });
    const labels = Array.from(timeSet).sort();
    scopeVehicles.value.forEach((v, idx) => {
      const st = perVehicleAnalysis.value[v.imei];
      const color = vehicleColor(v.imei, idx);
      const map = perVehPts[v.imei] || new Map();
      datasets.push({
        label: `${v.name} (${v.plate})`,
        data: labels.map((l) => (map.has(l) ? map.get(l).speed : null)),
        borderColor: color,
        backgroundColor: color,
        spanGaps: true,
        tension: 0.25,
        _meta: makeVehicleMeta(v, 'GPS Speed', speedUnit.value, st?.status || 'loading', st?.error || ''),
        _dates: labels.map((l) => (map.has(l) ? map.get(l).date : today)),
      });
    });
    return [{
      key: 'speed-line',
      type: 'line',
      title: `Speed Profile (${speedUnit.value})`,
      sub: scopeVehicles.value.length > 1 ? 'Separate speed series per vehicle' : `Speed timeline for ${scopeVehicles.value[0]?.name || ''}`,
      unavailableMessage: !trackLoading.value && !labels.length ? (statusNotice.value || 'No speed telemetry records available for the selected range.') : '',
      labels,
      datasets,
    }];
  }

  if (props.activeReport === 'trips') {
    const tList = c.regularTrips;
    const tripUnavailable = !trackLoading.value && !tList.length
      ? (trackError.value || partialApiNotice.value
          ? `Backend data unavailable: ${trackError.value || partialApiNotice.value}`
          : c.points.length > 0
            ? `GPS telemetry received (${c.points.length} points), but no completed trips were detected in this period.`
            : (zeroDataNotice.value || 'No real GPS records found for the selected vehicles and period.'))
      : '';
    return [{
      key: 'trip-bars',
      type: 'bar',
      title: `Trip Distance (${distUnit.value})`,
      sub: 'Click a bar or row to inspect route',
      unavailableMessage: tripUnavailable,
      labels: tList.map((t) => `${t.vehicleName.split(' ')[0]} #${t.index}`),
      tripRefs: tList,
      datasets: [{
        label: `Trip Distance (${distUnit.value})`,
        data: tList.map((t) => +(t.distanceKm * distFactor.value).toFixed(2)),
        backgroundColor: tList.map((t) => vehicleColor(t.imei)),
        borderRadius: 6,
        _perBarMeta: tList.map((t) => ({
          name: t.vehicleName,
          plate: t.plate || t.imei.slice(-4),
          driverName: t.driverName || '',
          date: String(t.startTime || '').slice(0, 10),
          metricLabel: `Trip #${t.index} Distance`,
          unit: distUnit.value,
        })),
      }],
    }];
  }

  if (props.activeReport === 'engine') {
    const dates = dateRangeList.value;
    const dateSet = new Set(dates);
    const rangeLabel = dates.length === 1 ? formatReadableDate(dates[0]) : `${formatReadableDate(dates[0])} – ${formatReadableDate(dates[dates.length - 1])}`;

    const vehLabels = [];
    const drivingData = [];
    const stopData = [];
    const drivingMeta = [];
    const stopMeta = [];
    const summaryBadges = [];
    let anyValid = false;

    scopeVehicles.value.forEach((v) => {
      const st = perVehicleAnalysis.value[v.imei];
      const isOk = st && st.status === 'ok';
      const hasPoints = isOk && (st.analysis?.points?.length || 0) > 0;
      if (hasPoints) anyValid = true;

      // Sum only durations split within the selected Africa/Cairo 00:00–24:00 calendar days
      const inRangeRows = (st?.analysis?.dailyMileage || []).filter((d) => dateSet.has(d.date));
      const driveSec = inRangeRows.reduce((s, d) => s + (d.drivingSec || 0), 0);
      const stopSec = inRangeRows.reduce((s, d) => s + (d.stoppedSec || 0), 0);

      vehLabels.push(`${v.name} (${v.plate})`);
      drivingData.push(hasPoints ? +(driveSec / 3600).toFixed(2) : null);
      stopData.push(hasPoints ? +(stopSec / 3600).toFixed(2) : null);

      const statusFlag = !isOk ? 'error' : !hasPoints ? 'empty' : 'ok';
      const errMsg = !isOk ? (st?.error || 'API failed') : !hasPoints ? 'No GPS records in selected period' : '';

      drivingMeta.push({
        name: v.name,
        plate: v.plate || v.imei.slice(-4),
        driverName: v.driverName || '',
        dateLabel: rangeLabel,
        metricLabel: 'Driving Hours',
        unit: 'hrs',
        durationSec: driveSec,
        status: statusFlag,
        error: errMsg,
      });
      stopMeta.push({
        name: v.name,
        plate: v.plate || v.imei.slice(-4),
        driverName: v.driverName || '',
        dateLabel: rangeLabel,
        metricLabel: 'Stop Hours',
        unit: 'hrs',
        durationSec: stopSec,
        status: statusFlag,
        error: errMsg,
      });

      summaryBadges.push({
        label: v.name,
        color: '#16A34A',
        text: hasPoints ? `${formatHoursMinutes(driveSec)} driving · ${formatHoursMinutes(stopSec)} stop` : (isOk ? 'No GPS records' : 'Unavailable'),
      });
    });

    return [{
      key: 'working-hours',
      type: 'bar',
      title: 'Stops & Driving Hours',
      sub: `Two adjacent bars per vehicle (${rangeLabel}, Africa/Cairo 00:00–24:00)`,
      summaryBadges,
      yTitle: 'Hours',
      unavailableMessage: !trackLoading.value && !anyValid ? (statusNotice.value || 'No valid GPS records available to calculate driving and stop hours.') : '',
      labels: vehLabels,
      datasets: [
        {
          label: 'Driving Hours',
          data: drivingData,
          backgroundColor: '#16A34A',
          borderRadius: 6,
          categoryPercentage: 0.42,
          barPercentage: 0.94,
          maxBarThickness: 54,
          _perBarMeta: drivingMeta,
        },
        {
          label: 'Stop Hours',
          data: stopData,
          backgroundColor: '#F59E0B',
          borderRadius: 6,
          categoryPercentage: 0.42,
          barPercentage: 0.94,
          maxBarThickness: 54,
          _perBarMeta: stopMeta,
        },
      ],
    }];
  }

  if (props.activeReport === 'utilization') {
    const dates = dateRangeList.value;
    const datasets = [];
    let anyOk = false;
    scopeVehicles.value.forEach((v, idx) => {
      const st = perVehicleAnalysis.value[v.imei];
      const isOk = st && st.status === 'ok';
      if (isOk) anyOk = true;
      const byDate = new Map(
        c.dailyRows.filter((r) => r.imei === v.imei).map((r) => [r.date, r])
      );
      const baseColor = vehicleColor(v.imei, idx);
      datasets.push({
        label: `${v.name} · Daytime (${distUnit.value})`,
        data: dates.map((d) => (!isOk ? null : +((byDate.get(d)?.dayKm || 0) * distFactor.value).toFixed(2))),
        backgroundColor: baseColor,
        borderRadius: 6,
        _meta: makeVehicleMeta(v, 'Daytime Distance', distUnit.value, st?.status || 'loading', st?.error || ''),
      });
      datasets.push({
        label: `${v.name} · Night (${distUnit.value})`,
        data: dates.map((d) => (!isOk ? null : +((byDate.get(d)?.nightKm || 0) * distFactor.value).toFixed(2))),
        backgroundColor: idx === 0 ? '#7C3AED' : '#A855F7',
        borderRadius: 6,
        _meta: makeVehicleMeta(v, 'Night Distance', distUnit.value, st?.status || 'loading', st?.error || ''),
      });
    });
    return [{
      key: 'day-night-dist',
      type: 'bar',
      title: `Daytime vs. Nighttime Distance (${distUnit.value})`,
      sub: `Night window: ${props.settings?.nightStartHour ?? 22}:00–${props.settings?.nightEndHour ?? 5}:00 (Cairo)`,
      unavailableMessage: !trackLoading.value && !anyOk ? (statusNotice.value || 'Utilization telemetry is unavailable.') : '',
      labels: dates,
      datasets,
    }];
  }

  return [buildDailyComparisonChart()];
});

const tableSpec = computed(() => {
  const c = combined.value;
  if (props.activeReport === 'connectivity') {
    return {
      title: 'Live Fleet Connectivity Status',
      columns: [
        { key: 'name', label: 'Vehicle' },
        { key: 'imei', label: 'IMEI' },
        { key: 'status', label: 'Status', tag: true },
        { key: 'speed', label: 'Speed' },
        { key: 'lastUpdate', label: 'Last GPS Update' },
      ],
      rows: trackableVehicles.value.map((v) => ({
        name: v.name,
        imei: v.imei,
        status: v.online ? 'Online' : 'Offline',
        speed: fmtSpd(v.speed || 0),
        lastUpdate: v.gpsTime || '--',
      })),
    };
  }
  if (props.activeReport === 'trips') {
    return {
      title: 'Trips & Route History',
      columns: [
        { key: 'vehicle', label: 'Vehicle' },
        { key: 'trip', label: 'Trip' },
        { key: 'start', label: 'Start Time' },
        { key: 'end', label: 'End Time' },
        { key: 'duration', label: 'Duration' },
        { key: 'distance', label: 'Distance' },
        { key: 'maxSpeed', label: 'Max Speed' },
      ],
      rows: c.regularTrips.map((tr) => ({
        _trip: tr,
        vehicle: tr.vehicleName,
        trip: `Trip #${tr.index}`,
        start: tr.startTime,
        end: tr.endTime,
        duration: formatDurationSec(tr.durationSec),
        distance: fmtDist(tr.distanceKm),
        maxSpeed: fmtSpd(tr.maxSpeedKmh),
      })),
    };
  }
  if (props.activeReport === 'stops') {
    return {
      title: 'Parking & Stop Events',
      columns: [
        { key: 'vehicle', label: 'Vehicle' },
        { key: 'start', label: 'Stop Start' },
        { key: 'end', label: 'Stop End' },
        { key: 'duration', label: 'Duration' },
        { key: 'coords', label: 'Coordinates' },
      ],
      rows: c.stops.map((st) => ({
        vehicle: st.vehicleName,
        start: st.startTime,
        end: st.endTime,
        duration: formatDurationSec(st.durationSec),
        coords: `${Number(st.lat).toFixed(5)}, ${Number(st.lng).toFixed(5)}`,
      })),
    };
  }
  if (props.activeReport === 'driving') {
    return {
      title: 'Overspeed Events',
      columns: [
        { key: 'vehicle', label: 'Vehicle' },
        { key: 'time', label: 'Time' },
        { key: 'speed', label: 'Recorded Speed', tag: true },
        { key: 'limit', label: 'Limit' },
        { key: 'coords', label: 'Coordinates' },
      ],
      rows: c.overspeedEvents.map((ev) => ({
        vehicle: ev.vehicleName,
        time: ev.startTime,
        speed: fmtSpd(ev.peakSpeedKmh),
        limit: fmtSpd(ev.limitKmh || props.settings?.speedLimit || 90),
        coords: `${Number(ev.lat).toFixed(5)}, ${Number(ev.lng).toFixed(5)}`,
      })),
    };
  }
  if (props.activeReport === 'engine') {
    return {
      title: 'Daily Working Hours Breakdown',
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'vehicle', label: 'Vehicle' },
        { key: 'driving', label: 'Driving Time' },
        { key: 'stopped', label: 'Stopped Time' },
        { key: 'ratio', label: 'Work Ratio' },
      ],
      rows: c.dailyRows.map((d) => {
        const tot = d.drivingSec + d.stoppedSec;
        return {
          date: d.date,
          vehicle: d.vehicleName,
          driving: formatDurationSec(d.drivingSec),
          stopped: formatDurationSec(d.stoppedSec),
          ratio: tot > 0 ? `${Math.round((d.drivingSec / tot) * 100)}%` : '0%',
        };
      }),
    };
  }
  if (props.activeReport === 'utilization') {
    return {
      title: 'Utilization, Night Driving & Overload Log',
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'vehicle', label: 'Vehicle' },
        { key: 'dayKm', label: 'Daytime Distance' },
        { key: 'nightKm', label: 'Night Distance' },
        { key: 'totalKm', label: 'Total Distance' },
        { key: 'status', label: 'Status', tag: true },
      ],
      rows: c.nightStats.map((n) => ({
        date: n.date,
        vehicle: n.vehicleName,
        dayKm: fmtDist(n.dayKm),
        nightKm: fmtDist(n.nightKm),
        totalKm: fmtDist(n.totalKm),
        status: n.status,
      })),
    };
  }
  return {
    title: 'Daily Vehicle Comparison Summary',
    columns: [
      { key: 'date', label: 'Date' },
      { key: 'vehicle', label: 'Vehicle' },
      { key: 'distance', label: 'Distance' },
      { key: 'driving', label: 'Driving Time' },
      { key: 'stopped', label: 'Stopped Time' },
      { key: 'maxSpeed', label: 'Max Speed' },
      { key: 'points', label: 'GPS Points' },
    ],
    rows: c.dailyRows.map((d) => ({
      date: d.date,
      vehicle: d.vehicleName,
      distance: fmtDist(d.distanceKm),
      driving: formatDurationSec(d.drivingSec),
      stopped: formatDurationSec(d.stoppedSec),
      maxSpeed: fmtSpd(d.maxSpeedKmh),
      points: d.points,
    })),
  };
});

const tableTitle = computed(() => tableSpec.value.title);
const columns = computed(() => tableSpec.value.columns);
const filteredRows = computed(() => {
  const q = search.value.trim().toLowerCase();
  const rows = tableSpec.value.rows;
  if (!q) return rows;
  return rows.filter((r) => columns.value.some((c) => String(r[c.key] ?? '').toLowerCase().includes(q)));
});
const pageCount = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / PAGE_SIZE)));
const pagedRows = computed(() => filteredRows.value.slice(page.value * PAGE_SIZE, (page.value + 1) * PAGE_SIZE));

function buildAllExportSections(mode) {
  const c = combined.value;
  const includeCharts = mode !== 'tables-pdf';
  const includeTables = mode !== 'charts-pdf';

  const makeKpis = (reportId) => {
    if (reportId === 'connectivity') {
      const list = trackableVehicles.value;
      const online = list.filter((v) => v.online).length;
      return [
        { label: 'Tracked Vehicles', val: String(list.length), sub: 'Strict live allowlist' },
        { label: 'Currently Online', val: String(online), sub: 'Live GPS feed active' },
        { label: 'Currently Offline', val: String(list.length - online), sub: 'No active GPS ping' },
        { label: 'Fleet Uptime', val: list.length ? `${Math.round((online / list.length) * 100)}%` : '0%', sub: 'Current snapshot' },
      ];
    }
    if (reportId === 'driving') {
      return [
        { label: 'Max Speed', val: fmtSpd(c.maxSpeedKmh), sub: 'Peak recorded GPS speed' },
        { label: 'Avg Moving Speed', val: fmtSpd(c.avgMovingSpeedKmh), sub: 'While in motion' },
        { label: 'Overspeed Events', val: String(c.overspeedEvents.length), sub: `Limit: ${fmtSpd(props.settings?.speedLimit || 90)}` },
        { label: 'Total Distance', val: fmtDist(c.totalDistanceKm), sub: 'Across selected vehicles' },
      ];
    }
    if (reportId === 'stops') {
      return [
        { label: 'Total Stops', val: String(c.stops.length), sub: `Min ${props.settings?.minStopMin || 3} min` },
        { label: 'Stopped Time', val: formatDurationSec(c.totalStoppedSec), sub: 'Stationary duration' },
        { label: 'Moving Time', val: formatDurationSec(c.totalDrivingSec), sub: 'Active driving' },
        { label: 'GPS Points', val: String(c.points.length), sub: 'Raw telemetry points' },
      ];
    }
    if (reportId === 'engine') {
      const totalSec = c.totalDrivingSec + c.totalStoppedSec;
      const ratio = totalSec > 0 ? Math.round((c.totalDrivingSec / totalSec) * 100) : 0;
      return [
        { label: 'Driving Hours', val: formatDurationSec(c.totalDrivingSec), sub: 'Active movement time' },
        { label: 'Stopped / Idle Time', val: formatDurationSec(c.totalStoppedSec), sub: `${c.stops.length} stationary intervals` },
        { label: 'Active Work Ratio', val: `${ratio}%`, sub: 'Driving vs total span' },
        { label: 'Tracked Days', val: String(new Set(c.dailyRows.map((d) => d.date)).size), sub: 'Days with telemetry' },
      ];
    }
    if (reportId === 'utilization') {
      const activeVehicleDays = c.dailyRows.filter((d) => d.distanceKm > 0).length;
      const possibleDays = scopeVehicles.value.length * dateRangeList.value.length;
      return [
        { label: 'Active Vehicle-Days', val: `${activeVehicleDays} / ${possibleDays}`, sub: `${dateRangeList.value.length}-day window` },
        { label: 'Night Distance', val: fmtDist(c.nightDistanceKm), sub: `${props.settings?.nightStartHour ?? 22}:00–${props.settings?.nightEndHour ?? 5}:00 window` },
        { label: 'Daytime Distance', val: fmtDist(c.dayDistanceKm), sub: 'Normal operating hours' },
        { label: 'Overload Days', val: String(c.overloadDays), sub: `>${props.settings?.overloadKmLimit ?? 350} km or >${props.settings?.overloadHoursLimit ?? 10}h` },
      ];
    }
    return [
      { label: 'Total Distance', val: fmtDist(c.totalDistanceKm), sub: `${scopeVehicles.value.length} vehicle(s) in scope` },
      { label: 'Trips', val: String(c.regularTrips.length), sub: c.microMovements.length ? `+${c.microMovements.length} micro-movements` : 'Detected movement trips' },
      { label: 'Driving Time', val: formatDurationSec(c.totalDrivingSec), sub: 'In motion' },
      { label: 'Stopped Time', val: formatDurationSec(c.totalStoppedSec), sub: `${c.stops.length} stops` },
      { label: 'Max Speed', val: fmtSpd(c.maxSpeedKmh), sub: `Avg ${fmtSpd(c.avgMovingSpeedKmh)}` },
      { label: 'GPS Points', val: String(c.points.length), sub: 'Real telemetry records' },
    ];
  };

  const dailyChart = buildDailyComparisonChart();

  const buildSpeedChart = () => {
    const datasets = [];
    const timeSet = new Set();
    const perVehPts = {};
    scopeVehicles.value.forEach((v) => {
      const st = perVehicleAnalysis.value[v.imei];
      const allPts = st?.analysis?.points || [];
      const stride = Math.max(1, Math.ceil(allPts.length / 120));
      const pts = allPts.filter((_, idx) => idx % stride === 0 || idx === allPts.length - 1).slice(0, 120);
      perVehPts[v.imei] = new Map();
      for (const p of pts) {
        const lbl = String(p.cairoTime || p.gpsTime || '').slice(5, 16);
        if (!lbl) continue;
        timeSet.add(lbl);
        perVehPts[v.imei].set(lbl, { speed: Math.round((p.speed || 0) * distFactor.value) });
      }
    });
    const labels = Array.from(timeSet).sort();
    scopeVehicles.value.forEach((v, idx) => {
      const color = vehicleColor(v.imei, idx);
      const map = perVehPts[v.imei] || new Map();
      datasets.push({ label: `${v.name} (${v.plate})`, data: labels.map((l) => (map.has(l) ? map.get(l).speed : null)), borderColor: color, backgroundColor: color, spanGaps: true, tension: 0.25 });
    });
    return { key: 'speed-line', type: 'line', title: `Speed Profile (${speedUnit.value})`, sub: 'Sampled across selected date range', labels, datasets };
  };

  const buildTripsChart = () => {
    const tList = c.regularTrips;
    return {
      key: 'trip-bars',
      type: 'bar',
      title: `Trip Distance (${distUnit.value})`,
      sub: `Top ${tList.length} of ${c.regularTrips.length} regular trips`,
      labels: tList.map((t) => `${t.vehicleName.split(' ')[0]} #${t.index}`),
      datasets: [{ label: `Trip Distance (${distUnit.value})`, data: tList.map((t) => +(t.distanceKm * distFactor.value).toFixed(2)), backgroundColor: tList.map((t) => vehicleColor(t.imei)), borderRadius: 6 }],
    };
  };

  const buildEngineChart = () => {
    const dates = dateRangeList.value;
    const dateSet = new Set(dates);
    const vehLabels = [];
    const drivingData = [];
    const stopData = [];
    scopeVehicles.value.forEach((v) => {
      const st = perVehicleAnalysis.value[v.imei];
      const inRangeRows = (st?.analysis?.dailyMileage || []).filter((d) => dateSet.has(d.date));
      const driveSec = inRangeRows.reduce((s, d) => s + (d.drivingSec || 0), 0);
      const stopSec = inRangeRows.reduce((s, d) => s + (d.stoppedSec || 0), 0);
      vehLabels.push(`${v.name} (${v.plate})`);
      drivingData.push(st?.status === 'ok' && st.analysis?.points?.length ? +(driveSec / 3600).toFixed(2) : null);
      stopData.push(st?.status === 'ok' && st.analysis?.points?.length ? +(stopSec / 3600).toFixed(2) : null);
    });
    return {
      key: 'working-hours',
      type: 'bar',
      title: 'Stops & Driving Hours',
      sub: 'Two adjacent bars per vehicle (Africa/Cairo 00:00–24:00)',
      yTitle: 'Hours',
      labels: vehLabels,
      datasets: [
        { label: 'Driving Hours', data: drivingData, backgroundColor: '#16A34A', borderRadius: 6, categoryPercentage: 0.42, barPercentage: 0.94, maxBarThickness: 54 },
        { label: 'Stop Hours', data: stopData, backgroundColor: '#F59E0B', borderRadius: 6, categoryPercentage: 0.42, barPercentage: 0.94, maxBarThickness: 54 },
      ],
    };
  };

  const buildUtilChart = () => {
    const dates = dateRangeList.value;
    const datasets = [];
    scopeVehicles.value.forEach((v, idx) => {
      const st = perVehicleAnalysis.value[v.imei];
      const isOk = st && st.status === 'ok';
      const byDate = new Map(c.dailyRows.filter((r) => r.imei === v.imei).map((r) => [r.date, r]));
      datasets.push({ label: `${v.name} · Daytime`, data: dates.map((d) => (!isOk ? null : +((byDate.get(d)?.dayKm || 0) * distFactor.value).toFixed(2))), backgroundColor: vehicleColor(v.imei, idx), borderRadius: 6 });
      datasets.push({ label: `${v.name} · Night`, data: dates.map((d) => (!isOk ? null : +((byDate.get(d)?.nightKm || 0) * distFactor.value).toFixed(2))), backgroundColor: idx === 0 ? '#7C3AED' : '#A855F7', borderRadius: 6 });
    });
    return { key: 'day-night-dist', type: 'bar', title: `Daytime vs. Nighttime Distance (${distUnit.value})`, sub: 'Cairo time window', labels: dates, datasets };
  };

  const catalog = [
    {
      id: 'overview',
      title: props.isRtl ? 'ملخص الأسطول اليومي' : 'Fleet Overview & Daily Mileage Summary',
      subtitle: 'Combined telemetry overview and daily vehicle comparison',
      kpis: makeKpis('overview'),
      chartSpecs: [dailyChart],
      tables: [{
        title: 'Daily Vehicle Comparison Summary',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'vehicle', label: 'Vehicle' },
          { key: 'distance', label: 'Distance' },
          { key: 'driving', label: 'Driving Time' },
          { key: 'stopped', label: 'Stopped Time' },
          { key: 'maxSpeed', label: 'Max Speed' },
          { key: 'points', label: 'GPS Points' },
        ],
        rows: c.dailyRows.map((d) => ({ date: d.date, vehicle: d.vehicleName, distance: fmtDist(d.distanceKm), driving: formatDurationSec(d.drivingSec), stopped: formatDurationSec(d.stoppedSec), maxSpeed: fmtSpd(d.maxSpeedKmh), points: d.points })),
      }],
    },
    {
      id: 'trips',
      title: props.isRtl ? 'الرحلات والمسارات' : 'Trips & Route History',
      subtitle: 'Detected road trips, micro-movements, and exact mileage reconciliation',
      kpis: makeKpis('trips'),
      noteLine: `Regular Trips (${c.regularTrips.length}): ${(c.regularTripsDistanceKm * distFactor.value).toFixed(2)} ${distUnit.value} + Micro-Movements (${c.microMovements.length}): ${(c.microMovementsDistanceKm * distFactor.value).toFixed(2)} ${distUnit.value} + Unassigned Transition: ${(c.unassignedTransitionKm * distFactor.value).toFixed(2)} ${distUnit.value} = ${(c.totalDistanceKm * distFactor.value).toFixed(2)} ${distUnit.value}`,
      chartSpecs: [buildTripsChart()],
      tables: [
        {
          title: 'Trips & Route History',
          columns: [
            { key: 'vehicle', label: 'Vehicle' },
            { key: 'trip', label: 'Trip' },
            { key: 'start', label: 'Start Time' },
            { key: 'end', label: 'End Time' },
            { key: 'duration', label: 'Duration' },
            { key: 'distance', label: 'Distance' },
            { key: 'maxSpeed', label: 'Max Speed' },
          ],
          rows: c.regularTrips.map((tr) => ({ vehicle: tr.vehicleName, trip: `Trip #${tr.index}`, start: tr.startTime, end: tr.endTime, duration: formatDurationSec(tr.durationSec), distance: fmtDist(tr.distanceKm), maxSpeed: fmtSpd(tr.maxSpeedKmh) })),
        },
        ...(c.microMovements.length ? [{
          title: 'Micro-Movements / Short Maneuvers',
          columns: [
            { key: 'vehicle', label: 'Vehicle' },
            { key: 'trip', label: 'Trip' },
            { key: 'start', label: 'Start Time' },
            { key: 'end', label: 'End Time' },
            { key: 'duration', label: 'Duration' },
            { key: 'distance', label: 'Distance' },
            { key: 'maxSpeed', label: 'Max Speed' },
          ],
          rows: c.microMovements.map((m) => ({ vehicle: m.vehicleName, trip: `Trip #${m.index}`, start: m.startTime, end: m.endTime, duration: formatDurationSec(m.durationSec), distance: `${(m.distanceKm * distFactor.value).toFixed(2)} ${distUnit.value}`, maxSpeed: fmtSpd(m.maxSpeedKmh) })),
        }] : []),
      ],
    },
    {
      id: 'stops',
      title: props.isRtl ? 'التوقفات والتباطؤ' : 'Parking & Stop Events',
      subtitle: 'Stationary intervals >= minimum stop threshold',
      kpis: makeKpis('stops'),
      chartSpecs: [],
      tables: [{
        title: 'Parking & Stop Events',
        columns: [
          { key: 'vehicle', label: 'Vehicle' },
          { key: 'start', label: 'Stop Start' },
          { key: 'end', label: 'Stop End' },
          { key: 'duration', label: 'Duration' },
          { key: 'coords', label: 'Coordinates' },
        ],
        rows: c.stops.map((st) => ({ vehicle: st.vehicleName, start: st.startTime, end: st.endTime, duration: formatDurationSec(st.durationSec), coords: `${Number(st.lat).toFixed(5)}, ${Number(st.lng).toFixed(5)}` })),
      }],
    },
    {
      id: 'engine',
      title: props.isRtl ? 'التشغيل وساعات العمل' : 'Ignition & Working Hours',
      subtitle: 'Driving hours vs. stationary hours (Africa/Cairo 00:00–24:00)',
      kpis: makeKpis('engine'),
      chartSpecs: [buildEngineChart()],
      tables: [{
        title: 'Daily Working Hours Breakdown',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'vehicle', label: 'Vehicle' },
          { key: 'driving', label: 'Driving Time' },
          { key: 'stopped', label: 'Stopped Time' },
          { key: 'ratio', label: 'Work Ratio' },
        ],
        rows: c.dailyRows.map((d) => {
          const tot = d.drivingSec + d.stoppedSec;
          return { date: d.date, vehicle: d.vehicleName, driving: formatDurationSec(d.drivingSec), stopped: formatDurationSec(d.stoppedSec), ratio: tot > 0 ? `${Math.round((d.drivingSec / tot) * 100)}%` : '0%' };
        }),
      }],
    },
    {
      id: 'driving',
      title: props.isRtl ? 'السرعة وسلوك السائق' : 'Speed & Driver Behavior',
      subtitle: 'Speed timeline and overspeed events',
      kpis: makeKpis('driving'),
      chartSpecs: [buildSpeedChart()],
      tables: [{
        title: 'Overspeed Events',
        columns: [
          { key: 'vehicle', label: 'Vehicle' },
          { key: 'time', label: 'Time' },
          { key: 'speed', label: 'Recorded Speed' },
          { key: 'limit', label: 'Limit' },
          { key: 'coords', label: 'Coordinates' },
        ],
        rows: c.overspeedEvents.map((ev) => ({ vehicle: ev.vehicleName, time: ev.startTime, speed: fmtSpd(ev.peakSpeedKmh), limit: fmtSpd(ev.limitKmh || props.settings?.speedLimit || 90), coords: `${Number(ev.lat).toFixed(5)}, ${Number(ev.lng).toFixed(5)}` })),
      }],
    },
    {
      id: 'utilization',
      title: props.isRtl ? 'الاستخدام والقيادة الليلية' : 'Utilization & Night Driving',
      subtitle: 'Daytime vs. nighttime mileage and overload checks',
      kpis: makeKpis('utilization'),
      chartSpecs: [buildUtilChart()],
      tables: [{
        title: 'Utilization, Night Driving & Overload Log',
        columns: [
          { key: 'date', label: 'Date' },
          { key: 'vehicle', label: 'Vehicle' },
          { key: 'dayKm', label: 'Daytime Distance' },
          { key: 'nightKm', label: 'Night Distance' },
          { key: 'totalKm', label: 'Total Distance' },
          { key: 'status', label: 'Status' },
        ],
        rows: c.nightStats.map((n) => ({ date: n.date, vehicle: n.vehicleName, dayKm: fmtDist(n.dayKm), nightKm: fmtDist(n.nightKm), totalKm: fmtDist(n.totalKm), status: n.status })),
      }],
    },
    {
      id: 'connectivity',
      title: props.isRtl ? 'حالة الاتصال بالشبكة' : 'Live Fleet Connectivity Status',
      subtitle: 'Current live device connectivity snapshot',
      kpis: makeKpis('connectivity'),
      chartSpecs: [],
      tables: [{
        title: 'Live Fleet Connectivity Status',
        columns: [
          { key: 'name', label: 'Vehicle' },
          { key: 'imei', label: 'IMEI' },
          { key: 'status', label: 'Status' },
          { key: 'speed', label: 'Speed' },
          { key: 'lastUpdate', label: 'Last GPS Ping' },
        ],
        rows: trackableVehicles.value.map((v) => ({ name: v.name, imei: v.imei, status: v.online ? 'Online' : 'Offline', speed: fmtSpd(v.speed || 0), lastUpdate: v.gpsTime || '--' })),
      }],
    },
  ];

  const selected = mode === 'current-pdf'
    ? catalog.filter((s) => s.id === (props.activeReport === 'mileage' || props.activeReport === 'daily-report' ? 'overview' : props.activeReport))
    : catalog;

  return selected
    .map((sec) => ({
      ...sec,
      chartSpecs: includeCharts ? sec.chartSpecs : [],
      tables: includeTables ? sec.tables : [],
    }))
    .filter((sec) => (sec.chartSpecs?.length || 0) > 0 || (sec.tables?.length || 0) > 0);
}

async function handleExport(fmt) {
  const cols = columns.value;
  const sDate = String(startDateTime.value || '').slice(0, 10) || defaultStart;
  const eDate = String(endDateTime.value || '').slice(0, 10) || today;

  if (fmt === 'csv') {
    try {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [cols.map((c) => esc(c.label)).join(','), ...filteredRows.value.map((r) => cols.map((c) => esc(r[c.key])).join(','))].join('\n');
      const payload = props.settings?.csvIncludeBom !== false ? '\ufeff' + csv : csv;
      const filename = `AWA_GPS_${props.activeReport}_${sDate}_to_${eDate}.csv`;
      const blob = new Blob([payload], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 15000);
      exportedFmt.value = 'csv';
      exportFeedback.value = {
        type: 'ok',
        message: props.isRtl ? `تم تنزيل ${filename}` : `Downloaded ${filename}`,
      };
      setTimeout(() => { if (exportedFmt.value === 'csv') exportedFmt.value = null; }, 2500);
    } catch (err) {
      exportFeedback.value = {
        type: 'error',
        message: props.isRtl ? `فشل تصدير CSV: ${err?.message || err}` : `CSV export failed: ${err?.message || err}`,
      };
    }
    return;
  }

  const mode = fmt || 'full-pdf';
  const scopeLabel = selectedImei.value === 'all'
    ? `All Vehicles (${scopeVehicles.value.length})`
    : (scopeVehicles.value[0]?.name || selectedImei.value);
  const filePrefix = mode === 'charts-pdf'
    ? 'AWA_GPS_Charts'
    : mode === 'tables-pdf'
      ? 'AWA_GPS_Tables'
      : mode === 'current-pdf'
        ? `AWA_GPS_${props.activeReport}`
        : 'AWA_GPS_Full_Report';
  const filename = `${filePrefix}_${sDate}_to_${eDate}.pdf`;
  const titleMap = {
    'full-pdf': props.isRtl ? 'التقرير الكامل لنظام التتبع GPS' : 'Complete GPS Fleet Report',
    'charts-pdf': props.isRtl ? 'الرسوم البيانية لتقارير GPS' : 'GPS Reports — Charts Only',
    'tables-pdf': props.isRtl ? 'جداول تقارير GPS' : 'GPS Reports — Tables Only',
    'current-pdf': tableTitle.value,
  };

  exportLoading.value = true;
  exportFeedback.value = null;
  try {
    await nextTick();
    const sections = buildAllExportSections(mode);
    const res = await downloadStructuredReportPdf({
      title: titleMap[mode] || 'GPS Fleet Report',
      subtitle: props.isRtl ? 'بيانات الإنتاج الحقيقية · توقيت القاهرة (Africa/Cairo)' : 'Live Production GPS Telemetry · Africa/Cairo',
      metaLine: `Period: ${sDate} to ${eDate} | Scope: ${scopeLabel} | Sections: ${sections.length}`,
      isRtl: props.isRtl,
      sections,
      filename,
    });
    exportedFmt.value = mode;
    exportFeedback.value = {
      type: 'ok',
      message: props.isRtl
        ? `تم تنزيل ${res.filename} (${res.pages} صفحة)`
        : `Downloaded ${res.filename} (${res.pages} pages)`,
    };
    setTimeout(() => { if (exportedFmt.value === mode) exportedFmt.value = null; }, 3500);
  } catch (err) {
    exportFeedback.value = {
      type: 'error',
      message: props.isRtl ? `فشل إنشاء ملف PDF: ${err?.message || err}` : `PDF export failed: ${err?.message || err}`,
    };
  } finally {
    exportLoading.value = false;
  }
}

// Charts + Rich Standardized Tooltips + Trip Leaflet Map
const canvases = {};
let chartInstances = [];
const setCanvas = (key, el) => { if (el) canvases[key] = el; };

function renderCharts() {
  chartInstances.forEach((c) => c.destroy());
  chartInstances = [];
  const dark = props.settings?.theme === 'dark';
  const gridCol = dark ? 'rgba(148, 163, 184, 0.14)' : '#EDF1F6';
  const tickCol = dark ? '#94A3B8' : '#64748B';
  for (const c of charts.value) {
    if (c.unavailableMessage) continue;
    const el = canvases[c.key];
    if (!el || !el.isConnected) continue;
    chartInstances.push(new Chart(el, {
      type: c.type,
      data: { labels: c.labels, datasets: c.datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: true },
        elements: { point: { hitRadius: 10, hoverRadius: 6 } },
        onClick: c.tripRefs ? (_, elements) => { if (elements?.length) selectTrip(c.tripRefs[elements[0].index]); } : undefined,
        plugins: {
          legend: { display: true, position: 'top', labels: { color: tickCol, boxWidth: 12, font: { size: 11.5 } } },
          tooltip: {
            displayColors: false,
            callbacks: {
              title: (items) => {
                const first = items?.[0];
                if (!first) return '';
                const ds = first.dataset || {};
                const perBar = Array.isArray(ds._perBarMeta) ? ds._perBarMeta[first.dataIndex] : null;
                if (perBar?.dateLabel) return `Date: ${perBar.dateLabel}`;
                const rawDate = perBar?.date || (Array.isArray(ds._dates) ? ds._dates[first.dataIndex] : first.label);
                return `Date: ${formatReadableDate(rawDate)}`;
              },
              label: (ctx) => {
                const ds = ctx.dataset || {};
                const perBar = Array.isArray(ds._perBarMeta) ? ds._perBarMeta[ctx.dataIndex] : null;
                const m = perBar || ds._meta;
                const v = ctx.parsed?.y;
                if (!m) return `${ds.label}: ${v ?? 'Data unavailable'}`;
                const driverText = m.driverName || 'Driver information unavailable';
                const headerLines = [
                  `Vehicle: ${m.name}`,
                  `Registration: ${m.plate}`,
                  `Driver: ${driverText}`,
                ];
                if (m.status === 'error' || m.status === 'empty') {
                  return [
                    ...headerLines,
                    `${m.metricLabel}: ${m.status === 'empty' ? 'No GPS records in period (missing data not counted as stop)' : `Data unavailable (${m.error})`}`,
                  ];
                }
                if (v == null) {
                  return [
                    ...headerLines,
                    `${m.metricLabel}: No record at this point`,
                  ];
                }
                if (typeof m.durationSec === 'number') {
                  return [
                    ...headerLines,
                    `${m.metricLabel}: ${formatHoursMinutes(m.durationSec)}`,
                  ];
                }
                const valText = v === 0 && c.key === 'daily-dist'
                  ? `0 ${m.unit} (Confirmed no movement)`
                  : `${v} ${m.unit}`;
                return [
                  ...headerLines,
                  `${m.metricLabel}: ${valText}`,
                ];
              },
            },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tickCol, font: { size: 11 } } },
          y: { beginAtZero: true, title: c.yTitle ? { display: true, text: c.yTitle, color: tickCol, font: { size: 11 } } : { display: false }, grid: { color: gridCol }, ticks: { color: tickCol, font: { size: 11 } } },
        },
      },
    }));
  }
}

const tripMapEl = ref(null);
let tripMap = null;
let tripLayer = null;

function selectTrip(tr) {
  selectedTrip.value = tr;
  drawTrip();
}

function drawTrip() {
  if (!tripMap || !tripLayer) return;
  tripLayer.clearLayers();
  const tr = selectedTrip.value;
  if (!tr) return;
  const pts = (combined.value.points || []).filter((p) => {
    const t = p.cairoTime || p.gpsTime;
    return p.imei === tr.imei && t >= tr.startTime && t <= tr.endTime;
  });
  const ll = pts.length >= 2
    ? pts.map((p) => [p.lat, p.lng])
    : [[tr.startLat, tr.startLng], [tr.endLat, tr.endLng]].filter(([la, ln]) => Number.isFinite(la) && Number.isFinite(ln));
  if (!ll.length) return;
  L.polyline(ll, { color: vehicleColor(tr.imei), weight: 4.5, opacity: 0.9 }).addTo(tripLayer);
  L.circleMarker(ll[0], { radius: 7, color: '#fff', weight: 2, fillColor: '#16a34a', fillOpacity: 1 }).bindTooltip(`Start · ${tr.startTime}`).addTo(tripLayer);
  L.circleMarker(ll[ll.length - 1], { radius: 7, color: '#fff', weight: 2, fillColor: '#dc2626', fillOpacity: 1 }).bindTooltip(`End · ${tr.endTime}`).addTo(tripLayer);
  tripMap.fitBounds(L.latLngBounds(ll), { padding: [24, 24] });
}

function initTripMap() {
  if (props.activeReport === 'trips' && tripMapEl.value && !tripMap) {
    tripMap = L.map(tripMapEl.value, { zoomControl: true }).setView([30.04, 31.25], 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(tripMap);
    tripLayer = L.layerGroup().addTo(tripMap);
    if (!selectedTrip.value && combined.value.trips[0]) selectedTrip.value = combined.value.trips[0];
    drawTrip();
  }
}

watch([combined, () => props.activeReport, () => props.settings?.theme, () => props.settings?.distanceUnit], () => {
  if (props.activeReport === 'trips') {
    if (!selectedTrip.value && combined.value.trips[0]) selectedTrip.value = combined.value.trips[0];
    nextTick(() => { initTripMap(); drawTrip(); });
  } else if (tripMap) {
    tripMap.remove();
    tripMap = null;
    tripLayer = null;
  }
  nextTick(renderCharts);
}, { immediate: true, flush: 'post' });

onMounted(() => nextTick(() => { initTripMap(); renderCharts(); }));
onBeforeUnmount(() => {
  chartInstances.forEach((c) => c.destroy());
  if (tripMap) { tripMap.remove(); tripMap = null; }
});
</script>

<style scoped>
.gr-chart-badges { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.gr-chart-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface-soft, #F4F6F9); font-size: 11.5px; color: var(--awa-ink, #14213D); font-variant-numeric: tabular-nums; }
.gr-swatch { width: 9px; height: 9px; border-radius: 2px; display: inline-block; flex-shrink: 0; }
.gr-chart-empty { height: 220px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; color: var(--awa-ink-muted, #52617A); background: var(--awa-surface-soft, #F4F6F9); border-radius: 10px; padding: 16px; }
</style>
