<template>
  <section class="gps-rc-shell" :dir="isRtl ? 'rtl' : 'ltr'" data-testid="gps-reports-center">
    <!-- Left Categorized Report Catalog Sidebar -->
    <aside class="gps-rc-nav">
      <div class="gps-rc-nav-header">
        <div class="gps-rc-nav-title-row">
          <span class="gps-rc-nav-badge">GPS</span>
          <h2>{{ isRtl ? 'مركز تقارير التتبع' : 'GPS Reports Center' }}</h2>
        </div>
        <p class="gps-rc-nav-sub">
          {{ isRtl ? 'تقارير مباشرة وتاريخية من بيانات TrackSolid Pro الفعلية' : 'Live & historical reports powered by real TrackSolid Pro data' }}
        </p>
      </div>

      <div class="gps-rc-nav-scroll">
        <div v-for="cat in reportCategories" :key="cat.id" class="gps-rc-cat-group">
          <div class="gps-rc-cat-label">{{ isRtl ? cat.labelAr : cat.labelEn }}</div>
          <button
            v-for="rep in cat.reports"
            :key="rep.id"
            type="button"
            class="gps-rc-item"
            :class="{ active: activeReportId === rep.id }"
            :data-report-id="rep.id"
            @click="selectReport(rep.id)"
          >
            <span class="gps-rc-item-icon" aria-hidden="true">{{ rep.icon }}</span>
            <span class="gps-rc-item-body">
              <span class="gps-rc-item-title">{{ isRtl ? rep.titleAr : rep.titleEn }}</span>
              <span class="gps-rc-item-meta">{{ isRtl ? rep.tagAr : rep.tagEn }}</span>
            </span>
          </button>
        </div>

        <!-- Transparent API Capability Notice -->
        <div class="gps-rc-api-note">
          <button type="button" class="gps-rc-api-toggle" @click="showApiCoverage = !showApiCoverage">
            <span>{{ isRtl ? 'تغطية واجهة TrackSolid API' : 'TrackSolid API Coverage' }}</span>
            <span>{{ showApiCoverage ? '−' : '+' }}</span>
          </button>
          <div v-if="showApiCoverage" class="gps-rc-api-details">
            <p class="gps-rc-api-p">
              <strong>{{ isRtl ? 'المدعوم فعليًا:' : 'Supported via live API:' }}</strong>
              {{ isRtl
                ? 'الموقع المباشر، سجل المسار التاريخي (حتى 7 أيام)، الرحلات، المسافات اليومية، التوقفات، السرعة، وجرد الحسابات والمركبات.'
                : 'Live locations, historical GPS track (up to 7 days), trips, daily mileage, stops, speed profile, and account/device inventory.' }}
            </p>
            <p class="gps-rc-api-p">
              <strong>{{ isRtl ? 'غير متاح في API الحالي:' : 'Not exposed by current API:' }}</strong>
              {{ isRtl
                ? 'تقارير سلوك القيادة (الفرملة المفاجئة)، دخول/خروج السياج الجغرافي، وسجل إنذارات الخادم لأكثر من 7 أيام (غير مفعلة في خادم API الحالي).'
                : 'Harsh driving/G-sensor events, geofence entry/exit history, server alarm history, and multi-month server mileage (not exposed by current backend).' }}
            </p>
          </div>
        </div>
      </div>
    </aside>

    <!-- Main Report Workspace -->
    <div class="gps-rc-main">
      <!-- Top Report Header & Export Bar -->
      <header class="gps-rc-header">
        <div class="gps-rc-header-info">
          <div class="gps-rc-header-title-row">
            <h1>{{ isRtl ? activeReportMeta.titleAr : activeReportMeta.titleEn }}</h1>
            <span class="gps-rc-source-pill">
              {{ activeReportMeta.requiresTrack
                ? (isRtl ? 'مصدر فعلي: سجل المسار التاريخي' : 'Live Source: Historical Track API')
                : (isRtl ? 'مصدر فعلي: البيانات المباشرة' : 'Live Source: Real-Time Fleet API') }}
            </span>
          </div>
          <p class="gps-rc-header-desc">{{ isRtl ? activeReportMeta.descAr : activeReportMeta.descEn }}</p>
        </div>

        <div class="gps-rc-header-actions">
          <button
            type="button"
            class="gps-rc-btn gps-rc-btn-secondary"
            :disabled="currentExportRows.length === 0"
            @click="exportReport('csv')"
          >
            {{ isRtl ? 'تصدير CSV' : 'Export CSV' }}
          </button>
          <button
            type="button"
            class="gps-rc-btn gps-rc-btn-secondary"
            :disabled="currentExportRows.length === 0"
            @click="exportReport('json')"
          >
            {{ isRtl ? 'تصدير JSON' : 'Export JSON' }}
          </button>
        </div>
      </header>

      <!-- Filters Bar -->
      <div class="gps-rc-filters">
        <!-- Vehicle Filter (for Track-based reports) -->
        <template v-if="activeReportMeta.requiresTrack">
          <label class="gps-rc-field gps-rc-field-wide">
            <span>{{ isRtl ? 'المركبة' : 'Vehicle' }}</span>
            <select v-model="selectedImei" class="gps-rc-select" data-testid="report-vehicle-select">
              <option v-for="v in trackableVehicles" :key="v.imei" :value="v.imei">
                {{ v.name }}{{ v.plate ? ` (${v.plate})` : '' }} — {{ v.imei }}
              </option>
            </select>
          </label>

          <div class="gps-rc-field">
            <span>{{ isRtl ? 'نطاق سريع (بحد أقصى 7 أيام)' : 'Quick Range (Max 7 Days)' }}</span>
            <div class="gps-rc-preset-row">
              <button
                v-for="p in datePresets"
                :key="p.key"
                type="button"
                class="gps-rc-preset-btn"
                :class="{ active: activeDatePreset === p.key }"
                @click="applyDatePreset(p.key)"
              >
                {{ isRtl ? p.labelAr : p.labelEn }}
              </button>
            </div>
          </div>

          <label class="gps-rc-field">
            <span>{{ isRtl ? 'من تاريخ' : 'From' }}</span>
            <input v-model="startDate" type="date" class="gps-rc-input" @change="activeDatePreset = 'custom'" />
          </label>

          <label class="gps-rc-field">
            <span>{{ isRtl ? 'إلى تاريخ' : 'To' }}</span>
            <input v-model="endDate" type="date" class="gps-rc-input" @change="activeDatePreset = 'custom'" />
          </label>

          <!-- Report-specific parameter -->
          <label v-if="activeReportId === 'stops' || activeReportId === 'trips'" class="gps-rc-field">
            <span>{{ isRtl ? 'أقل مدة توقف' : 'Min Stop' }}</span>
            <select v-model.number="minStopMinutes" class="gps-rc-select">
              <option :value="1">{{ isRtl ? '1 دقيقة' : '1 min' }}</option>
              <option :value="2">{{ isRtl ? '2 دقيقة' : '2 min' }}</option>
              <option :value="5">{{ isRtl ? '5 دقائق' : '5 min' }}</option>
              <option :value="15">{{ isRtl ? '15 دقيقة' : '15 min' }}</option>
            </select>
          </label>

          <label v-if="activeReportId === 'speed'" class="gps-rc-field">
            <span>{{ isRtl ? 'حد السرعة' : 'Speed Limit' }}</span>
            <select v-model.number="speedLimitKmh" class="gps-rc-select">
              <option :value="60">60 km/h</option>
              <option :value="80">80 km/h</option>
              <option :value="100">100 km/h</option>
              <option :value="120">120 km/h</option>
            </select>
          </label>

          <div class="gps-rc-field gps-rc-field-action">
            <span>&nbsp;</span>
            <button
              type="button"
              class="gps-rc-btn gps-rc-btn-primary"
              :disabled="trackLoading || !selectedImei"
              data-testid="report-load-btn"
              @click="loadTrackReport(true)"
            >
              {{ trackLoading
                ? (isRtl ? 'جارٍ التحميل...' : 'Loading...')
                : (isRtl ? 'تحديث البيانات' : 'Load Report') }}
            </button>
          </div>
        </template>

        <!-- Search & Status Filter (for Live Fleet / Inventory reports) -->
        <template v-else>
          <label class="gps-rc-field gps-rc-field-wide">
            <span>{{ isRtl ? 'بحث (اسم المركبة / اللوحة / IMEI / الحساب)' : 'Search (Vehicle / Plate / IMEI / Account)' }}</span>
            <input
              v-model="liveSearch"
              type="text"
              class="gps-rc-input"
              :placeholder="isRtl ? 'ابحث في المركبات...' : 'Filter vehicles or accounts...'"
            />
          </label>

          <label v-if="activeReportId === 'fleet-status'" class="gps-rc-field">
            <span>{{ isRtl ? 'الحالة' : 'Status' }}</span>
            <select v-model="liveStatusFilter" class="gps-rc-select">
              <option value="all">{{ isRtl ? 'الكل' : 'All States' }}</option>
              <option value="online">{{ isRtl ? 'متحرك' : 'Moving' }}</option>
              <option value="parking">{{ isRtl ? 'متوقف' : 'Parked' }}</option>
              <option value="idling">{{ isRtl ? 'خامل' : 'Idling' }}</option>
              <option value="offline">{{ isRtl ? 'غير متصل' : 'Offline' }}</option>
            </select>
          </label>
        </template>
      </div>

      <!-- Scrollable Report Content -->
      <div class="gps-rc-body">
        <!-- Validation / API Error Banner -->
        <div v-if="activeReportMeta.requiresTrack && trackError" class="gps-rc-banner gps-rc-banner-error">
          <strong>{{ isRtl ? 'تعذر تحميل البيانات من الخادم:' : 'Unable to retrieve historical GPS data:' }}</strong>
          <span>{{ trackError }}</span>
        </div>

        <!-- Loading Skeleton -->
        <div v-if="activeReportMeta.requiresTrack && trackLoading" class="gps-rc-loading">
          <div class="gps-rc-spinner"></div>
          <p>{{ isRtl ? 'جارٍ استرجاع نقاط التتبع الفعلية من TrackSolid Pro...' : 'Fetching real GPS telemetry from TrackSolid Pro...' }}</p>
        </div>

        <!-- ===============================================================
             REPORT 1: FLEET LIVE STATUS OVERVIEW
             =============================================================== -->
        <template v-else-if="activeReportId === 'fleet-status'">
          <div class="gps-rc-kpi-grid">
            <div class="gps-rc-kpi-card">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'إجمالي المركبات' : 'Total Vehicles' }}</span>
              <strong class="gps-rc-kpi-val">{{ fleetStatusSummary.total }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-green">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'متحركة الآن' : 'Moving Now' }}</span>
              <strong class="gps-rc-kpi-val">{{ fleetStatusSummary.moving }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-amber">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'متوقفة / خاملة' : 'Parked / Idle' }}</span>
              <strong class="gps-rc-kpi-val">{{ fleetStatusSummary.stationary }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-slate">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'غير متصلة' : 'Offline' }}</span>
              <strong class="gps-rc-kpi-val">{{ fleetStatusSummary.offline }}</strong>
            </div>
          </div>

          <div class="gps-rc-chart-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'توزيع حالة الأسطول المباشرة' : 'Live Fleet Status Distribution' }}</h3>
            </div>
            <div class="gps-rc-chart-wrap gps-rc-chart-sm">
              <canvas ref="fleetChartCanvas"></canvas>
            </div>
          </div>

          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'تفاصيل المركبات المباشرة' : 'Live Vehicle Status Details' }} ({{ filteredLiveVehicles.length }})</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{{ isRtl ? 'المركبة' : 'Vehicle' }}</th>
                    <th>{{ isRtl ? 'الحساب' : 'Account' }}</th>
                    <th>IMEI</th>
                    <th>{{ isRtl ? 'الحالة' : 'Status' }}</th>
                    <th>{{ isRtl ? 'السرعة' : 'Speed' }}</th>
                    <th>{{ isRtl ? 'الوقود' : 'Fuel' }}</th>
                    <th>{{ isRtl ? 'آخر تحديث GPS' : 'Last GPS Time' }}</th>
                    <th>{{ isRtl ? 'إجراء' : 'Action' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(v, i) in filteredLiveVehicles" :key="v.key">
                    <td>{{ i + 1 }}</td>
                    <td>
                      <div class="gps-rc-veh-cell">
                        <span class="gps-rc-veh-icon" v-html="v.iconSvg"></span>
                        <span class="gps-rc-veh-name">{{ v.name }}</span>
                        <span v-if="v.plate" class="gps-rc-plate" dir="ltr">{{ v.plate }}</span>
                      </div>
                    </td>
                    <td>{{ v.accountName }}</td>
                    <td><code>{{ v.imei }}</code></td>
                    <td>
                      <span class="gps-rc-status-pill" :class="'st-' + v.stateClass">{{ v.stateLabel }}</span>
                    </td>
                    <td dir="ltr">{{ v.speed }} km/h</td>
                    <td dir="ltr">{{ v.fuelDisplay }}</td>
                    <td dir="ltr">{{ v.gpsTime || '-' }}</td>
                    <td>
                      <button type="button" class="gps-rc-link-btn" @click="$emit('locate-vehicle', v.rawVehicle)">
                        {{ isRtl ? 'عرض على الخريطة' : 'Locate' }}
                      </button>
                    </td>
                  </tr>
                  <tr v-if="filteredLiveVehicles.length === 0">
                    <td colspan="9" class="gps-rc-empty-cell">{{ isRtl ? 'لا توجد مركبات مطابقة للفلتر.' : 'No vehicles match the current filter.' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ===============================================================
             REPORT 2: TRIP & ROUTE HISTORY REPORT
             =============================================================== -->
        <template v-else-if="activeReportId === 'trips'">
          <div class="gps-rc-kpi-grid">
            <div class="gps-rc-kpi-card">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'عدد الرحلات' : 'Total Trips' }}</span>
              <strong class="gps-rc-kpi-val">{{ analysis.summary.tripCount }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-blue">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'إجمالي المسافة' : 'Total Distance' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">{{ analysis.summary.totalDistanceKm }} km</strong>
            </div>
            <div class="gps-rc-kpi-card is-green">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'وقت القيادة' : 'Driving Time' }}</span>
              <strong class="gps-rc-kpi-val">{{ fmtDur(analysis.summary.totalDrivingSec) }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-amber">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'أقصى سرعة' : 'Max Speed' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">{{ analysis.summary.maxSpeedKmh }} km/h</strong>
            </div>
          </div>

          <div v-if="analysis.trips.length > 0" class="gps-rc-chart-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'المسافة لكل رحلة (كم)' : 'Distance per Trip (km)' }}</h3>
            </div>
            <div class="gps-rc-chart-wrap">
              <canvas ref="tripsChartCanvas"></canvas>
            </div>
          </div>

          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'سجل الرحلات التفصيلي' : 'Detailed Trip Log' }} ({{ analysis.trips.length }})</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{{ isRtl ? 'وقت البداية' : 'Start Time' }}</th>
                    <th>{{ isRtl ? 'وقت النهاية' : 'End Time' }}</th>
                    <th>{{ isRtl ? 'المدة' : 'Duration' }}</th>
                    <th>{{ isRtl ? 'المسافة (كم)' : 'Distance (km)' }}</th>
                    <th>{{ isRtl ? 'متوسط السرعة' : 'Avg Speed' }}</th>
                    <th>{{ isRtl ? 'أقصى سرعة' : 'Max Speed' }}</th>
                    <th>{{ isRtl ? 'موقع البداية / النهاية' : 'Start / End Coordinates' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="tr in analysis.trips" :key="tr.id">
                    <td>{{ tr.index }}</td>
                    <td dir="ltr">{{ tr.startTime }}</td>
                    <td dir="ltr">{{ tr.endTime }}</td>
                    <td>{{ fmtDur(tr.durationSec) }}</td>
                    <td dir="ltr"><strong>{{ tr.distanceKm }} km</strong></td>
                    <td dir="ltr">{{ tr.avgSpeedKmh }} km/h</td>
                    <td dir="ltr">{{ tr.maxSpeedKmh }} km/h</td>
                    <td dir="ltr" class="gps-rc-coord-cell">
                      <div>{{ tr.startLat }}, {{ tr.startLng }}</div>
                      <div>→ {{ tr.endLat }}, {{ tr.endLng }}</div>
                    </td>
                  </tr>
                  <tr v-if="analysis.trips.length === 0">
                    <td colspan="8" class="gps-rc-empty-cell">
                      {{ hasLoadedTrack
                        ? (isRtl ? 'لا توجد رحلات مسجلة خلال هذا النطاق الزمني.' : 'No recorded trips found for this vehicle and date range.')
                        : (isRtl ? 'اضغط "تحديث البيانات" لتحميل سجل الرحلات الفعلي.' : 'Click "Load Report" to fetch real trip history.') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ===============================================================
             REPORT 3: MILEAGE & DAILY DISTANCE REPORT
             =============================================================== -->
        <template v-else-if="activeReportId === 'mileage'">
          <div class="gps-rc-kpi-grid">
            <div class="gps-rc-kpi-card is-blue">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'إجمالي المسافة المقطوعة' : 'Total Distance' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">{{ analysis.summary.totalDistanceKm }} km</strong>
            </div>
            <div class="gps-rc-kpi-card">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'الأيام النشطة' : 'Active Days' }}</span>
              <strong class="gps-rc-kpi-val">{{ analysis.dailyMileage.length }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-green">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'متوسط المسافة اليومية' : 'Avg Daily Distance' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">
                {{ analysis.dailyMileage.length > 0 ? (analysis.summary.totalDistanceKm / analysis.dailyMileage.length).toFixed(2) : '0.00' }} km
              </strong>
            </div>
            <div class="gps-rc-kpi-card is-amber">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'متوسط سرعة الحركة' : 'Avg Moving Speed' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">{{ analysis.summary.avgMovingSpeedKmh }} km/h</strong>
            </div>
          </div>

          <div v-if="analysis.dailyMileage.length > 0" class="gps-rc-chart-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'المسافة اليومية (كم)' : 'Daily Distance Breakdown (km)' }}</h3>
            </div>
            <div class="gps-rc-chart-wrap">
              <canvas ref="mileageChartCanvas"></canvas>
            </div>
          </div>

          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'جدول المسافات اليومي' : 'Daily Mileage Summary' }}</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>{{ isRtl ? 'التاريخ' : 'Date' }}</th>
                    <th>{{ isRtl ? 'المسافة (كم)' : 'Distance (km)' }}</th>
                    <th>{{ isRtl ? 'وقت القيادة' : 'Driving Time' }}</th>
                    <th>{{ isRtl ? 'وقت التوقف' : 'Stopped Time' }}</th>
                    <th>{{ isRtl ? 'متوسط السرعة' : 'Avg Speed' }}</th>
                    <th>{{ isRtl ? 'أقصى سرعة' : 'Max Speed' }}</th>
                    <th>{{ isRtl ? 'نقاط GPS' : 'GPS Points' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="d in analysis.dailyMileage" :key="d.date">
                    <td dir="ltr"><strong>{{ d.date }}</strong></td>
                    <td dir="ltr">{{ d.distanceKm }} km</td>
                    <td>{{ fmtDur(d.drivingSec) }}</td>
                    <td>{{ fmtDur(d.stoppedSec) }}</td>
                    <td dir="ltr">{{ d.avgSpeedKmh }} km/h</td>
                    <td dir="ltr">{{ d.maxSpeedKmh }} km/h</td>
                    <td>{{ d.points }}</td>
                  </tr>
                  <tr v-if="analysis.dailyMileage.length === 0">
                    <td colspan="7" class="gps-rc-empty-cell">
                      {{ hasLoadedTrack
                        ? (isRtl ? 'لا توجد بيانات مسافة مسجلة خلال هذا النطاق.' : 'No distance records available in this date range.')
                        : (isRtl ? 'اضغط "تحديث البيانات" لتحميل تقرير المسافات.' : 'Click "Load Report" to fetch daily mileage data.') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ===============================================================
             REPORT 4: PARKING & STOP REPORT
             =============================================================== -->
        <template v-else-if="activeReportId === 'stops'">
          <div class="gps-rc-kpi-grid">
            <div class="gps-rc-kpi-card">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'عدد التوقفات' : 'Total Stops' }}</span>
              <strong class="gps-rc-kpi-val">{{ analysis.summary.stopCount }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-amber">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'إجمالي وقت التوقف' : 'Total Parked Time' }}</span>
              <strong class="gps-rc-kpi-val">{{ fmtDur(totalStopsDurationSec) }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-blue">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'أطول توقف' : 'Longest Stop' }}</span>
              <strong class="gps-rc-kpi-val">{{ fmtDur(longestStopSec) }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-slate">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'متوسط مدة التوقف' : 'Avg Stop Duration' }}</span>
              <strong class="gps-rc-kpi-val">
                {{ analysis.stops.length > 0 ? fmtDur(totalStopsDurationSec / analysis.stops.length) : fmtDur(0) }}
              </strong>
            </div>
          </div>

          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'سجل التوقفات والانتظار' : 'Parking & Stop Events' }} ({{ analysis.stops.length }})</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{{ isRtl ? 'بداية التوقف' : 'Stop Start' }}</th>
                    <th>{{ isRtl ? 'نهاية التوقف' : 'Stop End' }}</th>
                    <th>{{ isRtl ? 'المدة' : 'Duration' }}</th>
                    <th>{{ isRtl ? 'الإحداثيات' : 'Coordinates' }}</th>
                    <th>{{ isRtl ? 'العنوان' : 'Address' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="st in analysis.stops" :key="st.id">
                    <td>{{ st.index }}</td>
                    <td dir="ltr">{{ st.startTime }}</td>
                    <td dir="ltr">{{ st.endTime }}</td>
                    <td><strong>{{ fmtDur(st.durationSec) }}</strong></td>
                    <td dir="ltr">{{ st.lat }}, {{ st.lng }}</td>
                    <td>
                      <span v-if="resolvedAddresses[st.id]">{{ resolvedAddresses[st.id] }}</span>
                      <button
                        v-else
                        type="button"
                        class="gps-rc-link-btn"
                        :disabled="addressLoadingId === st.id"
                        @click="lookupStopAddress(st)"
                      >
                        {{ addressLoadingId === st.id
                          ? (isRtl ? 'جارٍ البحث...' : 'Looking up...')
                          : (isRtl ? 'عرض العنوان' : 'Resolve Address') }}
                      </button>
                    </td>
                  </tr>
                  <tr v-if="analysis.stops.length === 0">
                    <td colspan="6" class="gps-rc-empty-cell">
                      {{ hasLoadedTrack
                        ? (isRtl ? 'لا توجد توقفات تتجاوز الحد المحدد خلال هذه الفترة.' : 'No stops exceeding the selected duration threshold.')
                        : (isRtl ? 'اضغط "تحديث البيانات" لتحميل سجل التوقفات.' : 'Click "Load Report" to fetch stop records.') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ===============================================================
             REPORT 5: SPEED & OVERSPEED REPORT
             =============================================================== -->
        <template v-else-if="activeReportId === 'speed'">
          <div class="gps-rc-kpi-grid">
            <div class="gps-rc-kpi-card is-amber">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'أقصى سرعة مسجلة' : 'Max Recorded Speed' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">{{ analysis.summary.maxSpeedKmh }} km/h</strong>
            </div>
            <div class="gps-rc-kpi-card is-blue">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'متوسط سرعة الحركة' : 'Avg Moving Speed' }}</span>
              <strong class="gps-rc-kpi-val" dir="ltr">{{ analysis.summary.avgMovingSpeedKmh }} km/h</strong>
            </div>
            <div class="gps-rc-kpi-card" :class="analysis.summary.overspeedCount > 0 ? 'is-red' : 'is-green'">
              <span class="gps-rc-kpi-label">{{ isRtl ? `تجاوزات السرعة (> ${speedLimitKmh})` : `Overspeed Events (> ${speedLimitKmh})` }}</span>
              <strong class="gps-rc-kpi-val">{{ analysis.summary.overspeedCount }}</strong>
            </div>
            <div class="gps-rc-kpi-card is-slate">
              <span class="gps-rc-kpi-label">{{ isRtl ? 'إجمالي نقاط السرعة' : 'Speed Samples' }}</span>
              <strong class="gps-rc-kpi-val">{{ analysis.summary.pointCount }}</strong>
            </div>
          </div>

          <div v-if="analysis.points.length > 0" class="gps-rc-chart-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'مخطط السرعة بمرور الوقت (كم/س)' : 'Speed Profile Over Time (km/h)' }}</h3>
            </div>
            <div class="gps-rc-chart-wrap">
              <canvas ref="speedChartCanvas"></canvas>
            </div>
          </div>

          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'حوادث تجاوز السرعة' : 'Overspeed Events' }} ({{ analysis.overspeedEvents.length }})</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{{ isRtl ? 'وقت البداية' : 'Start Time' }}</th>
                    <th>{{ isRtl ? 'وقت النهاية' : 'End Time' }}</th>
                    <th>{{ isRtl ? 'المدة' : 'Duration' }}</th>
                    <th>{{ isRtl ? 'ذروة السرعة' : 'Peak Speed' }}</th>
                    <th>{{ isRtl ? 'التجاوز' : 'Excess' }}</th>
                    <th>{{ isRtl ? 'الموقع' : 'Coordinates' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="ev in analysis.overspeedEvents" :key="ev.id">
                    <td>{{ ev.index }}</td>
                    <td dir="ltr">{{ ev.startTime }}</td>
                    <td dir="ltr">{{ ev.endTime }}</td>
                    <td>{{ fmtDur(ev.durationSec) }}</td>
                    <td dir="ltr"><strong style="color:#dc2626">{{ ev.peakSpeedKmh }} km/h</strong></td>
                    <td dir="ltr">+{{ ev.excessKmh }} km/h</td>
                    <td dir="ltr">{{ ev.lat }}, {{ ev.lng }}</td>
                  </tr>
                  <tr v-if="analysis.overspeedEvents.length === 0">
                    <td colspan="7" class="gps-rc-empty-cell">
                      {{ hasLoadedTrack
                        ? (isRtl ? `لم يتم تسجيل أي تجاوز لسرعة ${speedLimitKmh} كم/س خلال هذه الفترة.` : `No overspeed events above ${speedLimitKmh} km/h in this period.`)
                        : (isRtl ? 'اضغط "تحديث البيانات" لتحليل بيانات السرعة.' : 'Click "Load Report" to analyze speed telemetry.') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ===============================================================
             REPORT 6: RAW HISTORICAL GPS TRACK LOG (PAGINATED)
             =============================================================== -->
        <template v-else-if="activeReportId === 'raw-track'">
          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'سجل نقاط GPS التاريخية' : 'Raw Historical GPS Track Log' }} ({{ analysis.points.length }})</h3>
              <div v-if="rawTotalPages > 1" class="gps-rc-pager">
                <button type="button" class="gps-rc-btn gps-rc-btn-secondary" :disabled="rawPage <= 1" @click="rawPage--">
                  {{ isRtl ? 'السابق' : 'Prev' }}
                </button>
                <span>{{ rawPage }} / {{ rawTotalPages }}</span>
                <button type="button" class="gps-rc-btn gps-rc-btn-secondary" :disabled="rawPage >= rawTotalPages" @click="rawPage++">
                  {{ isRtl ? 'التالي' : 'Next' }}
                </button>
              </div>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{{ isRtl ? 'التوقيت (القاهرة)' : 'Timestamp (Cairo)' }}</th>
                    <th>{{ isRtl ? 'خط العرض' : 'Latitude' }}</th>
                    <th>{{ isRtl ? 'خط الطول' : 'Longitude' }}</th>
                    <th>{{ isRtl ? 'السرعة (كم/س)' : 'Speed (km/h)' }}</th>
                    <th>{{ isRtl ? 'الاتجاه (°)' : 'Heading (°)' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(pt, idx) in pagedRawPoints" :key="pt.gpsTime + '-' + idx">
                    <td>{{ (rawPage - 1) * RAW_PAGE_SIZE + idx + 1 }}</td>
                    <td dir="ltr">{{ pt.cairoTime || pt.gpsTime }}</td>
                    <td dir="ltr">{{ pt.lat.toFixed(6) }}</td>
                    <td dir="ltr">{{ pt.lng.toFixed(6) }}</td>
                    <td dir="ltr">{{ pt.speed }}</td>
                    <td dir="ltr">{{ Math.round(pt.direction) }}°</td>
                  </tr>
                  <tr v-if="analysis.points.length === 0">
                    <td colspan="6" class="gps-rc-empty-cell">
                      {{ hasLoadedTrack
                        ? (isRtl ? 'لا توجد نقاط GPS خلال هذا النطاق الزمني.' : 'No GPS track points returned for this period.')
                        : (isRtl ? 'اضغط "تحديث البيانات" لتحميل سجل الإحداثيات.' : 'Click "Load Report" to fetch raw GPS track points.') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ===============================================================
             REPORT 7: ACCOUNTS & DEVICE INVENTORY REPORT
             =============================================================== -->
        <template v-else-if="activeReportId === 'inventory'">
          <div class="gps-rc-table-card" style="margin-bottom:16px;">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'ملخص الحسابات الفرعية' : 'Account Summary' }} ({{ accountSummaryRows.length }})</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>{{ isRtl ? 'الحساب' : 'Account' }}</th>
                    <th>{{ isRtl ? 'الإجمالي' : 'Total' }}</th>
                    <th>{{ isRtl ? 'متصل' : 'Online' }}</th>
                    <th>{{ isRtl ? 'متحرك' : 'Moving' }}</th>
                    <th>{{ isRtl ? 'متوقف/خامل' : 'Parked/Idle' }}</th>
                    <th>{{ isRtl ? 'غير متصل' : 'Offline' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="acc in accountSummaryRows" :key="acc.target">
                    <td><strong>{{ acc.name }}</strong></td>
                    <td>{{ acc.total }}</td>
                    <td style="color:#16a34a;font-weight:700">{{ acc.online }}</td>
                    <td>{{ acc.moving }}</td>
                    <td>{{ acc.stationary }}</td>
                    <td style="color:#64748b">{{ acc.offline }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="gps-rc-table-card">
            <div class="gps-rc-card-head">
              <h3>{{ isRtl ? 'جرد الأجهزة والمركبات' : 'Device & Vehicle Inventory' }} ({{ filteredLiveVehicles.length }})</h3>
            </div>
            <div class="gps-rc-table-wrap">
              <table class="gps-rc-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{{ isRtl ? 'المركبة' : 'Vehicle' }}</th>
                    <th>IMEI</th>
                    <th>{{ isRtl ? 'الحساب' : 'Account' }}</th>
                    <th>{{ isRtl ? 'الطراز' : 'Model' }}</th>
                    <th>{{ isRtl ? 'تاريخ التفعيل' : 'Activated' }}</th>
                    <th>{{ isRtl ? 'تاريخ الانتهاء' : 'Expiration' }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(v, i) in filteredLiveVehicles" :key="v.key">
                    <td>{{ i + 1 }}</td>
                    <td>
                      <div class="gps-rc-veh-cell">
                        <span class="gps-rc-veh-icon" v-html="v.iconSvg"></span>
                        <span class="gps-rc-veh-name">{{ v.name }}</span>
                        <span v-if="v.plate" class="gps-rc-plate" dir="ltr">{{ v.plate }}</span>
                      </div>
                    </td>
                    <td><code>{{ v.imei }}</code></td>
                    <td>{{ v.accountName }}</td>
                    <td>{{ v.model || '-' }}</td>
                    <td dir="ltr">{{ v.activationTime || '-' }}</td>
                    <td dir="ltr">{{ v.expiration || '-' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Chart from 'chart.js/auto';
import {
  analyzeTrackData,
  cairoDaysAgoDateStr,
  cairoLocalToUtcDate,
  cairoTodayDateStr,
  formatDurationCompact,
  formatUtcDateForTrackSolid,
} from '../utils/gpsReportAnalytics.js';

const props = defineProps({
  isRtl: { type: Boolean, default: false },
  vehicles: { type: Array, default: () => [] },
  accountSummaryRows: { type: Array, default: () => [] },
  defaultImei: { type: String, default: '' },
  resolveApiUrl: { type: Function, required: true },
});

defineEmits(['locate-vehicle']);

const reportCategories = [
  {
    id: 'operational',
    labelEn: 'Operational & Live Status',
    labelAr: 'التشغيل والحالة المباشرة',
    reports: [
      {
        id: 'fleet-status',
        icon: '●',
        titleEn: 'Fleet Live Status',
        titleAr: 'الحالة المباشرة للأسطول',
        tagEn: 'Real-time snapshot',
        tagAr: 'لقطة مباشرة',
        descEn: 'Live operational overview of all tracked vehicles, speeds, fuel readings, and connection states.',
        descAr: 'نظرة تشغيلية مباشرة لجميع المركبات المتتبعة والسرعات وقراءات الوقود وحالات الاتصال.',
        requiresTrack: false,
      },
    ],
  },
  {
    id: 'trips-mileage',
    labelEn: 'Trips, Routes & Distance',
    labelAr: 'الرحلات والمسارات والمسافات',
    reports: [
      {
        id: 'trips',
        icon: '▸',
        titleEn: 'Trip & Route History',
        titleAr: 'تقرير الرحلات والمسارات',
        tagEn: 'TrackSolid track API',
        tagAr: 'سجل المسار الفعلي',
        descEn: 'Segmented vehicle trips computed from real TrackSolid Pro GPS telemetry (start, end, distance, duration, speeds).',
        descAr: 'رحلات المركبة المستخرجة من بيانات التتبع الفعلية (البداية، النهاية، المسافة، المدة، والسرعات).',
        requiresTrack: true,
      },
      {
        id: 'mileage',
        icon: '▮',
        titleEn: 'Daily Mileage & Distance',
        titleAr: 'تقرير المسافات اليومية',
        tagEn: 'Up to 7 days',
        tagAr: 'حتى 7 أيام',
        descEn: 'Daily distance breakdown, driving vs. stopped time, and average moving speed from real GPS tracks.',
        descAr: 'تفصيل المسافات اليومية ووقت القيادة مقابل التوقف ومتوسط السرعة من مسارات GPS الفعلية.',
        requiresTrack: true,
      },
    ],
  },
  {
    id: 'stops-speed',
    labelEn: 'Stops & Speed Analysis',
    labelAr: 'التوقفات وتحليل السرعة',
    reports: [
      {
        id: 'stops',
        icon: '■',
        titleEn: 'Parking & Stop Report',
        titleAr: 'تقرير التوقفات والانتظار',
        tagEn: 'Stationary intervals',
        tagAr: 'فترات التوقف',
        descEn: 'Every stationary/parked interval meeting your minimum stop threshold, with on-demand address lookup.',
        descAr: 'جميع فترات التوقف التي تتجاوز الحد المختار مع إمكانية استعلام العنوان عند الطلب.',
        requiresTrack: true,
      },
      {
        id: 'speed',
        icon: '▲',
        titleEn: 'Speed & Overspeed',
        titleAr: 'تقرير السرعة وتجاوز الحد',
        tagEn: 'Speed profile chart',
        tagAr: 'مخطط السرعة',
        descEn: 'Real GPS speed timeline and overspeed events exceeding your configured speed threshold.',
        descAr: 'المخطط الزمني للسرعة الفعلية وحوادث تجاوز حد السرعة المحدد.',
        requiresTrack: true,
      },
    ],
  },
  {
    id: 'history-inventory',
    labelEn: 'Historical Log & Inventory',
    labelAr: 'السجل التاريخي والجرد',
    reports: [
      {
        id: 'raw-track',
        icon: '≡',
        titleEn: 'Raw GPS Track Log',
        titleAr: 'سجل نقاط GPS التاريخي',
        tagEn: 'Paginated telemetry',
        tagAr: 'إحداثيات مفصلة',
        descEn: 'Full timestamped GPS coordinate, speed, and compass heading telemetry returned by TrackSolid Pro.',
        descAr: 'سجل الإحداثيات والسرعة والاتجاه بالتوقيت الفعلي من خادم TrackSolid Pro.',
        requiresTrack: true,
      },
      {
        id: 'inventory',
        icon: '◈',
        titleEn: 'Accounts & Device Inventory',
        titleAr: 'جرد الحسابات والأجهزة',
        tagEn: 'Fleet directory',
        tagAr: 'دليل الأسطول',
        descEn: 'Account hierarchy counts, device IMEIs, models, plates, activation and expiration dates.',
        descAr: 'ملخص الحسابات وأرقام IMEI والطرازات ولوحات المركبات وتواريخ التفعيل والانتهاء.',
        requiresTrack: false,
      },
    ],
  },
];

const allReportsFlat = reportCategories.flatMap((c) => c.reports);
const activeReportId = ref('fleet-status');
const showApiCoverage = ref(false);

const activeReportMeta = computed(
  () => allReportsFlat.find((r) => r.id === activeReportId.value) || allReportsFlat[0]
);

// Filters
const liveSearch = ref('');
const liveStatusFilter = ref('all');

function daysAgoDate(days) {
  return cairoDaysAgoDateStr(days);
}

const datePresets = [
  { key: 'today', labelEn: 'Today', labelAr: 'اليوم' },
  { key: 'yesterday', labelEn: 'Yesterday', labelAr: 'أمس' },
  { key: '3d', labelEn: '3 Days', labelAr: '3 أيام' },
  { key: '7d', labelEn: '7 Days', labelAr: '7 أيام' },
];

const activeDatePreset = ref('today');
const startDate = ref(daysAgoDate(0));
const endDate = ref(daysAgoDate(0));
const minStopMinutes = ref(2);
const speedLimitKmh = ref(80);
const selectedImei = ref('');

const trackableVehicles = computed(() =>
  props.vehicles.filter((v) => /^\d{10,20}$/.test(String(v.imei || '').trim()))
);

watch(
  [trackableVehicles, () => props.defaultImei],
  ([list, def]) => {
    if (selectedImei.value && list.some((v) => v.imei === selectedImei.value)) return;
    if (def && list.some((v) => v.imei === def)) {
      selectedImei.value = def;
    } else if (list.length > 0) {
      selectedImei.value = list[0].imei;
    }
  },
  { immediate: true }
);

function applyDatePreset(key) {
  activeDatePreset.value = key;
  if (key === 'today') {
    startDate.value = daysAgoDate(0);
    endDate.value = daysAgoDate(0);
  } else if (key === 'yesterday') {
    startDate.value = daysAgoDate(1);
    endDate.value = daysAgoDate(1);
  } else if (key === '3d') {
    startDate.value = daysAgoDate(2);
    endDate.value = daysAgoDate(0);
  } else if (key === '7d') {
    startDate.value = daysAgoDate(6);
    endDate.value = daysAgoDate(0);
  }
  if (activeReportMeta.value.requiresTrack) {
    loadTrackReport(false);
  }
}

// Live Fleet Status computed
const filteredLiveVehicles = computed(() => {
  const q = liveSearch.value.trim().toLowerCase();
  return props.vehicles.filter((v) => {
    if (activeReportId.value === 'fleet-status' && liveStatusFilter.value !== 'all') {
      if (v.stateClass !== liveStatusFilter.value) return false;
    }
    if (!q) return true;
    return (
      String(v.name || '').toLowerCase().includes(q) ||
      String(v.plate || '').toLowerCase().includes(q) ||
      String(v.imei || '').toLowerCase().includes(q) ||
      String(v.accountName || '').toLowerCase().includes(q)
    );
  });
});

const fleetStatusSummary = computed(() => {
  const list = props.vehicles;
  let moving = 0;
  let stationary = 0;
  let offline = 0;
  for (const v of list) {
    if (v.stateClass === 'online') moving++;
    else if (v.stateClass === 'parking' || v.stateClass === 'idling') stationary++;
    else offline++;
  }
  return { total: list.length, moving, stationary, offline };
});

// Real TrackSolid historical track fetch + in-memory cache
const trackCache = new Map();
const rawTrackPoints = ref([]);
const trackLoading = ref(false);
const trackError = ref('');
const hasLoadedTrack = ref(false);
const rawPage = ref(1);
const RAW_PAGE_SIZE = 50;

const resolvedAddresses = ref({});
const addressLoadingId = ref('');

async function loadTrackReport(forceRefresh = false) {
  trackError.value = '';
  const imei = String(selectedImei.value || '').trim();
  if (!/^\d{10,20}$/.test(imei)) {
    trackError.value = props.isRtl ? 'يرجى اختيار مركبة صالحة.' : 'Please select a valid vehicle.';
    return;
  }

  const startUtc = cairoLocalToUtcDate(startDate.value, '00:00:00');
  const endUtc = cairoLocalToUtcDate(endDate.value, '23:59:59');
  if (!startUtc || !endUtc || endUtc.getTime() <= startUtc.getTime()) {
    trackError.value = props.isRtl
      ? 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.'
      : 'End date must be on or after start date.';
    return;
  }
  if (endUtc.getTime() - startUtc.getTime() > 7 * 24 * 60 * 60 * 1000 + 60 * 1000) {
    trackError.value = props.isRtl
      ? 'الحد الأقصى لنطاق سجل TrackSolid التاريخي هو 7 أيام.'
      : 'TrackSolid historical track API supports a maximum range of 7 days.';
    return;
  }

  const beginTime = formatUtcDateForTrackSolid(startUtc);
  const endTime = formatUtcDateForTrackSolid(endUtc);

  const cacheKey = `${imei}|${beginTime}|${endTime}`;
  if (!forceRefresh && trackCache.has(cacheKey)) {
    rawTrackPoints.value = trackCache.get(cacheKey);
    hasLoadedTrack.value = true;
    rawPage.value = 1;
    return;
  }

  trackLoading.value = true;
  try {
    const qs = new URLSearchParams({ imei, beginTime, endTime });
    const url = props.resolveApiUrl(`/api/tracksolid/device-track?${qs.toString()}`);
    const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      let msg = data?.error || `HTTP ${res.status}`;
      if (res.status === 429) {
        const retrySec = Number(data?.retryAfterSeconds);
        const coolMin = Number(data?.cooldownMinutes);
        if (Number.isFinite(retrySec) && retrySec > 0) {
          msg += props.isRtl
            ? ` (يرجى إعادة المحاولة خلال ${Math.ceil(retrySec)} ثانية)`
            : ` (retry in ${Math.ceil(retrySec)}s)`;
        } else if (Number.isFinite(coolMin) && coolMin > 0) {
          msg += props.isRtl
            ? ` (يرجى الانتظار ${coolMin} دقيقة)`
            : ` (wait ${coolMin} min)`;
        }
      }
      throw new Error(msg);
    }
    const pts = Array.isArray(data?.result) ? data.result : Array.isArray(data?.data) ? data.data : [];
    trackCache.set(cacheKey, pts);
    rawTrackPoints.value = pts;
    hasLoadedTrack.value = true;
    rawPage.value = 1;
  } catch (err) {
    trackError.value = String(err?.message || 'Track request failed');
    rawTrackPoints.value = [];
  } finally {
    trackLoading.value = false;
  }
}

async function lookupStopAddress(stop) {
  if (!stop || addressLoadingId.value === stop.id) return;
  addressLoadingId.value = stop.id;
  try {
    const qs = new URLSearchParams({ lat: String(stop.lat), lon: String(stop.lng) });
    const url = props.resolveApiUrl(`/api/geocode/reverse?${qs.toString()}`);
    const res = await fetch(url, { credentials: 'same-origin' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.address) {
      resolvedAddresses.value = { ...resolvedAddresses.value, [stop.id]: data.address };
    } else {
      resolvedAddresses.value = {
        ...resolvedAddresses.value,
        [stop.id]: props.isRtl ? 'العنوان غير متاح' : 'Address unavailable',
      };
    }
  } catch {
    resolvedAddresses.value = {
      ...resolvedAddresses.value,
      [stop.id]: props.isRtl ? 'تعذر جلب العنوان' : 'Lookup failed',
    };
  } finally {
    addressLoadingId.value = '';
  }
}

const analysis = computed(() =>
  analyzeTrackData(rawTrackPoints.value, {
    minStopMinutes: minStopMinutes.value,
    speedLimitKmh: speedLimitKmh.value,
  })
);

const totalStopsDurationSec = computed(() =>
  analysis.value.stops.reduce((acc, s) => acc + s.durationSec, 0)
);
const longestStopSec = computed(() =>
  analysis.value.stops.reduce((max, s) => (s.durationSec > max ? s.durationSec : max), 0)
);

const rawTotalPages = computed(() => Math.max(1, Math.ceil(analysis.value.points.length / RAW_PAGE_SIZE)));
const pagedRawPoints = computed(() => {
  const start = (rawPage.value - 1) * RAW_PAGE_SIZE;
  return analysis.value.points.slice(start, start + RAW_PAGE_SIZE);
});

function fmtDur(sec) {
  return formatDurationCompact(sec, props.isRtl);
}

function selectReport(id) {
  activeReportId.value = id;
  const meta = allReportsFlat.find((r) => r.id === id);
  if (meta?.requiresTrack && !hasLoadedTrack.value && selectedImei.value) {
    loadTrackReport(false);
  }
}

// Export rows for current active report
const currentExportRows = computed(() => {
  switch (activeReportId.value) {
    case 'fleet-status':
      return filteredLiveVehicles.value.map((v) => ({
        vehicle: v.name,
        plate: v.plate || '',
        account: v.accountName,
        imei: v.imei,
        status: v.stateLabel,
        speed_kmh: v.speed,
        fuel: v.fuelDisplay,
        last_gps_time: v.gpsTime || '',
      }));
    case 'trips':
      return analysis.value.trips.map((tr) => ({
        trip_no: tr.index,
        start_time: tr.startTime,
        end_time: tr.endTime,
        duration_sec: tr.durationSec,
        distance_km: tr.distanceKm,
        avg_speed_kmh: tr.avgSpeedKmh,
        max_speed_kmh: tr.maxSpeedKmh,
        start_lat: tr.startLat,
        start_lng: tr.startLng,
        end_lat: tr.endLat,
        end_lng: tr.endLng,
      }));
    case 'mileage':
      return analysis.value.dailyMileage.map((d) => ({
        date: d.date,
        distance_km: d.distanceKm,
        driving_sec: d.drivingSec,
        stopped_sec: d.stoppedSec,
        avg_speed_kmh: d.avgSpeedKmh,
        max_speed_kmh: d.maxSpeedKmh,
        gps_points: d.points,
      }));
    case 'stops':
      return analysis.value.stops.map((s) => ({
        stop_no: s.index,
        start_time: s.startTime,
        end_time: s.endTime,
        duration_sec: s.durationSec,
        lat: s.lat,
        lng: s.lng,
        address: resolvedAddresses.value[s.id] || '',
      }));
    case 'speed':
      return analysis.value.overspeedEvents.map((e) => ({
        event_no: e.index,
        start_time: e.startTime,
        end_time: e.endTime,
        duration_sec: e.durationSec,
        peak_speed_kmh: e.peakSpeedKmh,
        limit_kmh: e.limitKmh,
        excess_kmh: e.excessKmh,
        lat: e.lat,
        lng: e.lng,
      }));
    case 'raw-track':
      return analysis.value.points.map((p) => ({
        timestamp_cairo: p.cairoTime || p.gpsTime,
        timestamp_utc: p.gpsTime,
        lat: p.lat,
        lng: p.lng,
        speed_kmh: p.speed,
        heading_deg: Math.round(p.direction),
      }));
    case 'inventory':
      return filteredLiveVehicles.value.map((v) => ({
        vehicle: v.name,
        plate: v.plate || '',
        imei: v.imei,
        account: v.accountName,
        model: v.model || '',
        activated: v.activationTime || '',
        expiration: v.expiration || '',
      }));
    default:
      return [];
  }
});

function exportReport(format) {
  const rows = currentExportRows.value;
  if (!rows.length) return;
  const stamp = cairoTodayDateStr();
  const baseName = `gps-report-${activeReportId.value}-${stamp}`;
  let blob;
  let filename;

  if (format === 'json') {
    blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json;charset=utf-8;' });
    filename = `${baseName}.json`;
  } else {
    const keys = Object.keys(rows[0]);
    const esc = (val) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = '\uFEFF' + [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
    blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    filename = `${baseName}.csv`;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Chart.js instances
const fleetChartCanvas = ref(null);
const tripsChartCanvas = ref(null);
const mileageChartCanvas = ref(null);
const speedChartCanvas = ref(null);
let activeChart = null;

function destroyChart() {
  if (activeChart) {
    activeChart.destroy();
    activeChart = null;
  }
}

async function renderCurrentChart() {
  destroyChart();
  await nextTick();

  if (activeReportId.value === 'fleet-status' && fleetChartCanvas.value) {
    const s = fleetStatusSummary.value;
    activeChart = new Chart(fleetChartCanvas.value, {
      type: 'doughnut',
      data: {
        labels: props.isRtl
          ? ['متحركة', 'متوقفة / خاملة', 'غير متصلة']
          : ['Moving', 'Parked / Idle', 'Offline'],
        datasets: [
          {
            data: [s.moving, s.stationary, s.offline],
            backgroundColor: ['#16a34a', '#f59e0b', '#94a3b8'],
            borderWidth: 2,
            borderColor: '#ffffff',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
      },
    });
  } else if (activeReportId.value === 'trips' && tripsChartCanvas.value && analysis.value.trips.length > 0) {
    activeChart = new Chart(tripsChartCanvas.value, {
      type: 'bar',
      data: {
        labels: analysis.value.trips.map((tr) => (props.isRtl ? `رحلة ${tr.index}` : `Trip ${tr.index}`)),
        datasets: [
          {
            label: props.isRtl ? 'المسافة (كم)' : 'Distance (km)',
            data: analysis.value.trips.map((tr) => tr.distanceKm),
            backgroundColor: '#2563eb',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
  } else if (activeReportId.value === 'mileage' && mileageChartCanvas.value && analysis.value.dailyMileage.length > 0) {
    activeChart = new Chart(mileageChartCanvas.value, {
      type: 'bar',
      data: {
        labels: analysis.value.dailyMileage.map((d) => d.date),
        datasets: [
          {
            label: props.isRtl ? 'المسافة اليومية (كم)' : 'Daily Distance (km)',
            data: analysis.value.dailyMileage.map((d) => d.distanceKm),
            backgroundColor: '#0284c7',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
  } else if (activeReportId.value === 'speed' && speedChartCanvas.value && analysis.value.points.length > 0) {
    // Downsample to max 120 chart points for smooth rendering
    const pts = analysis.value.points;
    const step = Math.max(1, Math.ceil(pts.length / 120));
    const sampled = pts.filter((_, idx) => idx % step === 0);
    activeChart = new Chart(speedChartCanvas.value, {
      type: 'line',
      data: {
        labels: sampled.map((p) => (p.cairoTime || p.gpsTime).slice(11, 16) || p.gpsTime),
        datasets: [
          {
            label: props.isRtl ? 'السرعة (كم/س)' : 'Speed (km/h)',
            data: sampled.map((p) => p.speed),
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.12)',
            fill: true,
            tension: 0.25,
            pointRadius: 1.5,
          },
          {
            label: props.isRtl ? `حد السرعة (${speedLimitKmh.value})` : `Limit (${speedLimitKmh.value})`,
            data: sampled.map(() => speedLimitKmh.value),
            borderColor: '#dc2626',
            borderDash: [5, 5],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true } },
      },
    });
  }
}

watch(
  [activeReportId, analysis, fleetStatusSummary, () => props.isRtl, speedLimitKmh, trackLoading],
  () => {
    if (!trackLoading.value) renderCurrentChart();
  }
);

onMounted(() => {
  renderCurrentChart();
});

onBeforeUnmount(() => {
  destroyChart();
});
</script>

<style scoped>
.gps-rc-shell {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  background: #f4f6fa;
  color: #1e293b;
  overflow: hidden;
}

.gps-rc-nav {
  width: 264px;
  flex: 0 0 264px;
  background: #ffffff;
  border-inline-end: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.gps-rc-nav-header {
  padding: 16px 16px 12px;
  border-bottom: 1px solid #eef2f6;
}

.gps-rc-nav-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.gps-rc-nav-badge {
  background: #1d4ed8;
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 5px;
  letter-spacing: 0.04em;
}

.gps-rc-nav-header h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.gps-rc-nav-sub {
  margin: 6px 0 0;
  font-size: 11.5px;
  color: #64748b;
  line-height: 1.4;
}

.gps-rc-nav-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 10px 10px 16px;
}

.gps-rc-cat-group {
  margin-bottom: 14px;
}

.gps-rc-cat-label {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
  padding: 4px 8px 6px;
}

.gps-rc-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  margin-bottom: 4px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  cursor: pointer;
  text-align: start;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.gps-rc-item:hover {
  background: #f1f5f9;
}

.gps-rc-item.active {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.gps-rc-item-icon {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: #f1f5f9;
  color: #334155;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}

.gps-rc-item.active .gps-rc-item-icon {
  background: #2563eb;
  color: #ffffff;
}

.gps-rc-item-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.gps-rc-item-title {
  font-size: 12.5px;
  font-weight: 600;
  color: #0f172a;
}

.gps-rc-item-meta {
  font-size: 11px;
  color: #64748b;
}

.gps-rc-api-note {
  margin-top: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  background: #f8fafc;
  overflow: hidden;
}

.gps-rc-api-toggle {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 10px;
  background: transparent;
  border: none;
  font-size: 11.5px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
}

.gps-rc-api-details {
  padding: 0 10px 10px;
  border-top: 1px solid #e2e8f0;
}

.gps-rc-api-p {
  margin: 8px 0 0;
  font-size: 11px;
  color: #475569;
  line-height: 1.45;
}

.gps-rc-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.gps-rc-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding: 16px 20px 12px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  flex-wrap: wrap;
}

.gps-rc-header-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.gps-rc-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}

.gps-rc-source-pill {
  font-size: 11px;
  font-weight: 600;
  color: #1e40af;
  background: #dbeafe;
  padding: 3px 9px;
  border-radius: 999px;
}

.gps-rc-header-desc {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: #64748b;
}

.gps-rc-header-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.gps-rc-filters {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 20px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.gps-rc-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: #475569;
}

.gps-rc-field-wide {
  min-width: 240px;
  flex: 1 1 240px;
  max-width: 360px;
}

.gps-rc-input,
.gps-rc-select {
  height: 34px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #ffffff;
  color: #0f172a;
  font-size: 12.5px;
}

.gps-rc-preset-row {
  display: flex;
  gap: 4px;
}

.gps-rc-preset-btn {
  height: 34px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.gps-rc-preset-btn.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.gps-rc-btn {
  height: 34px;
  padding: 0 14px;
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
}

.gps-rc-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.gps-rc-btn-primary {
  background: #2563eb;
  color: #ffffff;
}

.gps-rc-btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.gps-rc-btn-secondary {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #334155;
}

.gps-rc-btn-secondary:hover:not(:disabled) {
  background: #f1f5f9;
}

.gps-rc-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 16px 20px 28px;
}

.gps-rc-banner {
  padding: 12px 14px;
  border-radius: 9px;
  margin-bottom: 14px;
  font-size: 12.5px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.gps-rc-banner-error {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
}

.gps-rc-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  color: #475569;
  font-size: 13px;
}

.gps-rc-spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #cbd5e1;
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: gpsRcSpin 0.8s linear infinite;
  margin-bottom: 10px;
}

@keyframes gpsRcSpin {
  to { transform: rotate(360deg); }
}

.gps-rc-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}

.gps-rc-kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-top: 3px solid #94a3b8;
}

.gps-rc-kpi-card.is-blue { border-top-color: #2563eb; }
.gps-rc-kpi-card.is-green { border-top-color: #16a34a; }
.gps-rc-kpi-card.is-amber { border-top-color: #f59e0b; }
.gps-rc-kpi-card.is-red { border-top-color: #dc2626; }
.gps-rc-kpi-card.is-slate { border-top-color: #64748b; }

.gps-rc-kpi-label {
  font-size: 11.5px;
  color: #64748b;
  font-weight: 600;
}

.gps-rc-kpi-val {
  font-size: 20px;
  font-weight: 700;
  color: #0f172a;
}

.gps-rc-chart-card,
.gps-rc-table-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  margin-bottom: 16px;
  overflow: hidden;
}

.gps-rc-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #eef2f6;
}

.gps-rc-card-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.gps-rc-chart-wrap {
  height: 240px;
  padding: 12px 16px;
  position: relative;
}

.gps-rc-chart-sm {
  height: 210px;
  max-width: 420px;
  margin: 0 auto;
}

.gps-rc-table-wrap {
  overflow-x: auto;
}

.gps-rc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.gps-rc-table th {
  background: #f8fafc;
  color: #475569;
  font-weight: 700;
  text-align: start;
  padding: 10px 12px;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.gps-rc-table td {
  padding: 9px 12px;
  border-bottom: 1px solid #f1f5f9;
  color: #1e293b;
  vertical-align: middle;
}

.gps-rc-table tbody tr:hover {
  background: #f8fafc;
}

.gps-rc-veh-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.gps-rc-veh-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.gps-rc-veh-icon :deep(svg) {
  max-width: 22px;
  max-height: 22px;
  width: auto;
  height: auto;
}

.gps-rc-veh-name {
  font-weight: 600;
  color: #0f172a;
}

.gps-rc-plate {
  font-size: 11px;
  font-weight: 600;
  color: #1e3a8a;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 1px 6px;
  border-radius: 4px;
}

.gps-rc-status-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}

.gps-rc-status-pill.st-online { background: #dcfce7; color: #166534; }
.gps-rc-status-pill.st-parking { background: #fef3c7; color: #92400e; }
.gps-rc-status-pill.st-idling { background: #e0f2fe; color: #075985; }
.gps-rc-status-pill.st-offline,
.gps-rc-status-pill.st-notactive { background: #f1f5f9; color: #475569; }

.gps-rc-link-btn {
  background: transparent;
  border: none;
  color: #2563eb;
  font-weight: 600;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.gps-rc-link-btn:hover {
  text-decoration: underline;
}

.gps-rc-coord-cell {
  font-family: var(--font-mono, monospace);
  font-size: 11px;
  color: #475569;
}

.gps-rc-empty-cell {
  text-align: center;
  padding: 28px 16px !important;
  color: #64748b;
}

.gps-rc-pager {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #475569;
}

@media (max-width: 900px) {
  .gps-rc-shell {
    flex-direction: column;
  }
  .gps-rc-nav {
    width: 100%;
    flex: 0 0 auto;
    max-height: 220px;
    border-inline-end: none;
    border-bottom: 1px solid #e2e8f0;
  }
}
</style>
