<template>
  <div class="gf-root" :dir="isRtl ? 'rtl' : 'ltr'" data-testid="geofences-view">
    <!-- Persistence Mode Banner -->
    <div
      class="gf-banner"
      :class="storageMode === 'backend' ? 'synced' : 'local'"
      role="status"
      data-testid="geofence-storage-banner"
    >
      <GpsIcon :name="storageMode === 'backend' ? 'check' : 'bell'" :size="16" />
      <div class="gf-banner-text">
        <b v-if="storageMode === 'backend'">
          {{ isRtl ? 'متصل بخادم السياج الجغرافي' : 'Connected to Geofence Backend API' }}
        </b>
        <b v-else>
          {{ isRtl ? 'وضع المسودة المحلية (غير محفوظ على الخادم)' : 'Local Browser Draft Mode — Not Saved on Server' }}
        </b>
        <span v-if="storageMode === 'backend'">
          {{ isRtl ? 'يتم حفظ جميع التعديلات ومزامنتها مع الخادم.' : 'Geofence definitions are persisted and synced with the backend.' }}
        </span>
        <span v-else>
          {{ isRtl
            ? 'لا توجد نقاط نهاية خلفية مفعّلة بعد (/api/geofences). يتم حفظ السياج الجغرافي محليًا في متصفحك فقط لتجربة الرسم والتعيين والإدارة.'
            : 'Backend /api/geofences endpoints are not live yet. Geofences created here are saved locally in this browser only and are not synced to the server.' }}
        </span>
      </div>
      <span class="gf-mode-pill" data-testid="geofence-mode-pill">
        {{ storageMode === 'backend' ? (isRtl ? 'خادم مباشر' : 'Server Synced') : (isRtl ? 'مسودة محلية' : 'Local Draft') }}
      </span>
    </div>

    <!-- Action Feedback Banner -->
    <div
      v-if="feedback"
      class="gf-banner"
      :class="feedback.type === 'error' ? 'error' : 'synced'"
      role="status"
      data-testid="geofence-feedback-banner"
    >
      <span>{{ feedback.message }}</span>
    </div>

    <!-- KPI Ribbon -->
    <section class="gf-kpis">
      <div class="gf-kpi blue">
        <small>{{ isRtl ? 'إجمالي الأسيجة الجغرافية' : 'Total Geofences' }}</small>
        <b>{{ geofences.length }}</b>
        <span>{{ storageMode === 'backend' ? (isRtl ? 'محفوظة على الخادم' : 'Server records') : (isRtl ? 'مسودات محلية' : 'Local browser drafts') }}</span>
      </div>
      <div class="gf-kpi green">
        <small>{{ isRtl ? 'الأسيجة المفعّلة' : 'Active Geofences' }}</small>
        <b>{{ activeCount }}</b>
        <span>{{ isRtl ? `${geofences.length - activeCount} معطّل` : `${geofences.length - activeCount} disabled` }}</span>
      </div>
      <div class="gf-kpi">
        <small>{{ isRtl ? 'المركبات المصرّح بها المعينة' : 'Assigned Vehicles' }}</small>
        <b>{{ assignedVehicleCount }} / {{ authorizedVehicles.length }}</b>
        <span>{{ isRtl ? 'نطاق الأسطول المعتمد فقط' : 'Authorized fleet scope only' }}</span>
      </div>
      <div class="gf-kpi amber">
        <small>{{ isRtl ? 'أحداث الدخول / الخروج' : 'Entry / Exit Events' }}</small>
        <b>{{ eventsAvailable ? events.length : '--' }}</b>
        <span>{{ eventsAvailable ? (isRtl ? 'سجل الخادم المباشر' : 'Live backend feed') : (isRtl ? 'يتطلب محرك الخادم' : 'Requires backend engine') }}</span>
      </div>
    </section>

    <!-- Main Workspace: Interactive Map + Create/Edit Panel -->
    <section class="gf-workspace">
      <!-- Left: Interactive Leaflet Map -->
      <div class="gf-card gf-map-card">
        <div class="gf-card-head">
          <div>
            <h3>{{ isRtl ? 'خريطة السياج الجغرافي التفاعلية' : 'Interactive Geofence Map' }}</h3>
            <small class="gf-muted">
              {{ drawHelpText }}
            </small>
          </div>
          <div class="gf-map-toolbar">
            <button
              type="button"
              class="gf-btn sm"
              :class="{ active: drawMode === 'circle' }"
              data-testid="draw-circle-btn"
              @click="startDraw('circle')"
            >
              {{ isRtl ? 'رسم دائرة' : 'Draw Circle' }}
            </button>
            <button
              type="button"
              class="gf-btn sm"
              :class="{ active: drawMode === 'polygon' }"
              data-testid="draw-polygon-btn"
              @click="startDraw('polygon')"
            >
              {{ isRtl ? 'رسم مضلع' : 'Draw Polygon' }}
            </button>
            <button
              v-if="drawMode === 'polygon' && form.polygonCoords.length > 0"
              type="button"
              class="gf-btn sm"
              data-testid="undo-vertex-btn"
              @click="undoPolygonVertex"
            >
              {{ isRtl ? 'تراجع نقطة' : 'Undo Point' }}
            </button>
            <button
              v-if="drawMode === 'polygon' && form.polygonCoords.length >= 3"
              type="button"
              class="gf-btn sm primary"
              data-testid="finish-polygon-btn"
              @click="finishPolygonDraw"
            >
              {{ isRtl ? 'إنهاء المضلع' : 'Finish Polygon' }}
            </button>
            <button
              v-if="drawMode !== 'idle'"
              type="button"
              class="gf-btn sm"
              data-testid="cancel-draw-btn"
              @click="drawMode = 'idle'"
            >
              {{ isRtl ? 'إلغاء الرسم' : 'Stop Drawing' }}
            </button>
            <button
              type="button"
              class="gf-btn sm"
              data-testid="gf-layer-toggle-btn"
              @click="toggleBaseLayer"
            >
              {{ mapLayer === 'osm' ? (isRtl ? 'قمر صناعي' : 'Satellite') : 'OpenStreetMap' }}
            </button>
          </div>
        </div>

        <div class="gf-map-wrap">
          <div ref="mapEl" class="gf-map" data-testid="geofence-map"></div>
        </div>
      </div>

      <!-- Right: Create / Edit Form -->
      <div class="gf-card gf-form-card" data-testid="geofence-form-card">
        <div class="gf-card-head">
          <div>
            <h3>
              {{ editingId
                ? (isRtl ? 'تعديل السياج الجغرافي' : 'Edit Geofence')
                : (isRtl ? 'إنشاء سياج جغرافي جديد' : 'Create Geofence') }}
            </h3>
            <small class="gf-muted">
              {{ editingId
                ? (isRtl ? 'عدّل البيانات أو الشكل على الخريطة ثم احفظ' : 'Adjust fields or geometry on the map, then save')
                : (isRtl ? 'ارسم دائرة أو مضلعاً على الخريطة وعيّن المركبات' : 'Draw a circle or polygon on the map and assign vehicles') }}
            </small>
          </div>
          <button v-if="editingId" type="button" class="gf-btn sm" data-testid="cancel-edit-btn" @click="resetForm">
            {{ isRtl ? 'إلغاء التعديل' : 'New Geofence' }}
          </button>
        </div>

        <form class="gf-form" @submit.prevent="submitForm">
          <label class="gf-field">
            <span>{{ isRtl ? 'اسم السياج الجغرافي *' : 'Geofence Name *' }}</span>
            <input
              v-model.trim="form.name"
              type="text"
              maxlength="80"
              :placeholder="isRtl ? 'مثال: مستودع 6 أكتوبر' : 'e.g. 6th of October Depot'"
              data-testid="gf-name-input"
            />
          </label>

          <div class="gf-row-2">
            <label class="gf-field">
              <span>{{ isRtl ? 'نوع الشكل' : 'Shape Type' }}</span>
              <select v-model="form.shapeType" data-testid="gf-shape-select" @change="onShapeSelectChange">
                <option value="circle">{{ isRtl ? 'دائرة (Circle)' : 'Circle' }}</option>
                <option value="polygon">{{ isRtl ? 'مضلع (Polygon)' : 'Polygon' }}</option>
              </select>
            </label>

            <label class="gf-field">
              <span>{{ isRtl ? 'قاعدة التنبيه' : 'Trigger Rule' }}</span>
              <select v-model="form.triggerOn" data-testid="gf-trigger-select">
                <option value="both">{{ isRtl ? 'دخول وخروج' : 'Enter & Exit' }}</option>
                <option value="enter">{{ isRtl ? 'الدخول فقط' : 'Enter Only' }}</option>
                <option value="exit">{{ isRtl ? 'الخروج فقط' : 'Exit Only' }}</option>
              </select>
            </label>
          </div>

          <!-- Circle Controls -->
          <div v-if="form.shapeType === 'circle'" class="gf-geom-box">
            <div class="gf-geom-row">
              <span>{{ isRtl ? 'المركز:' : 'Center:' }}</span>
              <b data-testid="gf-circle-center">
                {{ form.centerLat !== null ? `${form.centerLat.toFixed(5)}, ${form.centerLng.toFixed(5)}` : (isRtl ? 'انقر على الخريطة' : 'Click map to place') }}
              </b>
            </div>
            <label class="gf-field" style="margin-top:6px;">
              <span>{{ isRtl ? `نصف القطر: ${form.radiusM} متر` : `Radius: ${form.radiusM} m` }}</span>
              <div class="gf-radius-row">
                <input
                  v-model.number="form.radiusM"
                  type="range"
                  min="50"
                  max="20000"
                  step="50"
                  data-testid="gf-radius-range"
                  @input="redrawDraftOverlay"
                />
                <input
                  v-model.number="form.radiusM"
                  type="number"
                  min="50"
                  max="100000"
                  step="50"
                  class="gf-radius-num"
                  data-testid="gf-radius-input"
                  @input="redrawDraftOverlay"
                />
              </div>
            </label>
          </div>

          <!-- Polygon Controls -->
          <div v-else class="gf-geom-box">
            <div class="gf-geom-row">
              <span>{{ isRtl ? 'نقاط المضلع:' : 'Polygon Vertices:' }}</span>
              <b data-testid="gf-polygon-count">{{ form.polygonCoords.length }} {{ isRtl ? 'نقاط' : 'points' }}</b>
            </div>
            <small class="gf-muted">
              {{ form.polygonCoords.length < 3
                ? (isRtl ? 'انقر على الخريطة لإضافة 3 نقاط على الأقل.' : 'Click on the map to add at least 3 vertices.')
                : (isRtl ? 'الشكل جاهز للحفظ أو يمكنك إضافة نقاط أخرى.' : 'Polygon ready to save, or click map to add more vertices.') }}
            </small>
          </div>

          <!-- Color + Status -->
          <div class="gf-row-2" style="align-items:center;">
            <div class="gf-field">
              <span>{{ isRtl ? 'اللون' : 'Color' }}</span>
              <div class="gf-colors">
                <button
                  v-for="c in COLOR_PRESETS"
                  :key="c"
                  type="button"
                  class="gf-color-dot"
                  :class="{ selected: form.color === c }"
                  :style="{ background: c }"
                  :aria-label="c"
                  @click="form.color = c; redrawDraftOverlay()"
                ></button>
              </div>
            </div>

            <label class="gf-switch-field">
              <input v-model="form.isActive" type="checkbox" data-testid="gf-active-checkbox" />
              <span>{{ isRtl ? 'تفعيل السياج' : 'Geofence Enabled' }}</span>
            </label>
          </div>

          <!-- Assign Authorized Vehicles -->
          <div class="gf-field">
            <span>{{ isRtl ? 'تعيين المركبات المصرّح بها' : 'Assign Authorized Vehicles' }}</span>
            <div class="gf-veh-list" data-testid="gf-vehicle-assign-list">
              <label v-for="v in authorizedVehicles" :key="v.imei" class="gf-veh-check">
                <input
                  type="checkbox"
                  :value="v.imei"
                  v-model="form.assignedImeis"
                  :data-testid="`gf-assign-${v.imei}`"
                />
                <div class="gf-veh-meta">
                  <b>{{ v.name }}</b>
                  <small>{{ v.plate }} &middot; {{ v.imei }}</small>
                </div>
              </label>
            </div>
          </div>

          <label class="gf-field">
            <span>{{ isRtl ? 'ملاحظات (اختياري)' : 'Description / Notes (optional)' }}</span>
            <input
              v-model.trim="form.notes"
              type="text"
              maxlength="160"
              :placeholder="isRtl ? 'وصف المنطقة أو ساعات السماح' : 'Zone description or operational notes'"
              data-testid="gf-notes-input"
            />
          </label>

          <p v-if="formError" class="gf-form-error" data-testid="gf-form-error">{{ formError }}</p>

          <div class="gf-form-actions">
            <button type="submit" class="gf-btn primary" :disabled="saving" data-testid="gf-save-btn">
              {{ editingId
                ? (isRtl ? 'حفظ التعديلات' : 'Save Changes')
                : (isRtl ? 'إنشاء السياج الجغرافي' : 'Create Geofence') }}
            </button>
            <button type="button" class="gf-btn" data-testid="gf-clear-btn" @click="resetForm">
              {{ isRtl ? 'مسح' : 'Clear' }}
            </button>
          </div>
        </form>
      </div>
    </section>

    <!-- Geofence Management Table -->
    <section class="gf-card" data-testid="geofence-table-card">
      <div class="gf-card-head">
        <div>
          <h3>{{ isRtl ? 'إدارة الأسيجة الجغرافية' : 'Geofence Management' }} ({{ filteredGeofences.length }})</h3>
          <small class="gf-muted">
            {{ isRtl ? 'ابحث، صفّ، فعّل/عطّل، أو عدّل أي سياج جغرافي' : 'Search, filter, enable/disable, inspect on map, edit, or remove geofences' }}
          </small>
        </div>
        <div class="gf-table-filters">
          <input
            v-model.trim="searchQuery"
            type="search"
            class="gf-filter-input"
            :placeholder="isRtl ? 'بحث بالاسم أو المركبة...' : 'Search by name or vehicle...'"
            data-testid="gf-search-input"
          />
          <select v-model="shapeFilter" class="gf-filter-select" data-testid="gf-shape-filter">
            <option value="all">{{ isRtl ? 'كل الأشكال' : 'All Shapes' }}</option>
            <option value="circle">{{ isRtl ? 'دائرة' : 'Circle' }}</option>
            <option value="polygon">{{ isRtl ? 'مضلع' : 'Polygon' }}</option>
          </select>
          <select v-model="statusFilter" class="gf-filter-select" data-testid="gf-status-filter">
            <option value="all">{{ isRtl ? 'كل الحالات' : 'All Statuses' }}</option>
            <option value="active">{{ isRtl ? 'مفعّل' : 'Active' }}</option>
            <option value="disabled">{{ isRtl ? 'معطّل' : 'Disabled' }}</option>
          </select>
        </div>
      </div>

      <div v-if="filteredGeofences.length === 0" class="gf-empty" data-testid="gf-table-empty">
        <b>{{ geofences.length === 0 ? (isRtl ? 'لا توجد أسيجة جغرافية بعد' : 'No Geofences Created Yet') : (isRtl ? 'لا توجد نتائج مطابقة' : 'No Matching Geofences') }}</b>
        <span>
          {{ geofences.length === 0
            ? (isRtl ? 'استخدم أدوات الرسم على الخريطة أعلاه لإنشاء أول سياج جغرافي.' : 'Use Draw Circle or Draw Polygon on the map above to create your first geofence.')
            : (isRtl ? 'جرّب تغيير معايير البحث أو التصفية.' : 'Try adjusting your search or filter criteria.') }}
        </span>
      </div>

      <div v-else class="gf-table-wrap">
        <table class="gf-table" data-testid="geofence-table">
          <thead>
            <tr>
              <th>{{ isRtl ? 'الاسم' : 'Geofence' }}</th>
              <th>{{ isRtl ? 'الشكل والأبعاد' : 'Shape & Size' }}</th>
              <th>{{ isRtl ? 'المركبات المعينة' : 'Assigned Vehicles' }}</th>
              <th>{{ isRtl ? 'القاعدة' : 'Trigger' }}</th>
              <th>{{ isRtl ? 'المزامنة' : 'Storage' }}</th>
              <th>{{ isRtl ? 'الحالة' : 'Enabled' }}</th>
              <th>{{ isRtl ? 'إجراءات' : 'Actions' }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in filteredGeofences" :key="g.id" :data-testid="`gf-row-${g.id}`">
              <td>
                <div class="gf-name-cell">
                  <span class="gf-swatch" :style="{ background: g.color || '#236CA6' }"></span>
                  <div>
                    <b>{{ g.name }}</b>
                    <small v-if="g.notes">{{ g.notes }}</small>
                  </div>
                </div>
              </td>
              <td>
                <span class="gf-pill neutral">
                  {{ g.shapeType === 'circle'
                    ? (isRtl ? `دائرة · ${g.radiusM} م` : `Circle · ${g.radiusM} m`)
                    : (isRtl ? `مضلع · ${(g.polygonCoords || []).length} نقاط` : `Polygon · ${(g.polygonCoords || []).length} pts`) }}
                </span>
              </td>
              <td>
                <div class="gf-assigned-tags">
                  <span v-if="!g.assignedImeis || g.assignedImeis.length === 0" class="gf-muted">
                    {{ isRtl ? 'غير معين' : 'Unassigned' }}
                  </span>
                  <span v-for="imei in (g.assignedImeis || [])" :key="imei" class="gf-pill blue">
                    {{ vehicleNameByImei(imei) }}
                  </span>
                </div>
              </td>
              <td>{{ formatTrigger(g.triggerOn) }}</td>
              <td>
                <span class="gf-pill" :class="g.syncState === 'synced' ? 'green' : 'amber'">
                  {{ g.syncState === 'synced' ? (isRtl ? 'محفوظ بالخادم' : 'Synced') : (isRtl ? 'مسودة محلية' : 'Local Draft') }}
                </span>
              </td>
              <td>
                <button
                  type="button"
                  role="switch"
                  :aria-checked="g.isActive"
                  class="gf-switch"
                  :class="{ on: g.isActive }"
                  :data-testid="`gf-toggle-${g.id}`"
                  @click="toggleGeofenceActive(g)"
                >
                  <span class="gf-switch-thumb"></span>
                </button>
              </td>
              <td>
                <div class="gf-row-actions">
                  <button type="button" class="gf-btn sm" :data-testid="`gf-focus-${g.id}`" @click="focusGeofence(g)">
                    {{ isRtl ? 'عرض' : 'Focus' }}
                  </button>
                  <button type="button" class="gf-btn sm" :data-testid="`gf-edit-${g.id}`" @click="startEdit(g)">
                    {{ isRtl ? 'تعديل' : 'Edit' }}
                  </button>
                  <button type="button" class="gf-btn sm danger" :data-testid="`gf-delete-${g.id}`" @click="deleteGeofence(g)">
                    {{ isRtl ? 'حذف' : 'Delete' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Prepared Entry/Exit Events & Alert Rules Section -->
    <section class="gf-card" data-testid="geofence-events-card">
      <div class="gf-card-head">
        <div>
          <h3>{{ isRtl ? 'أحداث الدخول والخروج وتنبيهات السياج' : 'Entry / Exit Events & Alert Rules' }}</h3>
          <small class="gf-muted">
            {{ isRtl ? 'جاهزة للربط مع محرك اكتشاف الدخول والخروج على الخادم' : 'Prepared UI for server-side ENTER / EXIT detection and alert rules' }}
          </small>
        </div>
        <div class="gf-tabs">
          <button
            type="button"
            class="gf-btn sm"
            :class="{ active: bottomTab === 'events' }"
            data-testid="gf-tab-events"
            @click="bottomTab = 'events'"
          >
            {{ isRtl ? 'سجل الدخول والخروج' : 'Entry / Exit Events' }}
          </button>
          <button
            type="button"
            class="gf-btn sm"
            :class="{ active: bottomTab === 'alerts' }"
            data-testid="gf-tab-alerts"
            @click="bottomTab = 'alerts'"
          >
            {{ isRtl ? 'قواعد التنبيهات' : 'Alert Rules' }}
          </button>
        </div>
      </div>

      <template v-if="bottomTab === 'events'">
        <div class="gf-table-filters" style="margin-bottom:10px;">
          <select v-model="eventVehicleFilter" class="gf-filter-select" data-testid="gf-event-vehicle-filter" @change="loadEvents">
            <option value="all">{{ isRtl ? 'كل المركبات المصرّح بها' : 'All Authorized Vehicles' }}</option>
            <option v-for="v in authorizedVehicles" :key="v.imei" :value="v.imei">{{ v.name }}</option>
          </select>
          <select v-model="eventGeofenceFilter" class="gf-filter-select" data-testid="gf-event-geofence-filter" @change="loadEvents">
            <option value="all">{{ isRtl ? 'كل الأسيجة' : 'All Geofences' }}</option>
            <option v-for="g in geofences" :key="g.id" :value="g.id">{{ g.name }}</option>
          </select>
          <button type="button" class="gf-btn sm" data-testid="gf-refresh-events-btn" @click="loadEvents">
            {{ isRtl ? 'تحديث الأحداث' : 'Refresh Events' }}
          </button>
        </div>

        <div v-if="!eventsAvailable" class="gf-empty" data-testid="gf-events-unavailable">
          <b>{{ isRtl ? 'بانتظار محرك الخادم لاكتشاف الدخول والخروج' : 'Awaiting Backend Geofence Detection Engine' }}</b>
          <span>
            {{ isRtl
              ? 'لم يتم تزويد بيانات أحداث حقيقية من /api/geofences/events بعد. لا يتم توليد أو عرض أي أحداث دخول/خروج وهمية.'
              : 'Live ENTER / EXIT events require the backend detection engine (/api/geofences/events). Zero fabricated or mock events are displayed.' }}
          </span>
        </div>

        <div v-else-if="events.length === 0" class="gf-empty">
          <b>{{ isRtl ? 'لا توجد أحداث دخول أو خروج مسجلة' : 'No Entry / Exit Events Recorded' }}</b>
          <span>{{ isRtl ? 'لم تعبر المركبات المعينة حدود الأسيجة في الفترة المحددة.' : 'No assigned vehicle crossed a geofence boundary in the selected filter.' }}</span>
        </div>

        <div v-else class="gf-table-wrap">
          <table class="gf-table">
            <thead>
              <tr>
                <th>{{ isRtl ? 'الوقت' : 'Timestamp' }}</th>
                <th>{{ isRtl ? 'الحدث' : 'Event' }}</th>
                <th>{{ isRtl ? 'السياج' : 'Geofence' }}</th>
                <th>{{ isRtl ? 'المركبة' : 'Vehicle' }}</th>
                <th>{{ isRtl ? 'الإحداثيات' : 'Coordinates' }}</th>
                <th>{{ isRtl ? 'السرعة' : 'Speed' }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="ev in events" :key="ev.id">
                <td>{{ ev.occurredAt || ev.timestamp }}</td>
                <td>
                  <span class="gf-pill" :class="ev.eventType === 'ENTER' ? 'green' : 'amber'">{{ ev.eventType }}</span>
                </td>
                <td>{{ ev.geofenceName || ev.geofenceId }}</td>
                <td>{{ vehicleNameByImei(ev.imei) }}</td>
                <td>{{ Number(ev.lat).toFixed(5) }}, {{ Number(ev.lng).toFixed(5) }}</td>
                <td>{{ ev.speed ?? '--' }} km/h</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <template v-else>
        <div class="gf-alerts-summary" data-testid="gf-alert-rules-panel">
          <p class="gf-muted" style="margin:0 0 8px 0;">
            {{ isRtl
              ? 'ملخص قواعد التنبيه المعدّة لكل سياج جغرافي (تُفعّل الإشعارات الفورية عند ربط محرك الخادم):'
              : 'Configured trigger rules per geofence (live push/toast alerts activate automatically once the backend detection engine is connected):' }}
          </p>
          <div v-if="geofences.length === 0" class="gf-empty">
            <b>{{ isRtl ? 'لا توجد قواعد تنبيه بعد' : 'No Alert Rules Configured' }}</b>
            <span>{{ isRtl ? 'أنشئ سياجاً جغرافياً وعيّن قاعدة الدخول/الخروج أولاً.' : 'Create a geofence and select Enter / Exit trigger rules above.' }}</span>
          </div>
          <div v-else class="gf-rule-list">
            <div v-for="g in geofences" :key="g.id" class="gf-rule-item">
              <div>
                <b>{{ g.name }}</b>
                <small>{{ formatTrigger(g.triggerOn) }} &middot; {{ (g.assignedImeis || []).length }} {{ isRtl ? 'مركبة' : 'vehicle(s)' }}</small>
              </div>
              <span class="gf-pill" :class="g.isActive ? 'green' : 'neutral'">
                {{ g.isActive ? (isRtl ? 'القاعدة مفعّلة' : 'Rule Active') : (isRtl ? 'متوقفة' : 'Paused') }}
              </span>
            </div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import L from 'leaflet';
import GpsIcon from './GpsIcon.vue';
import {
  createGeofenceRecord,
  deleteGeofenceRecord,
  fetchGeofenceEvents,
  fetchGeofences,
  updateGeofenceRecord,
} from '../services/geofenceApi.js';

const JUMBO_IMEI = '865116081389155';
const TRAILER_IMEI = '863379051116451';
const COLOR_PRESETS = ['#236CA6', '#16A34A', '#D97706', '#DC2626', '#7C3AED'];
const EGYPT_BOUNDS = L.latLngBounds([22.0, 24.7], [31.7, 36.9]);

const props = defineProps({
  vehicles: { type: Array, default: () => [] },
  isRtl: { type: Boolean, default: false },
});

const authorizedVehicles = computed(() => {
  const defaults = [
    { imei: JUMBO_IMEI, name: 'نبيل عبد العال (جامبو)', plate: '١٣٧٥ جامبو' },
    { imei: TRAILER_IMEI, name: '3272 محمد عبدالغفار', plate: '3272' },
  ];
  const byImei = new Map((props.vehicles || []).map((v) => [String(v?.imei || '').trim(), v]));
  return defaults.map((d) => {
    const live = byImei.get(d.imei);
    return {
      ...d,
      lat: live?.lat ?? null,
      lng: live?.lng ?? null,
      online: Boolean(live?.online),
    };
  });
});

function vehicleNameByImei(imei) {
  const v = authorizedVehicles.value.find((x) => x.imei === imei);
  return v ? v.name : imei;
}

const storageMode = ref('local-draft');
const geofences = ref([]);
const events = ref([]);
const eventsAvailable = ref(false);
const saving = ref(false);
const feedback = ref(null);
const editingId = ref(null);
const drawMode = ref('idle'); // 'idle' | 'circle' | 'polygon'
const mapLayer = ref('osm'); // 'osm' | 'satellite'
const bottomTab = ref('events');

const searchQuery = ref('');
const shapeFilter = ref('all');
const statusFilter = ref('all');
const eventVehicleFilter = ref('all');
const eventGeofenceFilter = ref('all');

const form = reactive({
  name: '',
  shapeType: 'circle',
  centerLat: null,
  centerLng: null,
  radiusM: 500,
  polygonCoords: [],
  triggerOn: 'both',
  color: '#236CA6',
  isActive: true,
  assignedImeis: [],
  notes: '',
});
const formError = ref('');

const activeCount = computed(() => geofences.value.filter((g) => g.isActive).length);
const assignedVehicleCount = computed(() => {
  const set = new Set();
  for (const g of geofences.value) {
    for (const imei of g.assignedImeis || []) {
      if (imei === JUMBO_IMEI || imei === TRAILER_IMEI) set.add(imei);
    }
  }
  return set.size;
});

const filteredGeofences = computed(() => {
  const q = searchQuery.value.toLowerCase();
  return geofences.value.filter((g) => {
    if (shapeFilter.value !== 'all' && g.shapeType !== shapeFilter.value) return false;
    if (statusFilter.value === 'active' && !g.isActive) return false;
    if (statusFilter.value === 'disabled' && g.isActive) return false;
    if (!q) return true;
    const vehNames = (g.assignedImeis || []).map((i) => `${i} ${vehicleNameByImei(i)}`).join(' ').toLowerCase();
    return String(g.name || '').toLowerCase().includes(q) || String(g.notes || '').toLowerCase().includes(q) || vehNames.includes(q);
  });
});

const drawHelpText = computed(() => {
  if (drawMode.value === 'circle') {
    return props.isRtl
      ? 'انقر على الخريطة لتحديد مركز الدائرة، ثم اضبط نصف القطر من النموذج.'
      : 'Click anywhere in Egypt to place the circle center, then adjust radius.';
  }
  if (drawMode.value === 'polygon') {
    return props.isRtl
      ? 'انقر على الخريطة لإضافة زوايا المضلع (3 نقاط على الأقل)، ثم اضغط إنهاء المضلع.'
      : 'Click map to add polygon vertices (at least 3 points), then click Finish Polygon.';
  }
  return props.isRtl
    ? 'اختر «رسم دائرة» أو «رسم مضلع» لبدء تحديد سياج جغرافي جديد.'
    : 'Select Draw Circle or Draw Polygon to define a geofence on the map.';
});

function formatTrigger(rule) {
  if (rule === 'enter') return props.isRtl ? 'دخول فقط' : 'Enter Only';
  if (rule === 'exit') return props.isRtl ? 'خروج فقط' : 'Exit Only';
  return props.isRtl ? 'دخول وخروج' : 'Enter & Exit';
}

function showFeedback(type, message) {
  feedback.value = { type, message };
  setTimeout(() => {
    if (feedback.value?.message === message) feedback.value = null;
  }, 5000);
}

// --- Leaflet Map & Drawing State ---
const mapEl = ref(null);
let map = null;
let osmLayer = null;
let satLayer = null;
let savedLayerGroup = null;
let draftLayerGroup = null;
let vehicleLayerGroup = null;

function initMap() {
  if (!mapEl.value || map) return;
  map = L.map(mapEl.value, {
    center: [30.0444, 31.2357],
    zoom: 9,
    minZoom: 6,
    maxZoom: 18,
    maxBounds: EGYPT_BOUNDS,
    maxBoundsViscosity: 1.0,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
    doubleClickZoom: false,
  });

  osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    bounds: EGYPT_BOUNDS,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map);

  satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    bounds: EGYPT_BOUNDS,
    attribution: '&copy; Esri',
  });

  savedLayerGroup = L.layerGroup().addTo(map);
  draftLayerGroup = L.layerGroup().addTo(map);
  vehicleLayerGroup = L.layerGroup().addTo(map);

  map.on('click', (e) => {
    if (!e?.latlng) return;
    if (drawMode.value === 'circle') {
      form.shapeType = 'circle';
      form.centerLat = Number(e.latlng.lat.toFixed(6));
      form.centerLng = Number(e.latlng.lng.toFixed(6));
      redrawDraftOverlay();
    } else if (drawMode.value === 'polygon') {
      form.shapeType = 'polygon';
      form.polygonCoords = [...form.polygonCoords, [Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]];
      redrawDraftOverlay();
    }
  });

  renderSavedGeofences();
  renderVehicleMarkers();
}

function toggleBaseLayer() {
  if (!map) return;
  if (mapLayer.value === 'osm') {
    map.removeLayer(osmLayer);
    satLayer.addTo(map);
    mapLayer.value = 'satellite';
  } else {
    map.removeLayer(satLayer);
    osmLayer.addTo(map);
    mapLayer.value = 'osm';
  }
}

function startDraw(mode) {
  drawMode.value = mode;
  form.shapeType = mode;
  if (mode === 'polygon' && !editingId.value) {
    form.polygonCoords = [];
  }
  redrawDraftOverlay();
}

function onShapeSelectChange() {
  if (drawMode.value !== 'idle') {
    drawMode.value = form.shapeType;
  }
  redrawDraftOverlay();
}

function undoPolygonVertex() {
  if (form.polygonCoords.length > 0) {
    form.polygonCoords = form.polygonCoords.slice(0, -1);
    redrawDraftOverlay();
  }
}

function finishPolygonDraw() {
  drawMode.value = 'idle';
  redrawDraftOverlay();
}

function redrawDraftOverlay() {
  if (!draftLayerGroup) return;
  draftLayerGroup.clearLayers();
  const color = form.color || '#236CA6';
  if (form.shapeType === 'circle' && form.centerLat !== null && form.centerLng !== null) {
    const rad = Math.max(50, Number(form.radiusM) || 500);
    L.circle([form.centerLat, form.centerLng], {
      radius: rad,
      color,
      weight: 2.5,
      dashArray: '6 4',
      fillColor: color,
      fillOpacity: 0.18,
    }).addTo(draftLayerGroup);
    L.circleMarker([form.centerLat, form.centerLng], {
      radius: 5,
      color: '#ffffff',
      weight: 2,
      fillColor: color,
      fillOpacity: 1,
    }).addTo(draftLayerGroup);
  } else if (form.shapeType === 'polygon' && form.polygonCoords.length > 0) {
    if (form.polygonCoords.length >= 3) {
      L.polygon(form.polygonCoords, {
        color,
        weight: 2.5,
        dashArray: '6 4',
        fillColor: color,
        fillOpacity: 0.18,
      }).addTo(draftLayerGroup);
    } else if (form.polygonCoords.length === 2) {
      L.polyline(form.polygonCoords, { color, weight: 2.5, dashArray: '6 4' }).addTo(draftLayerGroup);
    }
    for (const pt of form.polygonCoords) {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      }).addTo(draftLayerGroup);
    }
  }
}

