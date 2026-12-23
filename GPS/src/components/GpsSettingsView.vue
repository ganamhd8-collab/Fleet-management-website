<template>
  <div class="gs-wrap" :dir="settings.language === 'ar' ? 'rtl' : 'ltr'" data-testid="gps-settings-view">
    <!-- Page Header (Exact Intelligent Fuel Monitoring SettingsView layout) -->
    <div class="gs-header">
      <div>
        <div class="gs-title-row">
          <h2>{{ isAr ? 'الإعدادات' : 'Settings' }}</h2>
          <span class="gs-badge-info">{{ isAr ? 'تفضيلات محلية للمتصفح' : 'Local Browser Preferences' }}</span>
        </div>
        <p class="gs-subtitle">
          {{ isAr
            ? 'تخصيص اللغة والمظهر وتنبيهات الـ GPS وتفضيلات التقارير والتصدير. تُحفظ التغييرات تلقائيًا في هذا المتصفح.'
            : 'Customize language, theme, GPS alert visibility, thresholds, and reporting/export preferences. Changes are saved automatically in this browser.' }}
        </p>
      </div>

      <button
        type="button"
        class="gs-reset-btn"
        data-testid="settings-reset-btn"
        @click="emit('reset')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        <span>{{ isAr ? 'استعادة الافتراضي' : 'Reset to Defaults' }}</span>
      </button>
    </div>

    <!-- Section 1: General Preferences -->
    <section class="gs-card">
      <div class="gs-card-head">
        <span class="gs-head-ico">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="21" x2="14" y1="4" y2="4" /><line x1="10" x2="3" y1="4" y2="4" />
            <line x1="21" x2="12" y1="12" y2="12" /><line x1="8" x2="3" y1="12" y2="12" />
            <line x1="21" x2="16" y1="20" y2="20" /><line x1="12" x2="3" y1="20" y2="20" />
            <line x1="14" x2="14" y1="2" y2="6" /><line x1="8" x2="8" y1="10" y2="14" /><line x1="16" x2="16" y1="18" y2="22" />
          </svg>
        </span>
        <div>
          <h3>{{ isAr ? 'التفضيلات العامة' : 'General Preferences' }}</h3>
          <p>{{ isAr ? 'اللغة واتجاه الصفحة والمظهر وكثافة العرض' : 'Language, page direction, color theme, and layout density' }}</p>
        </div>
      </div>

      <div class="gs-card-body">
        <!-- 1. Language & Layout Direction -->
        <div class="gs-row">
          <div class="gs-row-info">
            <div class="gs-row-title">
              <svg class="gs-inline-ico" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" /><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /><path d="M2 12h20" />
              </svg>
              <span>{{ isAr ? 'اللغة واتجاه الصفحة' : 'Language & Layout Direction' }}</span>
            </div>
            <p class="gs-row-desc">
              {{ isAr ? 'الاتجاه الحالي: من اليمين إلى اليسار (RTL) تلقائيًا مع العربية' : 'Active layout direction: Left-to-Right (LTR) automatically synced with English' }}
            </p>
          </div>
          <div class="gs-seg" role="group">
            <button type="button" data-testid="settings-lang-en" :aria-pressed="settings.language === 'en'" :class="{ active: settings.language === 'en' }" @click="update('language', 'en')">
              English (LTR)
            </button>
            <button type="button" data-testid="settings-lang-ar" :aria-pressed="settings.language === 'ar'" :class="{ active: settings.language === 'ar' }" @click="update('language', 'ar')">
              العربية (RTL)
            </button>
          </div>
        </div>

        <!-- 2. Appearance Theme -->
        <div class="gs-row">
          <div class="gs-row-info">
            <div class="gs-row-title">{{ isAr ? 'مظهر الواجهة' : 'Appearance Theme' }}</div>
            <p class="gs-row-desc">
              {{ isAr ? 'التبديل بين الوضع الفاتح (الأبيض) والوضع الداكن عبر تقارير الـ GPS بالكامل' : 'Switch between Light (White) Mode and Dark Mode across the entire GPS Reports workspace' }}
            </p>
          </div>
          <div class="gs-seg" role="group">
            <button type="button" data-testid="settings-theme-light" :aria-pressed="settings.theme === 'light'" :class="{ active: settings.theme === 'light' }" @click="update('theme', 'light')">
              ☀ {{ isAr ? 'فاتح' : 'Light' }}
            </button>
            <button type="button" data-testid="settings-theme-dark" :aria-pressed="settings.theme === 'dark'" :class="{ active: settings.theme === 'dark' }" @click="update('theme', 'dark')">
              ☾ {{ isAr ? 'داكن' : 'Dark' }}
            </button>
          </div>
        </div>

        <!-- 3. Display Density -->
        <div class="gs-row">
          <div class="gs-row-info">
            <div class="gs-row-title">{{ isAr ? 'كثافة العرض' : 'Display Density' }}</div>
            <p class="gs-row-desc">
              {{ isAr ? 'اختر العرض المريح أو المضغوط للجداول والبطاقات' : 'Choose comfortable spacing or compact tables and panels for smaller screens' }}
            </p>
          </div>
          <div class="gs-seg" role="group">
            <button type="button" data-testid="settings-density-comfortable" :aria-pressed="settings.density === 'comfortable'" :class="{ active: settings.density === 'comfortable' }" @click="update('density', 'comfortable')">
              {{ isAr ? 'مريح' : 'Comfortable' }}
            </button>
            <button type="button" data-testid="settings-density-compact" :aria-pressed="settings.density === 'compact'" :class="{ active: settings.density === 'compact' }" @click="update('density', 'compact')">
              {{ isAr ? 'مضغوط' : 'Compact' }}
            </button>
          </div>
        </div>

        <!-- 4. Start with Collapsed Sidebar -->
        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-sidebar-collapsed" class="gs-row-title clickable">
              {{ isAr ? 'بدء القائمة الجانبية مطوية' : 'Start with Collapsed Sidebar' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'توفير مساحة أوسع للخريطة والتقارير عند فتح لوحة التحكم' : 'Keep the left navigation sidebar collapsed by default for a wider map and report workspace' }}
            </p>
          </div>
          <button
            id="settings-sidebar-collapsed"
            type="button"
            role="switch"
            data-testid="settings-sidebar-collapsed"
            :aria-checked="settings.sidebarDefaultCollapsed"
            class="gs-switch"
            :class="{ on: settings.sidebarDefaultCollapsed }"
            @click="update('sidebarDefaultCollapsed', !settings.sidebarDefaultCollapsed)"
          >
            <span class="gs-thumb"></span>
          </button>
        </div>
      </div>
    </section>

    <!-- Section 2: Alerts & Notifications (GPS-Adapted) -->
    <section class="gs-card">
      <div class="gs-card-head">
        <span class="gs-head-ico">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </span>
        <div>
          <h3>{{ isAr ? 'التنبيهات والإشعارات' : 'Alerts & Notifications' }}</h3>
          <p>{{ isAr ? 'التحكم في عرض إشعارات تنبيهات الـ GPS لكل فئة (لا يغيّر قواعد الكشف على الخادم)' : 'Control GPS notification counts and alert visibility by category (server-side detection rules remain unchanged)' }}</p>
        </div>
      </div>

      <div class="gs-card-body">
        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-notify-badges" class="gs-row-title clickable">
              {{ isAr ? 'إظهار عداد الإشعارات في القائمة الجانبية' : 'Show Notification Counter Badge' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'عرض أو إخفاء شارة عدد تنبيهات الـ GPS غير المقروءة على قسم التنبيهات' : 'Show or hide the unread GPS alerts counter badge on the Alerts & Events menu item' }}
            </p>
          </div>
          <button id="settings-notify-badges" type="button" role="switch" data-testid="settings-notify-badges" :aria-checked="settings.showNotificationBadges" class="gs-switch" :class="{ on: settings.showNotificationBadges }" @click="update('showNotificationBadges', !settings.showNotificationBadges)">
            <span class="gs-thumb"></span>
          </button>
        </div>

        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-alert-speed-harsh" class="gs-row-title clickable">
              {{ isAr ? 'تنبيهات تجاوز السرعة والقيادة العنيفة' : 'Overspeed & Harsh Driving Notifications' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'تضمين تنبيهات السرعة والفرامل والتسارع المفاجئ والمنعطفات الحادة في عداد التنبيهات' : 'Include overspeed, harsh braking, harsh acceleration, and sharp turn alerts in the alert feed and counter' }}
            </p>
          </div>
          <button id="settings-alert-speed-harsh" type="button" role="switch" data-testid="settings-alert-speed-harsh" :aria-checked="settings.showSpeedHarshAlerts" class="gs-switch" :class="{ on: settings.showSpeedHarshAlerts }" @click="update('showSpeedHarshAlerts', !settings.showSpeedHarshAlerts)">
            <span class="gs-thumb"></span>
          </button>
        </div>

        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-alert-geofence" class="gs-row-title clickable">
              {{ isAr ? 'إشعارات دخول وخروج السياج الجغرافي' : 'Geofence Entry / Exit Toast Notifications' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'إظهار تنبيهات فورية عند دخول أو خروج المركبة من حدود السياج الجغرافي' : 'Show live toast notifications whenever an assigned vehicle crosses a geofence boundary' }}
            </p>
          </div>
          <button id="settings-alert-geofence" type="button" role="switch" data-testid="settings-alert-geofence" :aria-checked="settings.toastAlerts" class="gs-switch" :class="{ on: settings.toastAlerts }" @click="update('toastAlerts', !settings.toastAlerts)">
            <span class="gs-thumb"></span>
          </button>
        </div>

        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-alert-security" class="gs-row-title clickable">
              {{ isAr ? 'تنبيهات فصل الطاقة والانقطاع والطوارئ SOS' : 'Power Disconnection, Offline & SOS Alerts' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'تضمين تنبيهات فصل البطارية وانقطاع الاتصال وزر الطوارئ في عداد التنبيهات' : 'Include power disconnection, low battery, device offline, and SOS emergency alerts in the alert feed and counter' }}
            </p>
          </div>
          <button id="settings-alert-security" type="button" role="switch" data-testid="settings-alert-security" :aria-checked="settings.showSecurityAlerts" class="gs-switch" :class="{ on: settings.showSecurityAlerts }" @click="update('showSecurityAlerts', !settings.showSecurityAlerts)">
            <span class="gs-thumb"></span>
          </button>
        </div>
      </div>
    </section>

    <!-- Section 3: Reports & Export Preferences -->
    <section class="gs-card">
      <div class="gs-card-head">
        <span class="gs-head-ico">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
            <polyline points="14 2 14 8 20 8" /><path d="M12 18v-6" /><path d="M8 18v-1" /><path d="M16 18v-3" />
          </svg>
        </span>
        <div>
          <h3>{{ isAr ? 'التقارير والتصدير' : 'Reports & Export Preferences' }}</h3>
          <p>{{ isAr ? 'الفترة الزمنية الافتراضية للتقارير وخيارات تنزيل ملفات CSV و PDF' : 'Default reporting date range, GPS thresholds, and CSV / PDF download options' }}</p>
        </div>
      </div>

      <div class="gs-card-body">
        <div class="gs-grid-2">
          <label class="gs-field">
            <span>{{ isAr ? 'الفترة الزمنية الافتراضية للتقارير' : 'Default Reporting Date Range' }}</span>
            <select :value="settings.defaultPreset" data-testid="settings-default-date-range" @change="update('defaultPreset', $event.target.value)">
              <option value="last-7d">{{ isAr ? 'آخر 7 أيام (الافتراضي)' : 'Last 7 Days (Default)' }}</option>
              <option value="today">{{ isAr ? 'اليوم' : 'Today' }}</option>
              <option value="last-30d">{{ isAr ? 'آخر 30 يومًا' : 'Last 30 Days' }}</option>
              <option value="this-month">{{ isAr ? 'هذا الشهر' : 'This Month' }}</option>
            </select>
            <small>{{ isAr ? 'يُطبق فورًا على فلاتر اللوحة ويبقى محفوظًا بعد إعادة التحميل' : 'Applied immediately to dashboard filters and restored on next load' }}</small>
          </label>

          <label class="gs-field">
            <span>{{ isAr ? 'صيغة التصدير المفضلة' : 'Preferred Export Format' }}</span>
            <select :value="settings.defaultExport" data-testid="settings-export-format" @change="update('defaultExport', $event.target.value)">
              <option value="csv">{{ isAr ? 'CSV (متوافق مع Excel)' : 'CSV (Excel Compatible)' }}</option>
              <option value="pdf">{{ isAr ? 'PDF (تقرير منسّق)' : 'PDF (Formatted Report)' }}</option>
            </select>
            <small>{{ isAr ? 'الصيغة المفضلة لتنزيل جداول تقارير الـ GPS' : 'Saved preference for downloading GPS Reports tables' }}</small>
          </label>

          <label class="gs-field">
            <span>{{ isAr ? 'وحدات المسافة والسرعة' : 'Distance & Speed Units' }}</span>
            <select :value="settings.unit" data-testid="settings-unit" @change="update('unit', $event.target.value)">
              <option value="km">Metric (km · km/h)</option>
              <option value="mi">Imperial (mi · mph)</option>
            </select>
          </label>

          <label class="gs-field">
            <span>{{ isAr ? 'المنطقة الزمنية' : 'Display Timezone' }}</span>
            <select :value="settings.timezone" data-testid="settings-timezone" @change="update('timezone', $event.target.value)">
              <option value="Africa/Cairo">Africa/Cairo (Egypt)</option>
              <option value="UTC">UTC</option>
            </select>
          </label>

          <label class="gs-field">
            <span>{{ isAr ? 'حد السرعة الافتراضي' : 'Default Overspeed Threshold' }}</span>
            <select :value="settings.speedLimit" data-testid="settings-speed-limit" @change="update('speedLimit', Number($event.target.value))">
              <option :value="80">80 {{ settings.unit === 'mi' ? 'mph' : 'km/h' }}</option>
              <option :value="90">90 {{ settings.unit === 'mi' ? 'mph' : 'km/h' }}</option>
              <option :value="100">100 {{ settings.unit === 'mi' ? 'mph' : 'km/h' }}</option>
              <option :value="110">110 {{ settings.unit === 'mi' ? 'mph' : 'km/h' }}</option>
            </select>
          </label>

          <div class="gs-grid-sub">
            <label class="gs-field">
              <span>{{ isAr ? 'بداية القيادة الليلية' : 'Night Start (Hr)' }}</span>
              <input type="number" min="18" max="23" :value="settings.nightStart" data-testid="settings-night-start" @change="update('nightStart', Number($event.target.value))" />
            </label>
            <label class="gs-field">
              <span>{{ isAr ? 'نهاية القيادة الليلية' : 'Night End (Hr)' }}</span>
              <input type="number" min="3" max="8" :value="settings.nightEnd" data-testid="settings-night-end" @change="update('nightEnd', Number($event.target.value))" />
            </label>
            <label class="gs-field">
              <span>{{ isAr ? 'أيام عدم الاستخدام' : 'Unused (Days)' }}</span>
              <input type="number" min="1" max="30" :value="settings.unusedDays" data-testid="settings-unused-days" @change="update('unusedDays', Number($event.target.value))" />
            </label>
          </div>
        </div>

        <div class="gs-divider"></div>

        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-export-bom" class="gs-row-title clickable">
              {{ isAr ? 'تضمين UTF-8 BOM في ملفات CSV' : 'Include UTF-8 BOM in CSV Exports' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'يضمن عرض النصوص العربية بشكل سليم عند فتح الملف في Microsoft Excel' : 'Ensures Arabic vehicle names and symbols display properly when opened in Microsoft Excel' }}
            </p>
          </div>
          <button id="settings-export-bom" type="button" role="switch" data-testid="settings-export-bom" :aria-checked="settings.csvIncludeBom" class="gs-switch" :class="{ on: settings.csvIncludeBom }" @click="update('csvIncludeBom', !settings.csvIncludeBom)">
            <span class="gs-thumb"></span>
          </button>
        </div>

        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-export-datestamp" class="gs-row-title clickable">
              {{ isAr ? 'إضافة التاريخ إلى اسم الملف المصدّر' : 'Include Date Stamp in Exported Filenames' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'مثال: awa-gps-trips-2026-12-08_2026-12-14.csv لسهولة الأرشفة' : 'Appends the active date range (e.g. awa-gps-trips-2026-12-08_2026-12-14.csv) for clean archiving' }}
            </p>
          </div>
          <button id="settings-export-datestamp" type="button" role="switch" data-testid="settings-export-datestamp" :aria-checked="settings.includeDateInFilename" class="gs-switch" :class="{ on: settings.includeDateInFilename }" @click="update('includeDateInFilename', !settings.includeDateInFilename)">
            <span class="gs-thumb"></span>
          </button>
        </div>

        <div class="gs-row">
          <div class="gs-row-info">
            <label for="settings-overspeed-pins" class="gs-row-title clickable">
              {{ isAr ? 'تمييز نقاط تجاوز السرعة على خريطة الرحلات' : 'Highlight Overspeed Markers on Trip Route Map' }}
            </label>
            <p class="gs-row-desc">
              {{ isAr ? 'إظهار نقاط حمراء على خريطة الرحلة عند كل لحظة تجاوز للسرعة' : 'Show red markers along the route polyline whenever speed exceeds the configured threshold' }}
            </p>
          </div>
          <button id="settings-overspeed-pins" type="button" role="switch" data-testid="settings-overspeed-pins" :aria-checked="settings.showOverspeedPins" class="gs-switch" :class="{ on: settings.showOverspeedPins }" @click="update('showOverspeedPins', !settings.showOverspeedPins)">
            <span class="gs-thumb"></span>
          </button>
        </div>
      </div>
    </section>

    <!-- 4. Operational GPS Thresholds (Phase C) -->
    <section class="gs-card" data-testid="settings-phase-c-card">
      <div class="gs-card-head">
        <span class="gs-head-ico">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20V10" /><path d="M18 20V4" /><path d="M6 20v-4" />
          </svg>
        </span>
        <div>
          <h3>{{ isAr ? 'حدود التشغيل ومؤشرات الإرهاق (بيانات تجريبية)' : 'Operational GPS Thresholds (Sample Data)' }}</h3>
          <p>{{ isAr ? 'ضبط حدود القيادة المستمرة للإرهاق وحدود التحميل الزائد اليومية لأسطول الـ GPS' : 'Configure continuous-driving fatigue thresholds and daily overload usage caps for GPS fleet analytics' }}</p>
        </div>
      </div>

      <div class="gs-card-body">
        <!-- Fatigue & Overload Defaults -->
        <div class="gs-grid-2">
          <label class="gs-field">
            <span>{{ isAr ? 'حد القيادة المستمرة للإرهاق (ساعات)' : 'Continuous Driving Fatigue Limit (Hours)' }}</span>
            <select :value="settings.fatigueMaxHours" data-testid="settings-fatigue-hours" @change="update('fatigueMaxHours', Number($event.target.value))">
              <option :value="2">2 {{ isAr ? 'ساعات' : 'Hours' }}</option>
              <option :value="3">3 {{ isAr ? 'ساعات' : 'Hours' }}</option>
              <option :value="4">4 {{ isAr ? 'ساعات (افتراضي)' : 'Hours (Default)' }}</option>
              <option :value="5">5 {{ isAr ? 'ساعات' : 'Hours' }}</option>
              <option :value="6">6 {{ isAr ? 'ساعات' : 'Hours' }}</option>
            </select>
            <small>{{ isAr ? 'فترة راحة 15 دقيقة على الأقل تُعيد ضبط العداد (مؤشرات محاكاة فقط)' : 'A rest period of at least 15 minutes resets the counter (simulated indicators only)' }}</small>
          </label>

          <div class="gs-grid-sub-2">
            <label class="gs-field">
              <span>{{ isAr ? 'حد المسافة اليومي (كم/يوم)' : 'Default Overload Distance (km/day)' }}</span>
              <input type="number" min="50" max="1500" step="10" :value="settings.overloadDailyKm" data-testid="settings-overload-km" @change="update('overloadDailyKm', Math.max(50, Number($event.target.value) || 350))" />
            </label>
            <label class="gs-field">
              <span>{{ isAr ? 'حد ساعات التشغيل (ساعة/يوم)' : 'Default Overload Hours (hrs/day)' }}</span>
              <input type="number" min="2" max="24" step="0.5" :value="settings.overloadDailyHours" data-testid="settings-overload-hours" @change="update('overloadDailyHours', Math.max(2, Number($event.target.value) || 10))" />
            </label>
          </div>
        </div>

        <!-- Extensible Per-Vehicle-Type Overload Override -->
        <div class="gs-override-box">
          <div class="gs-override-head">
            <div>
              <div class="gs-row-title">{{ isAr ? 'تخصيص حدود التحميل حسب نوع المركبة (اختياري)' : 'Per-Vehicle-Type Overload Overrides (Extensible)' }}</div>
              <p class="gs-row-desc">{{ isAr ? 'اتركه فارغًا لاستخدام الحد الافتراضي العام أعلاه. جاهز للتخصيص المستقبلي لكل مركبة.' : 'Leave blank to inherit the global default above. Structured to support per-vehicle customization.' }}</p>
            </div>
            <span class="gs-pill-warn">{{ isAr ? 'بيانات تجريبية' : 'Sample Data' }}</span>
          </div>
          <div class="gs-override-grid">
            <div v-for="vt in OVERLOAD_TYPES" :key="vt" class="gs-ov-row">
              <span class="gs-ov-type">{{ vt }}</span>
              <input
                type="number"
                min="50"
                max="1500"
                step="10"
                :placeholder="`${settings.overloadDailyKm} km`"
                :value="settings.overloadOverrides?.byType?.[vt]?.dailyKm ?? ''"
                @change="updateTypeOverride(vt, 'dailyKm', $event.target.value)"
              />
              <input
                type="number"
                min="2"
                max="24"
                step="0.5"
                :placeholder="`${settings.overloadDailyHours} hrs`"
                :value="settings.overloadOverrides?.byType?.[vt]?.dailyHours ?? ''"
                @change="updateTypeOverride(vt, 'dailyHours', $event.target.value)"
              />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Read-Only System Parameters Reference Card (Exact Fuel Monitoring Transparency Card) -->
    <section class="gs-card gs-sys-card">
      <div class="gs-sys-left">
        <svg class="gs-inline-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
        </svg>
        <div>
          <div class="gs-row-title">{{ isAr ? 'إعدادات النظام (للقراءة فقط)' : 'System Parameters (Server-Controlled · Read-Only)' }}</div>
          <p class="gs-row-desc">
            {{ isAr
              ? 'يتم حفظ تفضيلات الواجهة محليًا في المتصفح دون تعديل بيانات الأسطول أو قواعد الكشف الأساسية على الخادم.'
              : 'UI and reporting preferences are stored locally in this browser without altering fleet telemetry or server-side GPS tracking rules.' }}
          </p>
        </div>
      </div>
      <div class="gs-sys-badges">
        <span class="gs-pill-neutral">Fleet: {{ vehicleCount }} Vehicles</span>
        <span class="gs-pill-neutral">Timezone: {{ settings.timezone }}</span>
        <span class="gs-pill-warn">Sample Preview Mode</span>
      </div>
    </section>

    <!-- Instant Auto-Save Toast Banner -->
    <div v-if="savedNotice" class="gs-saved-toast" role="status" data-testid="settings-saved-toast">
      ✓ {{ savedNotice }}
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  settings: { type: Object, required: true },
  vehicleCount: { type: Number, default: 8 },
  savedNotice: { type: String, default: '' },
});