function renderSavedGeofences() {
  if (!savedLayerGroup) return;
  savedLayerGroup.eachLayer((l) => {
    try { l.closeTooltip(); l.unbindTooltip(); } catch {}
  });
  savedLayerGroup.clearLayers();
  for (const g of geofences.value) {
    if (editingId.value === g.id) continue; // drawn via draftLayerGroup while editing
    const color = g.color || '#236CA6';
    const opacity = g.isActive ? 0.18 : 0.05;
    const weight = g.isActive ? 2 : 1.5;
    let layer = null;
    if (g.shapeType === 'circle' && Number.isFinite(Number(g.centerLat)) && Number.isFinite(Number(g.centerLng))) {
      layer = L.circle([Number(g.centerLat), Number(g.centerLng)], {
        radius: Math.max(50, Number(g.radiusM) || 500),
        color,
        weight,
        dashArray: g.isActive ? undefined : '4 4',
        fillColor: color,
        fillOpacity: opacity,
      });
    } else if (g.shapeType === 'polygon' && Array.isArray(g.polygonCoords) && g.polygonCoords.length >= 3) {
      layer = L.polygon(g.polygonCoords, {
        color,
        weight,
        dashArray: g.isActive ? undefined : '4 4',
        fillColor: color,
        fillOpacity: opacity,
      });
    }
    if (layer) {
      layer.bindTooltip(`${g.name} (${g.isActive ? 'Active' : 'Disabled'})`, { direction: 'top' });
      layer.on('click', () => {
        if (drawMode.value === 'idle') focusGeofence(g);
      });
      savedLayerGroup.addLayer(layer);
    }
  }
}

function renderVehicleMarkers() {
  if (!vehicleLayerGroup) return;
  vehicleLayerGroup.eachLayer((l) => {
    try { l.closeTooltip(); l.unbindTooltip(); } catch {}
  });
  vehicleLayerGroup.clearLayers();
  for (const v of authorizedVehicles.value) {
    if (!Number.isFinite(Number(v.lat)) || !Number.isFinite(Number(v.lng))) continue;
    L.circleMarker([Number(v.lat), Number(v.lng)], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: v.imei === JUMBO_IMEI ? '#236CA6' : '#16A34A',
      fillOpacity: 1,
    })
      .bindTooltip(`${v.name} (${v.plate})`, { direction: 'top' })
      .addTo(vehicleLayerGroup);
  }
}

function focusGeofence(g) {
  if (!map) return;
  if (g.shapeType === 'circle' && Number.isFinite(Number(g.centerLat)) && Number.isFinite(Number(g.centerLng))) {
    const r = Math.max(50, Number(g.radiusM) || 500);
    const bounds = L.latLng(Number(g.centerLat), Number(g.centerLng)).toBounds(r * 2.6);
    map.fitBounds(bounds, { maxZoom: 15, animate: false });
  } else if (g.shapeType === 'polygon' && Array.isArray(g.polygonCoords) && g.polygonCoords.length >= 3) {
    const bounds = L.latLngBounds(g.polygonCoords).pad(0.25);
    map.fitBounds(bounds, { maxZoom: 15, animate: false });
  }
}