const emit = defineEmits(['update', 'reset']);
const isAr = computed(() => props.settings.language === 'ar');
const OVERLOAD_TYPES = ['Semi-Trailer', 'Jumbo Truck', 'City Bus', 'Pickup', 'Cairo Taxi'];

function update(key, value) {
  emit('update', { key, value });
}

function updateTypeOverride(vehicleType, field, rawVal) {
  const current = props.settings.overloadOverrides || { byType: {}, byImei: {} };
  const nextByType = { ...(current.byType || {}) };
  const entry = { ...(nextByType[vehicleType] || {}) };
  const trimmed = String(rawVal ?? '').trim();
  if (!trimmed) {
    delete entry[field];
  } else {
    const numVal = Number(trimmed);
    if (Number.isFinite(numVal) && numVal > 0) entry[field] = numVal;
  }
  if (!Object.keys(entry).length) delete nextByType[vehicleType];
  else nextByType[vehicleType] = entry;
  emit('update', { key: 'overloadOverrides', value: { byType: nextByType, byImei: { ...(current.byImei || {}) } } });
}
</script>

<style scoped>
.gs-wrap {
  --gs-ink: var(--awa-ink, #14213D);
  --gs-muted: var(--awa-ink-muted, #52617A);
  --gs-line: var(--awa-line, #E6EBF1);
  --gs-surface: var(--awa-surface, #FFFFFF);
  --gs-soft: var(--awa-surface-soft, #F4F6F9);
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 24px;
}
.gs-header { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 14px; }
.gs-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.gs-title-row h2 { margin: 0; font-size: 20px; font-weight: 600; color: var(--gs-ink); letter-spacing: -0.02em; }
.gs-badge-info { font-size: 11px; font-weight: 500; color: var(--awa-info-ink, #1F5F94); background: var(--awa-info-bg, #EDF5FB); border: 1px solid var(--awa-info-border, #B8D8F0); padding: 2px 10px; border-radius: 999px; }
.gs-subtitle { margin: 5px 0 0; font-size: 13px; color: var(--gs-muted); }
.gs-reset-btn { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--gs-line); background: var(--gs-surface); color: var(--gs-ink); font-size: 12.5px; font-weight: 600; cursor: pointer; }
.gs-reset-btn:hover { background: var(--gs-soft); }

.gs-card { background: var(--gs-surface); border: 1px solid var(--gs-line); border-radius: 14px; box-shadow: var(--awa-shadow-card); overflow: hidden; }
.gs-card-head { display: flex; align-items: center; gap: 12px; padding: 15px 20px; border-bottom: 1px solid var(--gs-line); }
.gs-head-ico { width: 34px; height: 34px; border-radius: 10px; background: var(--awa-primary-50, #EDF5FB); color: var(--awa-ocean-strong, #236CA6); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.gs-card-head h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--gs-ink, #14213D); }
.gs-card-head p { margin: 2px 0 0; font-size: 12px; color: var(--gs-muted, #4A5872); }
.gs-card-body { padding: 6px 18px 14px; display: flex; flex-direction: column; }

.gs-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; padding: 13px 0; border-bottom: 1px solid var(--gs-line, #EEF2F6); }
.gs-row:last-child { border-bottom: 0; }
.gs-row-info { flex: 1; min-width: 220px; }
.gs-row-title { display: flex; align-items: center; gap: 7px; font-size: 13.5px; font-weight: 600; color: var(--gs-ink, #14213D); }
.gs-row-title.clickable { cursor: pointer; }
.gs-row-desc { margin: 3px 0 0; font-size: 12px; color: var(--gs-muted, #4A5872); line-height: 1.4; }
.gs-inline-ico { color: #236CA6; flex-shrink: 0; }

.gs-seg { display: inline-flex; border-radius: 12px; border: 1px solid var(--gs-line, #DDE3EA); background: var(--gs-soft, #F5F7FA); padding: 3px; gap: 3px; }
.gs-seg button { border: 0; background: transparent; border-radius: 9px; padding: 6px 13px; font-size: 12px; font-weight: 600; color: var(--gs-muted, #4A5872); cursor: pointer; transition: all .15s ease; }
.gs-seg button.active { background: #236CA6; color: #fff; box-shadow: 0 1px 2px rgba(20, 33, 61, 0.16); }

.gs-switch { position: relative; display: inline-flex; width: 44px; height: 24px; flex-shrink: 0; cursor: pointer; align-items: center; border-radius: 9999px; border: 2px solid transparent; background: #C5CFD9; transition: background-color .18s ease; padding: 0; }
.gs-switch.on { background: #236CA6; }
.gs-thumb { width: 20px; height: 20px; border-radius: 9999px; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.2); transform: translateX(0); transition: transform .18s ease; }
.gs-switch.on .gs-thumb { transform: translateX(20px); }
[dir='rtl'] .gs-switch.on .gs-thumb { transform: translateX(-20px); }

.gs-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 12px 0; }
.gs-grid-sub { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.gs-grid-sub-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.gs-override-box { background: var(--gs-soft); border: 1px solid var(--gs-line); border-radius: 12px; padding: 12px 14px; margin: 4px 0 8px; display: flex; flex-direction: column; gap: 10px; }
.gs-override-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.gs-override-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 8px; }
.gs-ov-row { display: grid; grid-template-columns: 1.2fr 1fr 1fr; gap: 6px; align-items: center; }
.gs-ov-type { font-size: 12px; font-weight: 500; color: var(--gs-ink); }
.gs-ov-row input { height: 32px; border-radius: 8px; border: 1px solid var(--gs-line); background: var(--gs-surface); color: var(--gs-ink); padding: 0 8px; font-size: 12px; font-variant-numeric: tabular-nums; width: 100%; }
.gs-field { display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; font-weight: 600; color: var(--gs-ink, #14213D); }
.gs-field select, .gs-field input { height: 38px; border-radius: 11px; border: 1px solid var(--gs-line, #DDE3EA); background: var(--gs-surface, #fff); color: var(--gs-ink, #14213D); padding: 0 10px; font-size: 13px; font-weight: 500; outline: none; }
.gs-field select:focus, .gs-field input:focus { border-color: #2A7EBD; box-shadow: 0 0 0 2px rgba(42, 126, 189, 0.2); }
.gs-field small { font-size: 11.5px; font-weight: 400; color: var(--gs-muted, #4A5872); }
.gs-divider { height: 1px; background: var(--gs-line, #EEF2F6); margin: 4px 0; }

.gs-sys-card { padding: 14px 18px; display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
.gs-sys-left { display: flex; align-items: flex-start; gap: 10px; flex: 1; min-width: 240px; }
.gs-sys-badges { display: flex; flex-wrap: wrap; gap: 6px; }
.gs-pill-neutral { font-size: 11.5px; font-weight: 600; background: var(--gs-soft, #F5F7FA); color: var(--gs-muted, #4A5872); border: 1px solid var(--gs-line, #DDE3EA); padding: 3px 10px; border-radius: 999px; }
.gs-pill-warn { font-size: 11.5px; font-weight: 600; background: #FDF4E3; color: #8A5B0B; border: 1px solid #FDE68A; padding: 3px 10px; border-radius: 999px; }

.gs-saved-toast { position: fixed; bottom: 20px; inset-inline-end: 20px; z-index: 1500; background: #1E6A4C; color: #fff; font-size: 13px; font-weight: 600; padding: 10px 16px; border-radius: 12px; box-shadow: 0 10px 24px rgba(15, 23, 42, .22); }

@media (max-width: 720px) { .gs-grid-2, .gs-grid-sub { grid-template-columns: 1fr; } }
</style>