function resetForm() {
  editingId.value = null;
  drawMode.value = 'idle';
  formError.value = '';
  form.name = '';
  form.shapeType = 'circle';
  form.centerLat = null;
  form.centerLng = null;
  form.radiusM = 500;
  form.polygonCoords = [];
  form.triggerOn = 'both';
  form.color = '#236CA6';
  form.isActive = true;
  form.assignedImeis = [];
  form.notes = '';
  redrawDraftOverlay();
  renderSavedGeofences();
}

function startEdit(g) {
  editingId.value = g.id;
  drawMode.value = g.shapeType === 'polygon' ? 'polygon' : 'circle';
  formError.value = '';
  form.name = g.name || '';
  form.shapeType = g.shapeType === 'polygon' ? 'polygon' : 'circle';
  form.centerLat = g.centerLat ?? null;
  form.centerLng = g.centerLng ?? null;
  form.radiusM = Number(g.radiusM) || 500;
  form.polygonCoords = Array.isArray(g.polygonCoords) ? g.polygonCoords.map((p) => [...p]) : [];
  form.triggerOn = g.triggerOn || 'both';
  form.color = g.color || '#236CA6';
  form.isActive = Boolean(g.isActive);
  form.assignedImeis = [...(g.assignedImeis || [])];
  form.notes = g.notes || '';
  renderSavedGeofences();
  redrawDraftOverlay();
  focusGeofence(g);
}

async function submitForm() {
  formError.value = '';
  if (!form.name) {
    formError.value = props.isRtl ? 'يرجى إدخال اسم السياج الجغرافي.' : 'Please enter a geofence name.';
    return;
  }
  if (form.shapeType === 'circle' && (form.centerLat === null || form.centerLng === null)) {
    formError.value = props.isRtl ? 'يرجى النقر على الخريطة لتحديد مركز الدائرة.' : 'Please click on the map to place the circle center.';
    return;
  }
  if (form.shapeType === 'polygon' && form.polygonCoords.length < 3) {
    formError.value = props.isRtl ? 'يرجى رسم 3 نقاط على الأقل للمضلع.' : 'Please add at least 3 vertices on the map for the polygon.';
    return;
  }

  const payload = {
    name: form.name,
    shapeType: form.shapeType,
    centerLat: form.shapeType === 'circle' ? form.centerLat : null,
    centerLng: form.shapeType === 'circle' ? form.centerLng : null,
    radiusM: form.shapeType === 'circle' ? Math.max(50, Number(form.radiusM) || 500) : null,
    polygonCoords: form.shapeType === 'polygon' ? form.polygonCoords.map((p) => [...p]) : [],
    triggerOn: form.triggerOn,
    color: form.color,
    isActive: form.isActive,
    assignedImeis: [...form.assignedImeis].filter((i) => i === JUMBO_IMEI || i === TRAILER_IMEI),
    notes: form.notes,
  };

  saving.value = true;
  try {
    if (editingId.value) {
      const res = await updateGeofenceRecord(editingId.value, payload);
      storageMode.value = res.mode;
      geofences.value = geofences.value.map((g) => (g.id === editingId.value ? res.geofence : g));
      showFeedback('ok', props.isRtl ? `تم تحديث "${payload.name}"` : `Updated "${payload.name}" (${res.mode === 'backend' ? 'server' : 'local draft'})`);
      focusGeofence(res.geofence);
    } else {
      const res = await createGeofenceRecord(payload);
      storageMode.value = res.mode;
      geofences.value = [res.geofence, ...geofences.value];
      showFeedback('ok', props.isRtl ? `تم إنشاء "${payload.name}"` : `Created "${payload.name}" (${res.mode === 'backend' ? 'server' : 'local draft'})`);
      focusGeofence(res.geofence);
    }
    resetForm();
  } finally {
    saving.value = false;
  }
}

async function toggleGeofenceActive(g) {
  const nextActive = !g.isActive;
  const res = await updateGeofenceRecord(g.id, { isActive: nextActive });
  storageMode.value = res.mode;
  if (res.geofence) {
    geofences.value = geofences.value.map((x) => (x.id === g.id ? res.geofence : x));
  }
  renderSavedGeofences();
}

async function deleteGeofence(g) {
  const res = await deleteGeofenceRecord(g.id);
  storageMode.value = res.mode;
  geofences.value = geofences.value.filter((x) => x.id !== g.id);
  if (editingId.value === g.id) resetForm();
  renderSavedGeofences();
  showFeedback('ok', props.isRtl ? `تم حذف "${g.name}"` : `Deleted "${g.name}"`);
}

async function loadInitialData() {
  const res = await fetchGeofences();
  storageMode.value = res.mode;
  geofences.value = res.geofences;
  renderSavedGeofences();
  await loadEvents();
}

async function loadEvents() {
  const res = await fetchGeofenceEvents({
    imei: eventVehicleFilter.value,
    geofenceId: eventGeofenceFilter.value,
  });
  eventsAvailable.value = res.available;
  events.value = res.events;
}

watch(() => props.vehicles, () => {
  renderVehicleMarkers();
}, { deep: true });

onMounted(() => {
  initMap();
  loadInitialData();
});

onBeforeUnmount(() => {
  if (map) {
    try { map.remove(); } catch {}
    map = null;
  }
});
</script>

<style scoped>
.gf-root {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 24px;
}

.gf-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid #DDE3EA;
  background: #F8FAFC;
  font-size: 13px;
}
.gf-banner.local {
  border-color: #FCD34D;
  background: #FFFBEB;
  color: #92400E;
}
.gf-banner.synced {
  border-color: #86EFAC;
  background: #F0FDF4;
  color: #166534;
}
.gf-banner.error {
  border-color: #FCA5A5;
  background: #FEF2F2;
  color: #991B1B;
}
.gf-banner-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.gf-mode-pill {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid currentColor;
  white-space: nowrap;
}

.gf-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.gf-kpi {
  background: #fff;
  border: 1px solid #E2E8F0;
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.gf-kpi small { font-size: 12px; color: #64748B; font-weight: 500; }
.gf-kpi b { font-size: 22px; font-weight: 700; color: #0F172A; }
.gf-kpi span { font-size: 11.5px; color: #64748B; }
.gf-kpi.blue b { color: #236CA6; }
.gf-kpi.green b { color: #16A34A; }
.gf-kpi.amber b { color: #D97706; }

.gf-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(320px, 1fr);
  gap: 14px;
  align-items: start;
}

.gf-card {
  background: #fff;
  border: 1px solid #E2E8F0;
  border-radius: 14px;
  padding: 14px;
}
.gf-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.gf-card-head h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #0F172A;
}
.gf-muted {
  font-size: 12px;
  color: #64748B;
}

.gf-map-toolbar, .gf-tabs, .gf-table-filters, .gf-row-actions, .gf-form-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.gf-map-wrap {
  height: 430px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid #DDE3EA;
}
.gf-map {
  width: 100%;
  height: 100%;
}

.gf-btn {
  border: 1px solid #CBD5E1;
  background: #fff;
  color: #1E293B;
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.gf-btn.sm { padding: 5px 10px; font-size: 12px; }
.gf-btn:hover { background: #F1F5F9; }
.gf-btn.primary { background: #236CA6; border-color: #236CA6; color: #fff; }
.gf-btn.primary:hover { background: #1C5888; }
.gf-btn.active { background: #EDF5FB; border-color: #236CA6; color: #236CA6; }
.gf-btn.danger { color: #B91C1C; border-color: #FECACA; }
.gf-btn.danger:hover { background: #FEF2F2; }
.gf-btn:disabled { opacity: 0.6; cursor: not-allowed; }

.gf-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.gf-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.gf-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}
.gf-field input[type="text"],
.gf-field select,
.gf-filter-input,
.gf-filter-select {
  height: 34px;
  border: 1px solid #CBD5E1;
  border-radius: 8px;
  padding: 0 10px;
  font-size: 12.5px;
  color: #0F172A;
  background: #fff;
}
.gf-geom-box {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 10px;
  padding: 9px 10px;
}
.gf-geom-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #475569;
}
.gf-radius-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gf-radius-row input[type="range"] { flex: 1; }
.gf-radius-num {
  width: 82px;
  height: 30px;
  border: 1px solid #CBD5E1;
  border-radius: 6px;
  padding: 0 6px;
  font-size: 12px;
}
.gf-colors {
  display: flex;
  gap: 6px;
  padding-top: 2px;
}
.gf-color-dot {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 2px solid transparent;
  cursor: pointer;
}
.gf-color-dot.selected {
  border-color: #0F172A;
  transform: scale(1.1);
}
.gf-switch-field {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: #0F172A;
  padding-top: 14px;
}
.gf-veh-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.gf-veh-check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  background: #F8FAFC;
  cursor: pointer;
}
.gf-veh-meta {
  display: flex;
  flex-direction: column;
}
.gf-veh-meta b { font-size: 12.5px; color: #0F172A; }
.gf-veh-meta small { font-size: 11px; color: #64748B; }
.gf-form-error {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: #B91C1C;
}

.gf-table-wrap {
  overflow-x: auto;
}
.gf-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.gf-table th {
  text-align: start;
  padding: 8px 10px;
  border-bottom: 1px solid #E2E8F0;
  color: #475569;
  font-weight: 600;
  font-size: 12px;
}
.gf-table td {
  padding: 9px 10px;
  border-bottom: 1px solid #F1F5F9;
  vertical-align: middle;
}
.gf-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gf-name-cell small { display: block; color: #64748B; font-size: 11px; }
.gf-swatch {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  flex-shrink: 0;
}
.gf-assigned-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.gf-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.gf-pill.neutral { background: #F1F5F9; color: #334155; }
.gf-pill.blue { background: #EDF5FB; color: #236CA6; }
.gf-pill.green { background: #DCFCE7; color: #166534; }
.gf-pill.amber { background: #FEF3C7; color: #92400E; }

.gf-switch {
  position: relative;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  border: 0;
  background: #CBD5E1;
  cursor: pointer;
  padding: 2px;
  transition: background-color 0.15s ease;
}
.gf-switch.on { background: #236CA6; }
.gf-switch-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #fff;
  transition: transform 0.15s ease;
}
.gf-switch.on .gf-switch-thumb { transform: translateX(16px); }

.gf-empty {
  border: 1px dashed #CBD5E1;
  border-radius: 10px;
  padding: 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: #F8FAFC;
}
.gf-empty b { font-size: 13.5px; color: #0F172A; }
.gf-empty span { font-size: 12px; color: #64748B; }

.gf-rule-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.gf-rule-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  background: #F8FAFC;
}
.gf-rule-item b { display: block; font-size: 13px; color: #0F172A; }
.gf-rule-item small { font-size: 11.5px; color: #64748B; }

@media (max-width: 1080px) {
  .gf-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gf-workspace { grid-template-columns: 1fr; }
}
</style>
