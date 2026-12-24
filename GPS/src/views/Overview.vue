<template>
  <div
    class="ts-web-main-frame"
    :dir="isRtl ? 'rtl' : 'ltr'"
    :class="{ 'ts-fullscreen-map': isMapExpanded, 'ts-show-map-labels': sceneSettings.showMapDeviceLabels, 'is-rtl': isRtl }"
    @click="closeFloatingMenus"
  >
    <!-- TOP HEADER BAR (Hidden in Redesigned Quiet Precision Shell) -->
    <header v-show="false" class="ts-navbar-header" @click.stop>
      <div class="ts-logo-box" @click="switchTopNav('Monitor'); selectAccount('all')">
        <img class="ts-left-mouldings" :src="`${assetBase}tracksolid-ui/left-mouldings.png`" alt="" />
        <img class="ts-right-mouldings" :src="`${assetBase}tracksolid-ui/right-mouldings.png`" alt="" />
        <img class="ts-logo-pro" :src="`${assetBase}awa-branding/logo-dark.svg`" alt="AWA FLEET GUARDS" />
      </div>

      <ul class="ts-navbar-list">
        <li
          v-for="nav in tsTopNavItems"
          :key="nav.key"
          :class="{ 'active-nav': activeTopNav === nav.key }"
          @click="switchTopNav(nav.key)"
        >
          <span class="iconfont" :class="nav.icon"></span>
          <span>{{ nav.label }}</span>
        </li>
      </ul>

      <!-- Global Quick Device Search Button & Popover -->
      <div class="ts-global-search-anchor">
        <button
          type="button"
          class="ts-advanced-search iconfont icon-search"
          :title="t('top.quickSearchTitle')"
          @click.stop="toggleGlobalSearchPopover"
        ></button>

        <div v-if="showGlobalSearchPopover" class="ts-top-popover ts-global-search-pop" @click.stop>
          <div class="ts-pop-head">
            <strong>{{ t('top.globalLookup') }}</strong>
            <button type="button" class="ts-pop-close" @click="showGlobalSearchPopover = false">×</button>
          </div>
          <input
            ref="globalSearchInputRef"
            v-model="globalSearchQuery"
            type="text"
            class="ts-modal-input"
            :placeholder="t('top.globalSearchPlaceholder')"
          />
          <div class="ts-global-results">
            <div
              v-for="v in globalSearchResults"
              :key="v.key"
              class="ts-global-hit"
              @click="jumpToVehicleFromAnywhere(v)"
            >
              <div>
                <strong>{{ v.name }}</strong>
                <small>{{ v.imei }} · {{ v.accountName }}</small>
              </div>
              <span class="ts-hit-badge" :class="getVehicleStateClass(v)">{{ getDrawerStateTitle(v) }}</span>
            </div>
            <div v-if="globalSearchResults.length === 0" class="ts-pop-empty">{{ t('top.noMatchingDevices') }}</div>
          </div>
        </div>
      </div>

      <div class="ts-navbar-account-info">
        <!-- Notifications Bell Popover -->
        <div class="ts-nav-anchor">
          <div class="ts-nav-item" :title="t('top.statusNotifications')" @click.stop="toggleBellPopover">
            <span class="iconfont icon-smallbell"></span>
            <span v-if="derivedAlertItems.length > 0" class="ts-bell-dot"></span>
          </div>
          <div v-if="showBellPopover" class="ts-top-popover ts-bell-pop" @click.stop>
            <div class="ts-alarm-option-tab">
              <span class="ts-alarm-tab" :class="{ active: bellTab === 'events' }" @click="bellTab = 'events'">{{ t('top.events') }}</span>
              <span class="ts-alarm-sep">|</span>
              <span class="ts-alarm-tab" :class="{ active: bellTab === 'messages' }" @click="bellTab = 'messages'">{{ t('top.messages') }}</span>
            </div>
            <div v-if="bellTab === 'events'" class="ts-global-results">
              <div
                v-for="al in derivedAlertItems.slice(0, 5)"
                :key="al.id"
                class="ts-global-hit"
                @click="jumpToVehicleFromAnywhere(al.vehicle); showBellPopover = false"
              >
                <div>
                  <strong>{{ al.vehicle.name }} : {{ al.tag }}</strong>
                  <small>{{ al.time }}</small>
                </div>
              </div>
              <div v-if="derivedAlertItems.length === 0" class="ts-pop-empty">{{ t('top.noEvents') }}</div>
            </div>
            <div v-else class="ts-pop-empty" style="padding:18px 10px;">
              {{ t('top.noSystemMessages') }}
            </div>
            <div class="ts-alarm-more-foot">
              <button type="button" class="ts-link-btn" @click="openAlertsRailFromBell">{{ t('top.viewMore') }}</button>
            </div>
          </div>
        </div>

        <div class="ts-nav-item ts-coin-item" :title="t('top.creditsTitle')">
          <span class="iconfont icon-coin"></span>
          <span class="ts-coin-num">0</span>
        </div>

        <!-- User Account Dropdown Menu -->
        <div class="ts-nav-anchor">
          <div class="ts-nav-item ts-user-dropdown" @click.stop="toggleUserMenuPopover">
            <span>{{ getAccountDisplayName('fox.co', 'fox.co') }}</span>
            <span class="iconfont icon-dropdown"></span>
          </div>
          <div v-if="showUserMenuPopover" class="ts-top-popover ts-user-menu-pop" @click.stop>
            <button type="button" class="ts-menu-row" @click="openGlobalSettingsPage('profile'); showUserMenuPopover = false">
              <i class="iconfont icon-setting"></i>
              <span>{{ t('top.personalSettings') }}</span>
            </button>
            <button type="button" class="ts-menu-row" @click="openDashboardSettingsDrawer(); showUserMenuPopover = false">
              <i class="iconfont icon-configure"></i>
              <span>{{ t('top.dashboardSetting') }}</span>
            </button>
            <button type="button" class="ts-menu-row" @click="openGlobalSettingsPage('messages'); showUserMenuPopover = false">
              <i class="iconfont icon-messages"></i>
              <span>{{ t('top.messageCenter', { count: derivedAlertItems.length }) }}</span>
            </button>
            <button type="button" class="ts-menu-row" @click="openAccountEditModal('fox.co'); showUserMenuPopover = false">
              <i class="iconfont icon-edits"></i>
              <span>{{ t('top.accountInfo') }}</span>
            </button>
            <button type="button" class="ts-menu-row" @click="openGlobalSettingsPage('help'); showUserMenuPopover = false">
              <i class="iconfont icon-help"></i>
              <span>{{ t('top.help') }}</span>
            </button>
            <button type="button" class="ts-menu-row" @click="showToast(t('top.sessionManaged')); showUserMenuPopover = false">
              <i class="iconfont icon-logout"></i>
              <span>{{ t('top.exitSystem') }}</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <!-- =====================================================================
         REDESIGNED QUIET PRECISION TELEMATICS SHELL (Vercel Reference Parity)
         ===================================================================== -->
    <div
      class="gr-shell"
      :class="{
        'theme-dark': uiSettings.theme === 'dark',
        'density-compact': uiSettings.density === 'compact',
        'nav-collapsed': uiSettings.sidebarDefaultCollapsed,
      }"
      :dir="isRtl ? 'rtl' : 'ltr'"
      data-testid="gps-reports-dashboards"
    >
      <!-- 8-Group Left Navigation Sidebar -->
      <aside v-show="!isMapExpanded" class="gr-nav" data-testid="gps-reports-nav">
        <div class="gr-nav-head">
          <div class="gr-nav-title">
            <span class="gr-badge">AWA</span>
            <div v-if="!uiSettings.sidebarDefaultCollapsed" class="gr-nav-brand-txt">
              <h2>{{ isRtl ? 'تتبع الأسطول' : 'GPS Tracking' }}</h2>
              <p class="gr-nav-sub">{{ isRtl ? 'مراقبة حية وتقارير الأسطول' : 'Fleet telematics' }}</p>
            </div>
          </div>
        </div>

        <div class="gr-nav-scroll">
          <div v-for="g in redNavGroups" :key="g" class="gr-group">
            <div v-if="!uiSettings.sidebarDefaultCollapsed" class="gr-group-label">{{ g }}</div>
            <button
              v-for="r in RED_NAV_ITEMS.filter((x) => x.group === g)"
              :key="r.id"
              type="button"
              class="gr-item"
              :class="{ active: activeNavSection === r.id }"
              :title="isRtl ? r.ar : r.title"
              :data-nav-id="r.id"
              @click="selectNavSection(r.id)"
            >
              <span class="gr-ico" :class="{ live: r.id === 'live-monitoring' }">
                <GpsIcon :name="r.icon" :size="17" />
              </span>
              <span v-if="!uiSettings.sidebarDefaultCollapsed" class="gr-item-label">
                {{ isRtl ? r.ar : r.title }}
              </span>
            </button>
          </div>
        </div>

        <div v-if="!uiSettings.sidebarDefaultCollapsed && liveFleetList.length" class="gr-ref">
          <small>{{ isRtl ? 'المركبات النشطة' : 'Live Fleet' }}</small>
          <b>{{ selectedLiveVeh ? selectedLiveVeh.name : `${liveFleetList.length} ${isRtl ? 'مركبات' : 'Vehicles'}` }}</b>
          <span>{{ selectedLiveVeh ? selectedLiveVeh.plate : 'Jumbo · Trailer' }}</span>
        </div>
      </aside>

      <!-- Main Workspace -->
      <div class="gr-main">
        <header v-show="!isMapExpanded" class="gr-header">
          <div>
            <div class="gr-title-row">
              <h1>{{ isRtl ? activeNavMeta.ar : activeNavMeta.title }}</h1>
              <span v-if="activeNavSection === 'live-monitoring'" class="gr-pill live">{{ isRtl ? 'بيانات حية مباشرة' : 'Live Object Telemetry' }}</span>
              <span v-else-if="activeNavSection !== 'settings' && activeNavSection !== 'vehicle-management'" class="gr-pill">GPS Analytics · {{ uiSettings.timezone }}</span>
            </div>
            <p v-if="activeNavSection === 'live-monitoring'">
              {{ isRtl ? 'تتبع مباشر على خريطة مصر مع المسار اليومي الأزرق وتفاصيل المركبات.' : 'Real-time Egypt fleet tracking with vehicle popups, search navigation, and today’s blue GPS route.' }}
            </p>
          </div>
          <div class="gr-controls-right">
            <button
              type="button"
              class="gr-btn sm secondary"
              :title="uiSettings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'"
              @click="uiSettings.theme = uiSettings.theme === 'dark' ? 'light' : 'dark'"
            >
              <span>{{ uiSettings.theme === 'dark' ? '☀ Light' : '☾ Dark' }}</span>
            </button>
            <button
              type="button"
              class="gr-btn sm secondary"
              @click="switchLanguage(isRtl ? 'en' : 'ar')"
            >
              <span>{{ isRtl ? 'EN' : 'العربية' }}</span>
            </button>
          </div>
        </header>

        <div class="gr-scroll" :class="{ 'gr-scroll-live': activeNavSection === 'live-monitoring' }">
          <!-- OBJECT LIVE MONITORING HEADER CONTROLS + 6-KPI RIBBON -->
          <template v-if="activeNavSection === 'live-monitoring'">
            <section class="gr-controls-card" aria-label="Object Live Monitoring controls">
              <div class="gr-controls-row">
                <div class="gr-controls-left">
                  <label class="gr-ctrl-box">
                    <span class="gr-ctrl-ico"><GpsIcon name="truck" :size="15" /></span>
                    <select v-model="liveDropdownImei" aria-label="Select vehicle for live monitoring" data-testid="live-vehicle-selector">
                      <option value="all">{{ isRtl ? `جميع المركبات (${liveFleetList.length})` : `All Vehicles (${liveFleetList.length})` }}</option>
                      <option v-for="v in liveFleetList" :key="v.imei" :value="v.imei">
                        {{ v.name }} · {{ v.plate }}
                      </option>
                    </select>
                  </label>

                  <div class="gr-search-wrap" style="position:relative;">
                    <label class="gr-ctrl-box search">
                      <span class="gr-ctrl-ico"><GpsIcon name="search" :size="14" /></span>
                      <input
                        v-model="liveQuickSearch"
                        type="text"
                        :placeholder="isRtl ? 'بحث باسم المركبة أو اللوحة...' : 'Search vehicle name or plate...'"
                        data-testid="live-vehicle-search"
                        @keyup.enter="handleLiveSearchEnter"
                      />
                    </label>
                    <div v-if="liveQuickSearchMatches.length" class="gr-search-dropdown">
                      <button
                        v-for="m in liveQuickSearchMatches"
                        :key="m.imei"
                        type="button"
                        class="gr-search-hit"
                        @click="jumpToLiveSearchMatch(m)"
                      >
                        <b>{{ m.name }}</b>
                        <span>{{ m.plate }} · {{ m.speed }} km/h</span>
                      </button>
                    </div>
                  </div>

                  <template v-if="selectedLiveVeh">
                    <span class="gr-live-chip" :class="selectedLiveVeh.online ? 'online' : 'offline'">
                      <i class="gr-dot"></i>
                      {{ selectedLiveVeh.online ? 'Online' : 'Offline' }}
                    </span>
                  </template>
                  <template v-else>
                    <span class="gr-live-chip online">
                      <i class="gr-dot"></i>
                      {{ liveFleetList.filter(v => v.online).length }} Online · {{ liveFleetList.filter(v => !v.online).length }} Offline
                    </span>
                  </template>
                </div>

                <div class="gr-controls-right">
                  <button
                    type="button"
                    class="gr-btn secondary"
                    @click="showFleetAccountsDrawer = !showFleetAccountsDrawer; nextTick(() => mapInstance?.invalidateSize({ animate: false }))"
                  >
                    <GpsIcon name="truck" :size="14" />
                    <span>{{ showFleetAccountsDrawer ? (isRtl ? 'إخفاء القائمة' : 'Hide Fleet List') : (isRtl ? 'إظهار القائمة' : 'Show Fleet List') }}</span>
                  </button>
                  <button
                    v-if="selectedLiveVeh"
                    type="button"
                    class="gr-btn secondary"
                    @click="openVehicleEditModal(selectedLiveVeh)"
                  >
                    <GpsIcon name="edit" :size="14" />
                    <span>{{ isRtl ? 'تعديل' : 'Edit vehicle' }}</span>
                  </button>
                  <button
                    v-if="selectedLiveVeh"
                    type="button"
                    class="gr-btn secondary"
                    @click="liveDropdownImei = 'all'"
                  >
                    <span>{{ isRtl ? 'عرض الكل' : 'Show all vehicles' }}</span>
                  </button>
                  <button
                    type="button"
                    class="gr-btn primary"
                    @click="selectedLiveVeh ? openPlaybackForVehicle(selectedLiveVeh) : (liveFleetList[0] && openPlaybackForVehicle(liveFleetList[0]))"
                  >
                    <GpsIcon name="play" :size="14" />
                    <span>{{ isRtl ? 'تشغيل المسار' : 'Trip playback' }}</span>
                  </button>
                </div>
              </div>
            </section>

            <!-- 6-KPI Real-Time Status Ribbon (Strict Real Backend Data) -->
            <section v-if="selectedLiveVeh" class="gr-kpis cols-6" aria-label="Selected vehicle live status">
              <div class="gr-kpi" :class="selectedLiveVeh.speed > 0 ? 'blue' : ''">
                <div class="gr-kpi-top"><small>Current speed</small><GpsIcon name="gauge" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ selectedLiveVeh.speed }} km/h</b>
                <span>{{ selectedLiveVeh.moving ? 'In motion' : 'Stationary' }}</span>
              </div>
              <div class="gr-kpi" :class="selectedLiveVeh.online ? 'green' : 'red'">
                <div class="gr-kpi-top"><small>Connectivity</small><GpsIcon name="wifi" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ selectedLiveVeh.online ? 'Online' : 'Offline' }}</b>
                <span>Live GPS feed</span>
              </div>
              <div class="gr-kpi" :class="selectedLiveVeh.moving ? 'green' : 'amber'">
                <div class="gr-kpi-top"><small>Movement</small><GpsIcon name="route" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ selectedLiveVeh.moving ? 'Moving' : 'Parked' }}</b>
                <span>{{ dailyRoutePoints.length ? `${dailyRoutePoints.length} today pts` : 'Today route active' }}</span>
              </div>
              <div class="gr-kpi" :class="selectedLiveVeh.ignitionOn ? 'green' : ''">
                <div class="gr-kpi-top"><small>Ignition</small><GpsIcon name="power" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ selectedLiveVeh.ignitionOn ? 'ON' : 'OFF' }}</b>
                <span>ACC telemetry</span>
              </div>
              <div class="gr-kpi blue">
                <div class="gr-kpi-top"><small>Last GPS update</small><GpsIcon name="clock" :size="15" class="gr-kpi-ico" /></div>
                <b class="sm-val">{{ selectedLiveVeh.gpsTime || '--' }}</b>
                <span>Cairo / UTC sync</span>
              </div>
              <div class="gr-kpi">
                <div class="gr-kpi-top"><small>Vehicle Type</small><GpsIcon name="truck" :size="15" class="gr-kpi-ico" /></div>
                <b class="sm-val">{{ selectedLiveVeh.type }}</b>
                <span>{{ selectedLiveVeh.plate }}</span>
              </div>
            </section>

            <section v-else class="gr-kpis cols-6" aria-label="All vehicles live fleet summary">
              <div class="gr-kpi blue">
                <div class="gr-kpi-top"><small>Total vehicles</small><GpsIcon name="truck" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ liveFleetList.length }}</b>
                <span>Displayed on live map</span>
              </div>
              <div class="gr-kpi green">
                <div class="gr-kpi-top"><small>Online</small><GpsIcon name="wifi" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ liveFleetList.filter(v => v.online).length }}</b>
                <span>Connected right now</span>
              </div>
              <div class="gr-kpi" :class="liveFleetList.some(v => !v.online) ? 'red' : 'green'">
                <div class="gr-kpi-top"><small>Offline</small><GpsIcon name="bell" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ liveFleetList.filter(v => !v.online).length }}</b>
                <span>Disconnected devices</span>
              </div>
              <div class="gr-kpi green">
                <div class="gr-kpi-top"><small>Moving</small><GpsIcon name="route" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ liveFleetList.filter(v => v.moving).length }}</b>
                <span>Active on road</span>
              </div>
              <div class="gr-kpi amber">
                <div class="gr-kpi-top"><small>Parked</small><GpsIcon name="parking" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ liveFleetList.filter(v => !v.moving).length }}</b>
                <span>Stationary vehicles</span>
              </div>
              <div class="gr-kpi">
                <div class="gr-kpi-top"><small>Ignition ON</small><GpsIcon name="power" :size="15" class="gr-kpi-ico" /></div>
                <b>{{ liveFleetList.filter(v => v.ignitionOn).length }}</b>
                <span>Engines running</span>
              </div>
            </section>
          </template>

          <!-- VEHICLE MANAGEMENT -->
          <GpsVehicleManagement
            v-if="activeNavSection === 'vehicle-management'"
            :vehicles="vmVehicles"
            :live-states="vmLiveStates"
            :is-rtl="isRtl"
            :allow-add="IS_DEMO_MODE"
            :has-custom-edits="Object.keys(savedFleetNames).length > 0 || Object.keys(savedFleetPlates).length > 0 || Object.keys(savedFleetTypes).length > 0"
            @open-edit="openVmEdit"
            @reset-registry="resetVmCustomizations"
          />

          <!-- SETTINGS -->
          <GpsSettingsView
            v-else-if="activeNavSection === 'settings'"
            :settings="uiSettings"
            :vehicle-count="liveFleetList.length"
            :saved-notice="settingsSavedNotice"
            @update="handleUiSettingUpdate"
            @reset="resetUiSettings"
          />

          <!-- GEOFENCES -->
          <GpsGeofencesView
            v-else-if="activeNavSection === 'geofences'"
            :vehicles="liveFleetList"
            :is-rtl="isRtl"
          />

          <!-- REAL-DATA REPORTS CENTER (v-show preserves selected month/filters across tab switches) -->
          <GpsProductionReports
            v-show="isReportNavSection"
            :active-report="activeNavSection"
            :is-rtl="isRtl"
            :vehicles="liveFleetList"
            :settings="uiSettings"
            :resolve-api-url="resolveGpsApiUrl"
            :is-demo-mode="IS_DEMO_MODE"
            @open-playback="(imei) => { const v = liveFleetList.find(x => x.imei === imei); if (v) { selectNavSection('live-monitoring'); openPlaybackForVehicle(v); } }"
          />

          <!-- PRESERVED PRODUCTION LIVE MONITOR WORKSPACE (v-show keeps Leaflet alive 100%) -->
          <main
            v-show="activeNavSection === 'live-monitoring'"
            class="ts-monitor-body gps-map-app fleet-layout gr-live-map-frame"
            :class="{ 'fleet-expanded': isMapExpanded }"
          >
            <!-- LEGACY LEFT RAIL HIDDEN -->
            <nav v-show="false" class="ts-left-rail" :aria-label="t('rail.aria')" data-testid="gps-main-rail">
              <button
                v-for="item in tsLeftRailItems"
                :key="item.key"
                type="button"
                class="ts-rail-item"
                :class="{ active: activeLeftRail === item.key }"
                :data-rail-tab="item.key"
                @click="handleLeftRailClick(item.key)"
              >
                <span class="ts-rail-icon-wrap">
                  <i class="iconfont" :class="item.icon"></i>
                </span>
                <span class="ts-rail-label">{{ item.label }}</span>
              </button>
            </nav>

            <!-- LEFT RAIL MODULE A: OBJECTS (Approved Dual Account List + Device List) -->
            <div
              v-show="!isMapExpanded && showFleetAccountsDrawer && !isDevicePanelCollapsed && activeLeftRail === 'Objects'"
              class="ts-left-panels-card"
            >
        <!-- COLUMN 1: ACCOUNT LIST -->
        <aside v-show="!isAccountPanelCollapsed" class="ts-account-col fleet-sidebar fleet-account-sidebar">
          <div class="ts-col-header">
            <span class="ts-col-title">{{ t('accounts.title') }}</span>
          </div>

          <div class="ts-account-search-row">
            <div class="ts-input-wrap ts-customer-input">
              <input
                v-model="accountSearch"
                type="text"
                :placeholder="t('accounts.searchPlaceholder')"
              />
              <i class="iconfont icon-search ts-input-suffix"></i>
            </div>
            <button
              type="button"
              class="ts-export-btn"
              :title="t('accounts.exportCsvTitle')"
              @click="exportCustomerVehiclesCsv"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 4v11m0 0l-4-4m4 4l4-4" />
                <path d="M5 15v4h14v-4" />
              </svg>
            </button>
          </div>

          <div class="ts-account-tree-scroll">
            <!-- Root Account: fox.co (Expanded by default, user can collapse) -->
            <div
              class="ts-tree-row ts-tree-parent"
              :class="{ active: selectedAccount === 'all' }"
              data-testid="gps-root-account-row"
              @click="selectFoxRootAccount"
            >
              <span
                class="ts-tree-caret"
                :class="{ collapsed: !accountParentExpanded }"
                data-testid="gps-root-account-toggle"
                :title="accountParentExpanded ? (isRtl ? 'طي الحساب' : 'Collapse account') : (isRtl ? 'توسيع الحساب' : 'Expand account')"
                @click.stop="accountParentExpanded = !accountParentExpanded"
              >▾</span>
              <i class="iconfont icon-account ts-acc-icon gold"></i>
              <span class="ts-tree-label">{{ getAccountDisplayName('fox.co', 'fox.co') }}({{ foxRootStatsLabel }})</span>
              <span class="ts-tree-actions" @click.stop>
                <button
                  type="button"
                  class="ts-tree-act-btn"
                  :title="t('accounts.detailsEditTitle')"
                  @click="openAccountEditModal('fox.co')"
                >
                  <i class="iconfont icon-edits"></i>
                </button>
              </span>
            </div>

            <!-- Sub-Accounts & Nested Vehicles (All Expanded by default, user can collapse any) -->
            <div v-if="accountParentExpanded || accountSearch.trim()" class="ts-tree-children" data-testid="gps-root-account-children">
              <div
                v-for="account in orderedFilteredAccounts"
                :key="account.target"
                class="ts-tree-subaccount-group"
              >
                <div
                  :data-account-target="account.target"
                  class="ts-tree-row ts-tree-child"
                  :class="{ active: selectedAccount === account.target }"
                  @click="selectAccount(account.target)"
                >
                  <span
                    class="ts-tree-caret"
                    :class="{ collapsed: !isSubAccountExpanded(account.target) }"
                    :data-testid="'gps-subaccount-toggle-' + account.target"
                    :title="isSubAccountExpanded(account.target) ? (isRtl ? 'طي المجموعة الفرعية' : 'Collapse sub-account') : (isRtl ? 'توسيع المجموعة الفرعية' : 'Expand sub-account')"
                    @click.stop="toggleSubAccountExpanded(account.target)"
                  >▾</span>
                  <i
                    class="iconfont icon-account ts-acc-icon"
                    :class="account.target === 'cam.fox' ? 'gold' : 'blue'"
                  ></i>
                  <span class="ts-tree-label">{{ getAccountDisplayName(account.target, account.name) }}({{ formatAccountCountPair(account.target) }})</span>
                  <span class="ts-tree-actions" @click.stop>
                    <button
                      type="button"
                      class="ts-tree-act-btn"
                      :title="t('accounts.editTitle')"
                      @click="openAccountEditModal(account.target)"
                    >
                      <i class="iconfont icon-edits"></i>
                    </button>
                  </span>
                </div>

                <!-- Complete Vehicle Cards directly under this Sub-Account (Exact Subgroup Card Parity) -->
                <div
                  v-if="isSubAccountExpanded(account.target) || accountSearch.trim()"
                  class="ts-tree-vehicles"
                  :data-testid="'gps-subaccount-vehicles-' + account.target"
                >
                  <article
                    v-for="vehicle in getFilteredTreeVehicles(account.target)"
                    :key="vehicle.key"
                    :data-vehicle-key="vehicle.key"
                    :data-tree-vehicle-imei="vehicle.imei"
                    class="ts-devices-item ts-tree-full-card"
                    @click="selectTreeVehicle(account.target, vehicle)"
                  >
                    <div
                      class="ts-device-cont"
                      :class="[
                        getVehicleStateClass(vehicle),
                        { active: selectedFleetVehicle && selectedFleetVehicle.imei === vehicle.imei }
                      ]"
                    >
                      <div class="ts-device-lefticon has-map-icon">
                        <span
                          class="ts-sidebar-egyptian-icon ts-sidebar-3d-icon"
                          :data-sidebar-vehicle-type="getResolvedVehicleCategory(vehicle)"
                          v-html="getSidebar3dVehicleSvg(vehicle)"
                        ></span>
                        <span class="ts-device-status-dot"></span>
                      </div>

                      <div class="ts-device-center">
                        <div class="ts-device-top">
                          <div class="ts-device-name-wrap">
                            <span class="ts-device-name" :title="vehicle.name">{{ vehicle.name }}</span>
                            <span v-if="getVehiclePlateNumber(vehicle)" class="ts-vehicle-plate-badge" dir="ltr">{{ getVehiclePlateNumber(vehicle) }}</span>
                          </div>
                          <span class="ts-devices-statetime">{{ getVehicleStatLabel(vehicle) }}</span>
                        </div>
                        <div class="ts-device-time">{{ getVehicleGpsTime(vehicle) }}</div>
                        <div class="ts-device-foot">
                          <div class="ts-foot-spacer"></div>
                          <div class="ts-device-menu" @click.stop>
                            <button
                              type="button"
                              class="ts-card-btn ts-follow-btn"
                              :class="{ 'is-follow': isFleetFavorite(vehicle) }"
                              :title="isFleetFavorite(vehicle) ? t('devices.cancelFollow') : t('devices.follow')"
                              @click="toggleFleetFavorite(vehicle)"
                            >
                              <i class="iconfont icon-heart"></i>
                            </button>
                            <button
                              type="button"
                              class="ts-card-btn"
                              :title="isRtl ? 'تعديل المعلومات' : 'Edit'"
                              @click="openEditVehicleModal(vehicle)"
                            >
                              <i class="iconfont icon-edits"></i>
                            </button>
                            <button
                              type="button"
                              class="ts-card-btn"
                              :title="t('devices.locateOnMap')"
                              @click="locateFleetVehicle(vehicle)"
                            >
                              <i class="iconfont icon-positionings"></i>
                            </button>
                            <button
                              type="button"
                              class="ts-card-btn ts-eye-btn"
                              :class="{ 'is-disabled': isFleetVehicleHidden(vehicle) }"
                              :title="isFleetVehicleHidden(vehicle) ? t('devices.displayOnMap') : t('devices.hideFromMap')"
                              @click="toggleFleetVehicleVisibility(vehicle)"
                            >
                              <i class="iconfont" :class="isFleetVehicleHidden(vehicle) ? 'icon-hides' : 'icon-eyes'"></i>
                            </button>
                          </div>
                        </div>
                      </div>

                      <!-- Device Row Three-Dots Context Menu -->
                      <div class="ts-device-right ts-inline-pop-anchor" @click.stop>
                        <button
                          type="button"
                          class="ts-card-btn"
                          :title="t('devices.moreActions')"
                          @click="openDeviceMenuKey = openDeviceMenuKey === ('tree:' + vehicle.key) ? null : ('tree:' + vehicle.key); openGroupMenuId = null"
                        >
                          <i class="iconfont icon-more"></i>
                        </button>
                        <div v-if="openDeviceMenuKey === ('tree:' + vehicle.key)" class="ts-mini-popover ts-row-menu">
                          <button type="button" class="ts-menu-row" @click="openEditVehicleModal(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-edits"></i><span>{{ isRtl ? 'تعديل المعلومات' : 'Edit' }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="openMoveGroupDialog(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-movegroup"></i><span>{{ t('devices.moveToGroup') }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="openTrackForVehicle(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-track"></i><span>{{ t('devices.track') }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="locateFleetVehicle(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-positionings"></i><span>{{ t('devices.locate') }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="openShareModal(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-calendar"></i><span>{{ t('devices.commonAddrShare') }}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                  <div v-if="getFilteredTreeVehicles(account.target).length === 0" class="ts-tree-empty-sub">
                    {{ isRtl ? 'لا توجد مركبات' : 'No vehicles' }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            class="ts-mid-collapse-btn"
            :title="t('accounts.collapseTitle')"
            @click="toggleAccountPanel"
          >
            <span>◀</span>
          </button>
        </aside>

        <button
          v-if="isAccountPanelCollapsed"
          type="button"
          class="ts-mid-expand-btn"
          :title="t('accounts.expandTitle')"
          @click="toggleAccountPanel"
        >
          <span>▶</span>
        </button>

        <!-- COLUMN 2: SELECTED ACCOUNT DEVICE & GROUP PANEL -->
        <!-- COLUMN 2: DEVICE LIST (hidden in redesigned Object Live Monitoring so map + popup + details have full width) -->
        <aside v-show="false" class="ts-device-col fleet-sidebar fleet-vehicle-sidebar">
          <div class="ts-col-header">
            <span class="ts-col-title">{{ currentDevicePanelTitle }}</span>
          </div>

          <div class="ts-device-search-row">
            <div class="ts-input-wrap">
              <input
                ref="deviceSearchInputRef"
                v-model="vehicleSearch"
                type="text"
                :placeholder="t('devices.searchPlaceholder')"
              />
              <button
                v-if="vehicleSearch"
                type="button"
                class="ts-clear-input-btn"
                :title="t('devices.clearSearch')"
                @click="vehicleSearch = ''"
              >×</button>
              <i v-else class="iconfont icon-search ts-input-suffix"></i>
            </div>
          </div>

          <div class="ts-add-group-row">
            <button type="button" class="ts-add-group-btn" @click="openAddGroupModal">
              <i class="iconfont icon-adds"></i>
              <span>{{ t('devices.addGroup') }}</span>
            </button>
          </div>

          <!-- Status Counters & Tools Row -->
          <div class="ts-status-toolbar">
            <div class="ts-status-tabs">
              <button
                type="button"
                class="ts-stat-pill"
                :class="{ active: statusTab === 'all' }"
                :title="t('devices.allTitle')"
                @click="statusTab = 'all'"
              >
                <span class="ts-stat-all-txt">{{ t('devices.all') }}</span>
                <span>{{ sidebarVehicles.length }}</span>
              </button>

              <button
                type="button"
                class="ts-stat-pill stat-online"
                :class="{ active: statusTab === 'online' }"
                :title="t('devices.online')"
                @click="statusTab = statusTab === 'online' ? 'all' : 'online'"
              >
                <i class="iconfont icon-moves"></i>
                <span>{{ onlineVehiclesCount }}</span>
              </button>

              <button
                type="button"
                class="ts-stat-pill stat-fav"
                :class="{ active: statusTab === 'favorites' }"
                :title="t('devices.following')"
                @click="statusTab = statusTab === 'favorites' ? 'all' : 'favorites'"
              >
                <i class="iconfont icon-heart"></i>
                <span>{{ favoriteVehiclesCount }}</span>
              </button>

              <button
                type="button"
                class="ts-stat-pill stat-offline"
                :class="{ active: statusTab === 'offline' }"
                :title="t('devices.offline')"
                @click="statusTab = statusTab === 'offline' ? 'all' : 'offline'"
              >
                <i class="iconfont icon-offlines"></i>
                <span>{{ offlineVehiclesCount }}</span>
              </button>
            </div>

            <div class="ts-list-tools">
              <button
                type="button"
                class="ts-tool-icon"
                :title="areAllFilteredHidden ? t('devices.showAllMap') : t('devices.hideAllMap')"
                @click="toggleAllDisplayedVisibility"
              >
                <i class="iconfont" :class="areAllFilteredHidden ? 'icon-hides' : 'icon-eyes'"></i>
              </button>

              <!-- Filter Funnel Popover Anchor -->
              <div class="ts-inline-pop-anchor" @click.stop>
                <button
                  type="button"
                  class="ts-tool-icon"
                  :class="{ active: hasActiveAdvancedFilters }"
                  :title="t('devices.filterTitle')"
                  @click="showFilterPopover = !showFilterPopover; showSortPopover = false"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4z" />
                  </svg>
                </button>
                <div v-if="showFilterPopover" class="ts-mini-popover ts-filter-popover">
                  <div class="ts-mini-pop-title">{{ t('devices.filterHeading') }}</div>
                  <label class="ts-mini-field">
                    <span>{{ t('devices.movementState') }}</span>
                    <select v-model="advFilterState">
                      <option value="all">{{ t('devices.allStates') }}</option>
                      <option value="online">{{ t('devices.stateMoving') }}</option>
                      <option value="parking">{{ t('devices.stateParked') }}</option>
                      <option value="idling">{{ t('devices.stateIdling') }}</option>
                      <option value="offline">{{ t('devices.stateOffline') }}</option>
                    </select>
                  </label>
                  <label class="ts-mini-field">
                    <span>{{ t('devices.iconType') }}</span>
                    <select v-model="advFilterIcon">
                      <option value="all">{{ t('devices.allIconTypes') }}</option>
                      <option value="truck">{{ t('devices.icon.truck') }}</option>
                      <option value="trailerTruck">{{ t('devices.icon.trailerTruck') }}</option>
                      <option value="bus">{{ t('devices.icon.bus') }}</option>
                      <option value="schoolBus">{{ t('devices.icon.schoolBus') }}</option>
                      <option value="automobile">{{ t('devices.icon.automobile') }}</option>
                      <option value="pickup">{{ t('devices.icon.pickup') }}</option>
                      <option value="taxi">{{ t('devices.icon.taxi') }}</option>
                      <option value="policeCar">{{ t('devices.icon.policeCar') }}</option>
                      <option value="tricycle">{{ t('devices.icon.tricycle') }}</option>
                    </select>
                  </label>
                  <label class="ts-mini-field">
                    <span>{{ t('devices.mapVisibility') }}</span>
                    <select v-model="advFilterVisibility">
                      <option value="all">{{ t('common.all') }}</option>
                      <option value="visible">{{ t('devices.visibleOnMap') }}</option>
                      <option value="hidden">{{ t('devices.hiddenFromMap') }}</option>
                    </select>
                  </label>
                  <div class="ts-mini-pop-actions">
                    <button type="button" class="ts-btn-ghost" @click="resetAdvancedFilters">{{ t('common.reset') }}</button>
                    <button type="button" class="ts-btn-primary" @click="showFilterPopover = false">{{ t('common.done') }}</button>
                  </div>
                </div>
              </div>

              <!-- Sort Menu Popover Anchor -->
              <div class="ts-inline-pop-anchor" @click.stop>
                <button
                  type="button"
                  class="ts-tool-icon"
                  :title="t('devices.sortTitle')"
                  @click="showSortPopover = !showSortPopover; showFilterPopover = false"
                >
                  <i class="iconfont" :class="sortAsc ? 'icon-icon_24_devicelist_order' : 'icon-icon_24_devicelist_inverted'"></i>
                </button>
                <div v-if="showSortPopover" class="ts-mini-popover ts-sort-popover">
                  <div class="ts-mini-pop-title">{{ t('devices.sortBy') }}</div>
                  <button type="button" class="ts-menu-row" :class="{ active: sortMode === 'name-asc' }" @click="applySortMode('name-asc')">{{ t('devices.sortNameAsc') }}</button>
                  <button type="button" class="ts-menu-row" :class="{ active: sortMode === 'name-desc' }" @click="applySortMode('name-desc')">{{ t('devices.sortNameDesc') }}</button>
                  <button type="button" class="ts-menu-row" :class="{ active: sortMode === 'speed-desc' }" @click="applySortMode('speed-desc')">{{ t('devices.sortSpeedDesc') }}</button>
                  <button type="button" class="ts-menu-row" :class="{ active: sortMode === 'time-desc' }" @click="applySortMode('time-desc')">{{ t('devices.sortTimeDesc') }}</button>
                </div>
              </div>

              <button
                type="button"
                class="ts-tool-icon"
                :title="t('devices.refreshLive')"
                @click="selectAccount(selectedAccount)"
              >
                <i class="iconfont icon-refreshs"></i>
              </button>
            </div>
          </div>

          <!-- Group Accordions (Default group + any user-created custom groups) -->
          <div class="ts-group-container">
            <div class="ts-devices-scroll fleet-vehicle-list">
              <div v-for="grp in groupedDisplayedVehicles" :key="grp.id" class="ts-group-block">
                <div class="ts-group-header" @click="toggleGroupExpand(grp.id)">
                  <div class="ts-group-left">
                    <i class="iconfont icon-dropdown-down ts-group-chevron" :class="{ collapsed: !isGroupExpanded(grp.id) }"></i>
                    <span>{{ grp.name }}({{ grp.vehicles.length }})</span>
                  </div>
                  <div class="ts-group-right" @click.stop>
                    <button
                      type="button"
                      class="ts-tool-icon"
                      :title="t('devices.showHideGroup')"
                      @click="toggleGroupMapVisibility(grp)"
                    >
                      <i class="iconfont" :class="isWholeGroupHidden(grp) ? 'icon-hides' : 'icon-eyes'"></i>
                    </button>
                    <div class="ts-inline-pop-anchor">
                      <button
                        type="button"
                        class="ts-tool-icon"
                        :title="t('devices.groupActions')"
                        @click.stop="openGroupMenuId = openGroupMenuId === grp.id ? null : grp.id; openDeviceMenuKey = null"
                      >
                        <i class="iconfont icon-more"></i>
                      </button>
                      <div v-if="openGroupMenuId === grp.id" class="ts-mini-popover ts-row-menu" @click.stop>
                        <button type="button" class="ts-menu-row" @click="exportVehiclesSubsetCsv(grp.vehicles, grp.name); openGroupMenuId = null">{{ t('devices.exportGroupCsv') }}</button>
                        <button v-if="!grp.isDefault" type="button" class="ts-menu-row" @click="renameCustomGroup(grp); openGroupMenuId = null">{{ t('devices.renameGroup') }}</button>
                        <button v-if="!grp.isDefault" type="button" class="ts-menu-row danger" @click="deleteCustomGroup(grp.id); openGroupMenuId = null">{{ t('devices.deleteGroup') }}</button>
                      </div>
                    </div>
                  </div>
                </div>

                <div v-show="isGroupExpanded(grp.id)">
                  <article
                    v-for="vehicle in grp.vehicles"
                    :key="vehicle.key"
                    :data-vehicle-key="vehicle.key"
                    class="ts-devices-item"
                    @click="selectFleetVehicle(vehicle)"
                  >
                    <div
                      class="ts-device-cont"
                      :class="[
                        getVehicleStateClass(vehicle),
                        { active: selectedFleetVehicle && selectedFleetVehicle.key === vehicle.key }
                      ]"
                    >
                      <div class="ts-device-lefticon has-map-icon">
                        <span
                          class="ts-sidebar-egyptian-icon ts-sidebar-3d-icon"
                          :data-sidebar-vehicle-type="getResolvedVehicleCategory(vehicle)"
                          v-html="getSidebar3dVehicleSvg(vehicle)"
                        ></span>
                        <span class="ts-device-status-dot"></span>
                      </div>

                      <div class="ts-device-center">
                        <div class="ts-device-top">
                          <div class="ts-device-name-wrap">
                            <span class="ts-device-name" :title="vehicle.name">{{ vehicle.name }}</span>
                            <span v-if="getVehiclePlateNumber(vehicle)" class="ts-vehicle-plate-badge" dir="ltr">{{ getVehiclePlateNumber(vehicle) }}</span>
                          </div>
                          <span class="ts-devices-statetime">{{ getVehicleStatLabel(vehicle) }}</span>
                        </div>
                        <div class="ts-device-time">{{ getVehicleGpsTime(vehicle) }}</div>
                        <div class="ts-device-foot">
                          <div class="ts-foot-spacer"></div>
                          <div class="ts-device-menu" @click.stop>
                            <button
                              type="button"
                              class="ts-card-btn ts-follow-btn"
                              :class="{ 'is-follow': isFleetFavorite(vehicle) }"
                              :title="isFleetFavorite(vehicle) ? t('devices.cancelFollow') : t('devices.follow')"
                              @click="toggleFleetFavorite(vehicle)"
                            >
                              <i class="iconfont icon-heart"></i>
                            </button>
                            <button
                              type="button"
                              class="ts-card-btn"
                              :title="isRtl ? 'تعديل المعلومات' : 'Edit'"
                              @click="openEditVehicleModal(vehicle)"
                            >
                              <i class="iconfont icon-edits"></i>
                            </button>
                            <button
                              type="button"
                              class="ts-card-btn"
                              :title="t('devices.locateOnMap')"
                              @click="locateFleetVehicle(vehicle)"
                            >
                              <i class="iconfont icon-positionings"></i>
                            </button>
                            <button
                              type="button"
                              class="ts-card-btn ts-eye-btn"
                              :class="{ 'is-disabled': isFleetVehicleHidden(vehicle) }"
                              :title="isFleetVehicleHidden(vehicle) ? t('devices.displayOnMap') : t('devices.hideFromMap')"
                              @click="toggleFleetVehicleVisibility(vehicle)"
                            >
                              <i class="iconfont" :class="isFleetVehicleHidden(vehicle) ? 'icon-hides' : 'icon-eyes'"></i>
                            </button>
                          </div>
                        </div>
                      </div>

                      <!-- Device Row Three-Dots Context Menu -->
                      <div class="ts-device-right ts-inline-pop-anchor" @click.stop>
                        <button
                          type="button"
                          class="ts-card-btn"
                          :title="t('devices.moreActions')"
                          @click="openDeviceMenuKey = openDeviceMenuKey === vehicle.key ? null : vehicle.key; openGroupMenuId = null"
                        >
                          <i class="iconfont icon-more"></i>
                        </button>
                        <div v-if="openDeviceMenuKey === vehicle.key" class="ts-mini-popover ts-row-menu">
                          <button type="button" class="ts-menu-row" data-testid="gps-menu-edit-vehicle" @click="openEditVehicleModal(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-edits"></i><span>{{ isRtl ? 'تعديل المعلومات' : 'Edit' }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="openMoveGroupDialog(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-movegroup"></i><span>{{ t('devices.moveToGroup') }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="openTrackForVehicle(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-track"></i><span>{{ t('devices.track') }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="locateFleetVehicle(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-positionings"></i><span>{{ t('devices.locate') }}</span>
                          </button>
                          <button type="button" class="ts-menu-row" @click="openShareModal(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-calendar"></i><span>{{ t('devices.commonAddrShare') }}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              </div>

              <p v-if="displayedVehicles.length === 0" class="ts-empty-state">{{ t('devices.emptyMatch') }}</p>
            </div>
          </div>
        </aside>
      </div>

      <!-- LEFT RAIL MODULE B: ALERTS / EXCEPTIONS PANEL -->
      <aside
        v-show="!isMapExpanded && !isDevicePanelCollapsed && activeLeftRail === 'Alerts'"
        class="ts-left-panels-card ts-single-rail-panel"
      >
        <div class="ts-col-header">
          <span class="ts-col-title">{{ t('alerts.title', { count: derivedAlertItems.length }) }}</span>
          <button type="button" class="ts-link-btn" @click="activeLeftRail = 'Objects'">{{ t('alerts.backToObjects') }}</button>
        </div>
        <div class="ts-rail-notice">
          {{ t('alerts.notice') }}
        </div>
        <div class="ts-rail-filter-bar">
          <button type="button" class="ts-stat-pill" :class="{ active: alertFilterType === 'all' }" @click="alertFilterType = 'all'">{{ t('alerts.all', { count: derivedAlertItems.length }) }}</button>
          <button type="button" class="ts-stat-pill" :class="{ active: alertFilterType === 'offline' }" @click="alertFilterType = 'offline'">{{ t('alerts.offline') }}</button>
          <button type="button" class="ts-stat-pill" :class="{ active: alertFilterType === 'signal' }" @click="alertFilterType = 'signal'">{{ t('alerts.weakSignal') }}</button>
          <button type="button" class="ts-stat-pill" :class="{ active: alertFilterType === 'expired' }" @click="alertFilterType = 'expired'">{{ t('alerts.expiration') }}</button>
        </div>
        <div class="ts-devices-scroll" style="padding: 0 12px 12px;">
          <div
            v-for="al in filteredAlertItems"
            :key="al.id"
            class="ts-alert-card"
            @click="selectFleetVehicle(al.vehicle)"
          >
            <div class="ts-alert-top">
              <strong>{{ al.vehicle.name }}</strong>
              <span class="ts-hit-badge" :class="al.badgeClass">{{ al.tag }}</span>
            </div>
            <div class="ts-alert-sub">{{ al.reason }}</div>
            <div class="ts-alert-meta">{{ al.vehicle.accountName }} · {{ al.vehicle.imei }} · {{ al.time }}</div>
          </div>
        </div>
      </aside>

      <!-- LEFT RAIL MODULE C: FULL HISTORICAL TRACK PLAYBACK PANEL -->
      <aside
        v-show="!isMapExpanded && !isDevicePanelCollapsed && activeLeftRail === 'Tracks'"
        class="ts-left-panels-card ts-single-rail-panel ts-playback-sidebar"
      >
        <div class="ts-col-header">
          <span class="ts-col-title">{{ t('pb.title') }}</span>
          <button type="button" class="ts-link-btn" @click="exitTrackPlayback">{{ t('pb.exit') }}</button>
        </div>

        <div class="ts-rail-body-pad ts-playback-scroll">
          <label class="ts-mini-field">
            <span>{{ t('pb.selectVehicle') }}</span>
            <select v-model="trackTargetKey">
              <option value="">{{ t('pb.chooseVehicle') }}</option>
              <option v-for="v in allLoadedVehiclesList" :key="v.key" :value="v.key">
                {{ v.name }} ({{ v.accountName }} · {{ v.imei }})
              </option>
            </select>
          </label>

          <div class="ts-pb-row-2" style="margin-top:8px;">
            <label class="ts-mini-field">
              <span>{{ t('pb.datePreset') }}</span>
              <select v-model="playbackPreset" @change="applyPlaybackPreset">
                <option value="today">{{ t('pb.presetToday') }}</option>
                <option value="yesterday">{{ t('pb.presetYesterday') }}</option>
                <option value="last3">{{ t('pb.presetLast3') }}</option>
                <option value="week">{{ t('pb.presetWeek') }}</option>
                <option value="custom">{{ t('pb.presetCustom') }}</option>
              </select>
            </label>
            <label class="ts-mini-field">
              <span>{{ t('pb.posType') }}</span>
              <select v-model="playbackPosTypeFilter" @change="rebuildPlaybackLayers(false)">
                <option value="all">{{ t('pb.posAll') }}</option>
                <option value="1">{{ t('pb.posGpsOnly') }}</option>
                <option value="2">LBS</option>
                <option value="3">WiFi</option>
              </select>
            </label>
          </div>

          <label class="ts-mini-field" style="margin-top:8px;">
            <span>{{ t('pb.startDateTime') }}</span>
            <input v-model="playbackStartLocal" type="datetime-local" step="1" @input="playbackPreset = 'custom'" />
          </label>

          <label class="ts-mini-field" style="margin-top:6px;">
            <span>{{ t('pb.endDateTime') }}</span>
            <input v-model="playbackEndLocal" type="datetime-local" step="1" @input="playbackPreset = 'custom'" />
          </label>

          <label class="ts-mini-field" style="margin-top:6px;">
            <span>{{ t('pb.parkingTime') }}</span>
            <select v-model.number="playbackStopMinMinutes" @change="rebuildPlaybackLayers(false)">
              <option :value="3">{{ t('pb.min3') }}</option>
              <option :value="5">{{ t('pb.min5') }}</option>
              <option :value="10">{{ t('pb.min10') }}</option>
              <option :value="15">{{ t('pb.min15') }}</option>
              <option :value="30">{{ t('pb.min30') }}</option>
              <option :value="45">{{ t('pb.min45') }}</option>
              <option :value="60">{{ t('pb.hour1') }}</option>
            </select>
          </label>

          <div class="ts-mini-pop-actions" style="margin-top:10px;">
            <button type="button" class="ts-btn-primary" style="flex:1;" :disabled="playbackLoading || !trackTargetVehicle" @click="loadHistoricalTrack">
              {{ playbackLoading ? t('pb.loadingTrack') : t('pb.search') }}
            </button>
            <button type="button" class="ts-btn-ghost" @click="resetPlaybackPanel">{{ t('pb.reset') }}</button>
          </div>

          <div v-if="playbackError" class="ts-rail-notice" :title="playbackError" style="margin-top:10px;border-color:#f3294c;background:#fff5f6;color:#b4233b;">
            {{ localizeApiError(playbackError) }}
          </div>

          <!-- Historical Track Summary (Real API points + clearly labeled calculated summaries) -->
          <div v-if="playbackHasQueried && !playbackLoading" class="ts-detail-card" style="margin-top:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong>{{ playbackVehicleName }}</strong>
              <span class="ts-hit-badge online">{{ t('pb.pts', { count: playbackFilteredPoints.length }) }}</span>
            </div>
            <div v-if="playbackFilteredPoints.length === 0" style="font-size:12px;color:#6c7a96;">
              {{ t('pb.noPoints') }}
            </div>
            <template v-else>
              <div class="ts-kv-list">
                <div class="ts-kv-row"><span>{{ t('pb.firstFix') }}</span><strong>{{ playbackFirstTimeEgypt }}</strong></div>
                <div class="ts-kv-row"><span>{{ t('pb.lastFix') }}</span><strong>{{ playbackLastTimeEgypt }}</strong></div>
                <div class="ts-kv-row"><span>{{ t('pb.calcDistance') }}</span><strong>{{ playbackTotalDistanceDisplay }}</strong></div>
                <div class="ts-kv-row"><span>{{ t('pb.calcAvgSpeed') }}</span><strong>{{ playbackAvgSpeedDisplay }}</strong></div>
                <div class="ts-kv-row"><span>{{ t('pb.detectedStops') }}</span><strong>{{ playbackStops.length }}</strong></div>
                <div class="ts-kv-row"><span>{{ t('pb.detectedTrips') }}</span><strong>{{ playbackTrips.length }}</strong></div>
              </div>
              <div style="font-size:10px;color:#8c96ab;margin-top:6px;line-height:1.4;">
                {{ t('pb.disclaimer') }}
              </div>
              <div class="ts-mini-pop-actions" style="margin-top:8px;">
                <button type="button" class="ts-btn-primary" style="flex:1;" @click="showPlaybackDetailsTable = !showPlaybackDetailsTable">
                  {{ showPlaybackDetailsTable ? t('pb.hideDetails') : t('pb.details') }}
                </button>
                <button type="button" class="ts-btn-ghost" @click="exportPlaybackCsv">{{ t('pb.exportCsv') }}</button>
              </div>
            </template>
          </div>

          <!-- Calculated Trip Segments List -->
          <div v-if="playbackTrips.length > 0" style="margin-top:10px;">
            <div style="font-size:12px;font-weight:700;color:#2f3b52;margin-bottom:6px;">
              {{ t('pb.tripsHeading', { count: playbackTrips.length }) }}
            </div>
            <div
              v-for="(tr, idx) in playbackTrips"
              :key="'tr-' + idx"
              class="ts-pb-trip-card"
              @click="jumpToPlaybackTrip(tr)"
            >
              <div class="ts-pb-trip-head">
                <strong>{{ t('pb.tripNum', { num: idx + 1 }) }}</strong>
                <span dir="ltr">{{ formatPlaybackKm(tr.distanceKm) }} · {{ formatSpeedValue(tr.avgSpeedKmh) }} {{ sceneSettings.distanceUnit === 'mi' ? 'mph' : 'km/h' }}</span>
              </div>
              <div class="ts-pb-trip-time">{{ tr.startTimeEgypt }} → {{ tr.endTimeEgypt }}</div>
            </div>
          </div>
        </div>
      </aside>

      <!-- LEFT RAIL MODULE D: MULTI-TRACK LIVE WATCHLIST -->
      <aside
        v-show="!isMapExpanded && !isDevicePanelCollapsed && activeLeftRail === 'Multi-track'"
        class="ts-left-panels-card ts-single-rail-panel"
      >
        <div class="ts-col-header">
          <span class="ts-col-title">{{ t('mt.title', { count: multiTrackKeys.length }) }}</span>
          <button type="button" class="ts-link-btn" @click="fitMultiTrackVehicles">{{ t('mt.fitSelected') }}</button>
        </div>
        <div class="ts-device-search-row">
          <div class="ts-input-wrap">
            <input v-model="multiTrackSearch" type="text" :placeholder="t('mt.filterPlaceholder')" />
          </div>
        </div>
        <div class="ts-devices-scroll" style="padding: 0 12px 12px;">
          <div v-if="multiTrackVehicles.length > 0" class="ts-multitrack-watched">
            <div v-for="mv in multiTrackVehicles" :key="'w-' + mv.key" class="ts-alert-card" @click="locateFleetVehicle(mv)">
              <div class="ts-alert-top">
                <strong>{{ mv.name }}</strong>
                <span class="ts-hit-badge" :class="getVehicleStateClass(mv)">{{ getVehicleStatLabel(mv) }}</span>
              </div>
              <div class="ts-alert-meta">{{ mv.accountName }} · {{ getFormattedCoordinates(mv) }}</div>
            </div>
          </div>
          <label v-for="v in multiTrackCandidateVehicles" :key="'c-' + v.key" class="ts-layer-check">
            <input type="checkbox" :value="v.key" v-model="multiTrackKeys" />
            <span>{{ v.name }} <small style="color:#9ba1b6">({{ v.accountName }})</small></span>
          </label>
        </div>
      </aside>

      <!-- LEFT RAIL MODULE E: SCENE SETTING PANEL -->
      <aside
        v-show="!isMapExpanded && !isDevicePanelCollapsed && activeLeftRail === 'Scene'"
        class="ts-left-panels-card ts-single-rail-panel"
      >
        <div class="ts-col-header">
          <span class="ts-col-title">{{ t('scene.title') }}</span>
          <button type="button" class="ts-link-btn" @click="activeLeftRail = 'Objects'">{{ t('scene.done') }}</button>
        </div>
        <div class="ts-rail-body-pad">
          <div class="ts-detail-card" style="margin-bottom:10px;">
            <h4 class="ts-card-section-title">{{ t('scene.mapDisplay') }}</h4>
            <label class="ts-layer-check">
              <input type="checkbox" v-model="sceneSettings.showMapDeviceLabels" @change="saveSceneSettings" />
              <span>{{ t('scene.showLabels') }}</span>
            </label>
            <label class="ts-layer-check">
              <input type="checkbox" :checked="showEgyptBorder" @change="toggleOverlayLayer('border')" />
              <span>{{ t('scene.egyptBorder') }}</span>
            </label>
            <label class="ts-layer-check">
              <input type="checkbox" :checked="showGovBoundaries" @change="toggleOverlayLayer('govs')" />
              <span>{{ t('scene.govBoundaries') }}</span>
            </label>
            <label class="ts-layer-check">
              <input type="checkbox" :checked="showGovLabels" @change="toggleOverlayLayer('labels')" />
              <span>{{ t('scene.govLabels') }}</span>
            </label>
          </div>

          <div class="ts-detail-card">
            <h4 class="ts-card-section-title">{{ t('scene.baseMapUnits') }}</h4>
            <label class="ts-mini-field">
              <span>{{ t('scene.baseMapLayer') }}</span>
              <select :value="activeBaseMap" @change="setBaseMapLayer($event.target.value)">
                <option value="street">{{ t('scene.osmStreet') }}</option>
                <option value="satellite">{{ t('scene.esriSat') }}</option>
              </select>
            </label>
            <label class="ts-mini-field" style="margin-top:8px;">
              <span>{{ t('scene.distanceSpeedUnit') }}</span>
              <select v-model="sceneSettings.distanceUnit" @change="saveSceneSettings">
                <option value="km">{{ t('scene.metric') }}</option>
                <option value="mi">{{ t('scene.imperial') }}</option>
              </select>
            </label>
          </div>
        </div>
      </aside>

      <!-- OUTER SIDEBAR COLLAPSE / EXPAND HANDLE OVER MAP EDGE -->
      <button
        v-show="!isMapExpanded && activeLeftRail !== 'Reports'"
        type="button"
        class="ts-outer-collapse-btn"
        :class="{ collapsed: isDevicePanelCollapsed }"
        :title="isDevicePanelCollapsed ? t('map.expandPanel') : t('map.collapsePanel')"
        @click="toggleDevicePanel"
      >
        <span>{{ isDevicePanelCollapsed ? '▶' : '◀' }}</span>
      </button>

      <!-- DEDICATED REAL-TIME GPS REPORTS CENTER (Leaflet map stays alive via v-show) -->
      <GpsReportsCenter
        v-if="activeLeftRail === 'Reports'"
        :is-rtl="isRtl"
        :vehicles="reportsCenterVehicles"
        :account-summary-rows="accountSummaryReportRows"
        default-imei="863379051098618"
        :resolve-api-url="resolveGpsApiUrl"
        @locate-vehicle="handleLocateFromReports"
      />

      <!-- MAP AREA + FLOATING TRACKSOLID CONTROLS + RIGHT VEHICLE DETAILS / DASHBOARD SETTINGS DRAWER -->
      <section v-show="activeLeftRail !== 'Reports'" class="ts-map-area dashboard-card col-100" :class="{ 'map-expanded': isMapExpanded }">
        <div class="ts-map-viewport map-viewport">
          <!-- Top-Left Floating Address Search + Map Style Switcher -->
          <div class="ts-map-topleft-bar" @click.stop>
            <div class="ts-map-address-box">
              <input
                v-model="mapAddressQuery"
                type="text"
                :placeholder="t('map.addressPlaceholder')"
                @keyup.enter="handleAddressSearch"
              />
              <button type="button" class="ts-addr-search-btn" :title="t('map.search')" @click="handleAddressSearch">
                <i class="iconfont icon-search"></i>
              </button>
            </div>

            <div class="ts-map-layer-select-wrap">
              <button
                type="button"
                class="ts-map-layer-select"
                @click="mapStyleDropdownOpen = !mapStyleDropdownOpen"
              >
                <span>{{ activeBaseMap === 'satellite' ? t('map.satellite') : t('map.default') }}</span>
                <i class="iconfont icon-dropdown-down"></i>
              </button>

              <div v-if="mapStyleDropdownOpen" class="ts-map-layer-dropdown">
                <div class="ts-layer-group-label">{{ t('map.baseMap') }}</div>
                <button
                  type="button"
                  class="ts-layer-opt"
                  :class="{ active: activeBaseMap === 'street' }"
                  @click="setBaseMapLayer('street')"
                >
                  {{ t('map.osmDefault') }}
                </button>
                <button
                  type="button"
                  class="ts-layer-opt"
                  :class="{ active: activeBaseMap === 'satellite' }"
                  @click="setBaseMapLayer('satellite')"
                >
                  {{ t('map.earthView') }}
                </button>
                <div class="ts-layer-divider"></div>
                <div class="ts-layer-group-label">{{ t('map.overlays') }}</div>
                <label class="ts-layer-check">
                  <input type="checkbox" :checked="showEgyptBorder" @change="toggleOverlayLayer('border')" />
                  <span>{{ t('map.egyptBorder') }}</span>
                </label>
                <label class="ts-layer-check">
                  <input type="checkbox" :checked="showGovBoundaries" @change="toggleOverlayLayer('govs')" />
                  <span>{{ t('map.govBoundaries') }}</span>
                </label>
                <label class="ts-layer-check">
                  <input type="checkbox" :checked="showGovLabels" @change="toggleOverlayLayer('labels')" />
                  <span>{{ t('scene.govLabels') }}</span>
                </label>
              </div>
            </div>

            <div
              v-if="dailyRouteError || (dailyRouteLoaded && dailyRoutePoints.length === 0 && !playbackActive)"
              class="ts-daily-route-status"
              :class="{ 'is-error': !!dailyRouteError }"
              data-testid="gps-daily-route-status"
            >
              <span>{{ dailyRouteError || (isRtl ? 'لا توجد نقاط مسار GPS مسجلة اليوم' : 'No GPS route points recorded today') }}</span>
              <button
                type="button"
                class="ts-route-retry-btn"
                @click="loadDailyGpsRouteForVehicle({ imei: dailyRouteActiveImei || JUMBO_ACTIVE_IMEI, name: dailyRouteActiveName || JUMBO_DISPLAY_NAME }, { force: true, reason: 'manual' })"
              >
                {{ isRtl ? 'إعادة المحاولة' : 'Retry' }}
              </button>
            </div>
          </div>

          <!-- Top-Right Vertical Floating Map Control Rail (Exact TrackSolid Pro order & functions) -->
          <div class="ts-map-right-controls" :class="{ 'shifted-left': !!(selectedFleetVehicle || showDashboardSettings) }">
            <button
              type="button"
              class="ts-map-ctrl-btn"
              :title="selectedFleetVehicle ? t('map.centerSelected') : t('map.fitVisible')"
              @click="fitVisibleVehiclesOnMap"
            >
              <i class="iconfont icon-positionings"></i>
            </button>
            <div class="ts-map-toolbox-anchor" @click.stop>
              <button
                type="button"
                class="ts-map-ctrl-btn"
                :class="{ 'is-checked': showMapToolboxPopover || measureModeActive }"
                :title="t('map.toolbox')"
                @click="showMapToolboxPopover = !showMapToolboxPopover"
              >
                <i class="iconfont icon-toolbox"></i>
              </button>
              <div v-if="showMapToolboxPopover" class="ts-map-toolbox-popper">
                <button
                  type="button"
                  class="ts-map-ctrl-btn"
                  :class="{ 'is-checked': measureModeActive }"
                  :title="t('map.measureTitle')"
                  @click="toggleMeasureDistanceMode"
                >
                  <i class="iconfont icon-measures"></i>
                </button>
                <button
                  type="button"
                  class="ts-map-ctrl-btn"
                  :class="{ 'is-checked': sceneSettings.showMapDeviceLabels }"
                  :title="t('map.toggleLabelsTitle')"
                  @click="sceneSettings.showMapDeviceLabels = !sceneSettings.showMapDeviceLabels; saveSceneSettings()"
                >
                  <i class="iconfont icon-devicename"></i>
                </button>
              </div>
            </div>
            <button
              type="button"
              class="ts-map-ctrl-btn"
              :class="{ 'is-checked': activeBaseMap === 'satellite' }"
              :title="t('map.switchBaseMap')"
              @click="setBaseMapLayer(activeBaseMap === 'street' ? 'satellite' : 'street')"
            >
              <i class="iconfont icon-maptypes"></i>
            </button>
            <button
              type="button"
              class="ts-map-ctrl-btn"
              :class="{ 'is-checked': isMapExpanded }"
              :title="isMapExpanded ? t('map.exitFullscreen') : t('map.fullscreen')"
              @click="toggleMapExpand"
            >
              <i class="iconfont icon-mapfullscreen"></i>
            </button>

            <div class="ts-map-zoom-box">
              <button type="button" class="ts-zoom-btn" :title="t('map.zoomIn')" @click="zoomIn">+</button>
              <button type="button" class="ts-zoom-btn" :title="t('map.zoomOut')" @click="zoomOut">−</button>
            </div>
          </div>

          <!-- Bottom-Left Refresh Interval Selector Pill -->
          <div class="ts-refresh-pill" @click.stop="showRefreshMenu = !showRefreshMenu">
            <span>{{ refreshIntervalSec > 0 ? refreshCountdown + t('unit.secShort') : t('map.manual') }}</span>
            <i class="iconfont icon-dropdown-down"></i>
            <div v-if="showRefreshMenu" class="ts-mini-popover ts-refresh-pop" @click.stop>
              <button type="button" class="ts-menu-row" :class="{ active: refreshIntervalSec === 15 }" @click="setRefreshInterval(15)">{{ t('map.sec15') }}</button>
              <button type="button" class="ts-menu-row" :class="{ active: refreshIntervalSec === 30 }" @click="setRefreshInterval(30)">{{ t('map.default30s') }}</button>
              <button type="button" class="ts-menu-row" :class="{ active: refreshIntervalSec === 60 }" @click="setRefreshInterval(60)">{{ t('map.sec60') }}</button>
            </div>
          </div>

          <!-- LEAFLET MAP CONTAINER -->
          <div ref="devicesMapRef" class="leaflet-map-container"></div>

          <!-- RETURN TO FULL FLEET VIEW BUTTON -->
          <button
            v-if="selectedLiveVeh && !playbackActive"
            type="button"
            data-testid="map-back-to-fleet-btn"
            style="position:absolute;bottom:44px;left:132px;z-index:800;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:1px solid #cbd5e1;background:rgba(255,255,255,0.96);color:#0f172a;font-size:12px;font-weight:700;box-shadow:0 4px 14px rgba(15,23,42,0.16);cursor:pointer;"
            @click.stop="liveDropdownImei = 'all'"
          >
            <span>{{ isRtl ? `عرض الأسطول بالكامل (${liveFleetList.length})` : `Full Fleet View (${liveFleetList.length})` }}</span>
          </button>

          <!-- FLOATING HISTORICAL PLAYBACK PLAYER BAR -->
          <div v-if="playbackActive && playbackFilteredPoints.length > 0" class="ts-pb-player-bar" @click.stop>
            <div class="ts-pb-player-controls">
              <button type="button" class="ts-pb-icon-btn primary" :title="playbackPlaying ? t('pb.pause') : t('pb.play')" @click="togglePlaybackPlay">
                {{ playbackPlaying ? '⏸' : '▶' }}
              </button>
              <button type="button" class="ts-pb-icon-btn" :title="t('pb.stepBackward')" @click="stepPlayback(-1)">⏮</button>
              <button type="button" class="ts-pb-icon-btn" :title="t('pb.stepForward')" @click="stepPlayback(1)">⏭</button>
              <button type="button" class="ts-pb-icon-btn" :title="t('pb.replay')" @click="replayPlayback">↺</button>
              <select v-model.number="playbackSpeedMultiplier" class="ts-pb-speed-sel" :title="t('pb.playbackSpeed')">
                <option :value="0.5">0.5X</option>
                <option :value="1">1X</option>
                <option :value="2">2X</option>
                <option :value="4">4X</option>
                <option :value="8">8X</option>
                <option :value="16">16X</option>
                <option :value="32">32X</option>
              </select>
              <label class="ts-pb-check">
                <input type="checkbox" v-model="playbackShowRoute" @change="togglePlaybackRouteVisibility" />
                <span>{{ t('pb.displayTrack') }}</span>
              </label>
            </div>

            <div class="ts-pb-slider-wrap">
              <input
                type="range"
                class="ts-pb-slider"
                :min="0"
                :max="Math.max(0, playbackFilteredPoints.length - 1)"
                :value="playbackCurrentIndex"
                @input="seekPlaybackIndex(Number($event.target.value))"
              />
            </div>

            <div class="ts-pb-readouts">
              <span><strong>{{ currentPlaybackPoint?.egyptTime || '-' }}</strong></span>
              <span>{{ t('pb.speedLabel') }} <strong dir="ltr">{{ formatSpeedValue(currentPlaybackPoint?.gpsSpeed || 0) }} {{ sceneSettings.distanceUnit === 'mi' ? 'mph' : 'km/h' }}</strong></span>
              <span>{{ t('pb.accLabel') }} <strong dir="ltr">{{ currentPlaybackPoint?.ignition || '-' }}</strong></span>
              <span>{{ playbackCurrentIndex + 1 }} / {{ playbackFilteredPoints.length }}</span>
            </div>
          </div>

          <!-- EXPANDABLE BOTTOM PLAYBACK DETAILS TABLE DRAWER -->
          <div v-if="playbackActive && showPlaybackDetailsTable && playbackFilteredPoints.length > 0" class="ts-pb-details-drawer" @click.stop>
            <div class="ts-pb-details-head">
              <strong>{{ t('pb.detailsHeading', { name: playbackVehicleName, count: playbackFilteredPoints.length }) }}</strong>
              <div style="display:flex;gap:8px;align-items:center;">
                <button type="button" class="ts-btn-ghost" @click="exportPlaybackCsv">{{ t('pb.exportCsv') }}</button>
                <button type="button" class="ts-drawer-close" :title="t('pb.closeDetails')" @click="showPlaybackDetailsTable = false">×</button>
              </div>
            </div>
            <div class="ts-pb-details-table-wrap">
              <table class="ts-data-table">
                <thead>
                  <tr>
                    <th>{{ t('pb.colNo') }}</th>
                    <th>{{ t('pb.colTime') }}</th>
                    <th>{{ t('pb.colIgnition') }}</th>
                    <th>{{ t('pb.colCoords') }}</th>
                    <th>{{ t('pb.colSpeed') }}</th>
                    <th>{{ t('pb.colDirection') }}</th>
                    <th>{{ t('pb.colPosType') }}</th>
                    <th>{{ t('pb.colAddress') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(pt, idx) in playbackFilteredPoints.slice(0, playbackDetailsLimit)"
                    :key="'pbpt-' + idx"
                    :class="{ 'ts-pb-active-row': idx === playbackCurrentIndex }"
                    style="cursor:pointer;"
                    @click="seekPlaybackIndex(idx, true)"
                  >
                    <td>{{ idx + 1 }}</td>
                    <td>{{ pt.egyptTime }}</td>
                    <td>{{ pt.ignition || '-' }}</td>
                    <td><code>{{ pt.lat.toFixed(6) }}, {{ pt.lng.toFixed(6) }}</code></td>
                    <td>{{ formatSpeedValue(pt.gpsSpeed) }} {{ sceneSettings.distanceUnit === 'mi' ? 'mph' : 'km/h' }}</td>
                    <td>{{ pt.direction }}°</td>
                    <td>{{ formatPosTypeLabel(pt.posType) }}</td>
                    <td>
                      <span v-if="playbackPointAddresses[idx]" dir="auto">{{ playbackPointAddresses[idx] }}</span>
                      <button v-else type="button" class="ts-link-btn" @click.stop="lookupPlaybackPointAddress(idx, pt)">{{ t('pb.lookup') }}</button>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div v-if="playbackDetailsLimit < playbackFilteredPoints.length" style="padding:8px;text-align:center;">
                <button type="button" class="ts-btn-ghost" @click="playbackDetailsLimit += 100">
                  {{ t('pb.loadMore', { count: playbackFilteredPoints.length - playbackDetailsLimit }) }}
                </button>
              </div>
            </div>
          </div>

          <!-- RIGHT SLIDE-OVER: DASHBOARD SETTING DRAWER (Exact replica of ts_04_dashboard_settings.png, Per-Account Isolated) -->
          <aside v-if="showDashboardSettings" class="ts-detail-drawer ts-dash-settings-drawer" @click.stop>
            <div class="ts-drawer-header">
              <div class="ts-drawer-title-wrap">
                <strong class="ts-drawer-name">{{ t('dash.title') }}</strong>
                <span class="ts-drawer-imei">{{ t('dash.account', { name: dashboardSettingsTargetLabel }) }}</span>
              </div>
              <button type="button" class="ts-drawer-close" :title="t('dash.close')" @click="showDashboardSettings = false">
                <i class="iconfont icon-close"></i>
              </button>
            </div>
            <div class="ts-dash-tip-banner">
              <span class="ts-info-badge">i</span>
              <span>{{ t('dash.tipBanner') }} <strong>{{ dashboardSettingsTargetLabel }}</strong></span>
            </div>

            <div class="ts-drawer-body">
              <section
                v-for="(sec, idx) in dashboardDraft"
                :key="sec.id"
                class="ts-dash-sec-block"
              >
                <div class="ts-dash-sec-head">
                  <div class="ts-dash-sec-left">
                    <i
                      class="iconfont icon-dropdown-down ts-group-chevron"
                      :class="{ collapsed: !sec.open }"
                      @click="sec.open = !sec.open"
                    ></i>
                    <input
                      type="checkbox"
                      :checked="isDashSectionAllChecked(sec)"
                      :indeterminate.prop="isDashSectionIndeterminate(sec)"
                      @change="toggleDashSectionAll(sec, $event.target.checked)"
                    />
                    <strong @click="sec.open = !sec.open">{{ getDashSectionTitle(sec.id, sec.title) }}</strong>
                  </div>
                  <div class="ts-dash-sec-order">
                    <button type="button" class="ts-order-btn" :disabled="idx === 0" :title="t('dash.moveUp')" @click="moveDashSection(idx, -1)">↑</button>
                    <button type="button" class="ts-order-btn" :disabled="idx === dashboardDraft.length - 1" :title="t('dash.moveDown')" @click="moveDashSection(idx, 1)">↓</button>
                    <span class="ts-grip-dots" :title="t('dash.sectionOrder')">⋮⋮</span>
                  </div>
                </div>

                <div v-show="sec.open" class="ts-dash-fields-list">
                  <label v-for="f in sec.fields" :key="f.key" class="ts-dash-field-item">
                    <input type="checkbox" v-model="f.enabled" @change="syncDashSectionParent(sec)" />
                    <span>{{ getDashFieldLabel(f.key, f.label) }}</span>
                  </label>
                </div>
              </section>
            </div>

            <footer class="ts-dash-footer">
              <button type="button" class="ts-link-btn" @click="resetDashboardDraft">{{ t('common.reset') }}</button>
              <div class="ts-dash-footer-right">
                <button type="button" class="ts-btn-ghost" @click="showDashboardSettings = false">{{ t('common.cancel') }}</button>
                <button type="button" class="ts-btn-primary" @click="saveDashboardSettings">{{ t('common.save') }}</button>
              </div>
            </footer>
          </aside>

          <!-- RIGHT SLIDE-OVER: VEHICLE DETAILS DRAWER (Controlled dynamically per-account by Dashboard Settings!) -->
          <aside v-else-if="selectedFleetVehicle" class="ts-detail-drawer fleet-details-panel" @click.stop>
            <div class="ts-drawer-header">
              <div class="ts-drawer-title-wrap">
                <strong class="ts-drawer-name">{{ selectedFleetVehicle.name }}</strong>
                <span class="ts-drawer-imei">{{ selectedFleetVehicle.imei }} · {{ getAccountDisplayName(selectedFleetVehicle.accountTarget || 'fox.co', selectedFleetVehicle.accountName || 'fox.co') }}</span>
              </div>
              <button type="button" class="ts-drawer-close" :title="t('dash.close')" @click="closeFleetVehicleDetails">
                <i class="iconfont icon-close"></i>
              </button>
            </div>

            <div class="ts-drawer-body">
              <!-- Always-on Movement Status + ACC + Speed Banner -->
              <section class="ts-detail-card ts-status-banner-card">
                <div class="ts-status-banner-left" :class="getVehicleStateClass(selectedFleetVehicle)">
                  <i class="iconfont icon-moves ts-banner-arrow"></i>
                  <strong class="ts-banner-state">{{ getDrawerStateTitle(selectedFleetVehicle) }}</strong>
                  <span class="ts-banner-acc">({{ getDrawerAccText(selectedFleetVehicle) }})</span>
                </div>
                <div class="ts-status-banner-speed">
                  <strong>{{ formatSpeedValue(getVehicleSpeedNum(selectedFleetVehicle)) }}</strong>
                  <span>{{ sceneSettings.distanceUnit === 'mi' ? 'mph' : 'km/h' }}</span>
                </div>
              </section>

              <!-- Dynamic Reorderable Sections from Per-Account Dashboard Settings -->
              <template v-for="sec in activeDashboardSections" :key="sec.id">
                <!-- LOCATION SECTION (Exact TrackSolid Pro: no section header title) -->
                <section v-if="sec.id === 'location'" class="ts-detail-card">
                  <template v-if="isDashFieldEnabled('location', 'address')">
                    <div class="ts-field-label">{{ t('dash.f.address') }}</div>
                    <div class="ts-address-val" dir="auto">
                      {{ getDrawerAddress(selectedFleetVehicle) }}
                    </div>
                  </template>

                  <template v-if="isDashFieldEnabled('location', 'coordinates')">
                    <div class="ts-coord-header">
                      <span class="ts-field-label">{{ t('dash.f.coordinates') }}</span>
                      <label class="ts-unit-switch" @click.prevent="coordDmsMode = !coordDmsMode; saveSceneSettings(false)">
                        <span>{{ t('drawer.unitSwitching') }}</span>
                        <span class="ts-switch-track" :class="{ on: coordDmsMode }">
                          <span class="ts-switch-thumb"></span>
                        </span>
                      </label>
                    </div>
                    <div class="ts-coord-val">
                      {{ getFormattedCoordinates(selectedFleetVehicle) }}
                    </div>
                  </template>
                </section>

                <!-- DEVICE SECTION (Exact TrackSolid Pro Device card) -->
                <section v-else-if="sec.id === 'device'" class="ts-detail-card">
                  <h4 class="ts-card-section-title">{{ t('dash.sec.device') }}</h4>
                  <div class="ts-kv-list">
                    <div v-if="isDashFieldEnabled('device', 'gnss')" class="ts-kv-row">
                      <span>{{ t('dash.f.gnss') }}</span>
                      <strong>{{ selectedVehicleRawData.posType || 'GPS' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('device', 'satellites')" class="ts-kv-row">
                      <span>{{ t('dash.f.satellites') }}</span>
                      <strong>{{ selectedVehicleRawData.gpsNum ?? '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('device', 'signal')" class="ts-kv-row">
                      <span>{{ t('dash.f.signal') }}</span>
                      <strong class="ts-signal-cell">
                        <span>{{ getSignalLabel(selectedVehicleRawData.gpsSignal) }}</span>
                        <span class="ts-signal-bars" :class="getSignalClass(selectedVehicleRawData.gpsSignal)">
                          <i></i><i></i><i></i><i></i>
                        </span>
                      </strong>
                    </div>
                    <div v-if="isDashFieldEnabled('device', 'camera') && selectedVehicleRawData.cameraStatus" class="ts-kv-row">
                      <span>{{ t('dash.f.camera') }}</span>
                      <strong>{{ selectedVehicleRawData.cameraStatus }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('device', 'storeCard') && selectedVehicleRawData.sdStatus" class="ts-kv-row">
                      <span>{{ t('dash.f.storeCard') }}</span>
                      <strong>{{ selectedVehicleRawData.sdStatus }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('device', 'lastOnline')" class="ts-kv-row">
                      <span>{{ t('dash.f.lastOnline') }}</span>
                      <strong>{{ getDrawerLastOnline(selectedFleetVehicle) }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('device', 'lastFix')" class="ts-kv-row">
                      <span>{{ t('dash.f.lastFix') }}</span>
                      <strong>{{ getVehicleGpsTime(selectedFleetVehicle) }}</strong>
                    </div>
                  </div>
                </section>

                <!-- TODAY'S ACTIVITY SECTION (Exact TrackSolid Pro Today's Activity card) -->
                <section v-else-if="sec.id === 'activity'" class="ts-detail-card">
                  <h4 class="ts-card-section-title">{{ t('dash.sec.activity') }}</h4>
                  <div class="ts-kv-list">
                    <div v-if="isDashFieldEnabled('activity', 'todayMileage')" class="ts-kv-row">
                      <span>{{ t('dash.f.todayMileage') }}</span>
                      <strong>{{ selectedVehicleRawData.todayMileage != null ? formatMileageDisplay(selectedVehicleRawData.todayMileage) : '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('activity', 'oil') && selectedVehicleRawData.oil != null && selectedVehicleRawData.oil !== ''" class="ts-kv-row">
                      <span>{{ t('dash.f.oil') }}</span>
                      <strong>{{ selectedVehicleRawData.oil }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('activity', 'externalVoltage')" class="ts-kv-row">
                      <span>{{ t('dash.f.externalVoltage') }}</span>
                      <strong>{{ formatBatteryVoltageDisplay(selectedVehicleRawData) }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('activity', 'battery') && selectedVehicleRawData.electQuantity != null && selectedVehicleRawData.electQuantity !== ''" class="ts-kv-row">
                      <span>{{ t('dash.f.battery') }}</span>
                      <strong>{{ selectedVehicleRawData.electQuantity }}%</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('activity', 'charging') && selectedVehicleRawData.chargeStatus != null && selectedVehicleRawData.chargeStatus !== ''" class="ts-kv-row">
                      <span>{{ t('dash.f.charging') }}</span>
                      <strong>{{ selectedVehicleRawData.chargeStatus }}</strong>
                    </div>
                  </div>
                </section>

                <!-- VEHICLE SECTION (Exact TrackSolid Pro 9-field Vehicle card) -->
                <section v-else-if="sec.id === 'vehicle'" class="ts-detail-card">
                  <h4 class="ts-card-section-title">{{ t('dash.sec.vehicle') }}</h4>
                  <div class="ts-kv-list">
                    <div v-if="isDashFieldEnabled('vehicle', 'driverName')" class="ts-kv-row">
                      <span>{{ t('dash.f.driverName') }}</span>
                      <strong>{{ selectedDeviceNotes.driverName || selectedDeviceInventory.driverName || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'contactNumber')" class="ts-kv-row">
                      <span>{{ t('dash.f.contactNumber') }}</span>
                      <strong>{{ selectedDeviceNotes.driverPhone || selectedDeviceInventory.driverPhone || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'idNumber')" class="ts-kv-row">
                      <span>{{ t('dash.f.idNumber') }}</span>
                      <strong>{{ selectedDeviceInventory.idNumber || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'vehicleBrand')" class="ts-kv-row">
                      <span>{{ t('dash.f.vehicleBrand') }}</span>
                      <strong>{{ selectedDeviceInventory.vehicleBrand || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'vehicleModel')" class="ts-kv-row">
                      <span>{{ t('dash.f.vehicleModel') }}</span>
                      <strong>{{ selectedDeviceInventory.mcType || selectedVehicleRawData.mcType || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'plateNO')" class="ts-kv-row">
                      <span>{{ t('dash.f.plateNO') }}</span>
                      <strong>{{ selectedDeviceNotes.plateNumber || selectedDeviceInventory.vehicleNumber || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'vin')" class="ts-kv-row">
                      <span>{{ t('dash.f.vin') }}</span>
                      <strong>{{ selectedDeviceNotes.vin || selectedDeviceInventory.carFrame || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'sn')" class="ts-kv-row">
                      <span>{{ t('dash.f.sn') }}</span>
                      <strong>{{ selectedDeviceInventory.sn || selectedDeviceInventory.sim || '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'mileage')" class="ts-kv-row">
                      <span>{{ t('dash.f.mileage') }}</span>
                      <strong>{{ formatMileageDisplay(selectedVehicleRawData.currentMileage) }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicle', 'peopleCounter')" class="ts-kv-row">
                      <span>{{ t('dash.f.peopleCounter') }}</span>
                      <strong>{{ selectedVehicleRawData.peopleCounter ?? '-' }}</strong>
                    </div>
                  </div>
                </section>

                <!-- VEHICLE STATUS DATA (OBD/CAN) — shown only if device reports OBD data -->
                <section v-else-if="sec.id === 'vehicleData' && hasVehicleStatusData(selectedVehicleRawData)" class="ts-detail-card">
                  <h4 class="ts-card-section-title">{{ t('dash.sec.vehicleData') }}</h4>
                  <div class="ts-kv-list">
                    <div v-if="isDashFieldEnabled('vehicleData', 'lastUpdate')" class="ts-kv-row">
                      <span>{{ t('dash.f.lastUpdate') }}</span>
                      <strong>{{ getVehicleGpsTime(selectedFleetVehicle) }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicleData', 'odometer') && selectedVehicleRawData.currentMileage != null" class="ts-kv-row">
                      <span>{{ t('dash.f.odometer') }}</span>
                      <strong>{{ formatMileageDisplay(selectedVehicleRawData.currentMileage) }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('vehicleData', 'currentSpeed')" class="ts-kv-row">
                      <span>{{ t('dash.f.currentSpeed') }}</span>
                      <strong>{{ formatSpeedValue(getVehicleSpeedNum(selectedFleetVehicle)) }} {{ sceneSettings.distanceUnit === 'mi' ? 'mph' : 'km/h' }}</strong>
                    </div>
                  </div>
                </section>

                <!-- MORE (Extended Sensors) — shown only if device reports door/temp/AC data -->
                <section v-else-if="sec.id === 'more' && hasExtendedSensorData(selectedVehicleRawData)" class="ts-detail-card">
                  <h4 class="ts-card-section-title">{{ t('dash.sec.more') }}</h4>
                  <div class="ts-kv-list">
                    <div v-if="isDashFieldEnabled('more', 'humiture') && (selectedVehicleRawData.temp != null || selectedVehicleRawData.humidity != null)" class="ts-kv-row">
                      <span>{{ t('dash.f.humiture') }}</span>
                      <strong>{{ selectedVehicleRawData.temp ?? '-' }} / {{ selectedVehicleRawData.humidity ?? '-' }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('more', 'doorState') && selectedVehicleRawData.doorStatus != null" class="ts-kv-row">
                      <span>{{ t('dash.f.doorState') }}</span>
                      <strong>{{ selectedVehicleRawData.doorStatus }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('more', 'airConditioner') && selectedVehicleRawData.airConditioner != null" class="ts-kv-row">
                      <span>{{ t('dash.f.airConditioner') }}</span>
                      <strong>{{ selectedVehicleRawData.airConditioner }}</strong>
                    </div>
                  </div>
                </section>

                <!-- TIRE PRESSURE MONITORING — default unchecked in TrackSolid Pro; shown if explicitly enabled -->
                <section v-else-if="sec.id === 'tirePressure'" class="ts-detail-card">
                  <h4 class="ts-card-section-title">{{ t('dash.sec.tirePressure') }}</h4>
                  <div class="ts-kv-list">
                    <div v-if="isDashFieldEnabled('tirePressure', 'tirePressure')" class="ts-kv-row">
                      <span>{{ t('dash.f.tirePressure') }}</span>
                      <strong>{{ selectedVehicleRawData.tirePressure || t('drawer.noTpms') }}</strong>
                    </div>
                    <div v-if="isDashFieldEnabled('tirePressure', 'tirePressureTime')" class="ts-kv-row">
                      <span>{{ t('dash.f.tirePressureTime') }}</span>
                      <strong>{{ selectedVehicleRawData.tirePressureTime || '-' }}</strong>
                    </div>
                  </div>
                </section>
              </template>
            </div>

            <!-- Sticky Bottom Action Bar (Exact TrackSolid Pro: Live disabled when Offline!) -->
            <footer class="ts-drawer-footer">
              <nav class="ts-drawer-actions" :aria-label="t('drawer.vehicleActions')">
                <button
                  type="button"
                  class="ts-act-item"
                  :class="isVehicleOnlineGroup(selectedFleetVehicle) ? 'active' : 'disabled'"
                  :disabled="!isVehicleOnlineGroup(selectedFleetVehicle)"
                  :title="isVehicleOnlineGroup(selectedFleetVehicle) ? t('drawer.liveTitle') : t('drawer.liveOfflineTitle')"
                  @click="locateFleetVehicle(selectedFleetVehicle)"
                >
                  <i class="iconfont icon-positionings"></i>
                  <span>{{ t('drawer.live') }}</span>
                </button>
                <button type="button" class="ts-act-item" :title="t('drawer.tracksTitle')" @click="openTrackForVehicle(selectedFleetVehicle)">
                  <i class="iconfont icon-tracks"></i>
                  <span>{{ t('drawer.tracks') }}</span>
                </button>
                <button type="button" class="ts-act-item" :title="t('drawer.deviceTitle')" @click="openDeviceEditModal(selectedFleetVehicle)">
                  <i class="iconfont icon-journals"></i>
                  <span>{{ t('drawer.device') }}</span>
                </button>
                <button type="button" class="ts-act-item" :title="t('drawer.shareTitle')" @click="openShareModal(selectedFleetVehicle)">
                  <i class="iconfont icon-shares"></i>
                  <span>{{ t('drawer.share') }}</span>
                </button>
              </nav>
              <div class="ts-dashboard-btn-row">
                <button type="button" class="ts-dashboard-setting-btn" @click.stop="openDashboardSettingsDrawer">
                  {{ t('dash.title') }}
                </button>
              </div>
            </footer>
          </aside>
        </div>
      </section>
          </main>
        </div> <!-- /.gr-scroll -->
      </div> <!-- /.gr-main -->
    </div> <!-- /.gr-shell -->

    <!-- =====================================================================
         VIEW 2: DEVICE MANAGEMENT PAGE (Top Nav === 'Device', Real /all-devices)
         ===================================================================== -->
    <section v-if="activeTopNav === 'Device'" class="ts-subpage-wrap">
      <aside class="ts-subpage-tree">
        <div class="ts-col-header"><span class="ts-col-title">{{ t('accounts.title') }}</span></div>
        <div class="ts-account-search-row">
          <div class="ts-input-wrap ts-customer-input">
            <input v-model="accountSearch" type="text" :placeholder="t('accounts.searchPlaceholder')" />
            <i class="iconfont icon-search ts-input-suffix"></i>
          </div>
          <button type="button" class="ts-export-btn" :title="t('devPage.exportInvTitle')" @click="exportInventoryCsv">
            <i class="iconfont icon-export"></i>
          </button>
        </div>
        <div class="ts-account-tree-scroll">
          <div class="ts-tree-row ts-tree-parent" :class="{ active: subpageAccountFilter === 'all' }" @click="subpageAccountFilter = 'all'">
            <i class="iconfont icon-account ts-acc-icon gold"></i>
            <span class="ts-tree-label">{{ getAccountDisplayName('fox.co', 'fox.co') }}({{ foxRootStatsLabel }})</span>
          </div>
          <div class="ts-tree-children">
            <div
              v-for="acc in orderedFilteredAccounts"
              :key="'devp-' + acc.target"
              class="ts-tree-row ts-tree-child"
              :class="{ active: subpageAccountFilter === acc.target }"
              @click="subpageAccountFilter = acc.target"
            >
              <i class="iconfont icon-account ts-acc-icon" :class="acc.target === 'cam.fox' ? 'gold' : 'blue'"></i>
              <span class="ts-tree-label">{{ getAccountDisplayName(acc.target, acc.name) }}({{ formatAccountCountPair(acc.target) }})</span>
            </div>
          </div>
        </div>
      </aside>

      <div class="ts-subpage-main">
        <!-- Row 1: Exact TrackSolid Pro Device Search Bar (ts_14_device_management.png) -->
        <div class="ts-subpage-filterbar">
          <input v-model="devPageImeiQuery" type="text" class="ts-modal-input" style="max-width:190px" :placeholder="t('devPage.imeiPlaceholder')" />
          <input v-model="devPageQuery" type="text" class="ts-modal-input" style="max-width:170px" :placeholder="t('devPage.deviceNamePlaceholder')" />
          <select v-model="devPageModel" class="ts-modal-input" style="max-width:140px">
            <option value="all">{{ t('devPage.allModel') }}</option>
            <option v-for="m in availableDeviceModels" :key="m" :value="m">{{ m }}</option>
          </select>
          <label class="ts-layer-check" style="padding:0 4px;">
            <input type="checkbox" v-model="devPageIncludeSub" />
            <span>{{ t('devPage.subAccountDevices') }}</span>
          </label>
          <button type="button" class="ts-btn-primary" @click="ensureInventoryLoaded(); showToast(t('toast.showingDevices', { count: filteredInventoryRows.length }))">{{ t('common.search') }}</button>
          <button type="button" class="ts-btn-ghost" @click="devPageQuery = ''; devPageImeiQuery = ''; devPageModel = 'all'; devPageIncludeSub = true; subpageAccountFilter = 'all'; selectedDeviceImeis = []">{{ t('common.reset') }}</button>
        </div>

        <!-- Row 2: Exact 3-Column TrackSolid Pro Batch Action Ribbon (ts_14_device_management.png) -->
        <div class="ts-dev-batch-ribbon">
          <div class="ts-batch-col">
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.importDevice') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.renew') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.sellMove') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.updateExp') }}</button>
          </div>
          <div class="ts-batch-col">
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.sendCommand') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.setWorkMode') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.batchSettings') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.bindDevice') }}</button>
          </div>
          <div class="ts-batch-col">
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.disable') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.enable') }}</button>
            <button type="button" class="ts-batch-btn" disabled :title="t('devPage.cloudWriteDisabled')">{{ t('devPage.batchOps') }}</button>
            <button type="button" class="ts-batch-btn active-local" @click="openBatchSetGroupModal">{{ t('devPage.setGroup') }}{{ selectedDeviceImeis.length > 0 ? ` (${selectedDeviceImeis.length})` : '' }}</button>
          </div>
        </div>

        <!-- Row 3: Export & Export all right toolbar -->
        <div class="ts-table-export-bar">
          <span style="font-size:12px;color:#6c7a96;">{{ t('devPage.showing', { count: filteredInventoryRows.length }) }}<template v-if="selectedDeviceImeis.length > 0"> · {{ t('devPage.selectedCount', { count: selectedDeviceImeis.length }) }}</template></span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="ts-btn-ghost" @click="exportInventoryCsv"><i class="iconfont icon-export"></i> {{ t('devPage.export') }}</button>
            <button type="button" class="ts-btn-ghost" @click="exportAllInventoryCsv"><i class="iconfont icon-exportall"></i> {{ t('devPage.exportAll') }}</button>
          </div>
        </div>

        <div class="ts-table-scroll">
          <div v-if="inventoryLoading" class="ts-empty-state">{{ t('devPage.loading') }}</div>
          <table v-else class="ts-data-table">
            <thead>
              <tr>
                <th style="width:32px;text-align:center;">
                  <input type="checkbox" :checked="allFilteredDevicesSelected" @change="toggleSelectAllFilteredDevices($event.target.checked)" :title="t('devPage.selectAllVisible')" />
                </th>
                <th>{{ t('pb.colNo') }}</th>
                <th>{{ t('devPage.colAccount') }}</th>
                <th>{{ t('devPage.colDeviceName') }}</th>
                <th>IMEI</th>
                <th>{{ t('devPage.colModel') }}</th>
                <th>{{ t('devPage.colActivated') }}</th>
                <th>{{ t('devPage.colSubExp') }}</th>
                <th>{{ t('devPage.colExpU') }}</th>
                <th>{{ t('devPage.colActions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, idx) in filteredInventoryRows" :key="row.imei">
                <td style="text-align:center;">
                  <input type="checkbox" :value="row.imei" v-model="selectedDeviceImeis" />
                </td>
                <td>{{ idx + 1 }}</td>
                <td>{{ getAccountDisplayName(row.account, row.accountName) }}</td>
                <td><strong>{{ savedFleetNames[row.imei] || row.deviceName }}</strong></td>
                <td><button type="button" class="ts-link-btn" @click="jumpToImeiOnMap(row.imei)">{{ row.imei }}</button></td>
                <td>{{ row.mcType || '-' }}</td>
                <td>{{ row.activationTime || '-' }}</td>
                <td>{{ row.expiration || '-' }}</td>
                <td>{{ row.expiration || '-' }}</td>
                <td class="ts-table-actions">
                  <button type="button" class="ts-card-btn" :title="t('devices.edit')" @click="openDeviceEditByImei(row)"><i class="iconfont icon-edits"></i></button>
                  <button type="button" class="ts-card-btn" :title="t('devPage.monitorOnMap')" @click="jumpToImeiOnMap(row.imei)"><i class="iconfont icon-positionings"></i></button>
                  <button type="button" class="ts-card-btn" :title="t('devPage.copyImei')" @click="copyText(row.imei)"><i class="iconfont icon-copy"></i></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- =====================================================================
         VIEW 3: ACCOUNT MANAGEMENT PAGE (Top Nav === 'Account', Real /subaccounts)
         ===================================================================== -->
    <section v-if="activeTopNav === 'Account'" class="ts-subpage-wrap">
      <aside class="ts-subpage-tree">
        <div class="ts-col-header"><span class="ts-col-title">{{ t('accounts.title') }}</span></div>
        <div class="ts-account-search-row">
          <div class="ts-input-wrap ts-customer-input">
            <input v-model="accountSearch" type="text" :placeholder="t('accounts.searchPlaceholder')" />
            <i class="iconfont icon-search ts-input-suffix"></i>
          </div>
          <button type="button" class="ts-export-btn" :title="t('accPage.exportCsvTitle')" @click="exportSubaccountsCsv">
            <i class="iconfont icon-export"></i>
          </button>
        </div>
        <div class="ts-account-tree-scroll">
          <div class="ts-tree-row ts-tree-parent" :class="{ active: accTreeFocus === 'fox.co' }" @click="accTreeFocus = 'fox.co'">
            <i class="iconfont icon-account ts-acc-icon gold"></i>
            <span class="ts-tree-label">{{ getAccountDisplayName('fox.co', 'fox.co') }}({{ foxRootStatsLabel }})</span>
          </div>
          <div class="ts-tree-children">
            <div
              v-for="acc in orderedFilteredAccounts"
              :key="'accp-' + acc.target"
              class="ts-tree-row ts-tree-child"
              :class="{ active: accTreeFocus === acc.target }"
              @click="accTreeFocus = acc.target"
            >
              <i class="iconfont icon-account ts-acc-icon" :class="acc.target === 'cam.fox' ? 'gold' : 'blue'"></i>
              <span class="ts-tree-label">{{ getAccountDisplayName(acc.target, acc.name) }}({{ formatAccountCountPair(acc.target) }})</span>
            </div>
          </div>
        </div>
      </aside>

      <div class="ts-subpage-main">
        <div class="ts-subpage-filterbar">
          <input v-model="accPageQuery" type="text" class="ts-modal-input" style="max-width:220px" :placeholder="t('accPage.searchPlaceholder')" />
          <select v-model="accPageTypeFilter" class="ts-modal-input" style="max-width:150px">
            <option value="all">{{ t('accPage.allTypes') }}</option>
            <option value="8">{{ t('accPage.distributor') }}</option>
            <option value="9">{{ t('accPage.endUser') }}</option>
          </select>
          <button type="button" class="ts-btn-primary" @click="showToast(t('toast.showingAccounts', { count: filteredSubaccountRows.length }))">{{ t('common.search') }}</button>
          <button type="button" class="ts-btn-ghost" @click="accPageQuery = ''; accPageTypeFilter = 'all'; accTreeFocus = 'fox.co'">{{ t('common.reset') }}</button>
          <button type="button" class="ts-btn-ghost" disabled :title="t('accPage.newAccountDisabled')">{{ t('accPage.newAccount') }}</button>
          <button type="button" class="ts-btn-ghost" disabled :title="t('accPage.moveDisabled')">{{ t('accPage.move') }}</button>
          <button type="button" class="ts-btn-ghost" @click="exportSubaccountsCsv">{{ t('pb.exportCsv') }}</button>
        </div>

        <div class="ts-table-scroll">
          <div v-if="subaccountsLoading" class="ts-empty-state">{{ t('accPage.loading') }}</div>
          <table v-else class="ts-data-table">
            <thead>
              <tr>
                <th>{{ t('pb.colNo') }}</th>
                <th>{{ t('accPage.colCustomer') }}</th>
                <th>{{ t('devPage.colAccount') }}</th>
                <th>{{ t('accPage.colUserId') }}</th>
                <th>{{ t('accPage.colType') }}</th>
                <th>{{ t('accPage.colLanguage') }}</th>
                <th>{{ t('accPage.colDevices') }}</th>
                <th>{{ t('accPage.colPhoneEmail') }}</th>
                <th>{{ t('accPage.colAction') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(acc, i) in filteredSubaccountRows" :key="acc.account">
                <td>{{ i + 1 }}</td>
                <td>
                  <i class="iconfont icon-account ts-acc-icon" :class="acc.type === 8 ? 'gold' : 'blue'"></i>
                  <strong>{{ getAccountDisplayName(acc.account, acc.name) }}</strong>
                </td>
                <td><code>{{ acc.account }}</code></td>
                <td>{{ acc.userId || '-' }}</td>
                <td>{{ acc.type === 8 ? t('accPage.distributor') : t('accPage.endUser') }}</td>
                <td>{{ (acc.language || 'en').toUpperCase() }}</td>
                <td><strong>{{ acc.account === 'fox.co' ? allLoadedVehiclesList.length : getAccountVehicleCount(acc.account) }}</strong></td>
                <td>{{ getAccountMergedField(acc.account, 'phone', acc.phone) || '-' }} {{ getAccountMergedField(acc.account, 'email', acc.email) ? ' / ' + getAccountMergedField(acc.account, 'email', acc.email) : '' }}</td>
                <td class="ts-table-actions">
                  <button type="button" class="ts-card-btn" :title="t('nav.Monitor')" @click="switchTopNav('Monitor'); acc.account === 'fox.co' ? selectAccount('all') : selectAccount(acc.account)"><i class="iconfont icon-positioning"></i></button>
                  <button type="button" class="ts-card-btn" :title="t('devices.edit')" @click="openAccountEditModal(acc.account)"><i class="iconfont icon-edits"></i></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- =====================================================================
         VIEW 4: REPORT PAGE (Top Nav === 'Report', Real Live & Inventory Reports)
         ===================================================================== -->
    <section v-if="activeTopNav === 'Report'" class="ts-subpage-wrap" style="padding:0;gap:0;">
      <!-- TrackSolid Report Left Vertical Rail (ts_07_report_menu.png) -->
      <nav class="ts-left-rail">
        <button type="button" class="ts-rail-item" :class="{ active: reportRailTab === 'overview' }" @click="reportRailTab = 'overview'; activeReportTab = 'accounts'">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-Overview"></i></span>
          <span class="ts-rail-label">{{ t('rep.overview') }}</span>
        </button>
        <button type="button" class="ts-rail-item" :class="{ active: reportRailTab === 'my' }" @click="reportRailTab = 'my'">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-Oreport"></i></span>
          <span class="ts-rail-label">{{ t('rep.myReport') }}</span>
        </button>
        <button type="button" class="ts-rail-item" :class="{ active: reportRailTab === 'auto' }" @click="reportRailTab = 'auto'">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-a-Autoreport"></i></span>
          <span class="ts-rail-label">{{ t('rep.autoReport') }}</span>
        </button>
        <button type="button" class="ts-rail-item" :class="{ active: reportRailTab === 'task' }" @click="reportRailTab = 'task'">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-a-taskcenter"></i></span>
          <span class="ts-rail-label">{{ t('rep.taskCenter') }}</span>
        </button>
      </nav>

      <!-- Middle Saved Reports Column (ts_07_report_menu.png) -->
      <aside v-if="reportRailTab === 'overview' || reportRailTab === 'my'" class="ts-subpage-tree" style="margin:8px;width:235px;flex:0 0 235px;">
        <div style="padding:10px 12px;">
          <button type="button" class="ts-btn-primary" style="width:100%;" @click="showAddReportBuilder = !showAddReportBuilder">{{ showAddReportBuilder ? t('rep.closeBuilder') : t('rep.add') }}</button>
        </div>
        <div v-if="showAddReportBuilder" class="ts-detail-card" style="margin:0 10px 10px;padding:10px;">
          <label class="ts-mini-field">
            <span>{{ t('rep.reportName') }}</span>
            <input v-model="newReportName" type="text" :placeholder="t('rep.reportNamePlaceholder')" />
          </label>
          <label class="ts-mini-field" style="margin-top:6px;">
            <span>{{ t('rep.reportType') }}</span>
            <select v-model="newReportType">
              <option value="status">{{ t('rep.vehicleStatus') }}</option>
              <option value="mileage">{{ t('rep.mileageRanking') }}</option>
              <option value="accounts">{{ t('rep.accountSummary') }}</option>
              <option value="expiration">{{ t('rep.expirationReport') }}</option>
            </select>
          </label>
          <label class="ts-mini-field" style="margin-top:6px;">
            <span>{{ t('rep.filterKeyword') }}</span>
            <input v-model="newReportFilter" type="text" :placeholder="t('rep.filterKeywordPlaceholder')" />
          </label>
          <button type="button" class="ts-btn-primary" style="width:100%;margin-top:8px;" @click="saveCustomReportCard">{{ t('rep.saveReport') }}</button>
        </div>
        <div class="ts-account-tree-scroll" style="padding:0 10px 12px;">
          <div class="ts-saved-report-card" :class="{ active: activeReportTab === 'status' && !activeCustomReportId }" @click="activeReportTab = 'status'; activeCustomReportId = null; reportQuery = ''">
            <strong>{{ t('rep.vehicleStatus') }}</strong>
            <small>{{ t('rep.cardStatusType') }}</small>
            <small>{{ t('rep.cardLiveRange') }}</small>
          </div>
          <div class="ts-saved-report-card" :class="{ active: activeReportTab === 'mileage' && !activeCustomReportId }" @click="activeReportTab = 'mileage'; activeCustomReportId = null; reportQuery = ''">
            <strong>{{ t('rep.mileageRanking') }}</strong>
            <small>{{ t('rep.cardMileageType') }}</small>
            <small>{{ t('rep.cardAccRange') }}</small>
          </div>
          <div class="ts-saved-report-card" :class="{ active: activeReportTab === 'accounts' && !activeCustomReportId }" @click="activeReportTab = 'accounts'; activeCustomReportId = null; reportQuery = ''">
            <strong>{{ t('rep.accountSummary') }}</strong>
            <small>{{ t('rep.cardAccountsType') }}</small>
            <small>{{ t('rep.cardLiveRange') }}</small>
          </div>
          <div class="ts-saved-report-card" :class="{ active: activeReportTab === 'expiration' && !activeCustomReportId }" @click="activeReportTab = 'expiration'; activeCustomReportId = null; reportQuery = ''">
            <strong>{{ t('rep.expirationReport') }}</strong>
            <small>{{ t('rep.cardExpType') }}</small>
            <small>{{ t('rep.cardInvRange') }}</small>
          </div>
          <div
            v-for="cr in customSavedReports"
            :key="cr.id"
            class="ts-saved-report-card"
            :class="{ active: activeCustomReportId === cr.id }"
            @click="applyCustomReportCard(cr)"
          >
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>{{ cr.name }}</strong>
              <button type="button" class="ts-pop-close" :title="t('rep.deleteSaved')" @click.stop="deleteCustomReportCard(cr.id)">×</button>
            </div>
            <small>{{ t('rep.savedMeta', { type: cr.type, filter: cr.filter || t('common.all') }) }}</small>
          </div>
        </div>
      </aside>

      <div v-if="reportRailTab === 'auto'" class="ts-subpage-main" style="margin:8px;padding:20px;">
        <h3 style="margin:0 0 12px;font-size:16px;color:#2f3b52;">{{ t('rep.autoTitle') }}</h3>
        <div class="ts-rail-notice" style="margin-bottom:16px;">
          <strong>{{ t('rep.autoNoticeTitle') }}</strong> {{ t('rep.autoNoticeBody') }}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="ts-btn-primary" @click="activeReportTab = 'status'; exportCurrentReportCsv()">{{ t('rep.exportStatusCsv') }}</button>
          <button type="button" class="ts-btn-ghost" @click="activeReportTab = 'accounts'; exportCurrentReportCsv()">{{ t('rep.exportAccountCsv') }}</button>
          <button type="button" class="ts-btn-ghost" @click="activeReportTab = 'mileage'; exportCurrentReportCsv()">{{ t('rep.exportMileageCsv') }}</button>
          <button type="button" class="ts-btn-ghost" @click="activeReportTab = 'expiration'; exportCurrentReportCsv()">{{ t('rep.exportExpCsv') }}</button>
        </div>
      </div>

      <div v-else-if="reportRailTab === 'task'" class="ts-subpage-main" style="margin:8px;padding:20px;">
        <div class="ts-subpage-filterbar" style="padding:0 0 12px;">
          <h3 style="margin:0;font-size:16px;color:#2f3b52;">{{ t('rep.taskTitle', { count: exportTaskHistory.length }) }}</h3>
          <button v-if="exportTaskHistory.length > 0" type="button" class="ts-btn-ghost" @click="exportTaskHistory = []">{{ t('rep.clearHistory') }}</button>
        </div>
        <div class="ts-table-scroll">
          <table class="ts-data-table">
            <thead>
              <tr><th>{{ t('pb.colNo') }}</th><th>{{ t('rep.colFileName') }}</th><th>{{ t('rep.colRows') }}</th><th>{{ t('rep.colGeneratedAt') }}</th><th>{{ t('rep.colStatus') }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(t, i) in exportTaskHistory" :key="t.id">
                <td>{{ i + 1 }}</td>
                <td><strong>{{ t.filename }}</strong></td>
                <td>{{ t.rows }}</td>
                <td>{{ t.time }}</td>
                <td><span class="ts-hit-badge online">{{ t('rep.completed') }}</span></td>
              </tr>
              <tr v-if="exportTaskHistory.length === 0">
                <td colspan="5" class="ts-empty-state">{{ t('rep.noTasks') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div v-else class="ts-subpage-main" style="margin:8px 8px 8px 0;">
        <div class="ts-subpage-filterbar">
          <h3 style="margin:0;font-size:15px;color:#2f3b52;">{{ reportTabTitle }}</h3>
          <input v-model="reportQuery" type="text" class="ts-modal-input" style="max-width:220px" :placeholder="t('rep.filterPlaceholder')" />
          <button type="button" class="ts-btn-primary" @click="exportCurrentReportCsv">{{ t('pb.exportCsv') }}</button>
          <span class="ts-readonly-pill">{{ t('rep.readonlyPill') }}</span>
        </div>

        <div class="ts-table-scroll">
          <table v-if="activeReportTab === 'accounts'" class="ts-data-table">
            <thead>
              <tr><th>{{ t('devPage.colAccount') }}</th><th>{{ t('rep.colTotalLoaded') }}</th><th>{{ t('devices.online') }}</th><th>{{ t('rep.colMoving') }}</th><th>{{ t('rep.colStaticIdling') }}</th><th>{{ t('devices.offline') }}</th><th>{{ t('accPage.colAction') }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in accountSummaryReportRows" :key="r.target">
                <td><strong>{{ r.name }}</strong></td>
                <td>{{ r.total }}</td>
                <td style="color:#4bce2f;font-weight:700">{{ r.online }}</td>
                <td>{{ r.moving }}</td>
                <td>{{ r.stationary }}</td>
                <td style="color:#4a597a">{{ r.offline }}</td>
                <td><button type="button" class="ts-link-btn" @click="switchTopNav('Monitor'); selectAccount(r.target)">{{ t('rep.openOnMap') }}</button></td>
              </tr>
            </tbody>
          </table>

          <table v-else class="ts-data-table">
            <thead>
              <tr>
                <th>{{ t('pb.colNo') }}</th>
                <th>{{ t('devPage.colAccount') }}</th>
                <th>{{ t('rep.colVehicleName') }}</th>
                <th>IMEI</th>
                <th v-if="activeReportTab === 'status'">{{ t('rep.colStatus') }}</th>
                <th v-if="activeReportTab === 'status'">{{ t('pb.colSpeed') }}</th>
                <th v-if="activeReportTab === 'expiration'">{{ t('rep.colModel') }}</th>
                <th v-if="activeReportTab === 'expiration'">{{ t('rep.colActivated') }}</th>
                <th v-if="activeReportTab === 'expiration'">{{ t('rep.colExpiration') }}</th>
                <th v-if="activeReportTab === 'mileage'">{{ t('rep.colAccMileage') }}</th>
                <th>{{ t('rep.colLastGps') }}</th>
                <th>{{ t('accPage.colAction') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(v, idx) in activeVehicleReportRows" :key="v.key">
                <td>{{ idx + 1 }}</td>
                <td>{{ v.accountName }}</td>
                <td><strong>{{ v.name }}</strong></td>
                <td><code>{{ v.imei }}</code></td>
                <td v-if="activeReportTab === 'status'"><span class="ts-hit-badge" :class="getVehicleStateClass(v)">{{ getDrawerStateTitle(v) }}</span></td>
                <td v-if="activeReportTab === 'status'">{{ formatSpeedValue(getVehicleSpeedNum(v)) }} {{ sceneSettings.distanceUnit === 'mi' ? 'mph' : 'km/h' }}</td>
                <td v-if="activeReportTab === 'expiration'">{{ getInventoryForImei(v.imei).mcType || getVehicleRaw(v).mcType || '-' }}</td>
                <td v-if="activeReportTab === 'expiration'">{{ getInventoryForImei(v.imei).activationTime || '-' }}</td>
                <td v-if="activeReportTab === 'expiration'">{{ getInventoryForImei(v.imei).expiration || '-' }}</td>
                <td v-if="activeReportTab === 'mileage'"><strong>{{ formatMileageDisplay(getVehicleRaw(v).currentMileage) }}</strong></td>
                <td>{{ getVehicleGpsTime(v) }}</td>
                <td><button type="button" class="ts-link-btn" @click="jumpToVehicleFromAnywhere(v)">{{ t('devices.locate') }}</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- =====================================================================
         VIEW 5: FLEET OVERVIEW DASHBOARD (Top Nav === 'Fleet')
         ===================================================================== -->
    <section v-if="activeTopNav === 'Fleet'" class="ts-subpage-wrap" style="padding:0;gap:0;">
      <!-- TrackSolid Fleet Vertical Rail (ts_18_fleet_dashboard.png) -->
      <nav class="ts-left-rail">
        <button type="button" class="ts-rail-item active">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-Overview"></i></span>
          <span class="ts-rail-label">{{ t('fleet.dashboard') }}</span>
        </button>
        <button type="button" class="ts-rail-item" @click="switchTopNav('Device')">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-driver"></i></span>
          <span class="ts-rail-label">{{ t('fleet.driver') }}</span>
        </button>
        <button type="button" class="ts-rail-item" @click="switchTopNav('Device')">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-car"></i></span>
          <span class="ts-rail-label">{{ t('fleet.vehicle') }}</span>
        </button>
        <button type="button" class="ts-rail-item" @click="switchTopNav('Report')">
          <span class="ts-rail-icon-wrap"><i class="iconfont icon-cheduibaobiao"></i></span>
          <span class="ts-rail-label">{{ t('fleet.fleetRep') }}</span>
        </button>
      </nav>

      <!-- Account List Tree (ts_18_fleet_dashboard.png) -->
      <aside class="ts-subpage-tree" style="margin:8px;">
        <div class="ts-col-header"><span class="ts-col-title">{{ t('accounts.title') }}</span></div>
        <div class="ts-account-search-row">
          <div class="ts-input-wrap ts-customer-input">
            <input v-model="accountSearch" type="text" :placeholder="t('accounts.searchPlaceholder')" />
            <i class="iconfont icon-search ts-input-suffix"></i>
          </div>
          <button type="button" class="ts-export-btn" @click="exportCustomerVehiclesCsv"><i class="iconfont icon-export"></i></button>
        </div>
        <div class="ts-account-tree-scroll">
          <div class="ts-tree-row ts-tree-parent" :class="{ active: fleetAccountFilter === 'all' }" @click="fleetAccountFilter = 'all'">
            <i class="iconfont icon-account ts-acc-icon gold"></i>
            <span class="ts-tree-label">{{ getAccountDisplayName('fox.co', 'fox.co') }}({{ foxRootStatsLabel }})</span>
          </div>
          <div class="ts-tree-children">
            <div
              v-for="acc in orderedFilteredAccounts"
              :key="'fl-' + acc.target"
              class="ts-tree-row ts-tree-child"
              :class="{ active: fleetAccountFilter === acc.target }"
              @click="fleetAccountFilter = acc.target"
            >
              <i class="iconfont icon-account ts-acc-icon" :class="acc.target === 'cam.fox' ? 'gold' : 'blue'"></i>
              <span class="ts-tree-label">{{ getAccountDisplayName(acc.target, acc.name) }}({{ formatAccountCountPair(acc.target) }})</span>
            </div>
          </div>
        </div>
      </aside>

      <div class="ts-subpage-main" style="margin:8px 8px 8px 0;background:transparent;box-shadow:none;padding:4px 8px;overflow-y:auto;">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px;">
          <strong style="font-size:15px;color:#2f3b52;">{{ t('fleet.dashboard') }}</strong>
          <label class="ts-layer-check" style="padding:0;">
            <input type="checkbox" :checked="fleetAccountFilter === 'all'" @change="fleetAccountFilter = $event.target.checked ? 'all' : 'HK-Bus100'" />
            <span>{{ t('fleet.includeSub') }}</span>
          </label>
        </div>

        <div class="ts-fleet-top-cards">
          <div class="ts-fleet-hero-card">
            <div class="ts-hero-cols">
              <div>
                <span>{{ t('fleet.onlineVehicles') }}</span>
                <strong><i class="iconfont icon-user"></i> {{ fleetKpis.online }}</strong>
              </div>
              <div>
                <span>{{ t('fleet.totalVehicles') }}</span>
                <strong><i class="iconfont icon-car"></i> {{ fleetScopedVehicles.length }}</strong>
              </div>
            </div>
            <div class="ts-hero-date">{{ t('fleet.updatedTo', { date: new Date().toISOString().slice(0, 10) }) }}</div>
          </div>

          <div class="ts-fleet-metric-card">
            <div class="ts-metric-head"><span>{{ t('fleet.drivenDistance') }}</span><i class="iconfont icon-reports" style="color:#3b7aff"></i></div>
            <strong class="ts-metric-val">{{ fleetTotalMileageDisplay }}</strong>
            <span class="ts-metric-chip">{{ t('fleet.accumulated') }}</span>
          </div>

          <div class="ts-fleet-metric-card">
            <div class="ts-metric-head"><span>{{ t('fleet.movingNow') }}</span><i class="iconfont icon-moves" style="color:#4bce2f"></i></div>
            <strong class="ts-metric-val">{{ fleetKpis.moving }}</strong>
            <span class="ts-metric-chip">{{ t('fleet.live') }}</span>
          </div>

          <div class="ts-fleet-metric-card">
            <div class="ts-metric-head"><span>{{ t('fleet.staticOffline') }}</span><i class="iconfont icon-offlines" style="color:#4a597a"></i></div>
            <strong class="ts-metric-val">{{ fleetKpis.stationary }} / {{ fleetKpis.offline }}</strong>
            <span class="ts-metric-chip">{{ t('fleet.live') }}</span>
          </div>
        </div>

        <div class="ts-fleet-panels-row" style="margin-top:12px;">
          <div class="ts-detail-card" style="flex:1">
            <h4 class="ts-card-section-title">{{ t('fleet.modelsBreakdown') }}</h4>
            <div class="ts-kv-list">
              <div v-for="m in modelBreakdownList" :key="m.model" class="ts-kv-row">
                <span>{{ m.model }}</span>
                <strong>{{ t('fleet.units', { count: m.count }) }}</strong>
              </div>
            </div>
          </div>

          <div class="ts-detail-card" style="flex:1">
            <h4 class="ts-card-section-title">{{ t('fleet.iconCategories') }}</h4>
            <div class="ts-kv-list">
              <div v-for="ic in iconBreakdownList" :key="ic.category" class="ts-kv-row">
                <span>{{ t('devices.icon.' + ic.category) !== 'devices.icon.' + ic.category ? t('devices.icon.' + ic.category) : ic.category }}</span>
                <strong>{{ t('fleet.vehiclesCount', { count: ic.count }) }}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- =====================================================================
         VIEW 7: GLOBAL SETTINGS PAGE (ts_20_unit_preferences.png, from fox.co -> Personal Settings)
         ===================================================================== -->
    <section v-if="activeTopNav === 'GlobalSettings'" class="ts-subpage-wrap" style="padding:0;gap:0;">
      <aside class="ts-subpage-tree" style="margin:8px;width:230px;flex:0 0 230px;">
        <div class="ts-col-header"><span class="ts-col-title">{{ t('gs.title') }}</span></div>
        <div class="ts-account-tree-scroll" style="padding:8px;">
          <div class="ts-gs-group-hdr">{{ t('gs.settings') }}</div>
          <div class="ts-tree-row" :class="{ active: globalSettingsTab === 'profile' }" @click="globalSettingsTab = 'profile'">{{ t('gs.myProfile') }}</div>
          <div class="ts-tree-row" :class="{ active: globalSettingsTab === 'display' }" @click="globalSettingsTab = 'display'">{{ t('gs.displaySettings') }}</div>
          <div class="ts-tree-row" :class="{ active: globalSettingsTab === 'messages' }" @click="globalSettingsTab = 'messages'">{{ t('gs.messages') }}</div>
          <div class="ts-tree-row" :class="{ active: globalSettingsTab === 'help' }" @click="globalSettingsTab = 'help'">{{ t('gs.help') }}</div>
        </div>
      </aside>

      <div class="ts-subpage-main" style="margin:8px 8px 8px 0;padding:20px 28px;overflow-y:auto;">
        <div v-if="globalSettingsTab === 'profile' || globalSettingsTab === 'display'">
          <h3 style="margin:0 0 18px;font-size:16px;color:#2f3b52;">{{ globalSettingsTab === 'profile' ? t('gs.myProfile') : t('gs.displaySettings') }}</h3>
          <div class="ts-profile-form">
            <div class="ts-pf-row">
              <label>{{ t('gs.timezone') }}</label>
              <input type="text" value="GMT+02:00 (Africa/Cairo)" disabled />
            </div>
            <div class="ts-pf-row">
              <label>{{ t('gs.countryRegion') }}</label>
              <input type="text" :value="t('gs.countryValue')" disabled />
            </div>
            <div class="ts-pf-row">
              <label>{{ t('gs.unitDistance') }}</label>
              <div class="ts-radio-row">
                <label><input type="radio" value="km" v-model="sceneSettings.distanceUnit" /> km, km/h</label>
                <label><input type="radio" value="mi" v-model="sceneSettings.distanceUnit" /> mi, mph</label>
              </div>
            </div>
            <div class="ts-pf-row">
              <label>{{ t('gs.coordsFormat') }}</label>
              <div class="ts-radio-row">
                <label><input type="radio" :value="true" v-model="coordDmsMode" /> {{ t('gs.dmsLabel') }}</label>
                <label><input type="radio" :value="false" v-model="coordDmsMode" /> {{ t('gs.decLabel') }}</label>
              </div>
            </div>
            <div class="ts-pf-row">
              <label>{{ t('gs.defaultMap') }}</label>
              <select :value="activeBaseMap" @change="setBaseMapLayer($event.target.value)">
                <option value="street">{{ t('gs.osmLabel') }}</option>
                <option value="satellite">{{ t('gs.esriSatLabel') }}</option>
              </select>
            </div>
            <div class="ts-pf-row">
              <label></label>
              <div style="display:flex;gap:10px;">
                <button type="button" class="ts-btn-primary" @click="saveSceneSettings">{{ t('common.save') }}</button>
                <button type="button" class="ts-btn-ghost" @click="switchTopNav('Monitor')">{{ t('gs.backToMonitor') }}</button>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="globalSettingsTab === 'messages'">
          <h3 style="margin:0 0 14px;font-size:16px;color:#2f3b52;">{{ t('gs.msgCenterTitle', { count: derivedAlertItems.length }) }}</h3>
          <div class="ts-rail-notice">{{ t('gs.msgCenterNotice') }}</div>
          <div v-for="al in derivedAlertItems.slice(0, 30)" :key="'gm-' + al.id" class="ts-alert-card" @click="jumpToVehicleFromAnywhere(al.vehicle)">
            <div class="ts-alert-top"><strong>{{ al.vehicle.name }}</strong><span class="ts-hit-badge" :class="al.badgeClass">{{ al.tag }}</span></div>
            <div class="ts-alert-sub">{{ al.reason }} · {{ al.vehicle.accountName }} · {{ al.time }}</div>
          </div>
        </div>

        <div v-else>
          <h3 style="margin:0 0 14px;font-size:16px;color:#2f3b52;">{{ t('gs.helpTitle') }}</h3>
          <div class="ts-detail-card">
            <p style="font-size:13px;color:#4a597a;line-height:1.7;margin:0;">
              {{ t('gs.helpBody') }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- =====================================================================
         VIEW 6: VIDEO MODULE (Top Nav === 'Video', Honest Capability Notice)
         ===================================================================== -->
    <section v-if="activeTopNav === 'Video'" class="ts-subpage-wrap">
      <div class="ts-subpage-main" style="margin-left:12px;">
        <div class="ts-rail-notice" style="margin-bottom:12px;">
          <strong>{{ t('video.noticeTitle') }}</strong> {{ t('video.noticeBody') }}
        </div>
        <div class="ts-table-scroll">
          <table class="ts-data-table">
            <thead>
              <tr><th>{{ t('pb.colNo') }}</th><th>{{ t('devPage.colDeviceName') }}</th><th>IMEI</th><th>{{ t('rep.colModel') }}</th><th>{{ t('devPage.colAccount') }}</th><th>{{ t('video.colGpsAction') }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(cam, i) in videoCapableInventoryRows" :key="cam.imei">
                <td>{{ i + 1 }}</td>
                <td><strong>{{ savedFleetNames[cam.imei] || cam.deviceName }}</strong></td>
                <td><code>{{ cam.imei }}</code></td>
                <td>{{ cam.mcType }}</td>
                <td>{{ getAccountDisplayName(cam.account, cam.accountName) }}</td>
                <td><button type="button" class="ts-link-btn" @click="jumpToImeiOnMap(cam.imei)">{{ t('video.trackOnMap') }}</button></td>
              </tr>
              <tr v-if="videoCapableInventoryRows.length === 0">
                <td colspan="6" class="ts-empty-state">{{ t('video.empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- =====================================================================
         MODAL 1: ACCOUNT INFORMATION & EDIT MODAL (TrackSolid Pro Style)
         ===================================================================== -->
    <div v-if="editingAccountModal" class="ts-modal-backdrop" @click.self="editingAccountModal = null">
      <div class="ts-modal-dialog">
        <div class="ts-modal-header">
          <strong>{{ t('modal.accTitle', { account: editingAccountModal.loginAccount }) }}</strong>
          <button type="button" class="ts-pop-close" @click="editingAccountModal = null">×</button>
        </div>

        <div class="ts-modal-body">
          <div class="ts-rail-notice" style="margin-bottom:12px;">
            {{ t('modal.accNotice') }}
          </div>

          <div class="ts-form-grid">
            <label class="ts-mini-field">
              <span>{{ t('modal.parentAcc') }}</span>
              <input type="text" :value="editingAccountModal.parentAccount" disabled />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.loginId') }}</span>
              <input type="text" :value="editingAccountModal.loginAccount" disabled />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.userId') }}</span>
              <input type="text" :value="editingAccountModal.userId" disabled />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.accType') }}</span>
              <input type="text" :value="editingAccountModal.accountTypeLabel" disabled />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.displayName') }}</span>
              <input v-model="editingAccountModal.displayName" type="text" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.companyName') }}</span>
              <input v-model="editingAccountModal.companyName" type="text" :placeholder="t('modal.companyPlaceholder')" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('dash.f.contactNumber') }}</span>
              <input v-model="editingAccountModal.phone" type="text" :placeholder="t('modal.phonePlaceholder')" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.email') }}</span>
              <input v-model="editingAccountModal.email" type="email" :placeholder="t('modal.emailPlaceholder')" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.prefLang') }}</span>
              <select v-model="editingAccountModal.language">
                <option value="ar">Arabic (عربي)</option>
                <option value="en">English</option>
              </select>
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.address') }}</span>
              <input v-model="editingAccountModal.address" type="text" :placeholder="t('modal.addressPlaceholder')" />
            </label>
          </div>
          <label class="ts-mini-field" style="margin-top:10px;">
            <span>{{ t('modal.remark') }}</span>
            <input v-model="editingAccountModal.remark" type="text" :placeholder="t('modal.remarkPlaceholder')" />
          </label>
        </div>

        <div class="ts-modal-footer">
          <button type="button" class="ts-link-btn" @click="resetAccountLocalOverride(editingAccountModal.loginAccount)">{{ t('modal.restoreApi') }}</button>
          <div class="ts-dash-footer-right">
            <button type="button" class="ts-btn-ghost" @click="editingAccountModal = null">{{ t('common.cancel') }}</button>
            <button type="button" class="ts-btn-primary" @click="saveAccountEditModal">{{ t('modal.saveLocal') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- =====================================================================
         MODAL 2: DEVICE DETAILS & EDIT MODAL (Basic Info + Vehicle/Driver Info)
         ===================================================================== -->
    <div v-if="editingDeviceModal" class="ts-modal-backdrop" @click.self="editingDeviceModal = null">
      <div class="ts-modal-dialog" style="max-width:720px;">
        <div class="ts-modal-header">
          <strong>{{ t('devices.edit') }}</strong>
          <button type="button" class="ts-pop-close" @click="editingDeviceModal = null">×</button>
        </div>

        <!-- Exact 6 TrackSolid Pro Device Edit Tabs (ts_15_device_config_sensors.png) -->
        <div class="ts-modal-tabs">
          <button type="button" :class="{ active: deviceModalTab === 'basic' }" @click="deviceModalTab = 'basic'">{{ t('modal.devTabBasic') }}</button>
          <button type="button" :class="{ active: deviceModalTab === 'customer' }" @click="deviceModalTab = 'customer'">{{ t('modal.devTabCustomer') }}</button>
          <button type="button" :class="{ active: deviceModalTab === 'alerts' }" @click="deviceModalTab = 'alerts'">{{ t('modal.devTabAlerts') }}</button>
          <button type="button" :class="{ active: deviceModalTab === 'sensors' }" @click="deviceModalTab = 'sensors'">{{ t('modal.devTabSensors') }}</button>
          <button type="button" :class="{ active: deviceModalTab === 'camera' }" @click="deviceModalTab = 'camera'">{{ t('modal.devTabCamera') }}</button>
          <button type="button" :class="{ active: deviceModalTab === 'associated' }" @click="deviceModalTab = 'associated'">{{ t('modal.devTabAssociated') }}</button>
        </div>

        <div class="ts-modal-body">
          <div v-if="deviceModalTab === 'basic'">
            <div class="ts-form-grid">
              <label class="ts-mini-field">
                <span>IMEI</span>
                <input type="text" :value="editingDeviceModal.imei" disabled />
              </label>
              <label class="ts-mini-field">
                <span>{{ t('devPage.colDeviceName') }}</span>
                <input v-model="editingDeviceModal.customName" type="text" />
              </label>
              <label class="ts-mini-field">
                <span>{{ t('devPage.colAccount') }}</span>
                <input type="text" :value="editingDeviceModal.accountName" disabled />
              </label>
              <label class="ts-mini-field">
                <span>{{ t('devPage.colModel') }}</span>
                <input type="text" :value="editingDeviceModal.mcType || '-'" disabled />
              </label>
              <label class="ts-mini-field">
                <span>SIM</span>
                <input type="text" :value="editingDeviceModal.sim || '-'" disabled />
              </label>
              <label class="ts-mini-field">
                <span>{{ t('modal.group') }}</span>
                <select v-model="editingDeviceModal.groupId">
                  <option value="default">{{ t('devices.defaultGroup') }}</option>
                  <option v-for="g in customGroups" :key="g.id" :value="g.id">{{ g.name }}</option>
                </select>
              </label>
              <label class="ts-mini-field">
                <span>{{ t('devPage.colActivated') }}</span>
                <input type="text" :value="editingDeviceModal.activationTime || '-'" disabled />
              </label>
              <label class="ts-mini-field">
                <span>{{ t('devPage.colSubExp') }}</span>
                <input type="text" :value="editingDeviceModal.expiration || '-'" disabled />
              </label>
            </div>
            <div class="ts-mini-field" style="margin-top:10px;">
              <span>{{ t('modal.appIconLabel') }}</span>
              <div class="ts-app-icon-picker">
                <span
                  v-for="(cls, key) in tsCategoryToIconfont"
                  :key="key"
                  class="ts-app-icon-chip"
                  :class="{ current: editingDeviceModal.iconCategory === key }"
                  :title="key"
                >
                  <i class="iconfont" :class="cls"></i>
                </span>
              </div>
            </div>
          </div>

          <div v-else-if="deviceModalTab === 'customer'" class="ts-form-grid">
            <label class="ts-mini-field">
              <span>{{ t('modal.driverName') }}</span>
              <input v-model="editingDeviceModal.driverName" type="text" :placeholder="t('modal.driverNamePlaceholder')" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.driverPhone') }}</span>
              <input v-model="editingDeviceModal.driverPhone" type="text" :placeholder="t('modal.driverPhonePlaceholder')" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.licensePlate') }}</span>
              <input v-model="editingDeviceModal.plateNumber" type="text" :placeholder="t('modal.platePlaceholder')" />
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.vinChassis') }}</span>
              <input v-model="editingDeviceModal.vin" type="text" placeholder="VIN" />
            </label>
            <label class="ts-mini-field" style="grid-column: 1 / -1;">
              <span>{{ t('modal.remarkSimple') }}</span>
              <input v-model="editingDeviceModal.remark" type="text" :placeholder="t('modal.notesPlaceholder')" />
            </label>
          </div>

          <div v-else-if="deviceModalTab === 'sensors'">
            <div class="ts-rail-notice">{{ t('modal.sensorsNotice') }}</div>
            <div class="ts-form-grid">
              <label class="ts-mini-field"><span>Analog Input (ADC)</span><input type="text" :value="t('modal.notExposed')" disabled /></label>
              <label class="ts-mini-field"><span>TTL/RS232</span><input type="text" :value="t('modal.notExposed')" disabled /></label>
              <label class="ts-mini-field"><span>RS485</span><input type="text" :value="t('modal.notExposed')" disabled /></label>
              <label class="ts-mini-field"><span>Digital Input (IN1) / 1-Wire</span><input type="text" :value="t('modal.notExposed')" disabled /></label>
            </div>
          </div>

          <div v-else class="ts-rail-notice" style="margin:12px 0;">
            {{ t('modal.tabReadonlyNotice', { tab: deviceModalTab }) }}
          </div>
        </div>

        <div class="ts-modal-footer">
          <button type="button" class="ts-link-btn" @click="resetDeviceLocalOverrides(editingDeviceModal.imei)">{{ t('modal.restoreName') }}</button>
          <div class="ts-dash-footer-right">
            <button type="button" class="ts-btn-ghost" @click="editingDeviceModal = null">{{ t('common.cancel') }}</button>
            <button type="button" class="ts-btn-primary" @click="saveDeviceEditModal">{{ t('common.save') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- =====================================================================
         MODAL 3: ADD GROUP / MOVE TO GROUP MODAL
         ===================================================================== -->
    <div v-if="groupModalMode" class="ts-modal-backdrop" @click.self="groupModalMode = null">
      <div class="ts-modal-dialog" style="max-width:400px;">
        <div class="ts-modal-header">
          <strong>{{ groupModalMode === 'add' ? t('modal.addGroupTitle') : (groupModalMode === 'batch-move' ? t('modal.batchGroupTitle', { count: selectedDeviceImeis.length }) : t('modal.moveGroupTitle')) }}</strong>
          <button type="button" class="ts-pop-close" @click="groupModalMode = null">×</button>
        </div>
        <div class="ts-modal-body">
          <label v-if="groupModalMode === 'add'" class="ts-mini-field">
            <span>{{ t('modal.groupName') }}</span>
            <input v-model="newGroupNameInput" type="text" :placeholder="t('modal.groupNamePlaceholder')" @keyup.enter="confirmGroupModal" />
          </label>
          <label v-else class="ts-mini-field">
            <span>{{ groupModalMode === 'batch-move' ? t('modal.targetGroupBatch', { count: selectedDeviceImeis.length }) : t('modal.targetGroupSingle', { name: moveGroupVehicle?.name }) }}</span>
            <select v-model="moveTargetGroupId">
              <option value="default">{{ t('devices.defaultGroup') }}</option>
              <option v-for="g in customGroups" :key="g.id" :value="g.id">{{ g.name }}</option>
            </select>
          </label>
        </div>
        <div class="ts-modal-footer">
          <span></span>
          <div class="ts-dash-footer-right">
            <button type="button" class="ts-btn-ghost" @click="groupModalMode = null">{{ t('common.cancel') }}</button>
            <button type="button" class="ts-btn-primary" @click="confirmGroupModal">{{ t('common.confirm') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- =====================================================================
         MODAL 4: SHARE VEHICLE LOCATION MODAL
         ===================================================================== -->
    <div v-if="sharingVehicle" class="ts-modal-backdrop" @click.self="sharingVehicle = null">
      <div class="ts-modal-dialog" style="max-width:440px;">
        <div class="ts-modal-header">
          <strong>{{ t('modal.shareTitle', { name: sharingVehicle.name }) }}</strong>
          <button type="button" class="ts-pop-close" @click="sharingVehicle = null">×</button>
        </div>
        <div class="ts-modal-body">
          <label class="ts-mini-field">
            <span>{{ t('modal.googleMapsLink') }}</span>
            <div style="display:flex;gap:6px;">
              <input type="text" :value="shareGoogleMapsUrl" readonly />
              <button type="button" class="ts-btn-primary" @click="copyText(shareGoogleMapsUrl)">{{ t('common.copy') }}</button>
            </div>
          </label>
          <label class="ts-mini-field" style="margin-top:10px;">
            <span>{{ t('modal.coordsSummary') }}</span>
            <div style="display:flex;gap:6px;">
              <input type="text" :value="shareSummaryText" readonly />
              <button type="button" class="ts-btn-ghost" @click="copyText(shareSummaryText)">{{ t('common.copy') }}</button>
            </div>
          </label>
        </div>
      </div>
    </div>

    <!-- =====================================================================
         MODAL 5: DISPLAY & UNIT PREFERENCES (ts_20_unit_preferences.png)
         ===================================================================== -->
    <div v-if="showProfilePrefsModal" class="ts-modal-backdrop" @click.self="showProfilePrefsModal = false">
      <div class="ts-modal-dialog" style="max-width:480px;">
        <div class="ts-modal-header">
          <strong>{{ t('modal.prefsTitle') }}</strong>
          <button type="button" class="ts-pop-close" @click="showProfilePrefsModal = false">×</button>
        </div>
        <div class="ts-modal-body">
          <div class="ts-form-grid">
            <label class="ts-mini-field">
              <span>{{ t('scene.distanceSpeedUnit') }}</span>
              <select v-model="sceneSettings.distanceUnit">
                <option value="km">{{ t('modal.metricOpt') }}</option>
                <option value="mi">{{ t('modal.imperialOpt') }}</option>
              </select>
            </label>
            <label class="ts-mini-field">
              <span>{{ t('gs.defaultMap') }}</span>
              <select :value="activeBaseMap" @change="setBaseMapLayer($event.target.value)">
                <option value="street">{{ t('gs.osmLabel') }}</option>
                <option value="satellite">{{ t('gs.esriSatLabel') }}</option>
              </select>
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.coordDisplay') }}</span>
              <select :value="coordDmsMode ? 'dms' : 'dec'" @change="coordDmsMode = $event.target.value === 'dms'">
                <option value="dms">{{ t('gs.dmsLabel') }}</option>
                <option value="dec">{{ t('gs.decLabel') }}</option>
              </select>
            </label>
            <label class="ts-mini-field">
              <span>{{ t('modal.vehicleLabelsMap') }}</span>
              <select :value="sceneSettings.showMapDeviceLabels ? '1' : '0'" @change="sceneSettings.showMapDeviceLabels = $event.target.value === '1'">
                <option value="0">{{ t('modal.hidden') }}</option>
                <option value="1">{{ t('modal.visible') }}</option>
              </select>
            </label>
          </div>
        </div>
        <div class="ts-modal-footer">
          <span></span>
          <div class="ts-dash-footer-right">
            <button type="button" class="ts-btn-primary" @click="saveSceneSettings(); showProfilePrefsModal = false">{{ t('modal.savePrefs') }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit Vehicle Information Modal (3-dots -> Edit, Fuel Monitoring parity) -->
    <div v-if="showEditVehicleModal" class="ts-modal-backdrop" data-testid="gps-edit-vehicle-modal" @click.self="closeEditVehicleModal">
      <div class="ts-modal-card ts-add-member-modal" style="max-width:480px;width:94vw;">
        <div class="ts-modal-header">
          <h3>{{ isRtl ? 'تعديل معلومات المركبة' : 'Edit Vehicle Info' }}</h3>
          <button type="button" class="ts-modal-close" @click="closeEditVehicleModal">&times;</button>
        </div>
        <form class="ts-modal-body ts-add-member-body" novalidate @submit.prevent="submitEditVehicleModal">
          <div v-if="editVehicleError" class="ts-edit-form-error" role="alert">{{ editVehicleError }}</div>

          <div class="ts-add-member-grid">
            <label class="ts-mini-field">
              <span>{{ isRtl ? 'اسم المركبة / السائق *' : 'Vehicle / Driver Name *' }}</span>
              <input
                v-model="editVehicleForm.name"
                type="text"
                required
                data-testid="gps-edit-vehicle-name"
                @input="editVehicleError = ''"
              />
            </label>
            <label class="ts-mini-field">
              <span>{{ isRtl ? 'رقم اللوحة' : 'Plate Number' }}</span>
              <input
                v-model="editVehicleForm.plateNumber"
                type="text"
                data-testid="gps-edit-vehicle-plate"
              />
            </label>
          </div>

          <div class="ts-mini-field">
            <span>{{ isRtl ? 'نوع المركبة / الشكل' : 'Vehicle Type / Shape' }}</span>
            <div class="ts-veh-type-grid" role="radiogroup" :aria-label="isRtl ? 'اختيار نوع المركبة' : 'Select Vehicle Type'">
              <button
                v-for="opt in MEMBER_VEHICLE_TYPE_OPTIONS"
                :key="opt.value"
                type="button"
                class="ts-veh-type-opt"
                :class="{ active: editVehicleForm.vehicleType === opt.value }"
                :data-vehicle-type-opt="opt.value"
                @click="editVehicleForm.vehicleType = opt.value"
              >
                <span class="ts-veh-type-opt-icon" v-html="getMemberVehiclePreviewSvg(opt.value, 'moving')"></span>
                <span class="ts-veh-type-opt-label">{{ isRtl ? opt.labelAr : opt.labelEn }}</span>
              </button>
            </div>
          </div>

          <div class="ts-modal-footer" style="padding:12px 0 0;border-top:none;">
            <span></span>
            <div class="ts-dash-footer-right">
              <button type="button" class="ts-btn-ghost" data-testid="gps-edit-vehicle-cancel" @click="closeEditVehicleModal">{{ isRtl ? 'إلغاء' : 'Cancel' }}</button>
              <button type="submit" class="ts-btn-primary" data-testid="gps-edit-vehicle-save">{{ isRtl ? 'حفظ التعديلات' : 'Save Changes' }}</button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Vehicle Configuration Modal (for Vehicle Management) -->
    <GpsVehicleConfigModal
      :open="vmConfigModalOpen"
      :vehicle="vmEditingVehicle"
      :all-vehicles="vmVehicles"
      :group-suggestions="['Jumbo', 'Trailer', 'Fox Company']"
      @close="vmConfigModalOpen = false"
      @save="handleVmSave"
    />

    <!-- Subtle Copy / Save Toast Notification -->
    <div v-if="toastMessage" class="ts-toast">{{ toastMessage }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
const assetBase = import.meta.env.BASE_URL;
import Chart from 'chart.js/auto';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { PMTiles, leafletRasterLayer } from 'pmtiles';
import tracksolidDeviceIcons from '../assets/tracksolid-device-icons.json';
import { buildEgyptianVehicleSvg, normalizeEgyptianVehicleCategory } from '../utils/egyptianVehicleIcons.js';
import { buildEgyptian3dSidebarSvg } from '../utils/egyptian3dSidebarIcons.js';
import { parseTrackTimestampMs } from '../utils/gpsReportAnalytics.js';
import GpsReportsCenter from '../components/GpsReportsCenter.vue';
import GpsIcon from '../components/GpsIcon.vue';
import GpsProductionReports from '../components/GpsProductionReports.vue';
import GpsVehicleManagement from '../components/GpsVehicleManagement.vue';
import GpsVehicleConfigModal from '../components/GpsVehicleConfigModal.vue';
import GpsSettingsView from '../components/GpsSettingsView.vue';
import GpsGeofencesView from '../components/GpsGeofencesView.vue';
import { createEspCompare } from '../utils/espCompare.js';
import 'leaflet/dist/leaflet.css';
import { currentLang, isRtl, setLanguage, t, getDashSectionTitle, getDashFieldLabel, localizeApiError } from '../i18n.js';
import {
  DEMO_ACCOUNT_OPTIONS,
  DEMO_ROOT_NAME,
  isDemoSession,
  setDemoSessionMode,
} from '../utils/demoMockData.js';

const IS_DEMO_MODE = isDemoSession();
const GPS_FAVORITES_STORAGE_KEY = IS_DEMO_MODE ? 'demo-gps-fleet-favorites' : 'gps-fleet-favorites';
const GPS_HIDDEN_STORAGE_KEY = IS_DEMO_MODE ? 'demo-gps-fleet-hidden' : 'gps-fleet-hidden';
const GPS_NAMES_STORAGE_KEY = IS_DEMO_MODE ? 'demo-gps-fleet-custom-names' : 'gps-fleet-custom-names';
const GPS_PLATES_STORAGE_KEY = IS_DEMO_MODE ? 'demo-gps-fleet-custom-plates' : 'gps-fleet-custom-plates';
const GPS_TYPES_STORAGE_KEY = IS_DEMO_MODE ? 'demo-gps-fleet-custom-types' : 'gps-fleet-custom-types';
const GPS_ACCOUNT_OVERRIDES_KEY = IS_DEMO_MODE ? 'demo-ts-account-overrides' : 'ts-account-overrides';

const TRUSTED_PARENT_ORIGINS = new Set([
  typeof window !== 'undefined' ? window.location.origin : '',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://ganamhd8-collab.github.io',
  'https://www.awafleetguards.com',
  'https://awafleetguards.com',
].filter(Boolean));

function switchLanguage(lang) {
  const safe = lang === 'ar' ? 'ar' : 'en';
  if (currentLang.value === safe) return;
  setLanguage(safe);
  refreshOpenPopupsForLanguage();
  refreshPlaybackPinPopups();
  nextTick(() => {
    requestAnimationFrame(() => mapInstance?.invalidateSize({ animate: false }));
  });
}

function handleParentLanguageMessage(event) {
  if (typeof window === 'undefined' || window.parent === window) return;
  if (event.source !== window.parent) return;
  if (!TRUSTED_PARENT_ORIGINS.has(event.origin)) return;
  const payload = event.data;
  if (!payload || typeof payload !== 'object') return;
  if (payload.type === 'awa-language-sync' && (payload.lang === 'en' || payload.lang === 'ar')) {
    if (currentLang.value !== payload.lang) {
      switchLanguage(payload.lang);
    }
  } else if (payload.type === 'awa-mode-sync' && (payload.mode === 'demo' || payload.mode === 'live')) {
    setDemoSessionMode(payload.mode);
  }
}

onMounted(() => {
  if (typeof window === 'undefined') return;
  window.addEventListener('message', handleParentLanguageMessage);
  if (window.parent !== window) {
    try {
      const parentOrigin = document.referrer
        ? new URL(document.referrer).origin
        : window.location.origin;
      if (TRUSTED_PARENT_ORIGINS.has(parentOrigin)) {
        window.parent.postMessage({ type: 'awa-gps-ready' }, parentOrigin);
      }
    } catch {}
  }
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('message', handleParentLanguageMessage);
  }
});

const billTabs = ['New card', 'New card to lifelong', 'Annual card', 'Lifelong card'];
const activeBillTab = ref('Annual card');

const billChartCanvas = ref(null);
const deviceQtyChartCanvas = ref(null);
const deviceAnalysisCanvas = ref(null);
const modelPieCanvas = ref(null);
const devicesMapRef = ref(null);
const accountSearch = ref('');
const vehicleSearch = ref('');
const selectedFleetVehicle = ref(null);
const vehicleListVersion = ref(0);
const fleetFavorites = ref([]);
const fleetHiddenVehicles = ref([]);
try {
  fleetFavorites.value = JSON.parse(localStorage.getItem(GPS_FAVORITES_STORAGE_KEY) || '[]');
  fleetHiddenVehicles.value = JSON.parse(localStorage.getItem(GPS_HIDDEN_STORAGE_KEY) || '[]');
} catch {
  fleetFavorites.value = [];
  fleetHiddenVehicles.value = [];
}

function fleetVehicleId(vehicle) {
  const marker = vehicle.marker;
  const account = marker?.options?.vehicleAccount || 'HK-Bus100';
  const id = vehicle.imei || marker?.options?.vehicleImei || marker?.options?.vehicleKey || '';
  return `${account}:${id}`;
}
function isFleetFavorite(vehicle) {
  return fleetFavorites.value.includes(fleetVehicleId(vehicle));
}
function toggleFleetFavorite(vehicle) {
  const id = fleetVehicleId(vehicle);
  fleetFavorites.value = isFleetFavorite(vehicle)
    ? fleetFavorites.value.filter(item => item !== id)
    : [...fleetFavorites.value, id];
  localStorage.setItem(GPS_FAVORITES_STORAGE_KEY, JSON.stringify(fleetFavorites.value));
}
function isFleetVehicleHidden(vehicle) {
  return fleetHiddenVehicles.value.includes(fleetVehicleId(vehicle));
}
function toggleFleetVehicleVisibility(vehicle) {
  const id = fleetVehicleId(vehicle);
  fleetHiddenVehicles.value = isFleetVehicleHidden(vehicle)
    ? fleetHiddenVehicles.value.filter(item => item !== id)
    : [...fleetHiddenVehicles.value, id];
  localStorage.setItem(GPS_HIDDEN_STORAGE_KEY, JSON.stringify(fleetHiddenVehicles.value));
  applyAccountFilter();
}

let savedFleetNames = {};
let savedFleetPlates = {};
let savedFleetTypes = {};
try {
  savedFleetNames = JSON.parse(localStorage.getItem(GPS_NAMES_STORAGE_KEY) || '{}');
} catch {
  savedFleetNames = {};
}
try {
  savedFleetPlates = JSON.parse(localStorage.getItem(GPS_PLATES_STORAGE_KEY) || '{}');
} catch {
  savedFleetPlates = {};
}
try {
  savedFleetTypes = JSON.parse(localStorage.getItem(GPS_TYPES_STORAGE_KEY) || '{}');
} catch {
  savedFleetTypes = {};
}

const MEMBER_VEHICLE_TYPE_OPTIONS = Object.freeze([
  { value: 'automobile',   labelEn: 'Automobile',           labelAr: 'سيارة ملاكي' },
  { value: 'taxi',         labelEn: 'Cairo Taxi',           labelAr: 'تاكسي القاهرة' },
  { value: 'policeCar',    labelEn: 'Police Car',           labelAr: 'سيارة شرطة' },
  { value: 'bus',          labelEn: 'City Bus',             labelAr: 'أتوبيس نقل عام' },
  { value: 'schoolBus',    labelEn: 'School Bus / Minibus', labelAr: 'أتوبيس مدرسة / ميني باص' },
  { value: 'tricycle',     labelEn: 'Tuk Tuk',              labelAr: 'توك توك' },
  { value: 'pickup',       labelEn: 'Pickup',               labelAr: 'بيك أب' },
  { value: 'truck',        labelEn: 'Jumbo Truck',          labelAr: 'جامبو / شاحنة' },
  { value: 'trailerTruck', labelEn: 'Trailer Truck',        labelAr: 'تريلا / شاحنة مقطورة' },
]);

function getMemberVehiclePreviewSvg(typeKey, statusKey = 'moving') {
  return buildEgyptian3dSidebarSvg(typeKey || 'automobile');
}

function getVehiclePlateNumber(vehicleOrRaw, imeiOverride = '') {
  vehicleListVersion.value;
  const raw = vehicleOrRaw?.marker?.options?.vehicleData || vehicleOrRaw || {};
  const imei = String(imeiOverride || vehicleOrRaw?.imei || raw.imei || '').trim();
  const inv = imei ? allDevicesInventoryMap.value?.[imei] : null;

  if (imei && savedFleetPlates[imei]) {
    return savedFleetPlates[imei];
  }

  const directCandidates = [
    raw.plateNumber,
    raw.vehicleNumber,
    inv?.plateNumber,
    inv?.vehicleNumber,
  ];
  for (const val of directCandidates) {
    const s = String(val || '').trim();
    if (s) return s;
  }

  const nameCandidates = [raw.rawDeviceName, inv?.deviceName, raw.deviceName, vehicleOrRaw?.originalName];
  for (const name of nameCandidates) {
    const m = /^\s*([0-9\u0660-\u0669]{2,8})(?=\s|$|[-–—_(])/.exec(String(name || ''));
    if (m && m[1]) {
      return m[1].replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660));
    }
  }

  return '';
}

const showEditVehicleModal = ref(false);
const editVehicleError = ref('');
const editVehicleForm = reactive({
  imei: '',
  name: '',
  plateNumber: '',
  vehicleType: 'automobile',
  targetVehicle: null,
});

function closeEditVehicleModal() {
  editVehicleError.value = '';
  showEditVehicleModal.value = false;
}

function openEditVehicleModal(vehicle) {
  if (!vehicle) return;
  const imei = String(vehicle.imei || '').trim();
  editVehicleError.value = '';
  editVehicleForm.imei = imei;
  editVehicleForm.name = String((imei && savedFleetNames[imei]) || vehicle.name || '');
  editVehicleForm.plateNumber = String(getVehiclePlateNumber(vehicle, imei) || '');
  editVehicleForm.vehicleType = String(
    (imei && savedFleetTypes[imei]) ||
    vehicle.vehicleType ||
    getResolvedVehicleCategory(vehicle) ||
    'automobile'
  );
  editVehicleForm.targetVehicle = vehicle;
  showEditVehicleModal.value = true;
}

function submitEditVehicleModal() {
  const imei = String(editVehicleForm.imei || '').trim();
  const nextName = String(editVehicleForm.name || '').trim();
  if (!imei) {
    editVehicleError.value = isRtl.value ? 'تعذر تحديد معرف المركبة' : 'Unable to identify vehicle IMEI';
    return;
  }
  if (!nextName) {
    editVehicleError.value = isRtl.value ? 'يرجى إدخال اسم المركبة أو السائق' : 'Vehicle / Driver Name is required';
    return;
  }

  const nextPlate = String(editVehicleForm.plateNumber || '').trim();
  const nextType = String(editVehicleForm.vehicleType || '').trim() || 'automobile';

  const nextNames = { ...savedFleetNames, [imei]: nextName };
  const nextPlates = { ...savedFleetPlates };
  if (nextPlate) {
    nextPlates[imei] = nextPlate;
  } else {
    delete nextPlates[imei];
  }
  const nextTypes = { ...savedFleetTypes, [imei]: nextType };

  try {
    localStorage.setItem(GPS_NAMES_STORAGE_KEY, JSON.stringify(nextNames));
    localStorage.setItem(GPS_PLATES_STORAGE_KEY, JSON.stringify(nextPlates));
    localStorage.setItem(GPS_TYPES_STORAGE_KEY, JSON.stringify(nextTypes));
  } catch (err) {
    editVehicleError.value = isRtl.value
      ? 'تعذر حفظ التعديلات في المتصفح. يرجى المحاولة مرة أخرى.'
      : 'Failed to save vehicle changes to browser storage. Please try again.';
    showToast(isRtl.value ? 'فشل حفظ تعديلات المركبة' : 'Failed to save vehicle info');
    return;
  }

  savedFleetNames = nextNames;
  savedFleetPlates = nextPlates;
  savedFleetTypes = nextTypes;

  const marker = editVehicleForm.targetVehicle?.marker;
  if (marker) {
    const vData = marker.options.vehicleData || {};
    marker.options.vehicleData = {
      ...vData,
      deviceName: nextName,
      plateNumber: nextPlate,
      vehicleType: nextType,
    };
    marker.setIcon(createTruckIcon({ ...marker.options.vehicleData, imei }));
    marker.setPopupContent(buildOtherAccountPopup(marker.options.vehicleData, marker.options.vehicleAddress || null));
  }

  vehicleListVersion.value++;
  if (selectedFleetVehicle.value && selectedFleetVehicle.value.imei === imei) {
    selectedFleetVehicle.value = sidebarVehicles.value.find(v => v.imei === imei) || selectedFleetVehicle.value;
  }

  editVehicleError.value = '';
  showEditVehicleModal.value = false;
  showToast(isRtl.value ? 'تم حفظ تعديلات المركبة' : 'Vehicle info updated');
}

const filteredAccounts = computed(() => {
  const query = accountSearch.value.trim().toLowerCase();
  return accountOptions.filter(account =>
    !query || account.name.toLowerCase().includes(query) ||
    account.target.toLowerCase().includes(query)
  );
});

const sidebarVehicles = computed(() => {
  vehicleListVersion.value;
  const markers = [...realVehicleMarkers, ...otherAccountMarkers];

  return markers
    .filter(marker => {
      if (selectedAccount.value === 'all') return true;
      if (marker.options.vehicleAccount) {
        return marker.options.vehicleAccount === selectedAccount.value;
      }
      return selectedAccount.value === 'HK-Bus100';
    })
    .map(marker => {
      const data = marker.options.vehicleData || {};
      const imei = String(marker.options.vehicleImei || '');
      const account = marker.options.vehicleAccount || 'HK-Bus100';
      const accountInfo = accountOptions.find(item => item.target === account);
      const originalName = data.deviceName || data.driverName || imei || 'Vehicle';
      return {
        key: marker.options.vehicleKey || imei,
        imei,
        marker,
        name: savedFleetNames[imei] || originalName,
        originalName,
        plateNumber: getVehiclePlateNumber(data, imei),
        vehicleType: (imei && savedFleetTypes[imei]) || data.vehicleType || '',
        accountName: accountInfo ? accountInfo.name : 'Bus100'
      };
    });
});

const filteredVehicles = computed(() => {
  const query = vehicleSearch.value.trim().toLowerCase();
  return sidebarVehicles.value.filter(vehicle =>
    !query ||
    vehicle.name.toLowerCase().includes(query) ||
    String(vehicle.plateNumber || '').toLowerCase().includes(query) ||
    vehicle.imei.toLowerCase().includes(query) ||
    vehicle.originalName.toLowerCase().includes(query)
  );
});

let previousSelectedMarker = null;

function isZeroCoords(lat, lng) {
  return Number(lat) === 0 && Number(lng) === 0;
}

function hasValidGpsFix(marker) {
  if (!marker) return false;
  const ll = marker.getLatLng();
  return !isZeroCoords(ll.lat, ll.lng);
}

function clearSelectedVehicleHighlight() {
  if (previousSelectedMarker) {
    try { previousSelectedMarker.setZIndexOffset(0); } catch {}
    previousSelectedMarker = null;
  }
}

function elevateSelectedVehicleMarker(marker) {
  clearSelectedVehicleHighlight();
  if (!marker || !mapInstance) return;
  try { marker.setZIndexOffset(1000); } catch {}
  previousSelectedMarker = marker;
}

function buildVehicleObjFromMarker(marker) {
  if (!marker) return null;
  const existing = allLoadedVehiclesList.value.find(v => v.marker === marker);
  if (existing) return existing;
  const data = marker.options.vehicleData || {};
  const imei = String(marker.options.vehicleImei || '');
  const account = marker.options.vehicleAccount || 'HK-Bus100';
  const accountInfo = accountOptions.find(item => item.target === account);
  const originalName = data.deviceName || data.driverName || imei || 'Vehicle';
  return {
    key: marker.options.vehicleKey || imei,
    imei,
    marker,
    name: savedFleetNames[imei] || originalName,
    originalName,
    accountTarget: account,
    accountName: accountInfo ? accountInfo.name : 'Bus100',
  };
}

function syncSidebarToVehicle(vehicle) {
  if (!vehicle) return;
  const targetAcc = vehicle.accountTarget || 'HK-Bus100';
  const wasCollapsed = isDevicePanelCollapsed.value || isAccountPanelCollapsed.value || !showFleetAccountsDrawer.value;

  // 1. Ensure Monitor -> Objects -> Fleet List Drawer & Account Tree are open and expanded
  activeLeftRail.value = 'Objects';
  showFleetAccountsDrawer.value = true;
  isDevicePanelCollapsed.value = false;
  isAccountPanelCollapsed.value = false;
  accountParentExpanded.value = true;
  if (collapsedSubAccounts.value[targetAcc]) {
    collapsedSubAccounts.value = { ...collapsedSubAccounts.value, [targetAcc]: false };
  }

  // 2. Ensure target account is visible without hiding other vehicles when "All Accounts" is active
  if (accountSearch.value.trim()) {
    const q = accountSearch.value.trim().toLowerCase();
    const disp = getAccountDisplayName(targetAcc, vehicle.accountName || targetAcc).toLowerCase();
    if (!disp.includes(q) && !targetAcc.toLowerCase().includes(q)) {
      accountSearch.value = '';
    }
  }
  if (selectedAccount.value !== 'all' && selectedAccount.value !== targetAcc) {
    selectedAccount.value = targetAcc;
    selectedAccountName.value = vehicle.accountName || targetAcc;
  }

  // 3. Ensure vehicle is visible in Device List (clear blocking search/tab/collapsed group)
  if (vehicleSearch.value.trim()) {
    const vq = vehicleSearch.value.trim().toLowerCase();
    const matchesSearch =
      String(vehicle.name || '').toLowerCase().includes(vq) ||
      String(vehicle.imei || '').toLowerCase().includes(vq) ||
      String(vehicle.originalName || '').toLowerCase().includes(vq);
    if (!matchesSearch) vehicleSearch.value = '';
  }
  const gid = deviceGroupAssignments.value[vehicle.imei] || 'default';
  if (collapsedGroupIds.value.includes(gid)) {
    collapsedGroupIds.value = collapsedGroupIds.value.filter(id => id !== gid);
  }
  if (statusTab.value !== 'all' && !displayedVehicles.value.some(v => v.key === vehicle.key)) {
    statusTab.value = 'all';
  }

  // 4. After DOM updates, scroll owning account & exact selected vehicle into view
  nextTick(() => {
    if (wasCollapsed && mapInstance) {
      mapInstance.invalidateSize({ animate: false });
    }
    const accEl = document.querySelector(`[data-account-target="${CSS.escape(targetAcc)}"]`);
    if (accEl) {
      accEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    const vehEl =
      document.querySelector(`[data-tree-vehicle-imei="${CSS.escape(String(vehicle.imei || ''))}"]`) ||
      document.querySelector(`[data-vehicle-key="${CSS.escape(String(vehicle.key))}"]`);
    if (vehEl) {
      vehEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

function focusVehicleByMarker(marker, { syncSidebar = true } = {}) {
  if (!marker || !mapInstance) return;
  const vehicle = buildVehicleObjFromMarker(marker);
  if (!vehicle) return;
  if (selectedFleetVehicle.value?.marker && selectedFleetVehicle.value.marker !== marker) {
    try {
      if (selectedFleetVehicle.value.marker.isPopupOpen()) {
        selectedFleetVehicle.value.marker.closePopup();
      }
    } catch {}
  }
  showDashboardSettings.value = false;
  selectedFleetVehicle.value = vehicle;
  loadAccountPreferences(vehicle.accountTarget || 'fox.co');
  ensureInventoryLoaded();
  if (syncSidebar) {
    syncSidebarToVehicle(vehicle);
  }
  if (!hasValidGpsFix(marker)) {
    clearSelectedVehicleHighlight();
    showToast(t('toast.noValidGps'));
    return;
  }
  if (vehicle.accountTarget === 'HK-Bus100') {
    loadVehicleAddress(marker);
  } else {
    loadOtherAccountVehicleAddress(marker);
  }
  const targetZoom = Math.max(mapInstance.getZoom(), 13);
  applyAccountFilter();
  focusClusteredMarker(marker, targetZoom);
  loadDailyGpsRouteForVehicle(vehicle);
}

function selectFleetVehicle(vehicle) {
  if (!vehicle || !vehicle.marker) return;
  focusVehicleByMarker(vehicle.marker, { syncSidebar: false });
}

function closeFleetVehicleDetails() {
  if (selectedFleetVehicle.value?.marker?.isPopupOpen?.()) {
    selectedFleetVehicle.value.marker.closePopup();
  }
  selectedFleetVehicle.value = null;
  clearSelectedVehicleHighlight();
  applyAccountFilter();
}

function locateFleetVehicle(vehicle) {
  const marker = vehicle && vehicle.marker;
  if (!marker || !mapInstance) return;
  if (!hasValidGpsFix(marker)) {
    showToast(t('toast.noValidGps'));
    return;
  }
  const targetZoom = Math.max(mapInstance.getZoom(), 16);
  focusClusteredMarker(marker, targetZoom);
}

function editFleetVehicleName(vehicle) {
  if (!vehicle || !vehicle.imei) return;
  const nextName = window.prompt(t('prompt.customVehicleName'), vehicle.name);
  if (nextName === null || !nextName.trim()) return;
  savedFleetNames[vehicle.imei] = nextName.trim();
  localStorage.setItem('gps-fleet-custom-names', JSON.stringify(savedFleetNames));
  vehicleListVersion.value++;
}
const isMapExpanded = ref(false);

let billChartInstance = null;
let deviceQtyChartInstance = null;
let deviceAnalysisInstance = null;
let modelPieInstance = null;
let mapInstance = null;
let vehicleClusterGroup = null;
let hasInitialFleetFit = false;
const showRealVehicles = ref(false);
let realVehicleMarkers = [];
let vehicleRefreshTimer = null;
let vehicleRefreshInProgress = false;
let selectedVehicleRefreshTimer = null;
let selectedVehicleMarker = null;

const showOtherAccountVehicles = ref(false);

const selectedAccount = ref('all');
const selectedAccountName = ref('كل الحسابات');
const accountTreeExpanded = ref(true);
const accountParentExpanded = ref(true);
// Default Expanded Account Hierarchy: all sub-accounts start expanded; users can collapse/expand any individually.
const collapsedSubAccounts = ref({});

function isSubAccountExpanded(target) {
  return !collapsedSubAccounts.value[target];
}

function toggleSubAccountExpanded(target) {
  collapsedSubAccounts.value = {
    ...collapsedSubAccounts.value,
    [target]: !collapsedSubAccounts.value[target],
  };
}

function getVehiclesForAccountTree(target) {
  vehicleListVersion.value;
  const markers = target === 'HK-Bus100'
    ? realVehicleMarkers
    : otherAccountMarkers.filter(marker => marker.options.vehicleAccount === target);

  const seen = new Set();
  const list = [];
  for (const marker of markers) {
    const data = marker.options.vehicleData || {};
    const imei = String(marker.options.vehicleImei || '').trim();
    const key = String(marker.options.vehicleKey || imei);
    const dedupeKey = imei || key;
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const originalName = data.deviceName || data.driverName || imei || 'Vehicle';
    const vehObj = {
      key,
      imei,
      marker,
      name: (imei && savedFleetNames[imei]) || originalName,
      originalName,
      plateNumber: getVehiclePlateNumber(data, imei),
      vehicleType: data.vehicleType || '',
      accountTarget: target,
      accountName: target,
    };
    vehObj.stateClass = getVehicleStateClass(vehObj);
    list.push(vehObj);
  }
  return list;
}

function normalizeTreeSearchText(value) {
  return String(value || '')
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, ch => String(ch.charCodeAt(0) - 0x06F0))
    .toLowerCase();
}

function getFilteredTreeVehicles(target) {
  const all = getVehiclesForAccountTree(target);
  const q = normalizeTreeSearchText(accountSearch.value.trim());
  if (!q) return all;
  const acc = accountOptions.find(a => a.target === target);
  const accDisp = acc ? normalizeTreeSearchText(getAccountDisplayName(acc.target, acc.name)) : '';
  if (
    accDisp.includes(q) ||
    (acc && normalizeTreeSearchText(acc.name).includes(q)) ||
    normalizeTreeSearchText(target).includes(q)
  ) {
    return all;
  }
  return all.filter(v =>
    normalizeTreeSearchText(v.name).includes(q) ||
    normalizeTreeSearchText(v.plateNumber).includes(q) ||
    normalizeTreeSearchText(v.imei).includes(q)
  );
}

function selectTreeVehicle(accountTarget, veh) {
  if (!veh) return;
  const match = sidebarVehicles.value.find(v => v.imei === veh.imei) || veh;
  if (match?.marker) {
    focusVehicleByMarker(match.marker, { syncSidebar: false });
  } else {
    loadDailyGpsRouteForVehicle(match);
  }
}

const FOX_FLEET_JUMBO_TARGET = 'fox-company-fleet:jumbo';
const FOX_FLEET_TRAILER_TARGET = 'fox-company-fleet:trailer';
const JUMBO_ACTIVE_IMEI = '865116081389155';
const JUMBO_DISPLAY_NAME = 'نبيل عبد العال (جامبو)';
const TRAILER_ACTIVE_IMEI = '863379051116451';
const TRAILER_DISPLAY_NAME = '3272 محمد عبدالغفار';
const TRAILER_PLATE_NUMBER = '3272';
const LIVE_ALLOWED_IMEIS = new Set([JUMBO_ACTIVE_IMEI, TRAILER_ACTIVE_IMEI]);

const accountOptions = IS_DEMO_MODE
  ? [...DEMO_ACCOUNT_OPTIONS]
  : [
      { target: FOX_FLEET_JUMBO_TARGET, name: 'Jumbo' },
      { target: FOX_FLEET_TRAILER_TARGET, name: 'Trailer' },
    ];

function getAccountVehicleCount(target) {
  vehicleListVersion.value;

  if (target === 'HK-Bus100') {
    return realVehicleMarkers.length;
  }

  return otherAccountMarkers.filter(
    marker => marker.options.vehicleAccount === target
  ).length;
}
function toggleFoxAccount() {
  accountParentExpanded.value = !accountParentExpanded.value;
  selectAccount('all');
}

// Approved Egyptian street top-down SVG vehicle marker icon (preserves Uncle Nabil's
// Jumbo box truck for IMEI 863379051098618 and all TrackSolid category mappings).
const JUMBO_SPECIAL_IMEI = '863379051098618';

function getTracksolidMarkerIcon(vehicle = {}) {
  const imei = String(vehicle.imei || '').trim();
  const rawCategory =
    (imei && savedFleetTypes[imei]) ||
    ((imei === JUMBO_SPECIAL_IMEI || imei === JUMBO_ACTIVE_IMEI)
      ? 'truck'
      : imei === TRAILER_ACTIVE_IMEI
        ? 'trailerTruck'
        : vehicle.vehicleType ||
          (Object.prototype.hasOwnProperty.call(tracksolidDeviceIcons, imei)
            ? tracksolidDeviceIcons[imei]
            : (vehicle.iconCategory || vehicle.vehicleIcon || vehicle.icon || 'automobile')));
  const category = normalizeEgyptianVehicleCategory(rawCategory);

  const rawDir = vehicle.heading ?? vehicle.course ?? vehicle.bearing ?? vehicle.direction;
  const deg = Number(rawDir);
  const heading = Number.isFinite(deg) ? ((deg % 360) + 360) % 360 : 0;

  const st = String(vehicle.status ?? '').trim().toLowerCase();
  const spd = Number(vehicle.speed);
  const statusKey =
    vehicle.hasAlert === true || st.includes('alert')
      ? 'alert'
      : st === '0' || st === 'offline'
        ? 'offline'
        : Number.isFinite(spd) && spd > 0
          ? 'moving'
          : String(vehicle.accStatus) === '1'
            ? 'idle'
            : 'stopped';

  const built = buildEgyptianVehicleSvg({ category, statusKey, heading });
  const rawLabel = String((imei && savedFleetNames[imei]) || vehicle.name || vehicle.deviceName || imei || '');
  const safeLabel = rawLabel
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return L.divIcon({
    className: 'fleet-truck-marker',
    html: `<div class="ts-truck-zoom-wrap fleet-egyptian-marker-inner" style="width:${built.width}px;height:${built.height}px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 3px rgba(15,23,42,0.38));" data-truck-category="${built.category}" data-truck-status="${statusKey}" data-truck-heading="${Math.round(heading)}">${built.svg}</div><span class="ts-marker-label">${safeLabel}</span>`,
    iconSize: [built.width, built.height],
    iconAnchor: [Math.round(built.width / 2), Math.round(built.height / 2)],
    popupAnchor: [0, -Math.round(built.height / 2) - 2]
  });
}

function createTruckIcon(vehicle = {}) {
  const tracksolidIcon = getTracksolidMarkerIcon(vehicle);
  if (tracksolidIcon) return tracksolidIcon;

  const rawStatus = String(
    vehicle.status ??
    vehicle.state ??
    vehicle.movementStatus ??
    (vehicle.isMoving === true ? 'moving' : vehicle.isMoving === false ? 'stopped' : 'offline')
  ).toLowerCase().trim();

  const isMoving = rawStatus.includes('mov') || rawStatus.includes('drive') || rawStatus.includes('run') || rawStatus.includes('active');
  const isIdle = rawStatus.includes('idle') || rawStatus.includes('stop') || rawStatus.includes('park') || rawStatus.includes('wait');

  const accentColor = isMoving
    ? '#10b981'
    : isIdle
      ? '#f59e0b'
      : '#64748b';

  const bodyFill = '#f8fafc';
  const bodyStroke = '#0f172a';
  const cabFill = '#1e293b';
  const glassFill = '#38bdf8';

  const rawHeading = Number(
    vehicle.heading ??
    vehicle.course ??
    vehicle.bearing ??
    vehicle.direction ??
    0
  );
  const heading = Number.isFinite(rawHeading) ? rawHeading : 0;

  const iconWidth = 24;
  const iconHeight = 36;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${iconWidth}" height="${iconHeight}" viewBox="0 0 24 36" aria-hidden="true" style="display:block;overflow:visible;">
      <defs>
        <filter id="truckShadow" x="-30%" y="-25%" width="160%" height="160%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-color="#0f172a" flood-opacity="0.28" />
        </filter>
      </defs>
      <g transform="rotate(${heading} 12 18)" filter="url(#truckShadow)">
        <rect x="6.5" y="27.5" width="11" height="2" rx="1" fill="${accentColor}" />
        <rect x="4.5" y="10.5" width="15" height="17.5" rx="2.5" fill="${bodyFill}" stroke="${bodyStroke}" stroke-width="1.4" />
        <line x1="12" y1="12.5" x2="12" y2="26" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="2 2" />
        <rect x="5" y="3" width="14" height="8.5" rx="2.8" fill="${cabFill}" stroke="${bodyStroke}" stroke-width="1.4" />
        <rect x="6.6" y="4.5" width="10.8" height="2.6" rx="1.1" fill="${glassFill}" opacity="0.88" />
        <line x1="3.2" y1="7.2" x2="5" y2="7.2" stroke="${bodyStroke}" stroke-width="1.5" stroke-linecap="round" />
        <line x1="19" y1="7.2" x2="20.8" y2="7.2" stroke="${bodyStroke}" stroke-width="1.5" stroke-linecap="round" />
        <rect x="7" y="2.2" width="10" height="1.5" rx="0.75" fill="${accentColor}" />
      </g>
    </svg>
  `.trim();

  return L.divIcon({
    className: 'fleet-truck-marker',
    html: svg,
    iconSize: [iconWidth, iconHeight],
    iconAnchor: [Math.round(iconWidth / 2), Math.round(iconHeight / 2)],
    popupAnchor: [0, -Math.round(iconHeight / 2) - 2]
  });
}
function ensureVehicleClusterGroup() {
  if (!mapInstance) return null;
  if (!vehicleClusterGroup) {
    vehicleClusterGroup = new MarkerClusterGroup({
      maxClusterRadius(zoom) {
        if (zoom <= 7) return 95;
        if (zoom <= 9) return 82;
        if (zoom <= 11) return 68;
        if (zoom <= 13) return 54;
        if (zoom <= 15) return 40;
        return 28;
      },
      spiderfyOnMaxZoom: true,
      spiderfyDistanceMultiplier: 1.75,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      removeOutsideVisibleBounds: true,
      animate: true,
      animateAddingMarkers: false,
      chunkedLoading: true,
      iconCreateFunction(cluster) {
        const count = cluster.getChildCount();
        const tier = count >= 50 ? 'lg' : count >= 10 ? 'md' : 'sm';
        const px = tier === 'lg' ? 48 : tier === 'md' ? 42 : 36;
        return L.divIcon({
          html: `<div class="ts-uber-cluster ts-uber-cluster--${tier}" data-cluster-count="${count}"><span>${count}</span></div>`,
          className: 'ts-uber-cluster-icon',
          iconSize: L.point(px, px),
          iconAnchor: L.point(px / 2, px / 2),
        });
      },
    });
  }
  if (!playbackActive.value && !mapInstance.hasLayer(vehicleClusterGroup)) {
    mapInstance.addLayer(vehicleClusterGroup);
  }
  return vehicleClusterGroup;
}

function hasVehicleMarkerOnMap(marker) {
  return Boolean(vehicleClusterGroup && vehicleClusterGroup.hasLayer(marker));
}

function addVehicleMarkerToMap(marker) {
  const clusterGroup = ensureVehicleClusterGroup();
  if (clusterGroup && !clusterGroup.hasLayer(marker)) {
    clusterGroup.addLayer(marker);
  }
}

function removeVehicleMarkerFromMap(marker) {
  if (vehicleClusterGroup && vehicleClusterGroup.hasLayer(marker)) {
    vehicleClusterGroup.removeLayer(marker);
  }
  if (mapInstance && mapInstance.hasLayer(marker)) {
    mapInstance.removeLayer(marker);
  }
}

function updateClusteredMarkerPosition(marker, lat, lng) {
  if (!marker || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const prev = typeof marker.getLatLng === 'function' ? marker.getLatLng() : null;
  if (prev && Math.abs(prev.lat - lat) < 1e-6 && Math.abs(prev.lng - lng) < 1e-6) {
    return false;
  }

  const inCluster = Boolean(vehicleClusterGroup && vehicleClusterGroup.hasLayer(marker));
  if (!inCluster) {
    marker.setLatLng([lat, lng]);
    return true;
  }

  const wasPopupOpen = Boolean(marker.isPopupOpen && marker.isPopupOpen());
  const savedCenter = mapInstance ? mapInstance.getCenter() : null;
  const savedZoom = mapInstance ? mapInstance.getZoom() : null;

  vehicleClusterGroup.removeLayer(marker);
  marker.setLatLng([lat, lng]);
  vehicleClusterGroup.addLayer(marker);

  if (wasPopupOpen && mapInstance && mapInstance.hasLayer(marker)) {
    marker.openPopup();
    if (savedCenter && Number.isFinite(savedZoom)) {
      mapInstance.setView(savedCenter, savedZoom, { animate: false });
    }
  }
  return true;
}

function focusClusteredMarker(marker, targetZoom = 16) {
  if (!marker || !mapInstance) return;
  addVehicleMarkerToMap(marker);
  if (vehicleClusterGroup && vehicleClusterGroup._spiderfied && mapInstance.hasLayer(marker)) {
    elevateSelectedVehicleMarker(marker);
    marker.openPopup();
    return;
  }
  const openFocused = () => {
    const desiredZoom = Math.max(mapInstance.getZoom(), targetZoom);
    mapInstance.setView(marker.getLatLng(), desiredZoom, { animate: true });
    elevateSelectedVehicleMarker(marker);
    marker.openPopup();
  };
  if (vehicleClusterGroup && typeof vehicleClusterGroup.zoomToShowLayer === 'function') {
    vehicleClusterGroup.zoomToShowLayer(marker, openFocused);
  } else {
    openFocused();
  }
}

function applyAccountFilter() {
  if (!mapInstance) return;
  if (playbackActive.value) return;

  const clusterGroup = ensureVehicleClusterGroup();
  if (!clusterGroup) return;

  const toAdd = [];
  const toRemove = [];

  realVehicleMarkers.forEach(marker => {
    const accountVisible = selectedAccount.value === 'all' ||
      selectedAccount.value === 'HK-Bus100';
    const vehicleId = `${marker.options.vehicleAccount || 'HK-Bus100'}:${marker.options.vehicleImei || ''}`;
    const visible = accountVisible && !fleetHiddenVehicles.value.includes(vehicleId) && hasValidGpsFix(marker);
    const onMap = clusterGroup.hasLayer(marker);

    if (visible && !onMap) toAdd.push(marker);
    if (!visible && onMap) toRemove.push(marker);
  });

  otherAccountMarkers.forEach(marker => {
    const accountVisible = selectedAccount.value === 'all' ||
      marker.options.vehicleAccount === selectedAccount.value;
    const vehicleId = `${marker.options.vehicleAccount || 'HK-Bus100'}:${marker.options.vehicleImei || marker.options.vehicleKey || ''}`;
    const visible = accountVisible && !fleetHiddenVehicles.value.includes(vehicleId) && hasValidGpsFix(marker);
    const onMap = clusterGroup.hasLayer(marker);

    if (visible && !onMap) toAdd.push(marker);
    if (!visible && onMap) toRemove.push(marker);
  });

  if (toRemove.length) clusterGroup.removeLayers(toRemove);
  if (toAdd.length) clusterGroup.addLayers(toAdd);
}

async function selectAccount(target) {
  const account = accountOptions.find(item => item.target === target);

  selectedAccount.value = target;
  selectedAccountName.value = target === 'all' ? 'كل الحسابات' : account.name;
  accountTreeExpanded.value = false;
  showDashboardSettings.value = false;
  if (
    selectedFleetVehicle.value &&
    target !== 'all' &&
    selectedFleetVehicle.value.accountTarget &&
    selectedFleetVehicle.value.accountTarget !== target
  ) {
    selectedFleetVehicle.value = null;
  }
  loadAccountPreferences(target === 'all' ? 'fox.co' : target);

  stopSelectedVehicleRefresh();
  stopOtherAccountVehicleRefresh();

  [...realVehicleMarkers, ...otherAccountMarkers].forEach(marker => {
    if (marker.isPopupOpen()) marker.closePopup();
  });

  showRealVehicles.value = true;
  showOtherAccountVehicles.value = true;

  await Promise.all([
    loadBus100Vehicles(),
    loadOtherAccountVehicles()
  ]);

  applyAccountFilter();
}
let otherAccountMarkers = [];
let otherAccountRefreshBusy = false;
let otherAccountSelectedVehicleTimer = null;
let otherAccountSelectedVehicleMarker = null;

function addTwoHoursToGpsTime(value) {
    if (!value) return value;
    const raw = String(value).trim();
    const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
    const dateInput = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized)
        ? normalized
        : normalized + 'Z';
    const parsed = Date.parse(dateInput);
    if (Number.isNaN(parsed)) return value;
    return new Date(parsed + 2 * 60 * 60 * 1000)
        .toISOString().replace('T', ' ').replace(/\.000Z$/, '');
}
function formatPopupSpeed(rawSpeed) {
  const spd = Number(rawSpeed);
  if (!Number.isFinite(spd)) return t('popup.unavailable');
  const unit = sceneSettings.value.distanceUnit === 'mi' ? 'mph' : 'km/h';
  return `${formatSpeedValue(spd)} ${unit}`;
}

function resolvePopupAddress(addr) {
  if (!addr || addr === 'جارٍ تحديد العنوان...' || addr === 'جارٍ تحديد العنوان' || addr === 'Loading address...') {
    return t('popup.loadingAddress');
  }
  if (addr === 'اضغط لعرض العنوان' || addr === 'Click to load address') {
    return t('popup.clickForAddress');
  }
  return String(addr);
}

function buildOtherAccountPopup(vehicle, addressOverride = null) {
  const account = String(vehicle.accountName || vehicle.account || '');
  const imeiStr = String(vehicle.imei || '').trim();
  const driverName = String((imeiStr && savedFleetNames[imeiStr]) || vehicle.deviceName || vehicle.imei || t('popup.unavailable'));
  const plateNumber = getVehiclePlateNumber(vehicle, imeiStr);
  const plateHtml = plateNumber ? `<span class="ts-vehicle-plate-badge" dir="ltr">${plateNumber}</span>` : '';
  const popupVehType = (imeiStr && savedFleetTypes[imeiStr])
    ? savedFleetTypes[imeiStr]
    : (imeiStr === JUMBO_SPECIAL_IMEI || imeiStr === JUMBO_ACTIVE_IMEI)
      ? 'truck'
      : imeiStr === TRAILER_ACTIVE_IMEI
        ? 'trailerTruck'
        : (vehicle.vehicleType || (Object.prototype.hasOwnProperty.call(tracksolidDeviceIcons, imeiStr) ? tracksolidDeviceIcons[imeiStr] : 'automobile'));
  const st = String(vehicle.status ?? '').trim().toLowerCase();
  const spd = Number(vehicle.speed);
  const popupStatusKey =
    st === '0' || st === 'offline'
      ? 'offline'
      : Number.isFinite(spd) && spd > 0
        ? 'moving'
        : String(vehicle.accStatus) === '1'
          ? 'idle'
          : 'stopped';
  const popupIconSvg = buildEgyptianVehicleSvg({ category: popupVehType, statusKey: popupStatusKey, heading: 0 }).svg;
  const speedText = formatPopupSpeed(vehicle.speed);
  const lat = Number(vehicle.lat);
  const lng = Number(vehicle.lng);
  const gpsTime = addTwoHoursToGpsTime(String(vehicle.gpsTime || t('popup.unavailable')));
  const address = resolvePopupAddress(addressOverride || vehicle.locDesc || vehicle.address || t('popup.loadingAddress'));
  const dirAttr = isRtl.value ? 'rtl' : 'ltr';

  return `
    <div class="ts-leaflet-popup" dir="${dirAttr}">
      <div class="ts-popup-head">
        <span class="ts-popup-title-wrap"><span class="ts-popup-veh-icon">${popupIconSvg}</span><strong>${driverName}</strong>${plateHtml}</span>
        <span class="ts-popup-acc-tag">${account}</span>
      </div>
      <div class="ts-popup-rows">
        <div><span>${t('popup.account')}</span> <strong>${account}</strong></div>
        <div><span>${t('popup.driverVehicle')}</span> <strong>${driverName}</strong></div>
        <div><span>${t('popup.currentSpeed')}</span> <strong dir="ltr">${speedText}</strong></div>
        <div><span>${t('popup.address')}</span> <strong dir="auto">${address}</strong></div>
        <div><span>${t('popup.coordinates')}</span> <strong dir="ltr">${lat.toFixed(6)}, ${lng.toFixed(6)}</strong></div>
        <div><span>${t('popup.lastGpsUpdate')}</span> <strong dir="ltr">${gpsTime}</strong></div>
      </div>
    </div>
  `;
}

async function loadOtherAccountVehicleAddress(marker) {
  if (
    !marker ||
    !showOtherAccountVehicles.value ||
    !mapInstance ||
    !mapInstance.hasLayer(marker)
  ) return;

  const vehicle = marker.options.vehicleData || {};
  const lat = Number(vehicle.lat);
  const lng = Number(vehicle.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

  const locationKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;

  if (
    marker.options.addressKey === locationKey &&
    marker.options.vehicleAddress
  ) {
    marker.setPopupContent(
      buildOtherAccountPopup(vehicle, marker.options.vehicleAddress)
    );
    return;
  }

  const loadingText = '\u062c\u0627\u0631\u064d \u062a\u062d\u062f\u064a\u062f \u0627\u0644\u0639\u0646\u0648\u0627\u0646';
  marker.setPopupContent(buildOtherAccountPopup(vehicle, loadingText));

  try {
    const response = await fetch(
      `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`
    );

    if (!response.ok) {
      throw new Error('Reverse geocoding failed: ' + response.status);
    }

    const data = await response.json();
    const address = data?.result?.address || data?.address || data?.display_name;

    if (!address) throw new Error('Address not found');

    const currentVehicle = marker.options.vehicleData || {};
    const currentLat = Number(currentVehicle.lat);
    const currentLng = Number(currentVehicle.lng);
    const currentKey = Number.isFinite(currentLat) && Number.isFinite(currentLng)
      ? `${currentLat.toFixed(5)},${currentLng.toFixed(5)}`
      : '';

    if (
      !showOtherAccountVehicles.value ||
      !mapInstance ||
      !mapInstance.hasLayer(marker) ||
      !marker.isPopupOpen() ||
      currentKey !== locationKey
    ) return;

    marker.options.addressKey = locationKey;
    marker.options.vehicleAddress = String(address);
    vehicleListVersion.value++;
    marker.setPopupContent(
      buildOtherAccountPopup(currentVehicle, marker.options.vehicleAddress)
    );
  } catch (error) {
    console.error('Other account vehicle address error:', error.message);

    const currentVehicle = marker.options.vehicleData || {};
    const currentLat = Number(currentVehicle.lat);
    const currentLng = Number(currentVehicle.lng);
    const currentKey = Number.isFinite(currentLat) && Number.isFinite(currentLng)
      ? `${currentLat.toFixed(5)},${currentLng.toFixed(5)}`
      : '';

    if (
      showOtherAccountVehicles.value &&
      mapInstance &&
      mapInstance.hasLayer(marker) &&
      marker.isPopupOpen() &&
      currentKey === locationKey
    ) {
      marker.setPopupContent(
        buildOtherAccountPopup(
          currentVehicle,
          '\u062a\u0639\u0630\u0631 \u062a\u062d\u062f\u064a\u062f \u0627\u0644\u0639\u0646\u0648\u0627\u0646'
        )
      );
    }
  }
}

function stopOtherAccountVehicleRefresh(marker = null) {
  if (marker && otherAccountSelectedVehicleMarker !== marker) return;

  if (otherAccountSelectedVehicleTimer) {
    clearInterval(otherAccountSelectedVehicleTimer);
    otherAccountSelectedVehicleTimer = null;
  }

  otherAccountSelectedVehicleMarker = null;
}

async function refreshOtherAccountVehicle(marker) {
  if (
    !marker ||
    otherAccountSelectedVehicleMarker !== marker ||
    !showOtherAccountVehicles.value
  ) {
    return;
  }

  if (marker.options.locationRefreshBusy) return;

  marker.options.locationRefreshBusy = true;

  try {
    const account = marker.options.vehicleAccount;
    const imei = marker.options.vehicleImei;

    if (!IS_DEMO_MODE && !LIVE_ALLOWED_IMEIS.has(String(imei))) return;

    const url = IS_DEMO_MODE
      ? '/api/tracksolid/other-account-device-location?account=' +
        encodeURIComponent(account) +
        '&imei=' + encodeURIComponent(imei)
      : String(imei) === JUMBO_ACTIVE_IMEI
        ? '/api/fuel/gps/device-location?imei=' + encodeURIComponent(JUMBO_ACTIVE_IMEI)
        : '/api/tracksolid/device-location?imei=' + encodeURIComponent(TRAILER_ACTIVE_IMEI);

    const response = await fetch(url);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || ('Request failed: ' + response.status));
    }

    const result = await response.json();
    const locations = Array.isArray(result.result)
      ? result.result
      : result?.data
        ? [result.data]
        : result && Number.isFinite(Number(result.lat))
          ? [result]
          : [];

    const vehicle = locations.find(
      item => String(item.imei) === String(imei)
    ) || locations[0];

    if (!vehicle) return;

    const lat = Number(vehicle.lat);
    const lng = Number(vehicle.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    if (
      otherAccountSelectedVehicleMarker !== marker ||
      !showOtherAccountVehicles.value ||
      !mapInstance ||
      !mapInstance.hasLayer(marker)
    ) {
      return;
    }

    const previousPosition = marker.getLatLng();
    const positionChanged =
      previousPosition.lat.toFixed(5) !== lat.toFixed(5) ||
      previousPosition.lng.toFixed(5) !== lng.toFixed(5);

    marker.options.vehicleData = {
      ...(marker.options.vehicleData || {}),
      ...vehicle,
      lat,
      lng,
    };

    updateClusteredMarkerPosition(marker, lat, lng);
    marker.setIcon(createTruckIcon(marker.options.vehicleData));

    if (positionChanged) {
      delete marker.options.vehicleAddress;
      delete marker.options.addressKey;
    }

    marker.setPopupContent(
      buildOtherAccountPopup(
        marker.options.vehicleData,
        marker.options.vehicleAddress ||
          marker.options.vehicleData.locDesc ||
          marker.options.vehicleData.address ||
          'جارٍ تحديد العنوان...'
      )
    );

    if (positionChanged) {
      loadOtherAccountVehicleAddress(marker);
    }
  } catch (error) {
    console.error('Other account selected vehicle refresh error:', error.message);
  } finally {
    marker.options.locationRefreshBusy = false;
  }
}

function startOtherAccountVehicleRefresh(marker) {
  stopOtherAccountVehicleRefresh();

  // In live single-vehicle mode, the main countdown loop refreshes Jumbo 1375
  // on the map automatically — do not start a duplicate polling interval.
  if (!IS_DEMO_MODE) return;

  otherAccountSelectedVehicleMarker = marker;

  // Refresh immediately, then only while this vehicle popup remains open.
  refreshOtherAccountVehicle(marker);

  otherAccountSelectedVehicleTimer = setInterval(() => {
    refreshOtherAccountVehicle(marker);
  }, 30 * 1000);
}

function clearOtherAccountMarkers() {
  stopOtherAccountVehicleRefresh();

  otherAccountMarkers.forEach(marker => {
    removeVehicleMarkerFromMap(marker);
  });

  otherAccountMarkers = [];
}

async function loadOtherAccountVehicles() {
  if (otherAccountRefreshBusy || !mapInstance || !showOtherAccountVehicles.value) return;

  otherAccountRefreshBusy = true;

  try {
    let vehicles = [];
    let failedAccounts = [];

    if (IS_DEMO_MODE) {
      const response = await fetch('/api/tracksolid/other-account-locations');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || ('Request failed: ' + response.status));
      }
      const data = await response.json();
      vehicles = Array.isArray(data.result) ? data.result : [];
      failedAccounts = Array.isArray(data.failedAccounts) ? data.failedAccounts : [];
    } else {
      // Strict two-vehicle live mode:
      // 1) Nabil Abdel Aal — Jumbo 1375 (ProTrack IMEI 865116081389155 via /api/fuel/gps/device-location)
      // 2) 3272 محمد عبدالغفار — Trailer (TrackSolid Pro IMEI 863379051116451 via /api/tracksolid/device-location)
      const fetchJumbo = async () => {
        try {
          const res = await fetch('/api/fuel/gps/device-location?imei=' + encodeURIComponent(JUMBO_ACTIVE_IMEI));
          if (res.ok) {
            const payload = await res.json().catch(() => null);
            const candidate = payload?.result?.[0] || payload?.data || payload;
            if (candidate && Number.isFinite(Number(candidate.lat)) && Number.isFinite(Number(candidate.lng)) && !isZeroCoords(candidate.lat, candidate.lng)) {
              return {
                ...candidate,
                imei: JUMBO_ACTIVE_IMEI,
                deviceName: JUMBO_DISPLAY_NAME,
                plateNumber: candidate.plateNumber || '١٣٧٥ جامبو',
                vehicleType: 'truck',
                account: FOX_FLEET_JUMBO_TARGET,
                accountName: 'Jumbo',
              };
            }
          }
        } catch {}
        const existingMarker = otherAccountMarkers.find(item => item.options.vehicleImei === JUMBO_ACTIVE_IMEI);
        if (existingMarker?.options?.vehicleData) {
          return existingMarker.options.vehicleData;
        }
        return {
          imei: JUMBO_ACTIVE_IMEI,
          deviceName: JUMBO_DISPLAY_NAME,
          plateNumber: '١٣٧٥ جامبو',
          vehicleType: 'truck',
          account: FOX_FLEET_JUMBO_TARGET,
          accountName: 'Jumbo',
          lat: 30.0882,
          lng: 31.3485,
          speed: 0,
          direction: 72,
          status: '1',
          accStatus: '1',
          gpsTime: new Date().toISOString().slice(0, 19).replace('T', ' '),
          locDesc: 'Cairo Ring Road, Egypt',
        };
      };

      const fetchTrailer3272 = async () => {
        try {
          const res = await fetch('/api/tracksolid/device-location?imei=' + encodeURIComponent(TRAILER_ACTIVE_IMEI));
          if (res.ok) {
            const payload = await res.json().catch(() => null);
            const candidate = Array.isArray(payload?.result)
              ? payload.result[0]
              : (payload?.data || payload);
            if (candidate && Number.isFinite(Number(candidate.lat)) && Number.isFinite(Number(candidate.lng)) && !isZeroCoords(candidate.lat, candidate.lng)) {
              return {
                ...candidate,
                imei: TRAILER_ACTIVE_IMEI,
                deviceName: TRAILER_DISPLAY_NAME,
                plateNumber: candidate.plateNumber || TRAILER_PLATE_NUMBER,
                vehicleType: 'trailerTruck',
                account: FOX_FLEET_TRAILER_TARGET,
                accountName: 'Trailer',
                _isStale: Boolean(payload?.stale),
              };
            }
          }
        } catch {}
        const existingMarker = otherAccountMarkers.find(item => item.options.vehicleImei === TRAILER_ACTIVE_IMEI);
        if (existingMarker?.options?.vehicleData) {
          return {
            ...existingMarker.options.vehicleData,
            _isStale: true,
          };
        }
        return null;
      };

      const [jumboVehicle, trailerVehicle] = await Promise.all([
        fetchJumbo(),
        fetchTrailer3272(),
      ]);

      vehicles = [jumboVehicle, ...(trailerVehicle ? [trailerVehicle] : [])];
    }

    const failedAccountSet = new Set(
      failedAccounts
        .map(item => String(item?.account || '').trim())
        .filter(Boolean)
    );
    const bus100Imeis = new Set(
      realVehicleMarkers.map(m => String(m?.options?.vehicleImei || '').trim()).filter(Boolean)
    );
    const seenImeis = new Set();
    const currentKeys = new Set();

    vehicles.forEach(vehicle => {
      const lat = Number(vehicle.lat);
      const lng = Number(vehicle.lng);
      const imei = String(vehicle.imei || '').trim();

      if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      if (IS_DEMO_MODE && !/^\d{10,20}$/.test(imei)) return;
      if (bus100Imeis.has(imei) || seenImeis.has(imei)) return;
      seenImeis.add(imei);

      const account = String(vehicle.account || '');
      const key = account + ':' + imei;
      currentKeys.add(key);
      recordSessionTrackPoint(key, lat, lng, vehicle.gpsTime);
      if (!IS_DEMO_MODE && !vehicle._isStale && dailyRoutesByImei.has(imei)) {
        appendLivePointToDailyRoute(vehicle);
      }

      let marker = otherAccountMarkers.find(item => item.options.vehicleImei === imei);

      if (marker) {
        const prevLatLng = marker.getLatLng();
        const moved = prevLatLng.lat.toFixed(5) !== lat.toFixed(5) || prevLatLng.lng.toFixed(5) !== lng.toFixed(5);
        updateClusteredMarkerPosition(marker, lat, lng);
        marker.options.vehicleKey = key;
        marker.options.vehicleAccount = account;
        marker.options.vehicleData = vehicle;
        marker.setIcon(createTruckIcon(vehicle));
        if (moved) {
          delete marker.options.vehicleAddress;
          delete marker.options.addressKey;
        }
        if (marker.isPopupOpen()) {
          marker.setPopupContent(
            buildOtherAccountPopup(
              vehicle,
              marker.options.vehicleAddress || vehicle.locDesc || vehicle.address || 'جارٍ تحديد العنوان...'
            )
          );
          if (moved) loadOtherAccountVehicleAddress(marker);
        }
      } else {
        marker = L.marker([lat, lng], {
          icon: createTruckIcon(vehicle),
          vehicleKey: key,
          vehicleImei: imei,
          vehicleAccount: account,
          vehicleData: vehicle,
        }).bindPopup(buildOtherAccountPopup(vehicle));
        if (!isZeroCoords(lat, lng)) {
          addVehicleMarkerToMap(marker);
        }

        marker.on('click', () => {
          focusVehicleByMarker(marker);
        });

        if (IS_DEMO_MODE) {
          marker.on('mouseover', () => {
            startOtherAccountVehicleRefresh(marker);
          });

          marker.on('mouseout', () => {
            stopOtherAccountVehicleRefresh(marker);
          });
        }

        marker.on('popupopen', () => {
          loadOtherAccountVehicleAddress(marker);
        });

        otherAccountMarkers.push(marker);
      }
    });

    otherAccountMarkers = otherAccountMarkers.filter(marker => {
      const markerAccount = String(marker.options.vehicleAccount || '');
      if (!currentKeys.has(marker.options.vehicleKey) && !failedAccountSet.has(markerAccount)) {
        if (otherAccountSelectedVehicleMarker === marker) {
          stopOtherAccountVehicleRefresh(marker);
        }
        removeVehicleMarkerFromMap(marker);
        return false;
      }
      return true;
    });

    applyAccountFilter();
    vehicleClusterGroup?.refreshClusters();
    if (!hasInitialFleetFit && !selectedFleetVehicle.value && otherAccountMarkers.length > 0) {
      hasInitialFleetFit = true;
      nextTick(() => {
        resetMapToEgyptFleet();
      });
    }

    console.log('Fleet accounts updated:', vehicles.length, 'Markers:', otherAccountMarkers.length, 'Visible:', otherAccountMarkers.filter(marker => hasVehicleMarkerOnMap(marker)).length,
      'Failed accounts:', failedAccounts.length);
  } catch (error) {
    console.error('Other TrackSolid accounts error:', error.message);
  } finally {
    vehicleListVersion.value++;
    otherAccountRefreshBusy = false;
  }
}

async function toggleOtherAccountVehicles() {
  showOtherAccountVehicles.value = !showOtherAccountVehicles.value;

  if (showOtherAccountVehicles.value) {
    await loadOtherAccountVehicles();
  } else {
    clearOtherAccountMarkers();
  }
}

// --- Daily Blue GPS Route (Matches Intelligent Fuel Monitoring exact style, Cairo day bounds & anti-dup guards) ---
const CAIRO_TIMEZONE = 'Africa/Cairo';
const TRACKSOLID_MAX_CHUNK_MS = (7 * 24 * 60 * 60 - 60) * 1000;

const dailyRoutePoints = ref([]);
const dailyRouteLoading = ref(false);
const dailyRouteLoaded = ref(false);
const dailyRouteError = ref('');
const dailyRouteLastUpdatedCairo = ref('');
const dailyRouteActiveImei = ref('');
const dailyRouteActiveName = ref('');
let dailyRouteLayerGroup = null;
let dailyRouteCasingLine = null;
let dailyRouteMainLine = null;
let dailyRouteMidnightTimer = null;
let lastDailyRouteDateKey = '';
let lastDailyRouteCatchupAt = 0;
let dailyRouteRequestSeq = 0;
const dailyRoutesByImei = new Map(); // imei -> { name, points, layerGroup, casingLine, mainLine, lastDateKey }

const cairoPartsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAIRO_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function getCairoParts(date = new Date()) {
  const parts = cairoPartsFormatter.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : (map.hour || '00');
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(hour),
    minute: Number(map.minute || 0),
    second: Number(map.second || 0),
    dateStr: `${map.year}-${map.month}-${map.day}`,
    timeStr: `${hour}:${map.minute || '00'}`,
    dateTimeStr: `${map.year}-${map.month}-${map.day} ${hour}:${map.minute || '00'}:${map.second || '00'}`,
  };
}

function formatUtcForTrackSolid(date) {
  const pad = n => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

function parseTrackSolidUtcMs(gpsTime) {
  if (!gpsTime) return NaN;
  const s = String(gpsTime).trim();
  const iso = s.includes('T') ? (s.endsWith('Z') ? s : `${s}Z`) : `${s.replace(' ', 'T')}Z`;
  return Date.parse(iso);
}

function formatTrackSolidUtcToCairo(gpsTime) {
  const ms = parseTrackSolidUtcMs(gpsTime);
  if (Number.isNaN(ms)) return String(gpsTime || '');
  return getCairoParts(new Date(ms)).dateTimeStr;
}

function cairoLocalToUtcDate(dateStr, timeStr = '00:00:00') {
  const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  const tMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(timeStr || '').trim());
  if (!dMatch || !tMatch) return null;
  const y = Number(dMatch[1]);
  const m = Number(dMatch[2]);
  const d = Number(dMatch[3]);
  const hh = Number(tMatch[1]);
  const mm = Number(tMatch[2]);
  const ss = Number(tMatch[3] || 0);
  const desiredUtcWallMs = Date.UTC(y, m - 1, d, hh, mm, ss);
  let guessMs = desiredUtcWallMs - 2 * 3600 * 1000;
  for (let i = 0; i < 3; i++) {
    const actual = getCairoParts(new Date(guessMs));
    const actualWallMs = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const diff = desiredUtcWallMs - actualWallMs;
    if (diff === 0) break;
    guessMs += diff;
  }
  return new Date(guessMs);
}

function computeNextCairoMidnightMs(now = new Date()) {
  const p = getCairoParts(now);
  const tomorrowUtc = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  const pad = n => String(n).padStart(2, '0');
  const nextDateStr = `${tomorrowUtc.getUTCFullYear()}-${pad(tomorrowUtc.getUTCMonth() + 1)}-${pad(tomorrowUtc.getUTCDate())}`;
  const nextMidnightUtc = cairoLocalToUtcDate(nextDateStr, '00:00:00');
  if (!nextMidnightUtc) return 3600 * 1000;
  return Math.max(1000, nextMidnightUtc.getTime() - now.getTime());
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildDailyRouteTooltipText(points) {
  if (!points || points.length === 0) return '';
  const firstPt = points[0];
  const lastPt = points[points.length - 1];
  const label = dailyRouteActiveName.value || dailyRouteActiveImei.value;
  return `${label} · ${points.length} GPS pts (${firstPt.gpsTimeCairo} → ${lastPt.gpsTimeCairo})`;
}

function clearDailyGpsRouteLayer(targetImei = null) {
  const removeEntry = (entry) => {
    if (!entry) return;
    if (entry.layerGroup && mapInstance) {
      try {
        entry.layerGroup.clearLayers();
        if (mapInstance.hasLayer(entry.layerGroup)) mapInstance.removeLayer(entry.layerGroup);
      } catch {}
    } else if (entry.layerGroup) {
      try { entry.layerGroup.clearLayers(); } catch {}
    }
    entry.layerGroup = null;
    entry.casingLine = null;
    entry.mainLine = null;
  };
  if (targetImei) {
    removeEntry(dailyRoutesByImei.get(targetImei));
    return;
  }
  for (const entry of dailyRoutesByImei.values()) {
    removeEntry(entry);
  }
  dailyRouteLayerGroup = null;
  dailyRouteCasingLine = null;
  dailyRouteMainLine = null;
}

function renderDailyGpsRouteOnMap(points, targetImei = null, targetName = '') {
  if (!mapInstance) return;
  const imei = String(targetImei || dailyRouteActiveImei.value || '').trim();
  if (!imei) return;
  clearDailyGpsRouteLayer(imei);
  if (playbackActive.value) return;
  if (!Array.isArray(points) || points.length === 0) return;

  const entry = dailyRoutesByImei.get(imei) || { name: targetName || imei, points };
  entry.points = points;
  if (targetName) entry.name = targetName;

  const lg = L.layerGroup();
  const latLngs = points.map(p => [p.lat, p.lng]);
  if (!mapInstance.getPane('dailyRoutePane')) {
    const p = mapInstance.createPane('dailyRoutePane');
    p.style.zIndex = '390';
  }

  if (latLngs.length >= 2) {
    entry.casingLine = L.polyline(latLngs, {
      pane: 'dailyRoutePane',
      color: '#ffffff',
      weight: 6.5,
      opacity: 0.72,
      lineJoin: 'round',
      lineCap: 'round',
      interactive: false,
    }).addTo(lg);

    entry.mainLine = L.polyline(latLngs, {
      pane: 'dailyRoutePane',
      color: '#4a6fa5',
      weight: 4,
      opacity: 0.92,
      lineJoin: 'round',
      lineCap: 'round',
    });
    const firstPt = points[0];
    const lastPt = points[points.length - 1];
    entry.mainLine.bindTooltip(
      `${entry.name || imei} · ${points.length} GPS pts (${firstPt.gpsTimeCairo} → ${lastPt.gpsTimeCairo})`,
      { sticky: true, direction: 'top' }
    );
    entry.mainLine.addTo(lg);
  }

  const startPt = points[0];
  const startMarker = L.circleMarker([startPt.lat, startPt.lng], {
    radius: 5,
    fillColor: '#4a6fa5',
    color: '#ffffff',
    weight: 2,
    fillOpacity: 1,
  });
  startMarker.bindTooltip(
    `${entry.name || imei} · ${isRtl.value ? 'بداية المسار اليومي' : 'Daily Route Start'}: ${startPt.gpsTimeCairo} (${isRtl.value ? 'القاهرة' : 'Cairo'})`,
    { direction: 'top' }
  );
  startMarker.addTo(lg);

  lg.addTo(mapInstance);
  entry.layerGroup = lg;
  dailyRoutesByImei.set(imei, entry);
  if (imei === dailyRouteActiveImei.value) {
    dailyRouteLayerGroup = lg;
    dailyRouteCasingLine = entry.casingLine;
    dailyRouteMainLine = entry.mainLine;
  }
}

function appendLivePointToDailyRoute(vehicle, { allowCatchup = true } = {}) {
  if (!vehicle || !mapInstance || playbackActive.value) return false;
  const imei = String(vehicle.imei || '').trim();
  const entry = dailyRoutesByImei.get(imei);
  if (!imei || !entry) return false;

  const lat = Number(vehicle.lat);
  const lng = Number(vehicle.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    (lat === 0 && lng === 0) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return false;
  }

  const now = new Date();
  const cairoNow = getCairoParts(now);
  const gpsTimeUtc = String(vehicle.gpsTime || '').trim();
  const parsedUtcMs = gpsTimeUtc ? parseTrackSolidUtcMs(gpsTimeUtc) : now.getTime();
  const utcMs = Number.isNaN(parsedUtcMs) ? now.getTime() : parsedUtcMs;
  const pointCairoParts = getCairoParts(new Date(utcMs));

  if (pointCairoParts.dateStr !== cairoNow.dateStr) {
    return false;
  }

  if (entry.lastDateKey && entry.lastDateKey !== cairoNow.dateStr) {
    entry.points = [];
    entry.lastDateKey = cairoNow.dateStr;
    clearDailyGpsRouteLayer(imei);
  } else if (!entry.lastDateKey) {
    entry.lastDateKey = cairoNow.dateStr;
  }

  const pts = entry.points;
  const lastPt = pts.length > 0 ? pts[pts.length - 1] : null;

  if (lastPt) {
    if (lastPt.utcMs > 0 && utcMs < lastPt.utcMs) return false;
    const distMeters = haversineMeters(lastPt.lat, lastPt.lng, lat, lng);
    const dtSec = lastPt.utcMs > 0 ? Math.max(0, (utcMs - lastPt.utcMs) / 1000) : 0;
    if ((gpsTimeUtc && gpsTimeUtc === lastPt.gpsTimeUtc) || distMeters < 3) return false;
    if (dtSec > 0 && dtSec < 3600 && distMeters / dtSec > 75) return false;

    if (
      allowCatchup &&
      dtSec >= 180 &&
      distMeters >= 250 &&
      Date.now() - lastDailyRouteCatchupAt >= 5 * 60 * 1000
    ) {
      lastDailyRouteCatchupAt = Date.now();
      loadDailyGpsRouteForVehicle({ imei, name: entry.name }, { force: true, reason: 'catchup' });
    }
  }

  const nextPt = {
    gpsTimeUtc: gpsTimeUtc || formatUtcForTrackSolid(new Date(utcMs)),
    gpsTimeCairo: pointCairoParts.dateTimeStr,
    utcMs,
    lat,
    lng,
    gpsSpeed: vehicle.speed !== undefined && vehicle.speed !== null ? Number(vehicle.speed) : null,
    direction: vehicle.direction !== undefined && vehicle.direction !== null ? Number(vehicle.direction) : null,
  };

  pts.push(nextPt);
  if (imei === dailyRouteActiveImei.value) {
    dailyRoutePoints.value = pts;
    dailyRouteLastUpdatedCairo.value = cairoNow.dateTimeStr;
  }

  const shouldRender = !selectedFleetVehicle.value || selectedFleetVehicle.value.imei === imei;
  if (shouldRender && entry.casingLine && entry.mainLine && entry.layerGroup && mapInstance.hasLayer(entry.layerGroup)) {
    entry.casingLine.addLatLng([lat, lng]);
    entry.mainLine.addLatLng([lat, lng]);
    entry.mainLine.setTooltipContent(`${entry.name || imei} · ${pts.length} GPS pts (${pts[0].gpsTimeCairo} → ${nextPt.gpsTimeCairo})`);
  } else if (shouldRender) {
    renderDailyGpsRouteOnMap(pts, imei, entry.name);
  }
  return true;
}

async function fetchDailyTrackPointsForImei(imei, startUtc, endUtc) {
  const beginTime = formatUtcForTrackSolid(startUtc);
  const endTime = formatUtcForTrackSolid(endUtc);
  const qs = new URLSearchParams({ imei: String(imei), beginTime, endTime });
  // Match exact live data source: Nabil (865116081389155) uses ProTrack through Fuel Monitor server;
  // 3272 محمد عبدالغفار (863379051116451) uses TrackSolid Pro single-device track endpoint.
  const endpoint = (!IS_DEMO_MODE && String(imei) === JUMBO_ACTIVE_IMEI)
    ? `/api/fuel/gps/device-track?${qs.toString()}`
    : `/api/tracksolid/device-track?${qs.toString()}`;

  const res = await fetch(endpoint, { credentials: 'same-origin', cache: 'no-store' });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const retryInfo = payload.retryAfterSeconds ? ` (retry in ${payload.retryAfterSeconds}s)` : '';
    throw new Error((payload.error || `HTTP ${res.status}`) + retryInfo);
  }
  const rawList = Array.isArray(payload.result)
    ? payload.result
    : (Array.isArray(payload.data) ? payload.data : []);
  const allPoints = [];
  const seenKeys = new Set();
  for (const pt of rawList) {
    const lat = Number(pt.lat);
    const lng = Number(pt.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) continue;
    const utcMs = parseTrackSolidUtcMs(pt.gpsTime);
    const dedupKey = `${pt.gpsTime || ''}|${lat.toFixed(6)}|${lng.toFixed(6)}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);
    allPoints.push({
      gpsTimeUtc: String(pt.gpsTime || ''),
      gpsTimeCairo: formatTrackSolidUtcToCairo(pt.gpsTime),
      utcMs: Number.isNaN(utcMs) ? 0 : utcMs,
      lat,
      lng,
      gpsSpeed: pt.gpsSpeed !== undefined && pt.gpsSpeed !== null ? Number(pt.gpsSpeed) : null,
      direction: pt.direction !== undefined && pt.direction !== null ? Number(pt.direction) : null,
    });
  }
  allPoints.sort((a, b) => a.utcMs - b.utcMs);
  return allPoints;
}

async function loadDailyGpsRouteForVehicle(vehicle, { force = false, reason = 'select', preserveOthers = false } = {}) {
  if (!mapInstance || !vehicle) return;
  const imei = String(vehicle.imei || '').trim();
  if (!imei) return;
  if (!IS_DEMO_MODE && !LIVE_ALLOWED_IMEIS.has(imei)) return;

  const now = new Date();
  const cairoNow = getCairoParts(now);
  const vehName = String((imei && savedFleetNames[imei]) || vehicle.name || vehicle.deviceName || imei);
  const existing = dailyRoutesByImei.get(imei);

  if (!preserveOthers) {
    for (const otherImei of dailyRoutesByImei.keys()) {
      if (otherImei !== imei) clearDailyGpsRouteLayer(otherImei);
    }
  }

  if (!force && existing && existing.lastDateKey === cairoNow.dateStr) {
    dailyRouteActiveImei.value = imei;
    dailyRouteActiveName.value = vehName;
    dailyRoutePoints.value = existing.points;
    dailyRouteLoaded.value = true;
    renderDailyGpsRouteOnMap(existing.points, imei, vehName);
    return;
  }

  if (!preserveOthers) {
    dailyRoutePoints.value = [];
    dailyRouteLoaded.value = false;
  }

  dailyRouteActiveImei.value = imei;
  dailyRouteActiveName.value = vehName;
  dailyRouteLoading.value = true;
  dailyRouteError.value = '';
  const seq = preserveOthers ? dailyRouteRequestSeq : ++dailyRouteRequestSeq;

  try {
    const startUtc = cairoLocalToUtcDate(cairoNow.dateStr, '00:00:00');
    const endUtc = now.getTime() > startUtc.getTime() + 5000 ? now : new Date(startUtc.getTime() + 60000);
    const points = await fetchDailyTrackPointsForImei(imei, startUtc, endUtc);
    if (!preserveOthers && seq !== dailyRouteRequestSeq) return;

    dailyRoutesByImei.set(imei, { name: vehName, points, layerGroup: null, casingLine: null, mainLine: null, lastDateKey: cairoNow.dateStr });
    dailyRoutePoints.value = points;
    dailyRouteLoaded.value = true;
    dailyRouteLastUpdatedCairo.value = cairoNow.dateTimeStr;
    lastDailyRouteDateKey = cairoNow.dateStr;
    renderDailyGpsRouteOnMap(points, imei, vehName);

    const liveMarker = otherAccountMarkers.find(m => m?.options?.vehicleImei === imei) || realVehicleMarkers.find(m => m?.options?.vehicleImei === imei);
    if (liveMarker?.options?.vehicleData && !liveMarker.options.vehicleData._isStale) {
      appendLivePointToDailyRoute(liveMarker.options.vehicleData, { allowCatchup: false });
    }
  } catch (err) {
    if (!preserveOthers && seq !== dailyRouteRequestSeq) return;
    dailyRouteLoaded.value = true;
    dailyRouteError.value = isRtl.value
      ? `تعذر تحميل مسار GPS اليومي: ${err.message}`
      : `Daily GPS route unavailable: ${err.message}`;
  } finally {
    if (preserveOthers || seq === dailyRouteRequestSeq) {
      dailyRouteLoading.value = false;
    }
  }
}

async function loadAllDailyRoutes() {
  if (!mapInstance || IS_DEMO_MODE) return;
  await Promise.all([
    loadDailyGpsRouteForVehicle({ imei: JUMBO_ACTIVE_IMEI, name: savedFleetNames[JUMBO_ACTIVE_IMEI] || JUMBO_DISPLAY_NAME }, { force: true, reason: 'init', preserveOthers: true }),
    loadDailyGpsRouteForVehicle({ imei: TRAILER_ACTIVE_IMEI, name: savedFleetNames[TRAILER_ACTIVE_IMEI] || TRAILER_DISPLAY_NAME }, { force: true, reason: 'init', preserveOthers: true }),
  ]);
  if (!selectedFleetVehicle.value) {
    resetMapToEgyptFleet();
  }
}

function scheduleDailyRouteCairoMidnightRefresh() {
  if (dailyRouteMidnightTimer) {
    clearTimeout(dailyRouteMidnightTimer);
    dailyRouteMidnightTimer = null;
  }
  const waitMs = computeNextCairoMidnightMs(new Date());
  dailyRouteMidnightTimer = setTimeout(async () => {
    const imei = dailyRouteActiveImei.value || JUMBO_ACTIVE_IMEI;
    await loadDailyGpsRouteForVehicle({ imei, name: dailyRouteActiveName.value || JUMBO_DISPLAY_NAME }, { force: true, reason: 'midnight' });
    scheduleDailyRouteCairoMidnightRefresh();
  }, waitMs);
}

function handleDailyRouteVisibilityChange() {
  if (typeof document === 'undefined' || document.hidden || IS_DEMO_MODE) return;
  const cairoNow = getCairoParts(new Date());
  if (lastDailyRouteDateKey && cairoNow.dateStr !== lastDailyRouteDateKey) {
    const imei = dailyRouteActiveImei.value || JUMBO_ACTIVE_IMEI;
    loadDailyGpsRouteForVehicle({ imei, name: dailyRouteActiveName.value || JUMBO_DISPLAY_NAME }, { force: true, reason: 'midnight' });
    scheduleDailyRouteCairoMidnightRefresh();
  }
}

onUnmounted(() => {
  if (refreshCountdownTimer) {
    clearInterval(refreshCountdownTimer);
    refreshCountdownTimer = null;
  }
  document.removeEventListener('visibilitychange', handleDailyRouteVisibilityChange);
  if (dailyRouteMidnightTimer) {
    clearTimeout(dailyRouteMidnightTimer);
    dailyRouteMidnightTimer = null;
  }
  clearDailyGpsRouteLayer();
  clearOtherAccountMarkers();
});
function buildVehiclePopup(data, address) {
  const imei = String(data.imei || '');
  const title = String((imei && savedFleetNames[imei]) || data.driverName || t('popup.unknown'));
  const latNum = Number(data.lat);
  const lngNum = Number(data.lng);
  const coords = Number.isFinite(latNum) && Number.isFinite(lngNum)
    ? `${latNum.toFixed(6)}, ${lngNum.toFixed(6)}`
    : `${data.lat}, ${data.lng}`;
  const speedText = formatPopupSpeed(data.speed);
  const resolvedAddress = resolvePopupAddress(address);
  const dirAttr = isRtl.value ? 'rtl' : 'ltr';
  return `
    <div class="ts-leaflet-popup" dir="${dirAttr}">
      <div class="ts-popup-head">
        <strong>${title}</strong>
        <span class="ts-popup-acc-tag">Bus100</span>
      </div>
      <div class="ts-popup-rows">
        <div><span>${t('popup.driverVehicle')}</span> <strong>${title}</strong></div>
        <div><span>${t('popup.currentSpeed')}</span> <strong dir="ltr">${speedText}</strong></div>
        <div><span>${t('popup.address')}</span> <strong dir="auto">${resolvedAddress}</strong></div>
        <div><span>${t('popup.coordinates')}</span> <strong dir="ltr">${coords}</strong></div>
        <div><span>${t('popup.lastGpsUpdate')}</span> <strong dir="ltr">${data.gpsTime}</strong></div>
      </div>
    </div>
  `;
}

function refreshOpenPopupsForLanguage() {
  realVehicleMarkers.forEach(marker => {
    if (!marker || !marker.options?.vehicleData) return;
    const addr = marker.options.vehicleAddress || marker.options.vehicleData.locDesc || t('popup.clickForAddress');
    marker.setPopupContent(buildVehiclePopup(marker.options.vehicleData, addr));
  });
  otherAccountMarkers.forEach(marker => {
    if (!marker || !marker.options?.vehicleData) return;
    const addr = marker.options.vehicleAddress || marker.options.vehicleData.locDesc || marker.options.vehicleData.address || t('popup.loadingAddress');
    marker.setPopupContent(buildOtherAccountPopup(marker.options.vehicleData, addr));
  });
}
async function loadVehicleAddress(marker) {
  const vehicle = marker.options.vehicleData;
  if (!vehicle) return;

  const lat = vehicle.lat;
  const lng = vehicle.lng;
  const locationKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;

  if (
    marker.options.addressKey === locationKey &&
    marker.options.vehicleAddress
  ) {
    marker.setPopupContent(
      buildVehiclePopup(vehicle, marker.options.vehicleAddress)
    );
    return;
  }

  marker.setPopupContent(
    buildVehiclePopup(vehicle, 'جارٍ تحديد العنوان...')
  );

  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
    });

    const response = await fetch(
      `/api/geocode/reverse?${params.toString()}`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Address lookup failed');
    }

    const address = result.address || 'العنوان غير متاح';

    const currentKey =
      `${marker.getLatLng().lat.toFixed(5)},${marker.getLatLng().lng.toFixed(5)}`;

    if (currentKey !== locationKey) return;

    marker.options.addressKey = locationKey;
    marker.options.vehicleAddress = address;
    vehicleListVersion.value++;

    marker.setPopupContent(buildVehiclePopup(
      marker.options.vehicleData,
      address
    ));
  } catch (error) {
    console.error('Vehicle address error:', error.message);

    marker.setPopupContent(
      buildVehiclePopup(vehicle, 'تعذر تحديد العنوان، حاول مرة أخرى')
    );
  }
}
async function refreshSelectedVehicle(marker) {
  if (
    !marker ||
    selectedVehicleMarker !== marker
  ) {
    return;
  }

  if (marker.options.locationRefreshBusy) return;

  marker.options.locationRefreshBusy = true;

  try {
    const imei = marker.options.vehicleImei;

    const response = await fetch(
      `/api/tracksolid/device-location?imei=${encodeURIComponent(imei)}`
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Request failed: ${response.status}`);
    }

    const result = await response.json();
    const locations = Array.isArray(result.result) ? result.result : [];

    const vehicle = locations.find(
      item => String(item.imei) === String(imei)
    ) || locations[0];

    if (!vehicle) return;

    const lat = Number(vehicle.lat);
    const lng = Number(vehicle.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    if (
      selectedVehicleMarker !== marker ||
      !mapInstance ||
      !mapInstance.hasLayer(marker)
    ) {
      return;
    }

    const oldPosition = marker.getLatLng();
    const positionChanged =
      oldPosition.lat.toFixed(5) !== lat.toFixed(5) ||
      oldPosition.lng.toFixed(5) !== lng.toFixed(5);

    const previousData = marker.options.vehicleData || {};

    const speed = Number(vehicle.speed);

    const vehicleData = {
      ...previousData,
      ...vehicle,
      driverName: vehicle.deviceName || previousData.driverName || 'غير معروف',
      speedText: Number.isFinite(speed) ? `${speed} كم/س` : 'غير متاحة',
      lat,
      lng,
      gpsTime: vehicle.gpsTime || previousData.gpsTime || 'غير متاح',
    };

    marker.options.vehicleData = vehicleData;
  marker.setIcon(createTruckIcon({ ...vehicleData, imei, direction: vehicle.direction }));
    updateClusteredMarkerPosition(marker, lat, lng);

    if (positionChanged) {
      delete marker.options.vehicleAddress;
      delete marker.options.addressKey;
    }

    const address = marker.options.vehicleAddress || 'اضغط لعرض العنوان';

    marker.setPopupContent(buildVehiclePopup(vehicleData, address));

    if (positionChanged && marker.isPopupOpen()) {
      loadVehicleAddress(marker);
    }

  } catch (error) {
    console.error('Selected vehicle refresh error:', error.message);
  } finally {
    marker.options.locationRefreshBusy = false;
  }
}

function startSelectedVehicleRefresh(marker) {
  stopSelectedVehicleRefresh();

  selectedVehicleMarker = marker;

  // Refresh immediately, then every 30 seconds
  refreshSelectedVehicle(marker);

  selectedVehicleRefreshTimer = setInterval(() => {
    refreshSelectedVehicle(marker);
  }, 30 * 1000);
}

function stopSelectedVehicleRefresh(marker = null) {
  if (marker && selectedVehicleMarker !== marker) return;

  if (selectedVehicleRefreshTimer) {
    clearInterval(selectedVehicleRefreshTimer);
    selectedVehicleRefreshTimer = null;
  }

  selectedVehicleMarker = null;
}
async function loadBus100Vehicles() {
  if (!IS_DEMO_MODE) return;
  if (vehicleRefreshInProgress || !mapInstance) return;

  vehicleRefreshInProgress = true;

  try {
    const response = await fetch('/api/tracksolid/bus100-locations');

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        errorData.error || `Request failed: ${response.status}`
      );
    }

    const data = await response.json();
    const vehicles = Array.isArray(data.result) ? data.result : [];

    const currentVehicles = new Set();

    vehicles.forEach((vehicle) => {
      const lat = Number(vehicle.lat);
      const lng = Number(vehicle.lng);
      const imei = String(vehicle.imei || vehicle.deviceName || '');

      if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        return;
      }

      currentVehicles.add(imei);
      recordSessionTrackPoint(imei, lat, lng, vehicle.gpsTime);

      let marker = realVehicleMarkers.find(
        item => item.options.vehicleImei === imei
      );

      const driverName = vehicle.deviceName || 'غير معروف';
      const speed = Number(vehicle.speed);
      const speedText = Number.isFinite(speed) ? `${speed} كم/س` : 'غير متاحة';
   const gpsTime = addTwoHoursToGpsTime(vehicle.gpsTime || 'غير متاح');

const vehicleData = {
  ...vehicle,
  driverName,
  speedText,
  lat,
  lng,
  gpsTime,
};

const address = vehicle.locDesc || 'اضغط لعرض العنوان';

const popupContent = buildVehiclePopup(vehicleData, address);

if (marker) {
  updateClusteredMarkerPosition(marker, lat, lng);
  marker.options.vehicleData = vehicleData;
  marker.setIcon(createTruckIcon({ ...vehicleData, imei, direction: vehicle.direction }));

  const currentKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;

  if (marker.options.addressKey !== currentKey) {
    delete marker.options.vehicleAddress;
    delete marker.options.addressKey;
  }

  const currentAddress =
    marker.options.vehicleAddress || 'اضغط لعرض العنوان';

  marker.setPopupContent(
    buildVehiclePopup(vehicleData, currentAddress)
  );

} else {
  marker = L.marker([lat, lng], {
    icon: createTruckIcon({ ...vehicleData, imei, direction: vehicle.direction }),
    vehicleImei: imei,
    vehicleAccount: 'HK-Bus100',
    vehicleData,
  })
    .bindPopup(popupContent);
  if (!isZeroCoords(lat, lng)) {
    addVehicleMarkerToMap(marker);
  }
marker.on('click', () => {
  focusVehicleByMarker(marker);
});

marker.on('mouseover', () => {
  startSelectedVehicleRefresh(marker);
});

marker.on('mouseout', () => {
  stopSelectedVehicleRefresh(marker);
});

marker.on('popupopen', () => {
  loadVehicleAddress(marker);
});
  realVehicleMarkers.push(marker);
}
    });

    realVehicleMarkers = realVehicleMarkers.filter((marker) => {
      if (!currentVehicles.has(marker.options.vehicleImei)) {
        removeVehicleMarkerFromMap(marker);
        return false;
      }

      return true;
    });

    applyAccountFilter();
    vehicleClusterGroup?.refreshClusters();
    if (!hasInitialFleetFit && !selectedFleetVehicle.value && otherAccountMarkers.length > 0) {
      hasInitialFleetFit = true;
      nextTick(() => {
        resetMapToEgyptFleet();
      });
    }
    console.log(`Bus100 vehicles updated: ${vehicles.length}`);
  } catch (error) {
    console.error('Bus100 vehicles error:', error.message);
  } finally {
    vehicleListVersion.value++;
    vehicleRefreshInProgress = false;
  }
}

async function toggleRealVehicles() {
  showRealVehicles.value = !showRealVehicles.value;

  if (showRealVehicles.value) {
    await loadBus100Vehicles();
  } else {
    stopSelectedVehicleRefresh();

    realVehicleMarkers.forEach(marker => {
      if (marker.isPopupOpen()) {
        marker.closePopup();
      }

      removeVehicleMarkerFromMap(marker);
    });

    realVehicleMarkers = [];
  }
}

onUnmounted(() => {
  clearInterval(vehicleRefreshTimer);
  vehicleRefreshTimer = null;
  stopSelectedVehicleRefresh();
  espCompare?.stop();
  espCompare = null;
});

// Custom plugin to draw exact data value labels on bars matching reference screenshots
const barDataLabelsPlugin = {
  id: 'barDataLabels',
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    chart.data.datasets.forEach((dataset, datasetIndex) => {
      const meta = chart.getDatasetMeta(datasetIndex);
      if (!meta.hidden) {
        meta.data.forEach((element, index) => {
          const val = dataset.data[index];
          const x = element.x;
          const y = val > 0 ? element.y - 2 : element.base - 4;
          ctx.fillStyle = dataset.backgroundColor || '#666';
          ctx.fillText(val, x, y);
        });
      }
    });
    ctx.restore();
  }
};

// 3272: the fuel unit's (ESP) GPS drawn over the TrackSolid tracker, to show they agree (utils/espCompare.js)
let espCompare = null;
function trailerTrackerPosition() {
  const m = otherAccountMarkers.find(item => item.options.vehicleImei === TRAILER_ACTIVE_IMEI);
  if (!m) return null;
  const ll = m.getLatLng();
  return { lat: ll.lat, lng: ll.lng, gpsTime: m.options.vehicleData?.gpsTime || '' };
}

onMounted(() => {
  initMap();
  if (!IS_DEMO_MODE && mapInstance) {
    espCompare = createEspCompare({ map: mapInstance, getTracker: trailerTrackerPosition, rtl: () => isRtl.value });
    espCompare.start();
  }
  selectAccount('all');
  if (!IS_DEMO_MODE) {
    loadAllDailyRoutes();
    scheduleDailyRouteCairoMidnightRefresh();
    document.addEventListener('visibilitychange', handleDailyRouteVisibilityChange);
  }
  if (IS_DEMO_MODE) {
    ensureInventoryLoaded();
  }
  refreshCountdownTimer = setInterval(() => {
    if (refreshIntervalSec.value <= 0) return;
    if (refreshCountdown.value > 1) {
      refreshCountdown.value -= 1;
    } else {
      refreshCountdown.value = refreshIntervalSec.value;
      if (!IS_DEMO_MODE && showOtherAccountVehicles.value && !otherAccountRefreshBusy) {
        loadOtherAccountVehicles();
      }
    }
  }, 1000);
});

watch(activeBillTab, () => {
  if (billChartInstance) {
    billChartInstance.update();
  }
});

async function toggleMapExpand() {
  isMapExpanded.value = !isMapExpanded.value;
  await nextTick();
  if (mapInstance) mapInstance.invalidateSize();
}

function initBillChart() {
  if (!billChartCanvas.value) return;
  const ctx = billChartCanvas.value.getContext('2d');
  billChartInstance = new Chart(ctx, {
    type: 'bar',
    plugins: [barDataLabelsPlugin],
    data: {
      labels: ['202607', '202608', '202609'],
      datasets: [
        {
          label: 'Purchase',
          data: [0, 0, 0],
          backgroundColor: '#1890ff',
          barPercentage: 0.35,
          categoryPercentage: 0.5
        },
        {
          label: 'Used',
          data: [0, 0, 0],
          backgroundColor: '#f5222d',
          barPercentage: 0.35,
          categoryPercentage: 0.5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: true }
      },
      scales: {
        y: {
          min: 0,
          max: 1,
          ticks: { stepSize: 0.2, color: '#909399', font: { size: 11 } },
          title: { display: true, text: 'Quantity', font: { size: 11 }, color: '#909399' },
          grid: { color: '#f5f5f5' }
        },
        x: {
          ticks: { color: '#909399', font: { size: 11 } },
          title: { display: true, text: 'Month', font: { size: 11 }, color: '#909399' },
          grid: { display: false }
        }
      }
    }
  });
}

function initDeviceQtyChart() {
  if (!deviceQtyChartCanvas.value) return;
  const ctx = deviceQtyChartCanvas.value.getContext('2d');
  deviceQtyChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['202607', '202608', '202609'],
      datasets: [
        {
          label: 'Total',
          data: [1, 2, 1],
          borderColor: '#1890ff',
          backgroundColor: 'transparent',
          tension: 0.45,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: '#1890ff',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'Expired',
          data: [0, 0.05, 1],
          borderColor: '#f5222d',
          backgroundColor: 'transparent',
          tension: 0.45,
          pointBackgroundColor: '#ffffff',
          pointBorderColor: '#f5222d',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: true }
      },
      scales: {
        y: {
          min: 0,
          max: 2,
          ticks: { stepSize: 0.5, color: '#909399', font: { size: 11 } },
          title: { display: true, text: 'Quantity', font: { size: 11 }, color: '#909399' },
          grid: { color: '#f5f5f5' }
        },
        x: {
          ticks: { color: '#909399', font: { size: 11 } },
          title: { display: true, text: 'Month', font: { size: 11 }, color: '#909399' },
          grid: { display: false }
        }
      }
    }
  });
}

function initDeviceAnalysisChart() {
  if (!deviceAnalysisCanvas.value) return;
  const ctx = deviceAnalysisCanvas.value.getContext('2d');
  deviceAnalysisInstance = new Chart(ctx, {
    type: 'bar',
    plugins: [barDataLabelsPlugin],
    data: {
      labels: ['202607', '202608', '202609', '202610'],
      datasets: [
        {
          label: 'Imported',
          data: [0, 0, 0, 0],
          backgroundColor: '#1890ff',
          barPercentage: 0.28,
          categoryPercentage: 0.6
        },
        {
          label: 'Activated',
          data: [0, 0, 0, 1],
          backgroundColor: '#f5222d',
          barPercentage: 0.28,
          categoryPercentage: 0.6
        },
        {
          label: 'Recharged',
          data: [0, 0, 0, 0],
          backgroundColor: '#00ba8b',
          barPercentage: 0.28,
          categoryPercentage: 0.6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: true }
      },
      scales: {
        y: {
          min: 0,
          max: 1,
          ticks: { stepSize: 0.2, color: '#909399', font: { size: 11 } },
          title: { display: true, text: 'Quantity', font: { size: 11 }, color: '#909399' },
          grid: { color: '#f5f5f5' }
        },
        x: {
          ticks: { color: '#909399', font: { size: 11 } },
          title: { display: true, text: 'Month', font: { size: 11 }, color: '#909399' },
          grid: { display: false }
        }
      }
    }
  });
}

function initModelPieChart() {
  if (!modelPieCanvas.value) return;
  const ctx = modelPieCanvas.value.getContext('2d');
  modelPieInstance = new Chart(ctx, {
    type: 'pie',
    data: {
      labels: ['C3600'],
      datasets: [
        {
          data: [100],
          backgroundColor: ['#00ba8b'],
          borderWidth: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` C3600: 100% (1 Unit)`
          }
        }
      }
    }
  });
}

const EGYPT_BOUNDS = L.latLngBounds([22.0, 24.7], [31.7, 36.9]);
const EGYPT_INITIAL_CENTER = [27.2, 30.8];
let cachedEgyptBorderGeoJson = null;
let cachedEgyptGovsGeoJson = null;

function applyEgyptBoundsConstraints() {
  if (!mapInstance) return;
  mapInstance.setMaxBounds(EGYPT_BOUNDS);
  const insideZoom = Math.max(6, mapInstance.getBoundsZoom(EGYPT_BOUNDS, true));
  mapInstance.setMinZoom(insideZoom);
  if (mapInstance.getZoom() < insideZoom) {
    mapInstance.setZoom(insideZoom, { animate: false });
  }
  const curBounds = mapInstance.getBounds();
  if (!EGYPT_BOUNDS.contains(curBounds.getCenter())) {
    mapInstance.panInsideBounds(EGYPT_BOUNDS, { animate: false });
  }
}

function initMap() {
  if (!devicesMapRef.value) return;

  // Restrict map viewport and panning strictly to Egypt's geographic boundaries with smooth zoom/pan feel
  mapInstance = L.map(devicesMapRef.value, {
    zoomControl: false,
    attributionControl: true,
    scrollWheelZoom: true,
    zoomAnimation: true,
    fadeAnimation: true,
    markerZoomAnimation: true,
    zoomSnap: 0.5,
    zoomDelta: 0.5,
    wheelDebounceTime: 60,
    wheelPxPerZoomLevel: 90,
    inertiaDeceleration: 2800,
    maxBounds: EGYPT_BOUNDS,
    maxBoundsViscosity: 1.0,
    minZoom: 6,
    maxZoom: 19,
  }).setView(EGYPT_INITIAL_CENTER, 7);

  // Detailed online street map (OSM) restricted to Egypt bounds with lean tile buffering
  const onlineStreetLayer = L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      subdomains: ['a', 'b', 'c'],
      minZoom: 6,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 2,
      updateWhenZooming: false,
      updateWhenIdle: true,
      attribution: '&copy; OpenStreetMap contributors'
    }
  ).addTo(mapInstance);

  // Online Esri satellite imagery restricted to identical Egypt bounds
  const earthSatelliteLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      minZoom: 6,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 2,
      updateWhenZooming: false,
      updateWhenIdle: true,
      attribution: 'Tiles © Esri'
    }
  );

  // Transparent road overlay for Earth View — auto-loaded only at street-level zoom (>= 12) for fast regional loading
  const earthRoadsLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    {
      minZoom: 12,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 2,
      updateWhenZooming: false,
      updateWhenIdle: true,
      opacity: 1,
      attribution: 'Roads © Esri'
    }
  );

  // Lightweight place and city-name labels overlay for Earth View (same Egypt bounds)
  const earthPlacesLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    {
      minZoom: 6,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 2,
      updateWhenZooming: false,
      updateWhenIdle: true,
      opacity: 1,
      attribution: 'Labels © Esri'
    }
  );

  const earthViewLayer = L.layerGroup([
    earthSatelliteLayer,
    earthRoadsLayer,
    earthPlacesLayer
  ]);

  // Egypt national border and governorate overlays
  const egyptBorderLayer = L.geoJSON(null, {
    style: {
      color: '#f4c542',
      weight: 3,
      opacity: 0.95,
      fillOpacity: 0
    }
  }).addTo(mapInstance);

  const governoratesLayer = L.geoJSON(null, {
    style: {
      color: '#b8d4e8',
      weight: 1.2,
      opacity: 0.85,
      fillOpacity: 0.015
    }
  }).addTo(mapInstance);

  const governorateLabels = L.layerGroup().addTo(mapInstance);

  const governorateArabicNames = {
    'Dakahlia': 'الدقهلية',
    'Red Sea': 'البحر الأحمر',
    'Beheira': 'البحيرة',
    'Faiyum': 'الفيوم',
    'Gharbia': 'الغربية',
    'Alexandria': 'الإسكندرية',
    'Ismailia': 'الإسماعيلية',
    'Giza': 'الجيزة',
    'Monufia': 'المنوفية',
    'Minya': 'المنيا',
    'Cairo': 'القاهرة',
    'Qalyubia': 'القليوبية',
    'New Valley': 'الوادي الجديد',
    'Suez': 'السويس',
    'Al Sharqia': 'الشرقية',
    'Aswan': 'أسوان',
    'Asyut': 'أسيوط',
    'Beni Suef': 'بني سويف',
    'Port Said': 'بورسعيد',
    'Damietta': 'دمياط',
    'South Sinai': 'جنوب سيناء',
    'Kafr el-Sheikh': 'كفر الشيخ',
    'Luxor': 'الأقصر',
    'Matrouh': 'مطروح',
    'Qena': 'قنا',
    'North Sinai': 'شمال سيناء',
    'Sohag': 'سوهاج'
  };

  (cachedEgyptBorderGeoJson
    ? Promise.resolve(cachedEgyptBorderGeoJson)
    : fetch(`${assetBase}maps/egypt-border.geojson`)
        .then(response => {
          if (!response.ok) throw new Error('Egypt border GeoJSON could not be loaded');
          return response.json();
        })
        .then(data => {
          cachedEgyptBorderGeoJson = data;
          return data;
        })
  )
    .then(data => egyptBorderLayer.addData(data))
    .catch(error => console.error('Egypt border:', error));

  const updateGovernorateLabels = () => {
    const visible = mapInstance.getZoom() >= 6;
    governorateLabels.eachLayer(marker => marker.setOpacity(visible ? 1 : 0));
  };

  (cachedEgyptGovsGeoJson
    ? Promise.resolve(cachedEgyptGovsGeoJson)
    : fetch(`${assetBase}maps/egypt-governorates.geojson`)
        .then(response => {
          if (!response.ok) throw new Error('Governorates GeoJSON could not be loaded');
          return response.json();
        })
        .then(data => {
          cachedEgyptGovsGeoJson = data;
          return data;
        })
  )
    .then(data => {
      governoratesLayer.addData(data);

      governoratesLayer.eachLayer(featureLayer => {
        const name = featureLayer.feature?.properties?.name_en;
        const arabicName = governorateArabicNames[name];
        if (!arabicName) return;

        const center = featureLayer.getBounds().getCenter();
        const labelIcon = L.divIcon({
          className: '',
          html: `<div style="color:#ffffff;font-size:13px;font-weight:700;white-space:nowrap;text-shadow:0 1px 3px #17212b,0 0 5px #17212b;pointer-events:none;direction:rtl">${arabicName}</div>`,
          iconSize: [100, 24],
          iconAnchor: [50, 12]
        });

        governorateLabels.addLayer(
          L.marker(center, {
            icon: labelIcon,
            interactive: false,
            keyboard: false
          })
        );
      });

      updateGovernorateLabels();
    })
    .catch(error => console.error('Governorates:', error));

  function computeTruckZoomScale(zoom) {
    const z = Number(zoom);
    if (!Number.isFinite(z)) return 1;
    if (z <= 7) return 0.82;
    if (z <= 10) return 0.94;
    if (z <= 14) return 1.0;
    if (z <= 16) return 1.16;
    return 1.3;
  }

  function updateTruckMarkerZoomScale() {
    if (!mapInstance) return;
    const scale = computeTruckZoomScale(mapInstance.getZoom());
    const container = mapInstance.getContainer();
    if (container) {
      container.style.setProperty('--ts-truck-scale', String(scale));
    }
  }

  mapInstance.on('zoomend', updateGovernorateLabels);
  mapInstance.on('zoomend', updateTruckMarkerZoomScale);
  updateTruckMarkerZoomScale();

  tsMapLayers = {
    street: onlineStreetLayer,
    satellite: earthViewLayer,
    border: egyptBorderLayer,
    govs: governoratesLayer,
    labels: governorateLabels
  };

  L.control.scale({ position: 'bottomleft', imperial: true, metric: true }).addTo(mapInstance);

  // Street and Earth map switcher with optional Egypt overlays
  L.control.layers({
    'Street Map': onlineStreetLayer,
    'Earth View (Satellite + Roads)': earthViewLayer
  }, {
    'Egypt Border': egyptBorderLayer,
    'Governorate Boundaries': governoratesLayer,
    'Arabic Governorate Names': governorateLabels
  }, { position: 'topright' }).addTo(mapInstance);

  // Preserve exact map center & zoom when switching base layers while enforcing Egypt bounds
  mapInstance.on('baselayerchange', function (event) {
    const savedCenter = mapInstance.getCenter();
    const savedZoom = mapInstance.getZoom();
    activeBaseMap.value = event.layer === earthViewLayer ? 'satellite' : 'street';
    mapInstance.setView(savedCenter, savedZoom, { animate: false });
    applyEgyptBoundsConstraints();
  });

  mapInstance.on('resize', applyEgyptBoundsConstraints);

  if (IS_DEMO_MODE) {
    // Match the Fuel Live Monitoring map's Egypt fleet viewport cleanly
    mapInstance.setView([30.42, 31.22], 8, { animate: false });
  }

  applyEgyptBoundsConstraints();

}

function zoomIn() {
  if (mapInstance) mapInstance.zoomIn();
}

function zoomOut() {
  if (mapInstance) mapInstance.zoomOut();
}


// --- TrackSolid Pro Presentation & Phase 2 Functional Logic (Zero Cloud Writes) ---
let tsMapLayers = null;
let refreshCountdownTimer = null;
let sessionTrackPolyline = null;
const sessionTrackHistory = new Map();

const refreshIntervalSec = ref(30);
const refreshCountdown = ref(30);
const deviceSearchInputRef = ref(null);
const globalSearchInputRef = ref(null);

const activeTopNav = ref('Monitor');
const activeLeftRail = ref('Objects');
const activeNavSection = ref('live-monitoring');
const showFleetAccountsDrawer = ref(true);
const liveQuickSearch = ref('');

const UI_SETTINGS_KEY = 'awa-gps-ui-settings-v1';
const DEFAULT_UI_SETTINGS = {
  language: 'en',
  theme: 'light',
  density: 'comfortable',
  sidebarDefaultCollapsed: false,
  timezone: 'Africa/Cairo',
  dateFormat: 'YYYY-MM-DD',
  defaultPeriod: 'last-7d',
  distanceUnit: 'km',
  speedLimit: 90,
  minStopMin: 3,
  nightStartHour: 22,
  nightEndHour: 5,
  overloadKmLimit: 350,
  overloadHoursLimit: 10,
  overloadOverrides: { byType: {}, byImei: {} },
  showNotificationBadges: true,
  toastAlerts: true,
  showOverspeedPins: true,
  csvIncludeBom: true,
  includeDateInFilename: true,
  startDayOfWeek: 'saturday',
};
const settingsSavedNotice = ref('');
function handleUiSettingUpdate({ key, value }) {
  uiSettings[key] = value;
  if (key === 'language') switchLanguage(value);
  settingsSavedNotice.value = isRtl.value ? 'تم حفظ الإعدادات' : 'Settings saved';
  setTimeout(() => { settingsSavedNotice.value = ''; }, 2000);
}
function resetUiSettings() {
  Object.assign(uiSettings, JSON.parse(JSON.stringify(DEFAULT_UI_SETTINGS)));
  settingsSavedNotice.value = isRtl.value ? 'تمت استعادة الإعدادات الافتراضية' : 'Defaults restored';
  setTimeout(() => { settingsSavedNotice.value = ''; }, 2000);
}
function loadUiSettings() {
  try {
    const raw = localStorage.getItem(UI_SETTINGS_KEY);
    if (raw) return { ...DEFAULT_UI_SETTINGS, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_UI_SETTINGS };
}
const uiSettings = reactive(loadUiSettings());
watch(uiSettings, (val) => {
  try { localStorage.setItem(UI_SETTINGS_KEY, JSON.stringify(val)); } catch {}
}, { deep: true });

const RED_NAV_ITEMS = [
  { id: 'live-monitoring', group: 'Live Monitoring', icon: 'radio', title: 'Object Live Monitoring', ar: 'المراقبة المباشرة للمركبات' },
  { id: 'vehicle-management', group: 'Live Monitoring', icon: 'truck', title: 'Vehicle Management', ar: 'إدارة المركبات' },
  { id: 'overview', group: 'Overview', icon: 'dashboard', title: 'Fleet Overview', ar: 'نظرة عامة على الأسطول' },
  { id: 'driving', group: 'Safety', icon: 'gauge', title: 'Speed & Driver Behavior', ar: 'السرعة وسلوك السائق' },
  { id: 'alerts', group: 'Safety', icon: 'bell', title: 'Alerts & Events', ar: 'التنبيهات والأحداث' },
  { id: 'trips', group: 'Trips & Activity', icon: 'route', title: 'Trips & Routes', ar: 'الرحلات والمسارات' },
  { id: 'mileage', group: 'Trips & Activity', icon: 'mileage', title: 'Mileage', ar: 'المسافات' },
  { id: 'stops', group: 'Trips & Activity', icon: 'parking', title: 'Stops & Idling', ar: 'التوقفات والتشغيل بدون حركة' },
  { id: 'engine', group: 'Trips & Activity', icon: 'power', title: 'Ignition & Working Hours', ar: 'التشغيل وساعات العمل' },
  { id: 'utilization', group: 'Trips & Activity', icon: 'moon', title: 'Utilization & Night Driving', ar: 'الاستخدام والقيادة الليلية' },
  { id: 'connectivity', group: 'Fleet Status', icon: 'wifi', title: 'Connectivity & Offline', ar: 'الاتصال والانقطاع' },
  { id: 'geofences', group: 'Fleet Status', icon: 'geofence', title: 'Geofences', ar: 'السياج الجغرافي' },
  { id: 'mobile-usage', group: 'Connectivity', icon: 'smartphone', title: 'Mobile Data Usage', ar: 'استهلاك بيانات الشريحة' },
  { id: 'daily-report', group: 'Period Reports', icon: 'calendar-day', title: 'Daily Report', ar: 'التقرير اليومي' },
  { id: 'monthly-report', group: 'Period Reports', icon: 'calendar-month', title: 'Monthly Report', ar: 'التقرير الشهري' },
  { id: 'annual-report', group: 'Period Reports', icon: 'calendar-year', title: 'Annual Report', ar: 'التقرير السنوي' },
  { id: 'settings', group: 'Preferences', icon: 'settings', title: 'Settings', ar: 'الإعدادات' },
];
const redNavGroups = ['Live Monitoring', 'Overview', 'Safety', 'Trips & Activity', 'Fleet Status', 'Connectivity', 'Period Reports', 'Preferences'];
const activeNavMeta = computed(() => RED_NAV_ITEMS.find((x) => x.id === activeNavSection.value) || RED_NAV_ITEMS[0]);
const isReportNavSection = computed(() => !['live-monitoring', 'vehicle-management', 'settings', 'geofences'].includes(activeNavSection.value));

function selectNavSection(id) {
  activeNavSection.value = id;
  if (id === 'live-monitoring') {
    activeTopNav.value = 'Monitor';
    activeLeftRail.value = 'Objects';
    nextTick(() => {
      try { mapInstance?.invalidateSize({ animate: false }); } catch {}
    });
  }
}

const AUTHORITATIVE_DRIVER_NAMES = {
  [JUMBO_ACTIVE_IMEI]: 'نبيل عبد العال',
  [TRAILER_ACTIVE_IMEI]: 'محمد عبدالغفار',
};

const liveFleetList = computed(() => {
  vehicleListVersion.value;
  return (sidebarVehicles.value || []).map((v) => {
    const data = v.marker?.options?.vehicleData || {};
    const speedVal = Number(data.speed);
    const online = String(data.status ?? '') === '1' || getVehicleStateClass(v) !== 'offline';
    const moving = online && Number.isFinite(speedVal) && speedVal > 0;
    const acc = String(data.accStatus ?? data.ignition ?? '').toLowerCase();
    const ignitionOn = acc === '1' || acc === 'on' || acc === 'true' || moving;
    const rawDriver = String(
      data.driverName ||
      deviceLocalNotes.value[v.imei]?.driverName ||
      AUTHORITATIVE_DRIVER_NAMES[v.imei] ||
      ''
    ).trim();
    const driverName = rawDriver && rawDriver !== v.imei ? rawDriver : '';
    return {
      ...v,
      plate: getVehiclePlateNumber(v, v.imei),
      driverName,
      speed: Number.isFinite(speedVal) ? speedVal : 0,
      online,
      moving,
      ignitionOn,
      gpsTime: data.gpsTime || '',
      address: data.locDesc || '',
      lat: v.marker ? v.marker.getLatLng().lat : null,
      lng: v.marker ? v.marker.getLatLng().lng : null,
      type: getResolvedVehicleCategory(v) === 'trailerTruck' ? 'Semi-Trailer' : 'Jumbo Truck',
    };
  });
});

const selectedLiveVeh = computed(() => {
  if (!selectedFleetVehicle.value) return null;
  return liveFleetList.value.find((v) => v.imei === selectedFleetVehicle.value.imei) || null;
});

const liveDropdownImei = computed({
  get: () => selectedLiveVeh.value?.imei || 'all',
  set: (val) => {
    if (val === 'all') {
      closeFleetVehicleDetails();
      for (const [rImei, entry] of dailyRoutesByImei.entries()) {
        if (entry?.points?.length) renderDailyGpsRouteOnMap(entry.points, rImei, entry.name);
      }
      requestAnimationFrame(() => resetMapToEgyptFleet());
      return;
    }
    const match = liveFleetList.value.find((v) => v.imei === val);
    if (match?.marker) {
      focusVehicleByMarker(match.marker, { syncSidebar: true });
    }
  },
});

function resetMapToEgyptFleet() {
  if (!mapInstance) return;
  try {
    if (typeof mapInstance.stop === 'function') mapInstance.stop();
    mapInstance.invalidateSize({ animate: false });
    const markers = liveFleetList.value.map((v) => v.marker).filter((m) => m && hasValidGpsFix(m));
    const latLngs = markers.map((m) => m.getLatLng());
    for (const entry of dailyRoutesByImei.values()) {
      for (const pt of entry?.points || []) {
        if (Number.isFinite(pt.lat) && Number.isFinite(pt.lng)) {
          latLngs.push(L.latLng(pt.lat, pt.lng));
        }
      }
    }
    if (latLngs.length > 1) {
      const bounds = L.latLngBounds(latLngs);
      mapInstance.fitBounds(bounds, { padding: [60, 60], maxZoom: 11, animate: false });
    } else if (latLngs.length === 1) {
      mapInstance.setView(latLngs[0], 12, { animate: false });
    } else {
      mapInstance.setView(EGYPT_INITIAL_CENTER, 7, { animate: false });
    }
    applyEgyptBoundsConstraints();
  } catch {}
}

const liveQuickSearchMatches = computed(() => {
  const q = liveQuickSearch.value.trim().toLowerCase();
  if (!q) return [];
  return liveFleetList.value.filter((v) =>
    String(v.name || '').toLowerCase().includes(q) ||
    String(v.plate || '').toLowerCase().includes(q) ||
    String(v.imei || '').toLowerCase().includes(q)
  );
});

function jumpToLiveSearchMatch(v) {
  if (!v?.marker) return;
  liveQuickSearch.value = '';
  focusVehicleByMarker(v.marker, { syncSidebar: false });
}

function handleLiveSearchEnter() {
  const first = liveQuickSearchMatches.value[0];
  if (first) jumpToLiveSearchMatch(first);
}

const vmVehicles = computed(() =>
  liveFleetList.value.map((v) => ({
    imei: v.imei,
    name: v.name,
    plate: v.plate || v.imei.slice(-4),
    driver: v.name,
    driverPhone: '',
    type: v.type,
    group: v.accountName || 'Fox Company',
    iconCategory: getResolvedVehicleCategory(v),
    iconColor: '#236CA6',
    archived: false,
  }))
);

const vmLiveStates = computed(() => {
  const out = {};
  for (const v of liveFleetList.value) {
    out[v.imei] = {
      online: v.online,
      movement: v.moving ? 'Moving' : 'Parked',
      speed: v.speed,
      ignition: v.ignitionOn ? 'ON' : 'OFF',
    };
  }
  return out;
});

const vmConfigModalOpen = ref(false);
const vmEditingVehicle = ref(null);
function openVmEdit(v) {
  vmEditingVehicle.value = v || null;
  vmConfigModalOpen.value = true;
}
function handleVmSave(payload) {
  if (payload?.imei) {
    savedFleetNames[payload.imei] = payload.name;
    savedFleetPlates[payload.imei] = payload.plate;
    savedFleetTypes[payload.imei] = payload.iconCategory || payload.type;
    try {
      localStorage.setItem(GPS_NAMES_STORAGE_KEY, JSON.stringify(savedFleetNames));
      localStorage.setItem(GPS_PLATES_STORAGE_KEY, JSON.stringify(savedFleetPlates));
      localStorage.setItem(GPS_TYPES_STORAGE_KEY, JSON.stringify(savedFleetTypes));
    } catch {}
    vehicleListVersion.value += 1;
    showToast(isRtl.value ? 'تم حفظ تعديلات المركبة' : 'Vehicle customization saved');
  }
  vmConfigModalOpen.value = false;
}
function resetVmCustomizations() {
  try {
    localStorage.removeItem(GPS_NAMES_STORAGE_KEY);
    localStorage.removeItem(GPS_PLATES_STORAGE_KEY);
    localStorage.removeItem(GPS_TYPES_STORAGE_KEY);
  } catch {}
  Object.keys(savedFleetNames).forEach((k) => delete savedFleetNames[k]);
  Object.keys(savedFleetPlates).forEach((k) => delete savedFleetPlates[k]);
  Object.keys(savedFleetTypes).forEach((k) => delete savedFleetTypes[k]);
  vehicleListVersion.value += 1;
}
const isAccountPanelCollapsed = ref(false);
const isDevicePanelCollapsed = ref(false);
const isDefaultGroupExpanded = ref(true);
const statusTab = ref('all');
const sortAsc = ref(true);
const sortMode = ref('name-asc');

const mapAddressQuery = ref('');
const mapStyleDropdownOpen = ref(false);
const activeBaseMap = ref('street');
const showEgyptBorder = ref(true);
const showGovBoundaries = ref(true);
const showGovLabels = ref(true);
const coordDmsMode = ref(true);

// Floating Popovers & Modals
const showGlobalSearchPopover = ref(false);
const globalSearchQuery = ref('');
const showBellPopover = ref(false);
const showUserMenuPopover = ref(false);
const showFilterPopover = ref(false);
const showSortPopover = ref(false);
const showRefreshMenu = ref(false);
const showProfilePrefsModal = ref(false);
const bellTab = ref('events');
const globalSettingsTab = ref('profile');
const showMapToolboxPopover = ref(false);
const measureModeActive = ref(false);
let measurePoints = [];
let measureLayerGroup = null;
const devPageImeiQuery = ref('');
const devPageIncludeSub = ref(true);
const accTreeFocus = ref('fox.co');
const accPageTypeFilter = ref('all');
const reportRailTab = ref('my');
const fleetAccountFilter = ref('all');

function openGlobalSettingsPage(tab = 'profile') {
  globalSettingsTab.value = tab;
  activeTopNav.value = 'GlobalSettings';
  closeFloatingMenus();
}

function toggleMeasureDistanceMode() {
  showMapToolboxPopover.value = false;
  if (!mapInstance) return;
  measureModeActive.value = !measureModeActive.value;
  if (!measureModeActive.value) {
    clearMeasureTool();
    return;
  }
  measurePoints = [];
  if (!measureLayerGroup) measureLayerGroup = L.layerGroup().addTo(mapInstance);
  mapInstance.on('click', onMeasureMapClick);
  showToast(t('toast.rulerActive'));
}

function onMeasureMapClick(e) {
  if (!measureModeActive.value || !mapInstance || !measureLayerGroup) return;
  measurePoints.push(e.latlng);
  L.circleMarker(e.latlng, { radius: 4, color: '#3b7aff', fillColor: '#fff', fillOpacity: 1, weight: 2 }).addTo(measureLayerGroup);
  if (measurePoints.length >= 2) {
    let totalMeters = 0;
    for (let i = 1; i < measurePoints.length; i++) {
      totalMeters += measurePoints[i - 1].distanceTo(measurePoints[i]);
    }
    L.polyline(measurePoints, { color: '#3b7aff', weight: 3, dashArray: '6 4' }).addTo(measureLayerGroup);
    const label = sceneSettings.value.distanceUnit === 'mi'
      ? `${(totalMeters / 1609.344).toFixed(2)} mi`
      : (totalMeters >= 1000 ? `${(totalMeters / 1000).toFixed(2)} km` : `${Math.round(totalMeters)} m`);
    L.popup({ closeButton: false }).setLatLng(e.latlng).setContent(`<strong>Distance: ${label}</strong>`).openOn(mapInstance);
  }
}

function clearMeasureTool() {
  if (mapInstance) mapInstance.off('click', onMeasureMapClick);
  if (measureLayerGroup) measureLayerGroup.clearLayers();
  measurePoints = [];
}

function exportAllInventoryCsv() {
  const prevAcc = subpageAccountFilter.value;
  const prevQ = devPageQuery.value;
  const prevImei = devPageImeiQuery.value;
  subpageAccountFilter.value = 'all';
  devPageQuery.value = '';
  devPageImeiQuery.value = '';
  exportInventoryCsv();
  subpageAccountFilter.value = prevAcc;
  devPageQuery.value = prevQ;
  devPageImeiQuery.value = prevImei;
}
const openDeviceMenuKey = ref(null);
const openGroupMenuId = ref(null);
const toastMessage = ref('');
let toastTimer = null;

function showToast(msg) {
  toastMessage.value = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastMessage.value = ''; }, 2400);
}

function closeFloatingMenus() {
  showGlobalSearchPopover.value = false;
  showBellPopover.value = false;
  showUserMenuPopover.value = false;
  showFilterPopover.value = false;
  showSortPopover.value = false;
  showRefreshMenu.value = false;
  showMapToolboxPopover.value = false;
  mapStyleDropdownOpen.value = false;
  openDeviceMenuKey.value = null;
  openGroupMenuId.value = null;
}

// Advanced Filter State
const advFilterState = ref('all');
const advFilterIcon = ref('all');
const advFilterVisibility = ref('all');
const hasActiveAdvancedFilters = computed(() =>
  advFilterState.value !== 'all' || advFilterIcon.value !== 'all' || advFilterVisibility.value !== 'all'
);
function resetAdvancedFilters() {
  advFilterState.value = 'all';
  advFilterIcon.value = 'all';
  advFilterVisibility.value = 'all';
  statusTab.value = 'all';
}

function applySortMode(mode) {
  sortMode.value = mode;
  sortAsc.value = mode === 'name-asc';
  showSortPopover.value = false;
}

function setRefreshInterval(sec) {
  refreshIntervalSec.value = sec;
  refreshCountdown.value = sec;
  showRefreshMenu.value = false;
}

// Scene & Unit Preferences (Per-Account Isolated & persisted in localStorage)
const defaultScenePrefs = () => ({
  showMapDeviceLabels: false,
  distanceUnit: 'km',
  coordDmsMode: true,
});
const accountPrefsByAccount = ref({});
try {
  const savedByAcc = JSON.parse(localStorage.getItem('ts-account-prefs-by-account') || 'null');
  if (savedByAcc && typeof savedByAcc === 'object') {
    accountPrefsByAccount.value = savedByAcc;
  }
} catch {}

const sceneSettings = ref({
  showMapDeviceLabels: false,
  distanceUnit: 'km',
});

function loadAccountPreferences(accKey) {
  const key = accKey || 'fox.co';
  const stored = accountPrefsByAccount.value[key] || defaultScenePrefs();
  sceneSettings.value = {
    showMapDeviceLabels: !!stored.showMapDeviceLabels,
    distanceUnit: stored.distanceUnit === 'mi' ? 'mi' : 'km',
  };
  coordDmsMode.value = typeof stored.coordDmsMode === 'boolean' ? stored.coordDmsMode : true;
}

loadAccountPreferences('fox.co');

function saveSceneSettings(withToast = true) {
  const key = selectedAccount.value === 'all' ? 'fox.co' : selectedAccount.value;
  accountPrefsByAccount.value = {
    ...accountPrefsByAccount.value,
    [key]: {
      showMapDeviceLabels: !!sceneSettings.value.showMapDeviceLabels,
      distanceUnit: sceneSettings.value.distanceUnit === 'mi' ? 'mi' : 'km',
      coordDmsMode: !!coordDmsMode.value,
    },
  };
  localStorage.setItem('ts-account-prefs-by-account', JSON.stringify(accountPrefsByAccount.value));
  if (withToast) {
    const label = getAccountDisplayName(key, key);
    showToast(t('toast.prefsSaved', { label }));
  }
}

function formatSpeedValue(kmh) {
  const n = Number(kmh) || 0;
  return sceneSettings.value.distanceUnit === 'mi' ? Math.round(n * 0.621371) : Math.round(n);
}

function formatMileageDisplay(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return '-';
  const km = n >= 100000 ? n / 1000 : n;
  if (sceneSettings.value.distanceUnit === 'mi') {
    return `${(km * 0.621371).toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
}

// Lazy-loaded Session Caches for Subaccounts & Full Device Inventory (Zero redundant calls!)
const subaccountsApiCache = ref(null);
const subaccountsLoading = ref(false);
const allDevicesInventoryMap = ref({});
const inventoryLoading = ref(false);
let inventoryFetchedOnce = false;

async function ensureSubaccountsLoaded() {
  if (!IS_DEMO_MODE) return;
  if (subaccountsApiCache.value || subaccountsLoading.value) return;
  subaccountsLoading.value = true;
  try {
    const res = await fetch('/api/tracksolid/subaccounts');
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.result)) {
        subaccountsApiCache.value = json.result;
      }
    }
  } catch (e) {
    console.warn('Subaccounts fetch warning:', e.message);
  } finally {
    subaccountsLoading.value = false;
  }
}

async function ensureInventoryLoaded() {
  if (!IS_DEMO_MODE) return;
  if (inventoryFetchedOnce || inventoryLoading.value) return;
  inventoryLoading.value = true;
  try {
    const res = await fetch('/api/tracksolid/all-devices');
    if (res.ok) {
      const json = await res.json();
      const list = json?.result?.devices;
      if (Array.isArray(list)) {
        const next = { ...allDevicesInventoryMap.value };
        list.forEach(d => {
          if (d.imei) next[String(d.imei)] = d;
        });
        allDevicesInventoryMap.value = next;
        inventoryFetchedOnce = true;
      }
    }
  } catch (e) {
    console.warn('Inventory fetch warning:', e.message);
  } finally {
    inventoryLoading.value = false;
  }
}

function getInventoryForImei(imei) {
  return allDevicesInventoryMap.value[String(imei || '')] || {};
}

// Top Nav & Left Rail Navigation
const tsTopNavItems = computed(() => [
  { key: 'Monitor', label: t('nav.Monitor'), icon: 'icon-monitor' },
  { key: 'Report', label: t('nav.Report'), icon: 'icon-reports' },
  { key: 'Device', label: t('nav.Device'), icon: 'icon-devices' },
  { key: 'Account', label: t('nav.Account'), icon: 'icon-account' },
  { key: 'Video', label: t('nav.Video'), icon: 'icon-video' },
  { key: 'Fleet', label: t('nav.Fleet'), icon: 'icon-fleet' },
]);

const tsLeftRailItems = computed(() => [
  { key: 'Objects', label: t('rail.Objects'), icon: 'icon-car' },
  { key: 'Alerts', label: t('rail.Alerts'), icon: 'icon-alerts' },
  { key: 'Tracks', label: t('rail.Tracks'), icon: 'icon-tracks' },
  { key: 'Multi-track', label: t('rail.Multi-track'), icon: 'icon-multitrack' },
  { key: 'Reports', label: isRtl.value ? 'التقارير' : 'Reports', icon: 'icon-Oreport' },
  { key: 'Scene', label: t('rail.Scene'), icon: 'icon-scene' },
]);

function switchTopNav(key) {
  activeTopNav.value = key;
  closeFloatingMenus();
  if (key === 'Monitor') {
    nextTick(() => setTimeout(() => mapInstance?.invalidateSize(), 120));
  } else if (key === 'Account') {
    ensureSubaccountsLoaded();
  } else if (key === 'Device' || key === 'Report' || key === 'Fleet' || key === 'Video') {
    ensureInventoryLoaded();
  }
}

function handleLeftRailClick(key) {
  if (activeLeftRail.value === 'Tracks' && key !== 'Tracks' && playbackActive.value) {
    exitTrackPlayback(false);
  }
  activeLeftRail.value = key;
  isDevicePanelCollapsed.value = false;
  if (key === 'Alerts' || key === 'Reports') ensureInventoryLoaded();
  if (key !== 'Reports') {
    nextTick(() => setTimeout(() => mapInstance?.invalidateSize(), 150));
  }
}

// Local Account Display Overrides (Safe Browser Storage Only)
const accountLocalOverrides = ref({});
try {
  accountLocalOverrides.value = JSON.parse(localStorage.getItem(GPS_ACCOUNT_OVERRIDES_KEY) || '{}');
} catch {
  accountLocalOverrides.value = {};
}

function getAccountDisplayName(target, fallbackName) {
  if (IS_DEMO_MODE && target === 'fox.co') {
    return accountLocalOverrides.value[target]?.displayName || DEMO_ROOT_NAME;
  }
  return accountLocalOverrides.value[target]?.displayName || fallbackName || target;
}

function getAccountMergedField(target, field, apiVal) {
  const ov = accountLocalOverrides.value[target];
  if (ov && ov[field] !== undefined && ov[field] !== '') return ov[field];
  return apiVal || '';
}

const editingAccountModal = ref(null);
async function openAccountEditModal(targetAccount) {
  await ensureSubaccountsLoaded();
  const isRoot = targetAccount === 'fox.co';
  const apiRow = isRoot
    ? IS_DEMO_MODE
      ? { account: 'fox.co', name: DEMO_ROOT_NAME, userId: '410200', parentId: '-', type: 8, language: 'en', companyName: 'NileLine Logistics', phone: '', email: 'ops@nileline.eg', address: 'Cairo, Egypt', remark: 'Fleet Operations Account' }
      : { account: 'fox.co', name: 'fox.co', userId: '267789', parentId: '-', type: 8, language: 'ar', companyName: 'FOX.CO', phone: '', email: '', address: '', remark: '' }
    : (subaccountsApiCache.value || []).find(a => a.account === targetAccount) ||
      { account: targetAccount, name: accountOptions.find(o => o.target === targetAccount)?.name || targetAccount, userId: '-', parentId: IS_DEMO_MODE ? '410200' : '267789', type: targetAccount === 'cam.fox' ? 8 : 9, language: IS_DEMO_MODE ? 'en' : 'ar' };

  const ov = accountLocalOverrides.value[targetAccount] || {};
  editingAccountModal.value = {
    loginAccount: apiRow.account,
    parentAccount: isRoot ? 'Root Distributor' : IS_DEMO_MODE ? `${DEMO_ROOT_NAME} (ID: 410200)` : 'fox.co (ID: 267789)',
    userId: String(apiRow.userId || '-'),
    accountTypeLabel: Number(apiRow.type) === 8 ? 'Distributor' : 'End User',
    displayName: ov.displayName || apiRow.name || targetAccount,
    companyName: ov.companyName ?? (apiRow.companyName || ''),
    phone: ov.phone ?? (apiRow.phone || ''),
    email: ov.email ?? (apiRow.email || ''),
    language: ov.language || apiRow.language || 'ar',
    address: ov.address ?? (apiRow.address || ''),
    remark: ov.remark ?? (apiRow.remark || ''),
  };
}

function saveAccountEditModal() {
  if (!editingAccountModal.value) return;
  const m = editingAccountModal.value;
  accountLocalOverrides.value = {
    ...accountLocalOverrides.value,
    [m.loginAccount]: {
      displayName: m.displayName.trim() || m.loginAccount,
      companyName: m.companyName.trim(),
      phone: m.phone.trim(),
      email: m.email.trim(),
      language: m.language,
      address: m.address.trim(),
      remark: m.remark.trim(),
    },
  };
  localStorage.setItem(GPS_ACCOUNT_OVERRIDES_KEY, JSON.stringify(accountLocalOverrides.value));
  editingAccountModal.value = null;
  vehicleListVersion.value++;
  showToast(t('toast.accSaved'));
}

function resetAccountLocalOverride(loginAccount) {
  const next = { ...accountLocalOverrides.value };
  delete next[loginAccount];
  accountLocalOverrides.value = next;
  localStorage.setItem('ts-account-overrides', JSON.stringify(next));
  editingAccountModal.value = null;
  showToast(t('toast.accRestored'));
}

// Custom Device Groups & Group Assignments (Local Browser Storage)
const customGroups = ref([]);
const deviceGroupAssignments = ref({});
const collapsedGroupIds = ref([]);
try {
  customGroups.value = JSON.parse(localStorage.getItem('ts-custom-groups') || '[]');
  deviceGroupAssignments.value = JSON.parse(localStorage.getItem('ts-device-groups') || '{}');
} catch {}

const groupModalMode = ref(null);
const newGroupNameInput = ref('');
const moveGroupVehicle = ref(null);
const moveTargetGroupId = ref('default');
const selectedDeviceImeis = ref([]);

const allFilteredDevicesSelected = computed(() => {
  const rows = filteredInventoryRows.value;
  return rows.length > 0 && rows.every(r => selectedDeviceImeis.value.includes(r.imei));
});

function toggleSelectAllFilteredDevices(checked) {
  if (checked) {
    selectedDeviceImeis.value = filteredInventoryRows.value.map(r => r.imei);
  } else {
    selectedDeviceImeis.value = [];
  }
}

function openAddGroupModal() {
  newGroupNameInput.value = '';
  groupModalMode.value = 'add';
}

function openBatchSetGroupModal() {
  if (selectedDeviceImeis.value.length === 0) {
    if (customGroups.value.length === 0) {
      openAddGroupModal();
    } else {
      showToast(t('toast.selectDevicesFirst'));
    }
    return;
  }
  moveTargetGroupId.value = customGroups.value[0]?.id || 'default';
  groupModalMode.value = 'batch-move';
}

function openMoveGroupDialog(vehicle) {
  moveGroupVehicle.value = vehicle;
  moveTargetGroupId.value = deviceGroupAssignments.value[vehicle.imei] || 'default';
  groupModalMode.value = 'move';
}

function confirmGroupModal() {
  if (groupModalMode.value === 'add') {
    const name = newGroupNameInput.value.trim();
    if (!name) return;
    customGroups.value = [...customGroups.value, { id: 'grp_' + Date.now(), name }];
    localStorage.setItem('ts-custom-groups', JSON.stringify(customGroups.value));
    showToast(t('toast.groupCreated', { name }));
  } else if (groupModalMode.value === 'move' && moveGroupVehicle.value) {
    const imei = moveGroupVehicle.value.imei;
    const next = { ...deviceGroupAssignments.value };
    if (moveTargetGroupId.value === 'default') delete next[imei];
    else next[imei] = moveTargetGroupId.value;
    deviceGroupAssignments.value = next;
    localStorage.setItem('ts-device-groups', JSON.stringify(next));
    showToast(t('toast.deviceMoved'));
  } else if (groupModalMode.value === 'batch-move' && selectedDeviceImeis.value.length > 0) {
    const next = { ...deviceGroupAssignments.value };
    selectedDeviceImeis.value.forEach(imei => {
      if (moveTargetGroupId.value === 'default') delete next[imei];
      else next[imei] = moveTargetGroupId.value;
    });
    deviceGroupAssignments.value = next;
    localStorage.setItem('ts-device-groups', JSON.stringify(next));
    const count = selectedDeviceImeis.value.length;
    selectedDeviceImeis.value = [];
    showToast(t('toast.devicesAssigned', { count }));
  }
  groupModalMode.value = null;
}

function renameCustomGroup(grp) {
  const nextName = window.prompt(t('prompt.renameGroup'), grp.name);
  if (!nextName || !nextName.trim()) return;
  customGroups.value = customGroups.value.map(g => g.id === grp.id ? { ...g, name: nextName.trim() } : g);
  localStorage.setItem('ts-custom-groups', JSON.stringify(customGroups.value));
}

function deleteCustomGroup(grpId) {
  customGroups.value = customGroups.value.filter(g => g.id !== grpId);
  const nextAssign = { ...deviceGroupAssignments.value };
  Object.keys(nextAssign).forEach(imei => {
    if (nextAssign[imei] === grpId) delete nextAssign[imei];
  });
  deviceGroupAssignments.value = nextAssign;
  localStorage.setItem('ts-custom-groups', JSON.stringify(customGroups.value));
  localStorage.setItem('ts-device-groups', JSON.stringify(nextAssign));
  showToast(t('toast.groupRemoved'));
}

function isGroupExpanded(id) {
  return !collapsedGroupIds.value.includes(id);
}

function toggleGroupExpand(id) {
  collapsedGroupIds.value = isGroupExpanded(id)
    ? [...collapsedGroupIds.value, id]
    : collapsedGroupIds.value.filter(x => x !== id);
}

function isWholeGroupHidden(grp) {
  return grp.vehicles.length > 0 && grp.vehicles.every(v => isFleetVehicleHidden(v));
}

function toggleGroupMapVisibility(grp) {
  const hide = !isWholeGroupHidden(grp);
  const ids = grp.vehicles.map(v => fleetVehicleId(v));
  if (hide) {
    fleetHiddenVehicles.value = [...new Set([...fleetHiddenVehicles.value, ...ids])];
  } else {
    const rm = new Set(ids);
    fleetHiddenVehicles.value = fleetHiddenVehicles.value.filter(x => !rm.has(x));
  }
  localStorage.setItem('gps-fleet-hidden', JSON.stringify(fleetHiddenVehicles.value));
  applyAccountFilter();
}

// Device Edit Modal & Local Device Notes
const deviceLocalNotes = ref({});
try {
  deviceLocalNotes.value = JSON.parse(localStorage.getItem('ts-device-notes') || '{}');
} catch {}

const editingDeviceModal = ref(null);
const deviceModalTab = ref('basic');

async function openDeviceEditModal(vehicle) {
  ensureInventoryLoaded();
  const imei = String(vehicle.imei || '');
  const raw = getVehicleRaw(vehicle);
  const inv = getInventoryForImei(imei);
  const notes = deviceLocalNotes.value[imei] || {};
  deviceModalTab.value = 'basic';
  editingDeviceModal.value = {
    imei,
    accountName: vehicle.accountName || inv.accountName || 'Bus100',
    customName: savedFleetNames[imei] || vehicle.name || inv.deviceName || imei,
    groupId: deviceGroupAssignments.value[imei] || 'default',
    mcType: inv.mcType || raw.mcType || '',
    iconCategory: tracksolidDeviceIcons[imei] || inv.vehicleIcon || raw.icon || 'Default',
    sim: inv.sim || '',
    iccid: raw.iccid || '',
    activationTime: inv.activationTime || '',
    expiration: inv.expiration || '',
    driverName: notes.driverName ?? (inv.driverName || ''),
    driverPhone: notes.driverPhone ?? (inv.driverPhone || ''),
    plateNumber: notes.plateNumber ?? (inv.vehicleNumber || ''),
    vin: notes.vin ?? (inv.carFrame || ''),
    remark: notes.remark ?? (inv.reMark || ''),
  };
}

function openDeviceEditByImei(invRow) {
  const liveMatch = allLoadedVehiclesList.value.find(v => v.imei === String(invRow.imei));
  if (liveMatch) {
    openDeviceEditModal(liveMatch);
    return;
  }
  const imei = String(invRow.imei);
  const notes = deviceLocalNotes.value[imei] || {};
  deviceModalTab.value = 'basic';
  editingDeviceModal.value = {
    imei,
    accountName: getAccountDisplayName(invRow.account, invRow.accountName),
    customName: savedFleetNames[imei] || invRow.deviceName || imei,
    groupId: deviceGroupAssignments.value[imei] || 'default',
    mcType: invRow.mcType || '',
    iconCategory: tracksolidDeviceIcons[imei] || invRow.vehicleIcon || 'Default',
    sim: invRow.sim || '',
    iccid: '',
    activationTime: invRow.activationTime || '',
    expiration: invRow.expiration || '',
    driverName: notes.driverName ?? (invRow.driverName || ''),
    driverPhone: notes.driverPhone ?? (invRow.driverPhone || ''),
    plateNumber: notes.plateNumber ?? (invRow.vehicleNumber || ''),
    vin: notes.vin ?? (invRow.carFrame || ''),
    remark: notes.remark ?? (invRow.reMark || ''),
  };
}

function saveDeviceEditModal() {
  if (!editingDeviceModal.value) return;
  const m = editingDeviceModal.value;
  if (m.customName && m.customName.trim()) {
    savedFleetNames[m.imei] = m.customName.trim();
    localStorage.setItem('gps-fleet-custom-names', JSON.stringify(savedFleetNames));
  }
  const nextGrp = { ...deviceGroupAssignments.value };
  if (m.groupId === 'default') delete nextGrp[m.imei];
  else nextGrp[m.imei] = m.groupId;
  deviceGroupAssignments.value = nextGrp;
  localStorage.setItem('ts-device-groups', JSON.stringify(nextGrp));

  deviceLocalNotes.value = {
    ...deviceLocalNotes.value,
    [m.imei]: {
      driverName: m.driverName.trim(),
      driverPhone: m.driverPhone.trim(),
      plateNumber: m.plateNumber.trim(),
      vin: m.vin.trim(),
      remark: m.remark.trim(),
    },
  };
  localStorage.setItem('ts-device-notes', JSON.stringify(deviceLocalNotes.value));
  vehicleListVersion.value++;
  if (selectedFleetVehicle.value && selectedFleetVehicle.value.imei === m.imei) {
    selectedFleetVehicle.value = sidebarVehicles.value.find(v => v.imei === m.imei) || selectedFleetVehicle.value;
  }
  editingDeviceModal.value = null;
  showToast(t('toast.devSaved'));
}

function resetDeviceLocalOverrides(imei) {
  delete savedFleetNames[imei];
  localStorage.setItem('gps-fleet-custom-names', JSON.stringify(savedFleetNames));
  const nextNotes = { ...deviceLocalNotes.value };
  delete nextNotes[imei];
  deviceLocalNotes.value = nextNotes;
  localStorage.setItem('ts-device-notes', JSON.stringify(nextNotes));
  vehicleListVersion.value++;
  editingDeviceModal.value = null;
  showToast(t('toast.devNameRestored'));
}

// Dashboard Setting Drawer Configuration (Exact 7-section TrackSolid Pro schema, Per-Account Isolated!)
function defaultDashboardSections() {
  return [
    {
      id: 'location',
      title: 'Location',
      enabled: true,
      open: true,
      fields: [
        { key: 'address', label: 'Address', enabled: true },
        { key: 'coordinates', label: 'Coordinates', enabled: true },
      ],
    },
    {
      id: 'device',
      title: 'Device',
      enabled: true,
      open: true,
      fields: [
        { key: 'gnss', label: 'GNSS', enabled: true },
        { key: 'satellites', label: 'Visible satellites', enabled: true },
        { key: 'signal', label: 'Cellular signal strength', enabled: true },
        { key: 'camera', label: 'Camera condition', enabled: true },
        { key: 'storeCard', label: 'Memory card condition', enabled: true },
        { key: 'lastOnline', label: 'Last online', enabled: true },
        { key: 'lastFix', label: 'Last fix', enabled: true },
      ],
    },
    {
      id: 'activity',
      title: "Today's Activity",
      enabled: true,
      open: true,
      fields: [
        { key: 'todayMileage', label: "Today's mileage", enabled: true },
        { key: 'oil', label: 'Remaining fuel', enabled: true },
        { key: 'externalVoltage', label: 'Vehicle battery voltage', enabled: true },
        { key: 'battery', label: 'Internal battery strength', enabled: true },
        { key: 'charging', label: 'charging', enabled: true },
      ],
    },
    {
      id: 'vehicle',
      title: 'Vehicle',
      enabled: true,
      open: true,
      fields: [
        { key: 'driverName', label: 'Name', enabled: true },
        { key: 'contactNumber', label: 'Phone', enabled: true },
        { key: 'idNumber', label: 'ID', enabled: true },
        { key: 'vehicleBrand', label: 'Make', enabled: true },
        { key: 'vehicleModel', label: 'Model', enabled: true },
        { key: 'plateNO', label: 'License plate', enabled: true },
        { key: 'vin', label: 'VIN', enabled: true },
        { key: 'sn', label: 'SN', enabled: true },
        { key: 'mileage', label: 'Device accumulated mileage', enabled: true },
        { key: 'peopleCounter', label: 'Passenger flow', enabled: false },
      ],
    },
    {
      id: 'vehicleData',
      title: 'Vehicle status data',
      enabled: true,
      open: false,
      fields: [
        { key: 'lastUpdate', label: 'Last update', enabled: true },
        { key: 'odometer', label: 'Odometer reading', enabled: true },
        { key: 'accumulatedMileage', label: 'Device accumulated mileage', enabled: true },
        { key: 'remainingFuel', label: 'Remaining fuel', enabled: true },
        { key: 'remainingFuelPct', label: 'Remaining fuel(%)', enabled: false },
        { key: 'coolantTemp', label: 'Coolant temperature', enabled: true },
        { key: 'batteryVoltage', label: 'Vehicle battery voltage', enabled: true },
        { key: 'rpm', label: 'Instantaneous RPM', enabled: true },
        { key: 'currentSpeed', label: 'Current Speed', enabled: true },
        { key: 'uploadedOn', label: 'Uploaded on', enabled: true },
        { key: 'details', label: 'Details', enabled: true },
      ],
    },
    {
      id: 'more',
      title: 'More',
      enabled: true,
      open: false,
      fields: [
        { key: 'kc208s', label: 'KC208 remote control', enabled: false },
        { key: 'humiture', label: 'Temperature and humidity', enabled: true },
        { key: 'doorState', label: 'Door status', enabled: true },
        { key: 'airConditioner', label: 'Air conditioner state', enabled: true },
      ],
    },
    {
      id: 'tirePressure',
      title: 'Tire Pressure Monitoring',
      enabled: false,
      open: false,
      fields: [
        { key: 'tirePressure', label: 'Tire Pressure Monitoring', enabled: false },
        { key: 'tirePressureTime', label: 'Sync Time', enabled: false },
      ],
    },
  ];
}

function isValidDashboardConfig(cfg) {
  return (
    Array.isArray(cfg) &&
    cfg.length >= 4 &&
    cfg.every(s => s && typeof s.id === 'string' && Array.isArray(s.fields))
  );
}

const dashboardConfigsByAccount = ref({});
try {
  const savedMap = JSON.parse(localStorage.getItem('ts-dashboard-settings-by-account') || 'null');
  if (savedMap && typeof savedMap === 'object') {
    const clean = {};
    Object.entries(savedMap).forEach(([accKey, cfg]) => {
      if (isValidDashboardConfig(cfg)) clean[accKey] = cfg;
    });
    dashboardConfigsByAccount.value = clean;
  }
} catch {}

const activeDashboardAccountKey = computed(() => {
  if (selectedFleetVehicle.value?.accountTarget) {
    return selectedFleetVehicle.value.accountTarget;
  }
  return selectedAccount.value === 'all' ? 'fox.co' : selectedAccount.value;
});

const dashboardConfig = computed(() => {
  const key = activeDashboardAccountKey.value;
  const saved = dashboardConfigsByAccount.value[key];
  return isValidDashboardConfig(saved) ? saved : defaultDashboardSections();
});

const showDashboardSettings = ref(false);
const dashboardSettingsTargetAccount = ref('fox.co');
const dashboardDraft = ref([]);

const dashboardSettingsTargetLabel = computed(() => {
  const key = dashboardSettingsTargetAccount.value || 'fox.co';
  if (key === 'fox.co') return getAccountDisplayName('fox.co', 'fox.co');
  const acc = accountOptions.find(a => a.target === key);
  return getAccountDisplayName(key, acc ? acc.name : key);
});

function openDashboardSettingsDrawer() {
  activeTopNav.value = 'Monitor';
  ensureInventoryLoaded();
  const targetKey = activeDashboardAccountKey.value || 'fox.co';
  dashboardSettingsTargetAccount.value = targetKey;
  const saved = dashboardConfigsByAccount.value[targetKey];
  const base = isValidDashboardConfig(saved) ? saved : defaultDashboardSections();
  dashboardDraft.value = JSON.parse(JSON.stringify(base));
  showDashboardSettings.value = true;
}

function isDashSectionAllChecked(sec) {
  return sec.fields.length > 0 && sec.fields.every(f => f.enabled);
}

function isDashSectionIndeterminate(sec) {
  const count = sec.fields.filter(f => f.enabled).length;
  return count > 0 && count < sec.fields.length;
}

function toggleDashSectionAll(sec, checked) {
  const nextVal = typeof checked === 'boolean' ? checked : !isDashSectionAllChecked(sec);
  sec.enabled = nextVal;
  sec.fields.forEach(f => { f.enabled = nextVal; });
}

function syncDashSectionParent(sec) {
  sec.enabled = sec.fields.some(f => f.enabled);
}

function moveDashSection(idx, delta) {
  const target = idx + delta;
  if (target < 0 || target >= dashboardDraft.value.length) return;
  const copy = [...dashboardDraft.value];
  const [moved] = copy.splice(idx, 1);
  copy.splice(target, 0, moved);
  dashboardDraft.value = copy;
}

function resetDashboardDraft() {
  dashboardDraft.value = defaultDashboardSections();
}

function saveDashboardSettings() {
  const key = dashboardSettingsTargetAccount.value || activeDashboardAccountKey.value || 'fox.co';
  dashboardConfigsByAccount.value = {
    ...dashboardConfigsByAccount.value,
    [key]: JSON.parse(JSON.stringify(dashboardDraft.value)),
  };
  localStorage.setItem('ts-dashboard-settings-by-account', JSON.stringify(dashboardConfigsByAccount.value));
  showDashboardSettings.value = false;
  showToast(t('toast.dashSaved', { label: dashboardSettingsTargetLabel.value }));
}

const activeDashboardSections = computed(() =>
  dashboardConfig.value.filter(s => s.fields.some(f => f.enabled))
);

function isDashFieldEnabled(secId, fieldKey) {
  const sec = dashboardConfig.value.find(s => s.id === secId);
  if (!sec) return false;
  const f = sec.fields.find(x => x.key === fieldKey);
  return !!f?.enabled;
}

function formatBatteryVoltageDisplay(raw) {
  if (!raw) return '-';
  if (raw.externalVoltage != null && raw.externalVoltage !== '') return `${raw.externalVoltage} V`;
  if (raw.batteryPowerVal != null && raw.batteryPowerVal !== '') return `${raw.batteryPowerVal} V`;
  if (raw.voltage != null && raw.voltage !== '') return `${raw.voltage} V`;
  return '-';
}

function hasVehicleStatusData(raw) {
  if (!raw) return false;
  return Boolean(raw.coolantTemp || raw.rpm || raw.obdData || raw.engineHours);
}

function hasExtendedSensorData(raw) {
  if (!raw) return false;
  return Boolean(raw.temp != null || raw.humidity != null || raw.doorStatus != null || raw.airConditioner != null);
}

const selectedDeviceInventory = computed(() => {
  const imei = selectedFleetVehicle.value?.imei;
  return imei ? getInventoryForImei(imei) : {};
});

const selectedDeviceNotes = computed(() => {
  const imei = selectedFleetVehicle.value?.imei;
  return imei ? (deviceLocalNotes.value[imei] || {}) : {};
});

// Account Ordering & Labels
const tsAccountDisplayOrder = [
  'HK-Bus100',
  'Captainx',
  'Fox40',
  'Sales.egy',
  'softwfox',
  'M3000',
  'egypt2026',
  'Egy200',
  'cam.fox',
  'private200',
];

const orderedFilteredAccounts = computed(() => {
  vehicleListVersion.value;
  const q = normalizeTreeSearchText(accountSearch.value.trim());
  return accountOptions
    .filter(acc => {
      if (!q) return true;
      const disp = normalizeTreeSearchText(getAccountDisplayName(acc.target, acc.name));
      if (disp.includes(q) || normalizeTreeSearchText(acc.name).includes(q) || normalizeTreeSearchText(acc.target).includes(q)) {
        return true;
      }
      return getVehiclesForAccountTree(acc.target).some(v =>
        normalizeTreeSearchText(v.name).includes(q) ||
        normalizeTreeSearchText(v.plateNumber).includes(q) ||
        normalizeTreeSearchText(v.imei).includes(q)
      );
    })
    .sort((a, b) => {
      const ia = tsAccountDisplayOrder.indexOf(a.target);
      const ib = tsAccountDisplayOrder.indexOf(b.target);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
});

const foxRootStatsLabel = computed(() => {
  vehicleListVersion.value;
  const totalLoaded = realVehicleMarkers.length + otherAccountMarkers.length;
  if (!IS_DEMO_MODE) {
    return `${totalLoaded}/${totalLoaded}`;
  }
  return t('accounts.stockTotal', { stock: 71, total: totalLoaded > 0 ? Math.max(351, totalLoaded) : 351 });
});

const currentDevicePanelTitle = computed(() => {
  vehicleListVersion.value;
  if (selectedAccount.value === 'all') {
    return `${getAccountDisplayName('fox.co', 'fox.co')}(${foxRootStatsLabel.value})`;
  }
  const acc = accountOptions.find(item => item.target === selectedAccount.value);
  const name = getAccountDisplayName(selectedAccount.value, acc ? acc.name : selectedAccountName.value);
  const cnt = sidebarVehicles.value.length;
  return `${name}(${cnt}/${cnt})`;
});

function formatAccountCountPair(target) {
  const c = getAccountVehicleCount(target);
  return `${c}/${c}`;
}

function selectFoxRootAccount() {
  if (!accountParentExpanded.value) accountParentExpanded.value = true;
  selectAccount('all');
}

function toggleGlobalSearchPopover() {
  showGlobalSearchPopover.value = !showGlobalSearchPopover.value;
  showBellPopover.value = false;
  showUserMenuPopover.value = false;
  if (showGlobalSearchPopover.value) {
    ensureInventoryLoaded();
    nextTick(() => globalSearchInputRef.value?.focus());
  }
}

function toggleBellPopover() {
  showBellPopover.value = !showBellPopover.value;
  showGlobalSearchPopover.value = false;
  showUserMenuPopover.value = false;
}

function toggleUserMenuPopover() {
  showUserMenuPopover.value = !showUserMenuPopover.value;
  showGlobalSearchPopover.value = false;
  showBellPopover.value = false;
}

function openAlertsRailFromBell() {
  showBellPopover.value = false;
  switchTopNav('Monitor');
  handleLeftRailClick('Alerts');
}

function toggleAccountPanel() {
  isAccountPanelCollapsed.value = !isAccountPanelCollapsed.value;
  nextTick(() => setTimeout(() => mapInstance?.invalidateSize(), 150));
}

function toggleDevicePanel() {
  isDevicePanelCollapsed.value = !isDevicePanelCollapsed.value;
  nextTick(() => setTimeout(() => mapInstance?.invalidateSize(), 150));
}

// Vehicle Iconfont & Status Helpers
const tsCategoryToIconfont = {
  automobile: 'icon-device-car',
  bus: 'icon-device-bus',
  truck: 'icon-device-truck',
  trailerTruck: 'icon-device-truck',
  schoolBus: 'icon-device-schoolbuss',
  pickup: 'icon-device-pickups',
  tricycle: 'icon-device-tricycles',
  taxi: 'icon-device-taxi',
  policeCar: 'icon-device-policecars',
};

function getDeviceCategory(vehicle) {
  const imei = String(vehicle?.imei || '');
  const vData = vehicle?.marker?.options?.vehicleData;
  if (vData?.vehicleType) return vData.vehicleType;
  return Object.prototype.hasOwnProperty.call(tracksolidDeviceIcons, imei)
    ? tracksolidDeviceIcons[imei]
    : (vData?.icon || vData?.vehicleIcon || 'automobile');
}

function getDeviceIconClass(vehicle) {
  return tsCategoryToIconfont[getDeviceCategory(vehicle)] || 'icon-device-car';
}

function resolveGpsApiUrl(path) {
  return path;
}

function getResolvedVehicleCategory(vehicle) {
  const imei = String(vehicle?.imei || '').trim();
  if (imei && savedFleetTypes[imei]) {
    return normalizeEgyptianVehicleCategory(savedFleetTypes[imei]);
  }
  if (imei === JUMBO_SPECIAL_IMEI || imei === JUMBO_ACTIVE_IMEI) return 'truck';
  if (imei === TRAILER_ACTIVE_IMEI) return 'trailerTruck';
  const explicit =
    vehicle?.vehicleType ||
    vehicle?.marker?.options?.vehicleData?.vehicleType ||
    '';
  if (explicit) {
    return normalizeEgyptianVehicleCategory(explicit);
  }
  const hint = `${vehicle?.name || ''} ${vehicle?.originalName || ''} ${vehicle?.accountName || ''} ${vehicle?.accountTarget || ''}`.toLowerCase();
  if (hint.includes('تريلا') || hint.includes('trailer') || hint.includes('semi')) {
    return 'trailerTruck';
  }
  if (hint.includes('جامبو') || hint.includes('jumbo')) {
    return 'truck';
  }
  return normalizeEgyptianVehicleCategory(getDeviceCategory(vehicle));
}

function getVehicleStatusIconKey(vehicle) {
  const cls = getVehicleStateClass(vehicle);
  if (cls === 'online') return 'moving';
  if (cls === 'idling') return 'idle';
  if (cls === 'parking') return 'stopped';
  return 'offline';
}

function getSidebarEgyptianIconSvg(vehicle) {
  const category = getResolvedVehicleCategory(vehicle);
  const statusKey = getVehicleStatusIconKey(vehicle);
  return buildEgyptianVehicleSvg({ category, statusKey, heading: 0 }).svg;
}

function getSidebar3dVehicleSvg(vehicle) {
  const category = getResolvedVehicleCategory(vehicle);
  const hint = vehicle?.key || vehicle?.imei || category;
  return buildEgyptian3dSidebarSvg(category, hint);
}

function handleLocateFromReports(vehicle) {
  activeLeftRail.value = 'Objects';
  isDevicePanelCollapsed.value = false;
  nextTick(() => {
    setTimeout(() => mapInstance?.invalidateSize(), 120);
    if (vehicle) {
      jumpToVehicleFromAnywhere(vehicle);
    }
  });
}

const reportsCenterVehicles = computed(() => {
  vehicleListVersion.value;
  const rawSource = (allLoadedVehiclesList.value && allLoadedVehiclesList.value.length > 0)
    ? allLoadedVehiclesList.value
    : [];

  // Deduplicate by IMEI (keeping the freshest GPS timestamp / active status)
  const dedupedByKey = new Map();
  for (const v of rawSource) {
    const imei = String(v?.imei || '').trim();
    const dedupKey = imei || String(v?.key || '');
    if (!dedupKey) continue;
    const existing = dedupedByKey.get(dedupKey);
    if (!existing) {
      dedupedByKey.set(dedupKey, v);
      continue;
    }
    const existingTs = parseTrackTimestampMs(getVehicleGpsTime(existing));
    const candidateTs = parseTrackTimestampMs(getVehicleGpsTime(v));
    const candidateFresher =
      (Number.isFinite(candidateTs) && (!Number.isFinite(existingTs) || candidateTs > existingTs)) ||
      (candidateTs === existingTs && isVehicleOnlineGroup(v) && !isVehicleOnlineGroup(existing));
    if (candidateFresher) {
      dedupedByKey.set(dedupKey, v);
    }
  }

  return Array.from(dedupedByKey.values()).map((v) => {
    const inv = getInventoryForImei(v.imei);
    const raw = getVehicleRaw(v);
    const plate = raw.plateNumber || raw.licensePlate || inv.plateNumber || '';
    const hasSpeed = raw.speed !== undefined && raw.speed !== null && raw.speed !== '' && Number.isFinite(Number(raw.speed));
    return {
      key: v.key,
      imei: String(v.imei || ''),
      name: v.name || String(v.imei || ''),
      plate: String(plate || '').trim(),
      accountName: getAccountDisplayName(v.marker?.options?.vehicleAccount || 'HK-Bus100', v.accountName),
      stateClass: getVehicleStateClass(v),
      stateLabel: getDrawerStateTitle(v),
      speed: hasSpeed ? formatSpeedValue(Number(raw.speed)) : null,
      fuelDisplay: '—',
      gpsTime: getVehicleGpsTime(v),
      model: inv.mcType || raw.mcType || '',
      activationTime: inv.activationTime || '',
      expiration: inv.expiration || '',
      iconSvg: getSidebarEgyptianIconSvg(v),
      rawVehicle: v,
    };
  });
});

function getSidebarMapIconUrl(vehicle) {
  const imei = String(vehicle?.imei || '');
  const category = Object.prototype.hasOwnProperty.call(tracksolidDeviceIcons, imei)
    ? tracksolidDeviceIcons[imei]
    : null;
  if (!category) return '';
  return `${import.meta.env.BASE_URL}tracksolid-icons/${category}6.png`;
}

function getVehicleRaw(vehicle) {
  return vehicle?.marker?.options?.vehicleData || {};
}

function isVehicleExpired(vehicle) {
  const imei = String(vehicle?.imei || '');
  const inv = imei ? allDevicesInventoryMap.value[imei] : null;
  const exp = inv?.expiration;
  if (!exp || exp === '-') return false;
  const parsed = Date.parse(String(exp).trim().replace(' ', 'T'));
  return !Number.isNaN(parsed) && parsed < Date.now();
}

function getVehicleStateClass(vehicle) {
  const d = getVehicleRaw(vehicle);
  if (String(d.activationFlag) === '0' || isVehicleExpired(vehicle)) return 'notactive';
  const st = String(d.status ?? '').trim().toLowerCase();
  if (st === '0' || st === 'offline') return 'offline';
  const spd = Number(d.speed);
  if (Number.isFinite(spd) && spd > 0) return 'online';
  if (String(d.accStatus) === '1') return 'idling';
  return 'parking';
}

function isVehicleOnlineGroup(vehicle) {
  const cls = getVehicleStateClass(vehicle);
  return cls === 'online' || cls === 'parking' || cls === 'idling';
}

const onlineVehiclesCount = computed(() => {
  vehicleListVersion.value;
  return sidebarVehicles.value.filter(v => isVehicleOnlineGroup(v)).length;
});

const offlineVehiclesCount = computed(() => {
  vehicleListVersion.value;
  return sidebarVehicles.value.filter(v => getVehicleStateClass(v) === 'offline').length;
});

const favoriteVehiclesCount = computed(() =>
  sidebarVehicles.value.filter(v => isFleetFavorite(v)).length
);

const displayedVehicles = computed(() => {
  let list = filteredVehicles.value.map(v => ({
    ...v,
    accountName: getAccountDisplayName(v.marker?.options?.vehicleAccount || 'HK-Bus100', v.accountName),
  }));

  if (statusTab.value === 'online') list = list.filter(v => isVehicleOnlineGroup(v));
  else if (statusTab.value === 'favorites') list = list.filter(v => isFleetFavorite(v));
  else if (statusTab.value === 'offline') list = list.filter(v => !isVehicleOnlineGroup(v));

  if (advFilterState.value !== 'all') {
    list = list.filter(v => getVehicleStateClass(v) === advFilterState.value);
  }
  if (advFilterIcon.value !== 'all') {
    list = list.filter(v => getDeviceCategory(v) === advFilterIcon.value);
  }
  if (advFilterVisibility.value === 'visible') {
    list = list.filter(v => !isFleetVehicleHidden(v));
  } else if (advFilterVisibility.value === 'hidden') {
    list = list.filter(v => isFleetVehicleHidden(v));
  }

  const sorted = [...list];
  if (sortMode.value === 'name-asc') sorted.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  else if (sortMode.value === 'name-desc') sorted.sort((a, b) => b.name.localeCompare(a.name, 'ar'));
  else if (sortMode.value === 'speed-desc') sorted.sort((a, b) => getVehicleSpeedNum(b) - getVehicleSpeedNum(a));
  else if (sortMode.value === 'time-desc') sorted.sort((a, b) => getVehicleGpsTime(b).localeCompare(getVehicleGpsTime(a)));

  return sorted;
});

const groupedDisplayedVehicles = computed(() => {
  const customMap = new Map(customGroups.value.map(g => [g.id, { id: g.id, name: g.name, isDefault: false, vehicles: [] }]));
  const defGroup = { id: 'default', name: t('devices.defaultGroup'), isDefault: true, vehicles: [] };

  displayedVehicles.value.forEach(v => {
    const gid = deviceGroupAssignments.value[v.imei];
    if (gid && customMap.has(gid)) customMap.get(gid).vehicles.push(v);
    else defGroup.vehicles.push(v);
  });

  return [defGroup, ...customMap.values()];
});

const areAllFilteredHidden = computed(() =>
  displayedVehicles.value.length > 0 && displayedVehicles.value.every(v => isFleetVehicleHidden(v))
);

function toggleAllDisplayedVisibility() {
  const hideAll = !areAllFilteredHidden.value;
  const ids = displayedVehicles.value.map(v => fleetVehicleId(v));
  if (hideAll) {
    fleetHiddenVehicles.value = [...new Set([...fleetHiddenVehicles.value, ...ids])];
  } else {
    const rm = new Set(ids);
    fleetHiddenVehicles.value = fleetHiddenVehicles.value.filter(id => !rm.has(id));
  }
  localStorage.setItem('gps-fleet-hidden', JSON.stringify(fleetHiddenVehicles.value));
  applyAccountFilter();
}

function getVehicleGpsTime(vehicle) {
  const d = getVehicleRaw(vehicle);
  const raw = d.gpsTime || '';
  if (!raw || raw === 'غير متاح') return '-';
  if (vehicle?.marker?.options?.vehicleAccount && vehicle.marker.options.vehicleAccount !== 'HK-Bus100') {
    return addTwoHoursToGpsTime(String(raw));
  }
  return String(raw);
}

function getVehicleSpeedNum(vehicle) {
  const d = getVehicleRaw(vehicle);
  const spd = Number(d.speed);
  if (Number.isFinite(spd)) return Math.round(spd);
  const m = String(d.speedText || '').match(/([0-9]+(?:\.[0-9]+)?)/);
  return m ? Math.round(Number(m[1])) : 0;
}

function getVehicleStatLabel(vehicle) {
  const cls = getVehicleStateClass(vehicle);
  if (cls === 'notactive') return isVehicleExpired(vehicle) ? t('state.expired') : t('state.inactive');
  const spd = getVehicleSpeedNum(vehicle);
  if (cls === 'online' && spd > 0) {
    const unit = sceneSettings.value.distanceUnit === 'mi' ? 'mph' : 'km/h';
    return `${formatSpeedValue(spd)}${unit}`;
  }
  const ts = getVehicleGpsTime(vehicle);
  if (ts && ts !== '-') {
    const parsed = Date.parse(ts.replace(' ', 'T'));
    if (!Number.isNaN(parsed)) {
      const diffMin = Math.max(1, Math.floor((Date.now() - parsed) / 60000));
      if (diffMin < 60) return `${diffMin}${t('unit.min')}`;
      if (diffMin < 1440) return `${Math.floor(diffMin / 60)}${t('unit.hrPlus')}`;
      return `${Math.floor(diffMin / 1440)}${t('unit.dPlus')}`;
    }
  }
  return `0${sceneSettings.value.distanceUnit === 'mi' ? 'mph' : 'km/h'}`;
}

const selectedVehicleRawData = computed(() => {
  vehicleListVersion.value;
  return selectedFleetVehicle.value?.marker?.options?.vehicleData || {};
});

function getDrawerStateTitle(vehicle) {
  const cls = getVehicleStateClass(vehicle);
  if (cls === 'online') return t('state.moving');
  if (cls === 'idling') return t('state.idling');
  if (cls === 'offline') return t('state.offline');
  if (cls === 'notactive') return isVehicleExpired(vehicle) ? t('state.expired') : t('state.inactive');
  return t('state.parked');
}

function getDrawerAccText(vehicle) {
  const d = getVehicleRaw(vehicle);
  return String(d.accStatus) === '1' ? t('state.accOn') : t('state.accOff');
}

function getDrawerAddress(vehicle) {
  vehicleListVersion.value;
  const m = vehicle?.marker;
  if (m && !hasValidGpsFix(m)) return t('addr.noValidGps');
  const d = getVehicleRaw(vehicle);
  return m?.options?.vehicleAddress || d.locDesc || d.address || t('addr.loading');
}

function toDms(deg, isLat) {
  const num = Number(deg);
  if (!Number.isFinite(num)) return '-';
  const dir = isLat ? (num >= 0 ? 'N' : 'S') : (num >= 0 ? 'E' : 'W');
  const abs = Math.abs(num);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = ((mFloat - m) * 60).toFixed(2);
  return `${d}°${String(m).padStart(2, '0')}'${String(s).padStart(5, '0')}"${dir}`;
}

function getFormattedCoordinates(vehicle) {
  const ll = vehicle?.marker?.getLatLng?.();
  if (!ll) return '-';
  if (isZeroCoords(ll.lat, ll.lng)) return t('addr.noValidFix');
  if (coordDmsMode.value) {
    return `${toDms(ll.lat, true)},${toDms(ll.lng, false)}`;
  }
  return `${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)}`;
}

function getSignalLabel(sig) {
  const n = Number(sig);
  if (!Number.isFinite(n)) return t('signal.normal');
  if (n >= 4) return t('signal.strong');
  if (n === 3) return t('signal.good');
  if (n === 2) return t('signal.weak');
  return t('signal.poor');
}

function getSignalClass(sig) {
  const n = Number(sig);
  if (!Number.isFinite(n)) return 'bars-3';
  if (n >= 4) return 'bars-4';
  if (n === 3) return 'bars-3';
  if (n === 2) return 'bars-2';
  return 'bars-1';
}

function getDrawerLastOnline(vehicle) {
  const d = getVehicleRaw(vehicle);
  if (d.hbTime) return addTwoHoursToGpsTime(String(d.hbTime));
  return getVehicleGpsTime(vehicle);
}

// All Loaded Vehicles Across Every Account (for Global Search, Alerts, Fleet, Reports)
const allLoadedVehiclesList = computed(() => {
  vehicleListVersion.value;
  return [...realVehicleMarkers, ...otherAccountMarkers].map(marker => {
    const data = marker.options.vehicleData || {};
    const imei = String(marker.options.vehicleImei || '');
    const account = marker.options.vehicleAccount || 'HK-Bus100';
    const accountInfo = accountOptions.find(item => item.target === account);
    const originalName = data.deviceName || data.driverName || imei || 'Vehicle';
    return {
      key: marker.options.vehicleKey || imei,
      imei,
      marker,
      accountTarget: account,
      name: savedFleetNames[imei] || originalName,
      originalName,
      accountName: getAccountDisplayName(account, accountInfo ? accountInfo.name : 'Bus100'),
    };
  });
});

const globalSearchResults = computed(() => {
  const q = globalSearchQuery.value.trim().toLowerCase();
  const pool = allLoadedVehiclesList.value;
  if (!q) return pool.slice(0, 12);
  return pool.filter(v => {
    const inv = getInventoryForImei(v.imei);
    return (
      v.name.toLowerCase().includes(q) ||
      v.imei.toLowerCase().includes(q) ||
      v.accountName.toLowerCase().includes(q) ||
      String(inv.mcType || '').toLowerCase().includes(q) ||
      String(inv.sim || '').toLowerCase().includes(q)
    );
  }).slice(0, 25);
});

function jumpToVehicleFromAnywhere(v) {
  showGlobalSearchPopover.value = false;
  activeTopNav.value = 'Monitor';
  activeLeftRail.value = 'Objects';
  if (selectedAccount.value !== 'all' && selectedAccount.value !== v.accountTarget) {
    selectedAccount.value = 'all';
    selectedAccountName.value = 'كل الحسابات';
    applyAccountFilter();
  }
  nextTick(() => {
    mapInstance?.invalidateSize();
    selectFleetVehicle(v);
  });
}

function jumpToImeiOnMap(imei) {
  const match = allLoadedVehiclesList.value.find(v => v.imei === String(imei));
  if (match) {
    jumpToVehicleFromAnywhere(match);
  } else {
    showToast(t('toast.noLiveCoords', { imei }));
  }
}

// Alerts / Exceptions Computed from Real Telemetry
const alertFilterType = ref('all');
const derivedAlertItems = computed(() => {
  const items = [];
  allLoadedVehiclesList.value.forEach(v => {
    const raw = getVehicleRaw(v);
    const inv = getInventoryForImei(v.imei);
    const st = getVehicleStateClass(v);
    const time = getVehicleGpsTime(v);
    if (st === 'offline') {
      items.push({ id: 'off-' + v.key, type: 'offline', tag: t('alerts.tagOffline'), badgeClass: 'offline', reason: t('alerts.reasonOffline', { stat: getVehicleStatLabel(v) }), time, vehicle: v });
    }
    if (raw.gpsSignal !== undefined && raw.gpsSignal !== null && Number(raw.gpsSignal) <= 1) {
      items.push({ id: 'sig-' + v.key, type: 'signal', tag: t('alerts.tagLowSignal'), badgeClass: 'idling', reason: t('alerts.reasonSignal'), time, vehicle: v });
    }
    if (inv.expiration) {
      const expMs = Date.parse(inv.expiration.replace(' ', 'T'));
      if (!Number.isNaN(expMs) && expMs < Date.now() + 30 * 86400 * 1000) {
        const expired = expMs < Date.now();
        items.push({ id: 'exp-' + v.key, type: 'expired', tag: expired ? t('alerts.tagExpired') : t('alerts.tagExpiringSoon'), badgeClass: 'parking', reason: t('alerts.reasonExpiration', { date: inv.expiration.slice(0, 10) }), time, vehicle: v });
      }
    }
  });
  return items;
});

const filteredAlertItems = computed(() =>
  alertFilterType.value === 'all'
    ? derivedAlertItems.value
    : derivedAlertItems.value.filter(a => a.type === alertFilterType.value)
);

// Session Track Recording & Polyline Drawing
const trackTargetKey = ref('');
const trackTargetVehicle = computed(() =>
  allLoadedVehiclesList.value.find(v => v.key === trackTargetKey.value) || null
);

function recordSessionTrackPoint(keyOrImei, lat, lng, gpsTime) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
  const k = String(keyOrImei);
  const arr = sessionTrackHistory.get(k) || [];
  const last = arr[arr.length - 1];
  if (!last || last.lat.toFixed(5) !== lat.toFixed(5) || last.lng.toFixed(5) !== lng.toFixed(5)) {
    arr.push({ lat, lng, time: gpsTime || new Date().toISOString() });
    if (arr.length > 200) arr.shift();
    sessionTrackHistory.set(k, arr);
  }
}

const currentSessionTrackPoints = computed(() => {
  vehicleListVersion.value;
  const v = trackTargetVehicle.value;
  if (!v) return [];
  return sessionTrackHistory.get(v.key) || sessionTrackHistory.get(v.imei) || [];
});

// =====================================================================
// FULL HISTORICAL TRACK PLAYBACK (Real TrackSolid jimi.device.track.list)
// =====================================================================
const playbackActive = ref(false);
const playbackLoading = ref(false);
const playbackHasQueried = ref(false);
const playbackError = ref('');
const playbackPreset = ref('yesterday');
const playbackStartLocal = ref('');
const playbackEndLocal = ref('');
const playbackPosTypeFilter = ref('all');
const playbackStopMinMinutes = ref(5);
const playbackRawPoints = ref([]);
const playbackCurrentIndex = ref(0);
const playbackPlaying = ref(false);
const playbackSpeedMultiplier = ref(4);
const playbackShowRoute = ref(true);
const showPlaybackDetailsTable = ref(false);
const playbackDetailsLimit = ref(50);
const playbackPointAddresses = ref({});
const playbackVehicleName = ref('');
const playbackVehicleImei = ref('');

let playbackLayerGroup = null;
let playbackRouteLayer = null;
let playbackOverspeedLayer = null;
let playbackVehicleMarker = null;
let playbackTimer = null;
let playbackStartPin = null;
let playbackEndPin = null;
let playbackStopPins = [];

function refreshPlaybackPinPopups() {
  const pts = playbackFilteredPoints.value;
  if (!playbackActive.value || !pts.length) return;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (playbackStartPin && first) {
    playbackStartPin.setPopupContent(`<strong>${t('pb.pinStart')}</strong><br/>${first.egyptTime}<br/><span dir="ltr">${first.lat.toFixed(6)}, ${first.lng.toFixed(6)}</span>`);
  }
  if (playbackEndPin && last) {
    playbackEndPin.setPopupContent(`<strong>${t('pb.pinEnd')}</strong><br/>${last.egyptTime}<br/><span dir="ltr">${last.lat.toFixed(6)}, ${last.lng.toFixed(6)}</span>`);
  }
  playbackStopPins.forEach(({ pin, stop, idx }) => {
    if (pin && stop) {
      pin.setPopupContent(`<strong>${t('pb.pinStop', { num: idx + 1, min: stop.durationMin })}</strong><br/><span dir="ltr">${stop.startTimeEgypt} → ${stop.endTimeEgypt}</span>`);
    }
  });
}

function formatLocalInputDate(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getEgyptNowDate() {
  // Current wall clock in Egypt UTC+2 represented as local Date components
  const utcMs = Date.now();
  const eg = new Date(utcMs + 2 * 3600 * 1000);
  return {
    y: eg.getUTCFullYear(),
    m: eg.getUTCMonth(),
    d: eg.getUTCDate(),
  };
}

function applyPlaybackPreset() {
  const { y, m, d } = getEgyptNowDate();
  const pad = n => String(n).padStart(2, '0');
  const mk = (yr, mo, dy, time) => {
    const dt = new Date(Date.UTC(yr, mo, dy));
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}T${time}`;
  };
  if (playbackPreset.value === 'today') {
    playbackStartLocal.value = mk(y, m, d, '00:00:00');
    playbackEndLocal.value = mk(y, m, d, '23:59:59');
  } else if (playbackPreset.value === 'yesterday') {
    playbackStartLocal.value = mk(y, m, d - 1, '00:00:00');
    playbackEndLocal.value = mk(y, m, d - 1, '23:59:59');
  } else if (playbackPreset.value === 'last3') {
    playbackStartLocal.value = mk(y, m, d - 2, '00:00:00');
    playbackEndLocal.value = mk(y, m, d, '23:59:59');
  } else if (playbackPreset.value === 'week') {
    playbackStartLocal.value = mk(y, m, d - 6, '00:00:00');
    playbackEndLocal.value = mk(y, m, d, '23:59:59');
  }
}
applyPlaybackPreset();

function egyptLocalInputToUtcString(val) {
  // Input: YYYY-MM-DDTHH:mm(:ss) in Egypt UTC+2 -> Output: YYYY-MM-DD HH:mm:ss in UTC
  if (!val) return '';
  const clean = String(val).trim().replace('T', ' ');
  const full = clean.length === 16 ? clean + ':00' : clean.slice(0, 19);
  const m = full.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return '';
  const egyptMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
  const utc = new Date(egyptMs - 2 * 3600 * 1000);
  const pad = n => String(n).padStart(2, '0');
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())} ${pad(utc.getUTCHours())}:${pad(utc.getUTCMinutes())}:${pad(utc.getUTCSeconds())}`;
}

function utcGpsTimeToEgyptString(utcStr) {
  if (!utcStr) return '-';
  const m = String(utcStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return String(utcStr);
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])) + 2 * 3600 * 1000;
  const eg = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${eg.getUTCFullYear()}-${pad(eg.getUTCMonth() + 1)}-${pad(eg.getUTCDate())} ${pad(eg.getUTCHours())}:${pad(eg.getUTCMinutes())}:${pad(eg.getUTCSeconds())}`;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatPosTypeLabel(posType) {
  const s = String(posType ?? '');
  if (s === '1') return 'GPS';
  if (s === '2') return 'LBS';
  if (s === '3') return 'WiFi';
  return s || '-';
}

function formatPlaybackKm(km) {
  if (!Number.isFinite(km)) return '-';
  return sceneSettings.value.distanceUnit === 'mi'
    ? `${(km * 0.621371).toFixed(2)} mi`
    : `${km.toFixed(2)} km`;
}

const playbackFilteredPoints = computed(() => {
  const f = playbackPosTypeFilter.value;
  return playbackRawPoints.value.filter(pt => f === 'all' || String(pt.posType) === f);
});

const currentPlaybackPoint = computed(() =>
  playbackFilteredPoints.value[playbackCurrentIndex.value] || null
);

const playbackFirstTimeEgypt = computed(() =>
  playbackFilteredPoints.value[0]?.egyptTime || '-'
);

const playbackLastTimeEgypt = computed(() =>
  playbackFilteredPoints.value[playbackFilteredPoints.value.length - 1]?.egyptTime || '-'
);

const playbackTotalDistanceKm = computed(() => {
  const pts = playbackFilteredPoints.value;
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const dtHours = prev.utcMs > 0 && cur.utcMs > prev.utcMs ? (cur.utcMs - prev.utcMs) / 3600000 : 0;
    const d = haversineKm(prev.lat, prev.lng, cur.lat, cur.lng);
    if (dtHours > 0 && d > 0.5 && d / dtHours > 240) continue;
    if (Number(cur.gpsSpeed) >= 2 || Number(prev.gpsSpeed) >= 2) {
      total += d;
    }
  }
  return total;
});

const playbackTotalDistanceDisplay = computed(() => formatPlaybackKm(playbackTotalDistanceKm.value));

const playbackAvgSpeedDisplay = computed(() => {
  const moving = playbackFilteredPoints.value.filter(p => p.gpsSpeed > 0);
  const avg = moving.length > 0
    ? moving.reduce((s, p) => s + p.gpsSpeed, 0) / moving.length
    : 0;
  const val = sceneSettings.value.distanceUnit === 'mi' ? (avg * 0.621371).toFixed(1) : avg.toFixed(1);
  return `${val} ${sceneSettings.value.distanceUnit === 'mi' ? 'mph' : 'km/h'}`;
});

const playbackStops = computed(() => {
  const pts = playbackFilteredPoints.value;
  const minMs = (Number(playbackStopMinMinutes.value) || 5) * 60 * 1000;
  const stops = [];
  let runStart = -1;
  for (let i = 0; i < pts.length; i++) {
    const isStopped = pts[i].gpsSpeed === 0;
    if (isStopped && runStart === -1) {
      runStart = i;
    } else if (!isStopped && runStart !== -1) {
      const durMs = pts[i - 1].utcMs - pts[runStart].utcMs;
      if (durMs >= minMs) {
        stops.push({
          startIdx: runStart,
          endIdx: i - 1,
          lat: pts[runStart].lat,
          lng: pts[runStart].lng,
          startTimeEgypt: pts[runStart].egyptTime,
          endTimeEgypt: pts[i - 1].egyptTime,
          durationMin: Math.round(durMs / 60000),
        });
      }
      runStart = -1;
    }
  }
  if (runStart !== -1 && pts.length > 0) {
    const durMs = pts[pts.length - 1].utcMs - pts[runStart].utcMs;
    if (durMs >= minMs) {
      stops.push({
        startIdx: runStart,
        endIdx: pts.length - 1,
        lat: pts[runStart].lat,
        lng: pts[runStart].lng,
        startTimeEgypt: pts[runStart].egyptTime,
        endTimeEgypt: pts[pts.length - 1].egyptTime,
        durationMin: Math.round(durMs / 60000),
      });
    }
  }
  return stops;
});

const playbackTrips = computed(() => {
  const pts = playbackFilteredPoints.value;
  if (pts.length < 2) return [];
  const gapMs = (Number(playbackStopMinMinutes.value) || 5) * 60 * 1000;
  const trips = [];
  let segStart = -1;
  let lastMoveIdx = -1;

  const flushTrip = (sIdx, eIdx) => {
    if (sIdx < 0 || eIdx <= sIdx) return;
    let dist = 0;
    let spdSum = 0;
    let spdCnt = 0;
    for (let k = sIdx + 1; k <= eIdx; k++) {
      dist += haversineKm(pts[k - 1].lat, pts[k - 1].lng, pts[k].lat, pts[k].lng);
      if (pts[k].gpsSpeed > 0) {
        spdSum += pts[k].gpsSpeed;
        spdCnt++;
      }
    }
    if (dist < 0.05 && spdCnt === 0) return;
    trips.push({
      startIdx: sIdx,
      endIdx: eIdx,
      startTimeEgypt: pts[sIdx].egyptTime,
      endTimeEgypt: pts[eIdx].egyptTime,
      distanceKm: dist,
      avgSpeedKmh: spdCnt > 0 ? spdSum / spdCnt : 0,
    });
  };

  for (let i = 0; i < pts.length; i++) {
    if (pts[i].gpsSpeed > 0) {
      if (segStart === -1) segStart = Math.max(0, i - 1);
      lastMoveIdx = i;
    } else if (segStart !== -1 && lastMoveIdx !== -1) {
      if (pts[i].utcMs - pts[lastMoveIdx].utcMs >= gapMs) {
        flushTrip(segStart, lastMoveIdx);
        segStart = -1;
        lastMoveIdx = -1;
      }
    }
  }
  if (segStart !== -1 && lastMoveIdx !== -1) {
    flushTrip(segStart, lastMoveIdx);
  }
  return trips;
});

function stopPlaybackTimer() {
  if (playbackTimer) {
    clearInterval(playbackTimer);
    playbackTimer = null;
  }
  playbackPlaying.value = false;
}

function clearPlaybackMapLayers() {
  stopPlaybackTimer();
  if (playbackLayerGroup && mapInstance) {
    if (mapInstance.hasLayer(playbackLayerGroup)) {
      mapInstance.removeLayer(playbackLayerGroup);
    }
    playbackLayerGroup.clearLayers();
  }
  playbackRouteLayer = null;
  playbackOverspeedLayer = null;
  playbackVehicleMarker = null;
  playbackStartPin = null;
  playbackEndPin = null;
  playbackStopPins = [];
}

function hideLiveMarkersForPlayback() {
  if (!mapInstance) return;
  clearDailyGpsRouteLayer();
  [...realVehicleMarkers, ...otherAccountMarkers].forEach(m => {
    if (m.isPopupOpen?.()) m.closePopup();
  });
  if (vehicleClusterGroup && mapInstance.hasLayer(vehicleClusterGroup)) {
    mapInstance.removeLayer(vehicleClusterGroup);
  }
}

function rebuildPlaybackLayers(zoomToRoute = true) {
  clearPlaybackMapLayers();
  const pts = playbackFilteredPoints.value;
  if (!mapInstance || pts.length === 0) return;

  playbackActive.value = true;
  hideLiveMarkersForPlayback();
  selectedFleetVehicle.value = null;
  showDashboardSettings.value = false;

  if (!playbackLayerGroup) {
    playbackLayerGroup = L.layerGroup();
  }
  playbackLayerGroup.addTo(mapInstance);

  // 1. Main blue route polyline through real GPS points
  const latlngs = pts.map(p => [p.lat, p.lng]);
  playbackRouteLayer = L.polyline(latlngs, {
    color: '#3d7dff',
    weight: 4,
    opacity: 0.9,
  });
  if (playbackShowRoute.value) {
    playbackLayerGroup.addLayer(playbackRouteLayer);
  }

  // 2. Red overspeed segments (> 90 km/h)
  const overSegs = [];
  let curSeg = [];
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].gpsSpeed > 90) {
      if (curSeg.length === 0 && i > 0) curSeg.push([pts[i - 1].lat, pts[i - 1].lng]);
      curSeg.push([pts[i].lat, pts[i].lng]);
    } else if (curSeg.length >= 2) {
      overSegs.push(curSeg);
      curSeg = [];
    } else {
      curSeg = [];
    }
  }
  if (curSeg.length >= 2) overSegs.push(curSeg);
  if (overSegs.length > 0) {
    playbackOverspeedLayer = L.polyline(overSegs, { color: '#ff4061', weight: 5, opacity: 0.95 });
    if (playbackShowRoute.value) playbackLayerGroup.addLayer(playbackOverspeedLayer);
  }

  // 3. Start (S) and End (E) pins
  const first = pts[0];
  const last = pts[pts.length - 1];
  playbackStartPin = L.marker([first.lat, first.lng], {
    icon: L.divIcon({
      className: 'ts-pb-pin-wrap',
      html: '<div class="ts-pb-pin start">S</div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    }),
  }).bindPopup(`<strong>${t('pb.pinStart')}</strong><br/>${first.egyptTime}<br/><span dir="ltr">${first.lat.toFixed(6)}, ${first.lng.toFixed(6)}</span>`);
  playbackEndPin = L.marker([last.lat, last.lng], {
    icon: L.divIcon({
      className: 'ts-pb-pin-wrap',
      html: '<div class="ts-pb-pin end">E</div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    }),
  }).bindPopup(`<strong>${t('pb.pinEnd')}</strong><br/>${last.egyptTime}<br/><span dir="ltr">${last.lat.toFixed(6)}, ${last.lng.toFixed(6)}</span>`);
  playbackLayerGroup.addLayer(playbackStartPin);
  playbackLayerGroup.addLayer(playbackEndPin);

  // 4. Numbered Stop (P) markers
  playbackStopPins = [];
  playbackStops.value.forEach((st, idx) => {
    const stopPin = L.marker([st.lat, st.lng], {
      icon: L.divIcon({
        className: 'ts-pb-pin-wrap',
        html: `<div class="ts-pb-pin stop">${idx + 1}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      }),
    }).bindPopup(`<strong>${t('pb.pinStop', { num: idx + 1, min: st.durationMin })}</strong><br/><span dir="ltr">${st.startTimeEgypt} → ${st.endTimeEgypt}</span>`);
    playbackLayerGroup.addLayer(stopPin);
    playbackStopPins.push({ pin: stopPin, stop: st, idx });
  });

  // 5. Animated Playback Vehicle Marker (uses exact 3D directional icon for this IMEI!)
  playbackCurrentIndex.value = 0;
  playbackVehicleMarker = L.marker([first.lat, first.lng], {
    icon: createTruckIcon({ imei: playbackVehicleImei.value, direction: first.direction, status: '1', speed: first.gpsSpeed }),
    zIndexOffset: 1200,
  });
  playbackLayerGroup.addLayer(playbackVehicleMarker);

  if (zoomToRoute && playbackRouteLayer) {
    const bounds = playbackRouteLayer.getBounds();
    if (bounds.isValid()) {
      mapInstance.fitBounds(bounds, { padding: [55, 55], maxZoom: 16 });
    }
  }
}

function updatePlaybackMarkerAtIndex(idx, panTo = false) {
  const pts = playbackFilteredPoints.value;
  if (!pts.length || !playbackVehicleMarker) return;
  const clamped = Math.max(0, Math.min(pts.length - 1, idx));
  playbackCurrentIndex.value = clamped;
  const pt = pts[clamped];
  playbackVehicleMarker.setLatLng([pt.lat, pt.lng]);
  playbackVehicleMarker.setIcon(createTruckIcon({
    imei: playbackVehicleImei.value,
    direction: pt.direction,
    status: '1',
    speed: pt.gpsSpeed,
  }));
  if (panTo && mapInstance) {
    mapInstance.panTo([pt.lat, pt.lng], { animate: true });
  }
}

function togglePlaybackPlay() {
  const pts = playbackFilteredPoints.value;
  if (pts.length < 2) return;
  if (playbackPlaying.value) {
    stopPlaybackTimer();
    return;
  }
  if (playbackCurrentIndex.value >= pts.length - 1) {
    playbackCurrentIndex.value = 0;
  }
  playbackPlaying.value = true;
  const stepTick = () => {
    if (!playbackPlaying.value) return;
    const speed = Number(playbackSpeedMultiplier.value) || 1;
    const stride = speed >= 8 ? Math.round(speed / 4) : 1;
    const nextIdx = playbackCurrentIndex.value + stride;
    if (nextIdx >= playbackFilteredPoints.value.length - 1) {
      updatePlaybackMarkerAtIndex(playbackFilteredPoints.value.length - 1, true);
      stopPlaybackTimer();
      return;
    }
    updatePlaybackMarkerAtIndex(nextIdx, false);
    if (mapInstance && !mapInstance.getBounds().pad(-0.15).contains([playbackFilteredPoints.value[nextIdx].lat, playbackFilteredPoints.value[nextIdx].lng])) {
      mapInstance.panTo([playbackFilteredPoints.value[nextIdx].lat, playbackFilteredPoints.value[nextIdx].lng], { animate: false });
    }
  };
  const intervalMs = Math.max(40, Math.round(400 / Math.min(8, Number(playbackSpeedMultiplier.value) || 1)));
  playbackTimer = setInterval(stepTick, intervalMs);
}

watch(playbackSpeedMultiplier, () => {
  if (playbackPlaying.value) {
    stopPlaybackTimer();
    togglePlaybackPlay();
  }
});

function stepPlayback(delta) {
  stopPlaybackTimer();
  updatePlaybackMarkerAtIndex(playbackCurrentIndex.value + delta, true);
}

function replayPlayback() {
  stopPlaybackTimer();
  updatePlaybackMarkerAtIndex(0, true);
  togglePlaybackPlay();
}

function seekPlaybackIndex(idx, panTo = true) {
  stopPlaybackTimer();
  updatePlaybackMarkerAtIndex(idx, panTo);
}

function togglePlaybackRouteVisibility() {
  if (!playbackLayerGroup) return;
  if (playbackRouteLayer) {
    if (playbackShowRoute.value) playbackLayerGroup.addLayer(playbackRouteLayer);
    else playbackLayerGroup.removeLayer(playbackRouteLayer);
  }
  if (playbackOverspeedLayer) {
    if (playbackShowRoute.value) playbackLayerGroup.addLayer(playbackOverspeedLayer);
    else playbackLayerGroup.removeLayer(playbackOverspeedLayer);
  }
}

function jumpToPlaybackTrip(trip) {
  if (!trip || !mapInstance) return;
  stopPlaybackTimer();
  updatePlaybackMarkerAtIndex(trip.startIdx, false);
  const segPts = playbackFilteredPoints.value.slice(trip.startIdx, trip.endIdx + 1);
  if (segPts.length >= 2) {
    const bounds = L.latLngBounds(segPts.map(p => [p.lat, p.lng]));
    if (bounds.isValid()) mapInstance.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
  }
}

async function loadHistoricalTrack() {
  const v = trackTargetVehicle.value;
  if (!v || !v.imei) {
    playbackError.value = t('pb.errSelectVehicle');
    return;
  }
  const rawImei = String(v.imei).trim();
  if (!IS_DEMO_MODE && rawImei !== JUMBO_ACTIVE_IMEI && rawImei !== JUMBO_SPECIAL_IMEI && rawImei !== TRAILER_ACTIVE_IMEI) {
    playbackError.value = t('pb.errSelectVehicle');
    return;
  }
  const queryImei = (!IS_DEMO_MODE && rawImei === JUMBO_ACTIVE_IMEI) ? JUMBO_SPECIAL_IMEI : rawImei;
  const beginUtc = egyptLocalInputToUtcString(playbackStartLocal.value);
  const endUtc = egyptLocalInputToUtcString(playbackEndLocal.value);
  if (!beginUtc || !endUtc) {
    playbackError.value = t('pb.errValidRange');
    return;
  }

  stopPlaybackTimer();
  playbackLoading.value = true;
  playbackError.value = '';
  playbackHasQueried.value = false;
  playbackPointAddresses.value = {};
  playbackDetailsLimit.value = 50;
  playbackVehicleName.value = v.name;
  playbackVehicleImei.value = rawImei;

  try {
    // نبيل (Jumbo 1375): his route comes from his ProTrack tracker through the Fuel Monitor server, like his live
    // position and the Fuel map's route (the old TrackSolid tracker 863379051098618 is no longer his). Others: TrackSolid.
    const fromProTrack = !IS_DEMO_MODE && rawImei === JUMBO_ACTIVE_IMEI;
    const url = fromProTrack
      ? `/api/fuel/gps/device-track?imei=${encodeURIComponent(JUMBO_ACTIVE_IMEI)}&beginTime=${encodeURIComponent(beginUtc)}&endTime=${encodeURIComponent(endUtc)}`
      : `/api/tracksolid/device-track?imei=${encodeURIComponent(queryImei)}&beginTime=${encodeURIComponent(beginUtc)}&endTime=${encodeURIComponent(endUtc)}`;
    const res = await fetch(url);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json.error || `Track request failed (${res.status})`);
    }
    const rawList = Array.isArray(json.result) ? json.result : [];
    const normalized = rawList
      .map(p => {
        const lat = Number(p.lat);
        const lng = Number(p.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
        const utcMs = Date.parse(String(p.gpsTime || '').replace(' ', 'T') + 'Z');
        return {
          lat,
          lng,
          gpsTimeUtc: String(p.gpsTime || ''),
          egyptTime: utcGpsTimeToEgyptString(p.gpsTime),
          utcMs: Number.isNaN(utcMs) ? 0 : utcMs,
          direction: Number(p.direction) || 0,
          gpsSpeed: Number(p.gpsSpeed) || 0,
          posType: p.posType ?? '',
          satellite: p.satellite ?? 0,
          ignition: p.ignition || p.accStatus || '-',
        };
      })
      .filter(Boolean);

    playbackRawPoints.value = normalized;
    playbackHasQueried.value = true;
    // 3272: the ESP's route for the same period, drawn over the tracker's and compared with it
    if (espCompare) {
      if (rawImei === TRAILER_ACTIVE_IMEI) espCompare.showTrack(beginUtc, endUtc, normalized);
      else espCompare.clearTrack();
    }
    if (normalized.length > 0) {
      rebuildPlaybackLayers(true);
      showToast(t('pb.toastLoaded', { count: normalized.length }));
    } else {
      clearPlaybackMapLayers();
      playbackActive.value = false;
      applyAccountFilter();
    }
  } catch (err) {
    playbackError.value = err.message || t('pb.errLoadFailed');
  } finally {
    playbackLoading.value = false;
  }
}

async function lookupPlaybackPointAddress(idx, pt) {
  if (!pt) return;
  playbackPointAddresses.value = { ...playbackPointAddresses.value, [idx]: t('pb.loading') };
  try {
    const res = await fetch(`/api/geocode/reverse?lat=${pt.lat}&lon=${pt.lng}`);
    const json = await res.json();
    playbackPointAddresses.value = {
      ...playbackPointAddresses.value,
      [idx]: json.address || t('addr.unavailable'),
    };
  } catch {
    playbackPointAddresses.value = { ...playbackPointAddresses.value, [idx]: t('addr.lookupFailed') };
  }
}

function exportPlaybackCsv() {
  const pts = playbackFilteredPoints.value;
  if (!pts.length) return;
  const header = ['No', 'Vehicle', 'IMEI', 'Positioning Time (UTC+2)', 'GPS Time (UTC)', 'Ignition', 'Latitude', 'Longitude', 'Speed (km/h)', 'Direction', 'Pos Type'];
  const rows = pts.map((p, i) => [
    i + 1,
    `"${String(playbackVehicleName.value || '').replace(/"/g, '""')}"`,
    playbackVehicleImei.value,
    p.egyptTime,
    p.gpsTimeUtc,
    p.ignition,
    p.lat,
    p.lng,
    p.gpsSpeed,
    p.direction,
    formatPosTypeLabel(p.posType),
  ].join(','));
  downloadCsvFile(`AWA_FLEET_GUARDS_Track_${playbackVehicleImei.value}`, header, rows);
}

function resetPlaybackPanel() {
  clearPlaybackMapLayers();
  espCompare?.clearTrack();
  playbackActive.value = false;
  playbackRawPoints.value = [];
  playbackHasQueried.value = false;
  playbackError.value = '';
  showPlaybackDetailsTable.value = false;
  playbackPosTypeFilter.value = 'all';
  playbackStopMinMinutes.value = 5;
  playbackPreset.value = 'yesterday';
  applyPlaybackPreset();
  applyAccountFilter();
  if (dailyRoutePoints.value.length > 0) renderDailyGpsRouteOnMap(dailyRoutePoints.value);
}

function exitTrackPlayback(returnToObjects = true) {
  clearPlaybackMapLayers();
  espCompare?.clearTrack();
  playbackActive.value = false;
  showPlaybackDetailsTable.value = false;
  if (returnToObjects) {
    activeLeftRail.value = 'Objects';
  }
  applyAccountFilter();
  if (dailyRoutePoints.value.length > 0) renderDailyGpsRouteOnMap(dailyRoutePoints.value);
  nextTick(() => setTimeout(() => mapInstance?.invalidateSize(), 120));
}

function openTrackForVehicle(vehicle) {
  if (!vehicle) return;
  activeTopNav.value = 'Monitor';
  activeLeftRail.value = 'Tracks';
  isDevicePanelCollapsed.value = false;
  trackTargetKey.value = vehicle.key;
  playbackError.value = '';
  if (!playbackStartLocal.value || !playbackEndLocal.value) {
    applyPlaybackPreset();
  }
}

function openPlaybackForVehicle(vehicle) {
  if (!vehicle) return;
  showFleetAccountsDrawer.value = true;
  openTrackForVehicle(vehicle);
}

function clearSessionTrackLayer() {
  exitTrackPlayback(false);
}

// Multi-Track Watchlist
const multiTrackKeys = ref([]);
const multiTrackSearch = ref('');
const multiTrackVehicles = computed(() =>
  allLoadedVehiclesList.value.filter(v => multiTrackKeys.value.includes(v.key))
);
const multiTrackCandidateVehicles = computed(() => {
  const q = multiTrackSearch.value.trim().toLowerCase();
  return sidebarVehicles.value.filter(v => !q || v.name.toLowerCase().includes(q) || v.imei.toLowerCase().includes(q));
});
function fitMultiTrackVehicles() {
  if (!mapInstance || multiTrackVehicles.value.length === 0) return;
  const group = L.featureGroup(multiTrackVehicles.value.map(v => v.marker).filter(Boolean));
  mapInstance.fitBounds(group.getBounds(), { padding: [50, 50], maxZoom: 15 });
}

// Top-Nav Subpages: Device, Account, Report, Fleet, Video
const subpageAccountFilter = ref('all');
const devPageQuery = ref('');
const devPageModel = ref('all');

const mergedInventoryRows = computed(() => {
  vehicleListVersion.value;
  const mapByImei = new Map();
  Object.values(allDevicesInventoryMap.value).forEach(d => {
    mapByImei.set(String(d.imei), { ...d });
  });
  allLoadedVehiclesList.value.forEach(v => {
    const raw = getVehicleRaw(v);
    const prev = mapByImei.get(v.imei) || {};
    mapByImei.set(v.imei, {
      imei: v.imei,
      account: v.accountTarget,
      accountName: v.accountName,
      deviceName: prev.deviceName || v.originalName,
      mcType: prev.mcType || raw.mcType || '-',
      vehicleIcon: prev.vehicleIcon || raw.icon || tracksolidDeviceIcons[v.imei] || '-',
      sim: prev.sim || '',
      activationTime: prev.activationTime || '',
      expiration: prev.expiration || '',
    });
  });
  return [...mapByImei.values()];
});

const availableDeviceModels = computed(() =>
  [...new Set(mergedInventoryRows.value.map(r => r.mcType).filter(m => m && m !== '-'))].sort()
);

const filteredInventoryRows = computed(() => {
  const q = devPageQuery.value.trim().toLowerCase();
  const iq = devPageImeiQuery.value.trim().toLowerCase();
  return mergedInventoryRows.value.filter(r => {
    if (subpageAccountFilter.value !== 'all' && r.account !== subpageAccountFilter.value) return false;
    if (subpageAccountFilter.value === 'all' && !devPageIncludeSub.value && r.account !== 'fox.co') return false;
    if (devPageModel.value !== 'all' && r.mcType !== devPageModel.value) return false;
    if (iq && !String(r.imei || '').toLowerCase().includes(iq)) return false;
    if (!q) return true;
    const dispName = (savedFleetNames[r.imei] || r.deviceName || '').toLowerCase();
    return dispName.includes(q) || String(r.imei).includes(q) || String(r.sim || '').includes(q);
  });
});

function exportInventoryCsv() {
  const header = ['Account', 'Device Name', 'IMEI', 'Model', 'Icon', 'SIM', 'Activated Time', 'Expiration Date'];
  const rows = filteredInventoryRows.value.map(r => [
    getAccountDisplayName(r.account, r.accountName),
    `"${String(savedFleetNames[r.imei] || r.deviceName || '').replace(/"/g, '""')}"`,
    r.imei,
    r.mcType || '',
    tracksolidDeviceIcons[r.imei] || r.vehicleIcon || '',
    r.sim || '',
    r.activationTime || '',
    r.expiration || '',
  ].join(','));
  downloadCsvFile('AWA_FLEET_GUARDS_Device_Inventory', header, rows);
}

const accPageQuery = ref('');
const filteredSubaccountRows = computed(() => {
  const rootRow = IS_DEMO_MODE
    ? { account: 'fox.co', name: DEMO_ROOT_NAME, userId: '410200', type: 8, language: 'en', phone: '', email: 'ops@nileline.eg' }
    : { account: 'fox.co', name: 'fox.co', userId: '267789', type: 8, language: 'ar', phone: '', email: '' };
  const apiList = subaccountsApiCache.value || accountOptions.filter(o => o.target !== 'fox.co').map(o => ({
    account: o.target,
    name: o.name,
    userId: '-',
    type: o.target === 'cam.fox' ? 8 : 9,
    language: 'ar',
  }));
  const all = [rootRow, ...apiList];
  const q = accPageQuery.value.trim().toLowerCase();
  return all.filter(a => {
    if (accTreeFocus.value !== 'fox.co' && a.account !== accTreeFocus.value) return false;
    if (accPageTypeFilter.value !== 'all' && String(a.type) !== accPageTypeFilter.value) return false;
    if (!q) return true;
    return getAccountDisplayName(a.account, a.name).toLowerCase().includes(q) || a.account.toLowerCase().includes(q);
  });
});

function exportSubaccountsCsv() {
  const header = ['Customer Name', 'Account Login ID', 'User ID', 'Type', 'Language', 'Loaded Vehicles'];
  const rows = filteredSubaccountRows.value.map(a => [
    `"${getAccountDisplayName(a.account, a.name).replace(/"/g, '""')}"`,
    a.account,
    a.userId || '',
    a.type === 8 ? 'Distributor' : 'End User',
    a.language || 'en',
    a.account === 'fox.co' ? allLoadedVehiclesList.value.length : getAccountVehicleCount(a.account),
  ].join(','));
  downloadCsvFile('AWA_FLEET_GUARDS_Accounts', header, rows);
}

// Reports
const activeReportTab = ref('status');
const reportQuery = ref('');
const showAddReportBuilder = ref(false);
const newReportName = ref('');
const newReportType = ref('status');
const newReportFilter = ref('');
const activeCustomReportId = ref(null);
const customSavedReports = ref([]);
const exportTaskHistory = ref([]);
try {
  const savedReps = JSON.parse(localStorage.getItem('ts-custom-reports') || '[]');
  if (Array.isArray(savedReps)) customSavedReports.value = savedReps;
} catch {}

function saveCustomReportCard() {
  const name = newReportName.value.trim() || `Custom ${newReportType.value} report`;
  const card = {
    id: 'rep_' + Date.now(),
    name,
    type: newReportType.value,
    filter: newReportFilter.value.trim(),
  };
  customSavedReports.value = [card, ...customSavedReports.value];
  localStorage.setItem('ts-custom-reports', JSON.stringify(customSavedReports.value));
  applyCustomReportCard(card);
  newReportName.value = '';
  newReportFilter.value = '';
  showAddReportBuilder.value = false;
  showToast(t('toast.reportSaved', { name }));
}

function applyCustomReportCard(card) {
  activeReportTab.value = card.type;
  reportQuery.value = card.filter || '';
  activeCustomReportId.value = card.id;
}

function deleteCustomReportCard(id) {
  customSavedReports.value = customSavedReports.value.filter(c => c.id !== id);
  localStorage.setItem('ts-custom-reports', JSON.stringify(customSavedReports.value));
  if (activeCustomReportId.value === id) activeCustomReportId.value = null;
  showToast(t('toast.reportDeleted'));
}
const reportTabTitle = computed(() => ({
  status: t('rep.title.status'),
  accounts: t('rep.title.accounts'),
  expiration: t('rep.title.expiration'),
  mileage: t('rep.title.mileage'),
}[activeReportTab.value] || t('nav.Report')));

const accountSummaryReportRows = computed(() => {
  const q = reportQuery.value.trim().toLowerCase();
  return orderedFilteredAccounts.value
    .map(acc => {
      const list = allLoadedVehiclesList.value.filter(v => v.accountTarget === acc.target);
      const moving = list.filter(v => getVehicleStateClass(v) === 'online').length;
      const online = list.filter(v => isVehicleOnlineGroup(v)).length;
      return {
        target: acc.target,
        name: getAccountDisplayName(acc.target, acc.name),
        total: list.length,
        online,
        moving,
        stationary: online - moving,
        offline: list.length - online,
      };
    })
    .filter(r => !q || r.name.toLowerCase().includes(q));
});

const activeVehicleReportRows = computed(() => {
  const q = reportQuery.value.trim().toLowerCase();
  let rows = allLoadedVehiclesList.value.filter(v =>
    !q || v.name.toLowerCase().includes(q) || v.imei.includes(q) || v.accountName.toLowerCase().includes(q)
  );
  if (activeReportTab.value === 'mileage') {
    rows = [...rows].sort((a, b) => (Number(getVehicleRaw(b).currentMileage) || 0) - (Number(getVehicleRaw(a).currentMileage) || 0));
  }
  return rows;
});

function exportCurrentReportCsv() {
  if (activeReportTab.value === 'accounts') {
    const h = ['Account', 'Total', 'Online', 'Moving', 'Static/Idling', 'Offline'];
    const r = accountSummaryReportRows.value.map(x => [x.name, x.total, x.online, x.moving, x.stationary, x.offline].join(','));
    downloadCsvFile('AWA_FLEET_GUARDS_Account_Summary', h, r);
  } else {
    exportVehiclesSubsetCsv(activeVehicleReportRows.value, activeReportTab.value);
  }
}

// Fleet Dashboard KPIs
const fleetScopedVehicles = computed(() => {
  const all = allLoadedVehiclesList.value;
  return fleetAccountFilter.value === 'all' ? all : all.filter(v => v.accountTarget === fleetAccountFilter.value);
});

const fleetKpis = computed(() => {
  const all = fleetScopedVehicles.value;
  const online = all.filter(v => isVehicleOnlineGroup(v)).length;
  const moving = all.filter(v => getVehicleStateClass(v) === 'online').length;
  return {
    online,
    moving,
    stationary: online - moving,
    offline: all.length - online,
  };
});

const fleetTotalMileageDisplay = computed(() => {
  let km = 0;
  fleetScopedVehicles.value.forEach(v => {
    const n = Number(getVehicleRaw(v).currentMileage);
    if (Number.isFinite(n) && n > 0) km += (n >= 100000 ? n / 1000 : n);
  });
  return sceneSettings.value.distanceUnit === 'mi'
    ? `${(km * 0.621371).toFixed(1)} mi`
    : `${km.toFixed(1)} km`;
});

const modelBreakdownList = computed(() => {
  const counts = {};
  mergedInventoryRows.value.forEach(r => {
    const m = r.mcType && r.mcType !== '-' ? r.mcType : 'Unspecified';
    counts[m] = (counts[m] || 0) + 1;
  });
  return Object.entries(counts).map(([model, count]) => ({ model, count })).sort((a, b) => b.count - a.count);
});

const iconBreakdownList = computed(() => {
  const counts = {};
  Object.values(tracksolidDeviceIcons).forEach(ic => { counts[ic] = (counts[ic] || 0) + 1; });
  return Object.entries(counts).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count);
});

const videoCapableInventoryRows = computed(() =>
  mergedInventoryRows.value.filter(r => /jc400|jc261|jc181|cam|dvr/i.test(String(r.mcType || '')))
);

// Map Controls & Geocoded / Governorate Quick Jump
const egyptCityCoords = {
  'القاهرة': [30.0444, 31.2357], cairo: [30.0444, 31.2357],
  'الجيزة': [30.0131, 31.2089], giza: [30.0131, 31.2089],
  'الإسكندرية': [31.2001, 29.9187], alexandria: [31.2001, 29.9187],
  'طنطا': [30.7865, 31.0004], tanta: [30.7865, 31.0004],
  'المنصورة': [31.0409, 31.3785], mansoura: [31.0409, 31.3785],
  'سوهاج': [26.5591, 31.6957], sohag: [26.5591, 31.6957],
  'أسيوط': [27.1783, 31.1859], asyut: [27.1783, 31.1859],
  'السويس': [29.9668, 32.5498], suez: [29.9668, 32.5498],
  'بورسعيد': [31.2653, 32.3019],
  'أسوان': [24.0889, 32.8998], aswan: [24.0889, 32.8998],
};

function setBaseMapLayer(mode) {
  if (!mapInstance || !tsMapLayers) return;
  const targetMode = mode === 'satellite' ? 'satellite' : 'street';
  const savedCenter = mapInstance.getCenter();
  const savedZoom = mapInstance.getZoom();
  const openPopupMarker =
    [...realVehicleMarkers, ...otherAccountMarkers].find(m => m && m.isPopupOpen && m.isPopupOpen()) || null;
  const selectedMarker = selectedFleetVehicle.value?.marker || openPopupMarker || null;

  activeBaseMap.value = targetMode;
  mapStyleDropdownOpen.value = false;

  // Add new layer FIRST before removing old layer to prevent any blank flash
  if (targetMode === 'satellite') {
    if (!mapInstance.hasLayer(tsMapLayers.satellite)) mapInstance.addLayer(tsMapLayers.satellite);
    if (mapInstance.hasLayer(tsMapLayers.street)) mapInstance.removeLayer(tsMapLayers.street);
  } else {
    if (!mapInstance.hasLayer(tsMapLayers.street)) mapInstance.addLayer(tsMapLayers.street);
    if (mapInstance.hasLayer(tsMapLayers.satellite)) mapInstance.removeLayer(tsMapLayers.satellite);
  }

  // Restore exact geographic center & zoom immediately without animation
  mapInstance.setView(savedCenter, savedZoom, { animate: false });

  // Preserve selected marker highlight & open popup without triggering auto-pan/recenter
  if (selectedMarker && hasVehicleMarkerOnMap(selectedMarker)) {
    elevateSelectedVehicleMarker(selectedMarker);
  }
  if (openPopupMarker && hasVehicleMarkerOnMap(openPopupMarker) && !openPopupMarker.isPopupOpen()) {
    openPopupMarker.openPopup();
    mapInstance.setView(savedCenter, savedZoom, { animate: false });
  }
}

function toggleOverlayLayer(which) {
  if (!mapInstance || !tsMapLayers) return;
  const mapRef = { border: showEgyptBorder, govs: showGovBoundaries, labels: showGovLabels }[which];
  const layer = tsMapLayers[which];
  if (!mapRef || !layer) return;
  mapRef.value = !mapRef.value;
  if (mapRef.value) {
    if (!mapInstance.hasLayer(layer)) mapInstance.addLayer(layer);
  } else {
    if (mapInstance.hasLayer(layer)) mapInstance.removeLayer(layer);
  }
}

function fitVisibleVehiclesOnMap() {
  if (!mapInstance) return;
  if (selectedFleetVehicle.value?.marker) {
    locateFleetVehicle(selectedFleetVehicle.value);
    return;
  }
  const allEligible = [...realVehicleMarkers, ...otherAccountMarkers].filter(marker => {
    const acc = marker.options.vehicleAccount || 'HK-Bus100';
    const accountVisible = selectedAccount.value === 'all' || acc === selectedAccount.value;
    const vid = `${acc}:${marker.options.vehicleImei || marker.options.vehicleKey || ''}`;
    return accountVisible && !fleetHiddenVehicles.value.includes(vid);
  });
  if (allEligible.length === 0) return;
  // Filter out invalid (0,0) / extreme outliers when valid Egypt-region vehicles exist
  const inEgypt = allEligible.filter(m => {
    const ll = m.getLatLng();
    return ll.lat >= 21 && ll.lat <= 33 && ll.lng >= 24 && ll.lng <= 38;
  });
  const targetList = inEgypt.length > 0 ? inEgypt : allEligible.filter(m => {
    const ll = m.getLatLng();
    return Math.abs(ll.lat) > 0.1 || Math.abs(ll.lng) > 0.1;
  });
  if (targetList.length === 0) return;
  const bounds = L.latLngBounds(targetList.map(m => m.getLatLng()));
  if (bounds.isValid()) {
    mapInstance.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
  }
}

function handleAddressSearch() {
  const q = mapAddressQuery.value.trim().toLowerCase();
  if (!q || !mapInstance) return;
  const match = allLoadedVehiclesList.value.find(v =>
    v.name.toLowerCase().includes(q) || v.imei.toLowerCase().includes(q)
  );
  if (match) {
    jumpToVehicleFromAnywhere(match);
    return;
  }
  const coords = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coords) {
    mapInstance.setView([Number(coords[1]), Number(coords[2])], 15);
    return;
  }
  for (const [city, ll] of Object.entries(egyptCityCoords)) {
    if (q.includes(city)) {
      mapInstance.setView(ll, 12);
      return;
    }
  }
  showToast(t('toast.noSearchMatch'));
}

// Share & CSV Export Helpers
const sharingVehicle = ref(null);
function openShareModal(vehicle) {
  sharingVehicle.value = vehicle;
}

const shareGoogleMapsUrl = computed(() => {
  const ll = sharingVehicle.value?.marker?.getLatLng?.();
  return ll ? `https://www.google.com/maps?q=${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}` : '';
});

const shareSummaryText = computed(() => {
  const v = sharingVehicle.value;
  if (!v) return '';
  return `${v.name} (${v.imei}) - ${getDrawerStateTitle(v)} - ${getFormattedCoordinates(v)} - ${getVehicleGpsTime(v)}`;
});

function copyText(text) {
  if (!text) return;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(String(text)).then(() => showToast(t('toast.copied'))).catch(() => {});
  }
}

function downloadCsvFile(prefix, header, rows) {
  const filename = `${prefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  const blob = new Blob(['\ufeff' + [header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  exportTaskHistory.value = [
    {
      id: 'exp_' + Date.now(),
      filename,
      rows: rows.length,
      time: new Date().toLocaleTimeString(),
    },
    ...exportTaskHistory.value,
  ].slice(0, 30);
  showToast(t('toast.csvExported', { count: rows.length }));
}

function exportVehiclesSubsetCsv(list, label = 'Devices') {
  const header = ['Account', 'Device Name', 'IMEI', 'Status', 'Speed (km/h)', 'GPS Time', 'Latitude', 'Longitude'];
  const rows = list.map(v => {
    const ll = v.marker?.getLatLng?.() || { lat: '', lng: '' };
    return [
      `"${String(v.accountName || '').replace(/"/g, '""')}"`,
      `"${String(v.name || '').replace(/"/g, '""')}"`,
      v.imei,
      getDrawerStateTitle(v),
      getVehicleSpeedNum(v),
      getVehicleGpsTime(v),
      ll.lat,
      ll.lng,
    ].join(',');
  });
  downloadCsvFile(`AWA_FLEET_GUARDS_${label.replace(/\s+/g, '_')}`, header, rows);
}

function exportCustomerVehiclesCsv() {
  exportVehiclesSubsetCsv(displayedVehicles.value, 'Devices');
}

</script>

<style scoped>
.overview-dashboard {
  display: flex;
  flex-direction: column;
}

.dashboard-row {
  display: flex;
  gap: 15px;
  width: 100%;
}

.col-70 {
  flex: 7;
}

.col-30 {
  flex: 3;
}

.col-100 {
  flex: 10;
}

.dashboard-card {
  background: #ffffff;
  border-radius: 2px;
  padding: 14px 18px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.card-title {
  font-size: 14px;
  font-weight: 500;
  color: #333333;
}

.map-header {
  margin-bottom: 8px;
}

.map-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.demo-tag {
  font-size: 11px;
  background: #fff7eb;
  color: #d46b08;
  border: 1px solid #ffd591;
  padding: 1px 7px;
  border-radius: 3px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.map-quick-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 12px;
  color: #606266;
}

.stat-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.dot-online { background-color: #52c41a; }
.dot-idle { background-color: #faad14; }
.dot-parked { background-color: #909399; }

/* SIMULATION CONTROL TOOLBAR */
.sim-control-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  background: #fdf6ec;
  border: 1px solid #faecd8;
  border-radius: 4px;
  padding: 8px 14px;
  margin-bottom: 12px;
}

.sim-control-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sim-btn {
  background: #ffffff;
  border: 1px solid #dcdfe6;
  color: #606266;
  font-size: 12px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.sim-btn:hover {
  background: #f5f7fa;
  border-color: #c0c4cc;
}

.sim-btn-primary {
  background: #ff6600;
  border-color: #ff6600;
  color: #ffffff;
}

.sim-btn-primary:hover {
  background: #e65c00;
  border-color: #e65c00;
}

.sim-speed-selector {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 6px;
}

.sim-label {
  font-size: 11px;
  color: #909399;
  font-weight: bold;
}

.sim-speed-btn {
  background: #ffffff;
  border: 1px solid #dcdfe6;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 3px;
  cursor: pointer;
}

.sim-speed-btn.is-active {
  background: #ff6600;
  color: #ffffff;
  border-color: #ff6600;
  font-weight: bold;
}

.sim-telemetry-readout {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}

.telem-chip {
  background: #ffffff;
  border: 1px solid #e4e7ed;
  padding: 3px 8px;
  border-radius: 3px;
  color: #444;
}

.telem-chip.highlight {
  border-color: #ff6600;
  color: #ff6600;
  font-weight: bold;
}

.telem-chip.road-name {
  color: #1890ff;
  font-weight: 500;
}

.sim-active-marker {
  box-shadow: 0 0 10px rgba(255, 102, 0, 0.8);
  border: 2px solid #ffffff;
}

/* PILL BUTTONS FOR BILL (ORIGINAL PROTRACK STYLE) */
.pill-tabs {
  display: flex;
  border: 1px solid #dcdfe6;
  border-radius: 3px;
  overflow: hidden;
}

.pill-tab-btn {
  background: #ffffff;
  border: none;
  border-right: 1px solid #dcdfe6;
  padding: 4px 14px;
  font-size: 12px;
  color: #606266;
  cursor: pointer;
  transition: all 0.2s;
}

.pill-tab-btn:last-child {
  border-right: none;
}

.pill-tab-btn.is-active {
  background: #ffffff;
  color: #ff9934;
  outline: 1px solid #ff9934;
  font-weight: 500;
}

/* LEGENDS */
.card-legend-center {
  display: flex;
  justify-content: center;
  gap: 18px;
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
}

.card-legend-right {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-color-box {
  width: 10px;
  height: 10px;
  display: inline-block;
  border-radius: 1px;
}

.legend-line-dot {
  width: 14px;
  height: 2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.legend-line-dot::after {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 2px solid currentColor;
  background: #fff;
}

.bg-blue { background-color: #1890ff; }
.bg-red { background-color: #f5222d; }
.bg-green { background-color: #00ba8b; }

.color-blue { color: #1890ff; }
.color-red { color: #f5222d; }

.chart-container {
  height: 175px;
  width: 100%;
  position: relative;
}

.flex-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* MAP VIEWPORT & LEAFLET ENGINE */
.map-viewport {
  height: 350px;
  width: 100%;
  position: relative;
  border-radius: 2px;
  overflow: hidden;
  background: #f8f9fa;
  border: 1px solid #e2e8f0;
}

.map-expand-btn {
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  border-radius: 4px;
  padding: 6px 11px;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.map-expand-btn:hover {
  background: #f1f5f9;
}
.dashboard-card.map-expanded {
  position: fixed;
  inset: 12px;
  z-index: 9999;
  width: auto;
  height: auto;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  background: #fff;
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.3);
}
.dashboard-card.map-expanded .map-viewport {
  flex: 1;
  min-height: 0;
  height: auto;
}
@media (max-width: 700px) {
  .dashboard-card.map-expanded {
    inset: 5px;
    padding: 10px;
  }
  .dashboard-card.map-expanded .map-header {
    flex-wrap: wrap;
    gap: 8px;
  }
  .dashboard-card.map-expanded .map-title-wrap {
    flex-wrap: wrap;
  }
  .dashboard-card.map-expanded .sim-control-toolbar {
    max-height: 30vh;
    overflow-y: auto;
  }
}
.leaflet-map-container {
  width: 100%;
  height: 100%;
  z-index: 1;
}

:deep(.leaflet-tile) {
  will-change: transform, opacity;
}

:deep(.leaflet-tile-container) {
  will-change: transform;
}

.map-zoom-controls {
  position: absolute;
  top: 14px;
  left: 14px;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 2px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
  z-index: 1000;
  overflow: hidden;
}

.zoom-btn {
  width: 26px;
  height: 26px;
  background: #fff;
  border: none;
  font-size: 15px;
  line-height: 26px;
  cursor: pointer;
  color: #334155;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.zoom-btn:first-child {
  border-bottom: 1px solid #e2e8f0;
}

.zoom-btn:hover {
  background: #fff7eb;
  color: #ff9934;
}

/* ORIGINAL BLUE RADAR PULSE BEACON */
:deep(.beacon-icon-wrap) {
  background: transparent !important;
  border: none !important;
}

:deep(.original-radar-beacon) {
  position: relative;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
}

:deep(.original-radar-beacon .beacon-core) {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #1890ff;
  border: 2px solid #ffffff;
  box-shadow: 0 0 8px rgba(24, 144, 255, 0.8);
  z-index: 3;
  position: relative;
}

:deep(.original-radar-beacon .beacon-ripple) {
  position: absolute;
  border-radius: 50%;
  border: 1.5px solid rgba(24, 144, 255, 0.6);
  background: rgba(24, 144, 255, 0.15);
  animation: beaconPulse 2.4s infinite ease-out;
  z-index: 1;
}

:deep(.original-radar-beacon .beacon-ripple.ring-1) {
  width: 24px;
  height: 24px;
}

:deep(.original-radar-beacon .beacon-ripple.ring-2) {
  width: 34px;
  height: 34px;
  animation-delay: 0.8s;
}

@keyframes beaconPulse {
  0% {
    transform: scale(0.4);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

/* FLEET VEHICLE PIN ICONS */
:deep(.vehicle-icon-wrap) {
  background: transparent !important;
  border: none !important;
}

:deep(.fleet-vehicle-pin) {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #ffffff;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.35);
  font-size: 11px;
  font-weight: bold;
  color: #fff;
  cursor: pointer;
  transition: transform 0.15s;
}

:deep(.fleet-vehicle-pin:hover) {
  transform: scale(1.15);
}

:deep(.pin-moving) {
  background: #52c41a;
}

:deep(.pin-idle) {
  background: #faad14;
}

:deep(.pin-parked) {
  background: #8c8c8c;
}

:deep(.pin-direction) {
  line-height: 1;
  display: inline-block;
}

:deep(.pin-dot) {
  width: 6px;
  height: 6px;
  background: #fff;
  border-radius: 50%;
}

/* LEAFLET POPUP CARD STYLING */
:deep(.leaflet-popup-content-wrapper) {
  padding: 0;
  border-radius: 4px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  border: 1px solid #dcdfe6;
}

:deep(.leaflet-popup-content) {
  margin: 0;
  line-height: 1.4;
}

:deep(.map-popup-card) {
  width: 240px;
  font-family: inherit;
}

:deep(.map-popup-card .popup-head) {
  background: #001529;
  color: #ffffff;
  padding: 8px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

:deep(.map-popup-card .popup-title) {
  font-weight: 600;
  font-size: 13px;
  color: #fff;
}

:deep(.map-popup-card .popup-badge) {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 2px;
  font-weight: 500;
}

:deep(.badge-active) {
  background: #52c41a;
  color: #fff;
}

:deep(.badge-static) {
  background: #faad14;
  color: #fff;
}

:deep(.badge-stopped) {
  background: #8c8c8c;
  color: #fff;
}

:deep(.map-popup-card .popup-body) {
  padding: 10px 12px;
  background: #ffffff;
  font-size: 12px;
  color: #334155;
}

:deep(.map-popup-card .popup-row) {
  margin-bottom: 4px;
}

:deep(.map-popup-card .popup-row:last-child) {
  margin-bottom: 0;
}

:deep(.popup-tag) {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px dashed #e2e8f0;
  font-size: 10px;
  font-weight: 600;
  color: #ff9934;
  letter-spacing: 0.5px;
}

.text-green { color: #52c41a; }
.text-gray { color: #8c8c8c; }
.font-bold { font-weight: bold; }

.account-tree {
  position: relative;
  display: inline-flex;
  align-items: center;
  z-index: 1000;
}

.account-tree-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.account-tree-main {
  min-width: 115px;
  text-align: right;
}

.account-tree-arrow {
  min-width: 30px;
  padding-left: 8px;
  padding-right: 8px;
  font-size: 15px;
}

.account-tree-list {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  min-width: 190px;
  max-height: 320px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding: 5px;
  background: #ffffff;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
  z-index: 2000;
}

.account-tree-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 4px;
  background: #ffffff;
  color: #606266;
  text-align: right;
  font-size: 12px;
  cursor: pointer;
}

.account-tree-item:hover,
.account-tree-item-active {
  background: #f0f6ff;
  color: #2673b8;
}

.account-tree-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
  background: #4385c5;
}

@media (max-width: 700px) {
  .account-tree-list {
    right: auto;
    left: 0;
  }
}
/* Fleet management layout */
.fleet-layout {
  --fleet-primary: #2f6bff;
  --fleet-bg: #f5f6f8;
  --fleet-border: #dce0e8;
  display: flex;
  flex-direction: row;
  gap: 0;
  width: 100%;
  min-height: 620px;
  height: calc(100vh - 110px);
  background: var(--fleet-bg);
  overflow: hidden;
  box-sizing: border-box;
}

.fleet-sidebar {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 0;
  border-right: 1px solid var(--fleet-border);
  border-radius: 0;
  overflow: hidden;
  min-height: 0;
  box-sizing: border-box;
}

.fleet-brand {
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #2f6bff;
  color: white;
}

.fleet-brand span {
  font-size: 11px;
  color: #e8f0ff;
}

.fleet-section {
  padding: 13px;
  border-bottom: 1px solid #edf0f4;
}

.fleet-section-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  color: #1f2a44;
  font-size: 15px;
}

.fleet-section-heading span {
  color: #8a93a6;
  font-size: 12px;
}

.fleet-search {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #dce0e8;
  border-radius: 6px;
  padding: 11px 10px;
  margin-bottom: 8px;
  outline: none;
  font-size: 13px;
  font-family: Roboto, "Segoe UI", Tahoma, Arial, sans-serif;
}

.fleet-search:focus {
  border-color: #2f6bff;
}

.fleet-account {
  width: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  padding: 10px;
  border-radius: 5px;
  cursor: pointer;
  color: #44536a;
  font-size: 13px;
}

.fleet-account:hover,
.fleet-account.active {
  background: #e8f0ff;
  color: #2f6bff;
}

.fleet-account-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 8px;
  border-radius: 50%;
  background: #7296c7;
}

.fleet-vehicles-section {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.fleet-vehicle-list {
  overflow-y: auto;
  min-height: 0;
}

.fleet-vehicle {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 5px;
  border-bottom: 1px solid #edf0f4;
  cursor: pointer;
}

.fleet-vehicle-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  background: #edf4ff;
  border-radius: 50%;
  flex-shrink: 0;
}

.fleet-vehicle-info {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}

.fleet-vehicle-info strong {
  font-size: 13px;
  color: #1f2a44;
  overflow-wrap: anywhere;
}

.fleet-vehicle-info small {
  color: #8a93a6;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.fleet-vehicle-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  min-width: 0;
}

.fleet-vehicle-name-row strong {
  min-width: 0;
  flex: 1;
}

.fleet-vehicle-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-shrink: 0;
  gap: 3px;
}

.fleet-vehicle-actions button {
  width: 25px;
  height: 25px;
  padding: 0;
  display: grid;
  place-items: center;
}

.fleet-vehicle-actions .fleet-favorite-btn {
  color: #8792a3;
  font-size: 19px;
  border: none;
  background: transparent;
}

.fleet-vehicle-actions .fleet-favorite-btn.active {
  color: #e53945;
}


.fleet-empty {
  text-align: center;
  color: #8994a4;
  font-size: 12px;
  padding: 18px 5px;
}

.fleet-current-account {
  color: #77849a;
  font-size: 12px;
}

.fleet-account-sidebar {
  flex: 0 0 260px;
  width: 260px;
  min-width: 260px;
}

.fleet-vehicle-sidebar {
  flex: 0 0 340px;
  width: 340px;
  min-width: 340px;
}

.fleet-layout > .dashboard-card {
  flex: 1 1 0;
  width: auto;
  min-width: 320px;
  min-height: 0;
  padding: 12px;
  margin: 0;
  border-radius: 0;
  box-sizing: border-box;
}

.fleet-layout .map-viewport {
  flex: 1;
  min-height: 0;
  height: auto;
}

.fleet-layout .map-header {
  flex-shrink: 0;
}

.fleet-layout .map-title-wrap {
  flex-wrap: wrap;
}

.fleet-details-panel {
  flex: 0 0 340px;
  width: 340px;
  min-width: 340px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  min-height: 0;
  background: #f5f6f8;
  border-left: 1px solid #dce0e8;
  box-sizing: border-box;
}

.fleet-details-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 18px;
  background: #fff;
  border-bottom: 1px solid #dce0e8;
  color: #1f2a44;
}

.fleet-details-header button {
  border: 0;
  background: transparent;
  color: #8a93a6;
  font-size: 18px;
  cursor: pointer;
}

.fleet-details-content {
  padding: 16px;
}

.fleet-detail-item {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 16px;
  margin-bottom: 12px;
  background: #fff;
  border: 1px solid #dce0e8;
  border-radius: 10px;
}

.fleet-detail-item small {
  color: #8a93a6;
  font-size: 12px;
}

.fleet-detail-item strong {
  color: #1f2a44;
  font-size: 15px;
  overflow-wrap: anywhere;
}

.fleet-layout.map-expanded {
  position: fixed;
  inset: 10px;
  z-index: 9999;
  height: auto;
  width: auto;
  background: white;
}

@media (max-width: 1000px) {
  .fleet-layout {
    height: auto;
    min-height: 0;
    flex-direction: column;
    overflow: visible;
  }

  .fleet-sidebar,
  .fleet-account-sidebar,
  .fleet-vehicle-sidebar,
  .fleet-details-panel {
    flex: 0 0 auto;
    width: 100%;
    min-width: 0;
    max-height: 420px;
  }

  .fleet-layout > .dashboard-card {
    flex: 0 0 auto;
    width: 100%;
    min-width: 0;
    min-height: 480px;
  }

  .fleet-details-panel {
    max-height: 600px;
  }
}
.fleet-account-parent {
  display: flex;
  align-items: center;
  gap: 9px;
  font-weight: 700;
  background: #edf4fb;
  border: 1px solid #cbdced;
  color: #163b5c;
}
.fleet-account-parent strong {
  flex: 1;
  text-align: left;
}
.fleet-account-arrow {
  font-size: 18px;
  width: 18px;
  color: #1769aa;
}
.fleet-account-children {
  margin: 5px 0 4px 13px;
  padding-left: 9px;
  border-left: 2px solid #d8e5f0;
}
.fleet-account-child {
  margin-bottom: 4px;
}
.fleet-truck-marker {
  background: transparent;
  border: 0;
}
:deep(.ts-uber-cluster-icon) {
  background: transparent;
  border: 0;
}
:deep(.ts-uber-cluster) {
  width: 100%;
  height: 100%;
  border-radius: 9999px;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: #ffffff;
  border: 2.5px solid #ffffff;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.45), 0 0 0 4px rgba(37, 99, 235, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 13px;
  letter-spacing: -0.02em;
  line-height: 1;
  transition: transform 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
}
:deep(.ts-uber-cluster:hover) {
  transform: scale(1.08);
  background: linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.52), 0 0 0 6px rgba(59, 130, 246, 0.34);
}
:deep(.ts-uber-cluster--md) {
  background: linear-gradient(135deg, #1e40af 0%, #172554 100%);
  font-size: 14px;
  box-shadow: 0 4px 15px rgba(15, 23, 42, 0.48), 0 0 0 5px rgba(59, 130, 246, 0.32);
}
:deep(.ts-uber-cluster--lg) {
  background: linear-gradient(135deg, #d97706 0%, #b45309 100%);
  font-size: 15px;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.52), 0 0 0 6px rgba(245, 158, 11, 0.34);
}
:deep(.ts-truck-zoom-wrap) {
  display: flex;
  align-items: center;
  justify-content: center;
  transform: scale(var(--ts-truck-scale, 1));
  transform-origin: center center;
  transition: transform 0.16s ease;
  filter: drop-shadow(0 2px 3.5px rgba(15, 23, 42, 0.42));
}
.fleet-truck-marker-inner {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 2px 3px rgba(0,0,0,.45));
}

.fleet-account-show-all {
  width: 100%;
  margin-bottom: 8px;
  background: #1769aa;
  color: #fff;
  border: 1px solid #1769aa;
  font-weight: 700;
  text-align: center;
}
.fleet-account-show-all:hover {
  background: #0b4778;
}
/* TrackSolid-style vehicle details */
.fleet-details-panel { color: #1f2a44; }
.fleet-details-header { align-items: center; gap: 10px; }
.fleet-details-header > div { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.fleet-details-header strong { font-size: 15px; overflow-wrap: anywhere; }
.fleet-details-header small { color: #8a93a6; font-size: 11px; }
.fleet-details-content { display: flex; flex-direction: column; gap: 12px; padding: 12px; }
.fleet-info-section { background: #fff; border: 1px solid #dce0e8; border-radius: 10px; padding: 13px; }
.fleet-info-section h4 { margin: 0 0 12px; color: #2f6bff; font-size: 13px; }
.fleet-info-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 13px 10px; }
.fleet-info-grid > div, .fleet-info-line { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.fleet-info-line { margin-top: 12px; }
.fleet-info-section small { color: #8a93a6; font-size: 11px; }
.fleet-info-section strong { color: #1f2a44; font-size: 12px; font-weight: 600; overflow-wrap: anywhere; }
.fleet-details-tabs { display: flex; flex-wrap: wrap; gap: 5px; padding-top: 10px; border-top: 1px solid #dce0e8; }
.fleet-details-tabs span { padding: 7px 9px; border-radius: 6px; color: #68748a; font-size: 11px; }
.fleet-details-tabs span.active { background: #e8f0ff; color: #2f6bff; font-weight: 700; }

/* ============================================================================
   EXACT TRACKSOLID PRO MONITOR INTERFACE REPLICATION
   Colors & tokens extracted directly from TrackSolid Pro production stylesheets:
   --primary-color: #3b7aff | --primary-click-color: #2762e0
   --onlineColor: #4bce2f   | --parkingColor: #f3294c
   --idlingColor: #f6ae00   | --offlineColor: #4a597a | --inactiveColor: #c4c8d4
   ============================================================================ */

.ts-web-main-frame {
  --primary-color: #14213d;
  --primary-click-color: #174e7a;
  --onlineColor: #4bce2f;
  --parkingColor: #f3294c;
  --idlingColor: #f6ae00;
  --offlineColor: #4a597a;
  --inactiveColor: #c4c8d4;
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #eff2f7;
  color: #4a597a;
  font-family: "Helvetica Neue", Helvetica, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Arial, sans-serif;
  box-sizing: border-box;
}

/* 1. TOP HEADER BAR (60px, AWA FLEET GUARDS #14213d) */
.ts-navbar-header {
  position: relative;
  display: flex;
  align-items: center;
  height: 60px;
  min-height: 60px;
  background: #14213d;
  z-index: 1200;
  user-select: none;
}

.ts-logo-box {
  display: inline-flex;
  align-items: center;
  position: relative;
  height: 60px;
  padding: 8px 6px;
  box-sizing: border-box;
  margin: 0 51px;
  cursor: pointer;
  background: url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAA6CAYAAACan4jkAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAABfSURBVChT7dBBBsNQFIbRO+sSsousJJuvKKGE0kHIIJQQEX29R98KMs7Pcb/xjVIXV5Ry8gnfush7IHbEhlgRH8SCmBET4o14IUbEEzEgHogecSdyXRVtBtFUccvgvx+tlqQcz+WtnwAAAABJRU5ErkJggg==") repeat-x top / auto 100%;
}

.ts-left-mouldings {
  width: 51px;
  height: 100%;
  left: -51px;
  top: 0;
  position: absolute;
  pointer-events: none;
}

.ts-right-mouldings {
  width: 51px;
  height: 100%;
  right: -51px;
  top: 0;
  position: absolute;
  pointer-events: none;
}

.ts-logo-pro {
  width: auto;
  height: 40px;
  display: block;
}

.ts-navbar-list {
  display: flex;
  align-items: center;
  list-style: none;
  margin: 0 0 0 8px;
  padding: 0;
  color: #ffffff;
  font-size: 14px;
}

.ts-navbar-list > li {
  height: 60px;
  line-height: 60px;
  padding: 0 18px;
  cursor: pointer;
  transition: background 0.2s;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
}

.ts-navbar-list > li .iconfont {
  font-size: 20px;
}

.ts-navbar-list > li.active-nav,
.ts-navbar-list > li:hover {
  background: #174e7a;
}

.ts-advanced-search {
  margin-left: 16px;
  background: rgba(255, 255, 255, 0.2);
  border: 0;
  width: 28px;
  height: 28px;
  line-height: 28px;
  color: #ffffff;
  font-size: 16px;
  text-align: center;
  border-radius: 14px;
  cursor: pointer;
  transition: all 0.2s;
  padding: 0;
}

.ts-advanced-search:hover {
  color: #3b7aff;
  background: #ffffff;
}

.ts-navbar-account-info {
  display: flex;
  align-items: center;
  color: #ffffff;
  margin: 0 14px 0 auto;
  gap: 6px;
}

.ts-nav-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 36px;
  padding: 0 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  color: #ffffff;
  transition: background 0.2s;
}

.ts-nav-item:hover {
  background: rgba(255, 255, 255, 0.14);
}

.ts-nav-item .icon-smallbell {
  font-size: 18px;
  opacity: 0.85;
}

.ts-coin-item .icon-coin {
  font-size: 17px;
  color: #ffffff;
}

.ts-coin-num {
  font-weight: 600;
  font-size: 13px;
}

.ts-user-dropdown {
  font-weight: 600;
  font-size: 13px;
}

.ts-user-dropdown .icon-dropdown {
  font-size: 12px;
  opacity: 0.9;
}

/* 2. MAIN WORKSPACE BODY */
.ts-monitor-body.fleet-layout {
  position: relative;
  flex: 1 1 auto;
  width: 100%;
  height: calc(100vh - 60px);
  min-height: 0;
  display: flex;
  flex-direction: row;
  align-items: stretch;
  background: #eff2f7;
  padding: 0;
  gap: 0;
  overflow: hidden;
}

.ts-fullscreen-map .ts-monitor-body.fleet-layout {
  height: 100vh;
}

/* 3. FAR-LEFT VERTICAL NAVIGATION RAIL */
.ts-left-rail {
  flex: 0 0 76px;
  width: 76px;
  background: #ffffff;
  border-right: 1px solid #e6ebf5;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 14px 6px;
  gap: 18px;
  box-sizing: border-box;
  z-index: 1010;
  user-select: none;
}

.ts-rail-item {
  width: 62px;
  min-height: 62px;
  border: 0;
  background: transparent;
  border-radius: 8px;
  padding: 8px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  color: #4a597a;
  transition: all 0.2s;
}

.ts-rail-item:hover {
  background: #f2f6fc;
  color: #3b7aff;
}

.ts-rail-item.active {
  background: #14213d;
  color: #ffffff;
  box-shadow: 0 4px 10px rgba(20, 33, 61, 0.28);
}

.ts-rail-icon-wrap .iconfont {
  font-size: 24px;
  line-height: 1;
}

.ts-rail-label {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.15;
  white-space: nowrap;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 4. DUAL LEFT PANELS CARD (Account List + Device List) */
.ts-left-panels-card {
  display: flex;
  flex-direction: row;
  height: calc(100% - 16px);
  margin: 8px 0 8px 8px;
  background: #ffffff;
  border-radius: 6px;
  box-shadow: 0 2px 10px rgba(24, 39, 75, 0.06);
  overflow: hidden;
  flex-shrink: 0;
  position: relative;
  z-index: 1005;
}

.ts-account-col.fleet-sidebar {
  position: relative;
  flex: 0 0 325px;
  width: 325px;
  min-width: 325px;
  border-right: 1px solid #eef1f7;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.ts-device-col.fleet-sidebar {
  position: relative;
  flex: 0 0 325px;
  width: 325px;
  min-width: 325px;
  border-right: 0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.ts-col-header {
  height: 44px;
  min-height: 44px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ts-col-title {
  font-size: 14px;
  font-weight: 700;
  color: #4a597a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Search Inputs & Export Button */
.ts-account-search-row {
  display: flex;
  align-items: center;
  padding: 0 14px 10px;
  gap: 0;
}

.ts-device-search-row {
  padding: 0 14px 10px;
}

.ts-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.ts-input-wrap input {
  width: 100%;
  height: 34px;
  padding: 0 30px 0 10px;
  border: 1px solid #dce2f0;
  border-radius: 4px;
  font-size: 12px;
  color: #262626;
  background: #ffffff;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.2s;
}

.ts-customer-input input {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
  border-right: 0;
}

.ts-input-wrap input::placeholder {
  color: #9ba1b6;
}

.ts-input-wrap input:focus {
  border-color: #3b7aff;
}

.ts-input-suffix {
  position: absolute;
  right: 9px;
  font-size: 14px;
  color: #6c7a96;
  pointer-events: none;
}

.ts-export-btn {
  flex: 0 0 40px;
  width: 40px;
  height: 34px;
  border: 0;
  border-radius: 0 4px 4px 0;
  background: #14213d;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s;
}

.ts-export-btn:hover {
  background: #174e7a;
}

.ts-export-btn .iconfont {
  font-size: 16px;
}

/* Account Tree */
.ts-account-tree-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 2px 8px 14px;
}

.ts-tree-row {
  display: flex;
  align-items: center;
  height: 32px;
  padding: 0 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  color: #4a597a;
  user-select: none;
  transition: background 0.15s;
}

.ts-tree-row:hover {
  background: #f6f8fc;
}

.ts-tree-row.active {
  background: #eaf1ff;
  color: #262626;
  font-weight: 600;
}

.ts-tree-caret {
  width: 14px;
  font-size: 11px;
  color: #4a597a;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-right: 3px;
  transition: transform 0.18s;
}

.ts-tree-caret.collapsed {
  transform: rotate(-90deg);
}

.ts-tree-children {
  padding-left: 18px;
}

.ts-acc-icon {
  font-size: 15px;
  margin-right: 6px;
  flex-shrink: 0;
}

.ts-acc-icon.gold {
  color: #f6ae00;
}

.ts-acc-icon.blue {
  color: #0ea5e9;
}

.ts-tree-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Collapse Chevrons (Middle + Outer) */
.ts-mid-collapse-btn,
.ts-mid-expand-btn {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 12px;
  height: 46px;
  border: 0;
  background: #dce3f0;
  color: #4a597a;
  font-size: 8px;
  border-radius: 6px 0 0 6px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 15;
  transition: background 0.2s;
}

.ts-mid-expand-btn {
  position: relative;
  right: auto;
  top: auto;
  transform: none;
  align-self: center;
  border-radius: 0 6px 6px 0;
}

.ts-mid-collapse-btn:hover,
.ts-mid-expand-btn:hover,
.ts-outer-collapse-btn:hover {
  background: #c7d3ea;
  color: #3b7aff;
}

.ts-outer-collapse-btn {
  align-self: center;
  width: 12px;
  height: 46px;
  border: 0;
  background: #dce3f0;
  color: #4a597a;
  font-size: 8px;
  border-radius: 0 6px 6px 0;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 1006;
  flex-shrink: 0;
  transition: background 0.2s;
}

.ts-outer-collapse-btn.collapsed {
  margin-left: 8px;
}

/* Add Group Button */
.ts-add-group-row {
  padding: 0 14px 10px;
}

.ts-add-group-btn {
  height: 28px;
  padding: 0 10px;
  border: 1px solid #3b7aff;
  border-radius: 4px;
  background: #ffffff;
  color: #3b7aff;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: all 0.2s;
}

.ts-add-group-btn:hover {
  background: #f0f5ff;
}

.ts-add-group-btn .iconfont {
  font-size: 14px;
}

/* Status Filter & Tools Strip */
.ts-status-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 14px 10px;
  gap: 6px;
}

.ts-status-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
}

.ts-stat-pill {
  border: 0;
  background: transparent;
  padding: 3px 6px;
  border-radius: 4px;
  font-size: 12px;
  color: #4a597a;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
  transition: background 0.15s;
}

.ts-stat-pill:hover,
.ts-stat-pill.active {
  background: #e9eef7;
}

.ts-stat-all-txt {
  font-weight: 700;
  color: #303c54;
}

.ts-stat-pill.stat-online .iconfont {
  color: #4bce2f;
  font-size: 13px;
}

.ts-stat-pill.stat-fav .iconfont {
  color: #ff607b;
  font-size: 13px;
}

.ts-stat-pill.stat-offline .iconfont {
  color: #4a597a;
  font-size: 13px;
}

.ts-list-tools {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ts-tool-icon {
  width: 24px;
  height: 24px;
  border: 0;
  background: transparent;
  color: #4a597a;
  border-radius: 4px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
}

.ts-tool-icon:hover,
.ts-tool-icon.active {
  color: #3b7aff;
  background: #f0f5ff;
}

.ts-tool-icon .iconfont {
  font-size: 15px;
}

/* Group Accordion & Scrollable Device Cards */
.ts-group-container {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  margin: 0 10px 8px;
  border-radius: 6px;
  overflow: hidden;
  background: #ffffff;
}

.ts-group-header {
  height: 36px;
  min-height: 36px;
  padding: 0 10px;
  background: #f0f3f9;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: #4a597a;
  font-weight: 500;
}

.ts-group-left {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ts-group-chevron {
  font-size: 12px;
  transition: transform 0.18s;
}

.ts-group-chevron.collapsed {
  transform: rotate(-90deg);
}

.ts-group-right {
  display: flex;
  align-items: center;
  gap: 2px;
}

.ts-devices-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding-top: 2px;
}

.ts-devices-scroll::-webkit-scrollbar,
.ts-account-tree-scroll::-webkit-scrollbar,
.ts-drawer-body::-webkit-scrollbar {
  width: 5px;
}

.ts-devices-scroll::-webkit-scrollbar-thumb,
.ts-account-tree-scroll::-webkit-scrollbar-thumb,
.ts-drawer-body::-webkit-scrollbar-thumb {
  background: #d5dce9;
  border-radius: 4px;
}

/* EXACT DEVICE CARD ([data-v-38dbc3b4] from TrackSolid Pro) */
.ts-devices-item {
  border-bottom: 1px solid #f2f4f9;
}

.ts-device-cont {
  display: flex;
  cursor: pointer;
  justify-content: space-between;
  align-items: flex-start;
  width: 100%;
  box-sizing: border-box;
  padding: 0 4px 10px 2px;
  border-radius: 4px;
  transition: background 0.15s;
}

.ts-device-cont:hover {
  background: #f6f8fc;
}

.ts-device-cont.active {
  background: #e8f0fe;
  box-shadow: inset 3px 0 0 #14213d;
}

.ts-device-cont.active .ts-device-name {
  color: var(--primary-color, #14213d);
  font-weight: 700;
}

.ts-device-lefticon {
  position: relative;
  flex: 0 0 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 14px 10px 0 8px;
  width: 40px;
  height: 40px;
  line-height: 1;
  border-radius: 50%;
  background: var(--onlineColor, #4bce2f);
}

.ts-device-cont.online .ts-device-lefticon {
  background: var(--onlineColor, #4bce2f);
}
.ts-device-cont.parking .ts-device-lefticon {
  background: var(--parkingColor, #f3294c);
}
.ts-device-cont.idling .ts-device-lefticon {
  background: var(--idlingColor, #f6ae00);
}
.ts-device-cont.offline .ts-device-lefticon {
  background: var(--offlineColor, #4a597a);
}
.ts-device-cont.notactive .ts-device-lefticon {
  background: var(--inactiveColor, #c4c8d4);
}

.ts-device-lefticon .iconfont {
  font-size: 24px;
  color: #ffffff;
}

.ts-device-lefticon.has-map-icon {
  background: transparent !important;
  border-radius: 6px;
}

.ts-device-map-icon-img {
  width: 38px;
  height: 38px;
  object-fit: contain;
  display: block;
}
.ts-sidebar-egyptian-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 34px;
}
.ts-sidebar-egyptian-icon :deep(svg),
.ts-sidebar-egyptian-icon :deep(img) {
  max-width: 38px;
  max-height: 34px;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 1px 1.5px rgba(15, 23, 42, 0.16));
}

.ts-device-status-dot {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1.5px solid #ffffff;
  background: var(--onlineColor, #4bce2f);
}
.ts-device-cont.online .ts-device-status-dot { background: var(--onlineColor, #4bce2f); }
.ts-device-cont.parking .ts-device-status-dot { background: var(--parkingColor, #f3294c); }
.ts-device-cont.idling .ts-device-status-dot { background: var(--idlingColor, #f6ae00); }
.ts-device-cont.offline .ts-device-status-dot { background: var(--offlineColor, #4a597a); }
.ts-device-cont.notactive .ts-device-status-dot { background: var(--inactiveColor, #c4c8d4); }

.ts-device-center {
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 1;
  min-width: 0;
  padding-top: 14px;
  overflow: hidden;
}

.ts-device-top {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  margin-bottom: 6px;
}

.ts-device-name {
  padding-right: 8px;
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 700;
  text-align: left;
  font-size: 13.5px;
  line-height: 17px;
  color: #2f3b52;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ts-devices-statetime {
  flex: 0 0 auto;
  line-height: 16px;
  font-size: 12px;
  color: #4a597a;
}

.ts-device-time {
  width: 100%;
  text-align: left;
  color: #9ba1b6;
  font-size: 12px;
  line-height: 14px;
  height: 14px;
  margin-bottom: 6px;
}

.ts-device-foot {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.ts-foot-spacer {
  flex: 1;
}

.ts-device-menu {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ts-card-btn {
  border: 0;
  background: transparent;
  padding: 2px;
  color: #6c7a96;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s;
}

.ts-card-btn .iconfont {
  font-size: 15px;
}

.ts-card-btn:hover {
  color: #3b7aff;
}

.ts-follow-btn .iconfont {
  color: #c4c8d4;
}

.ts-follow-btn.is-follow .iconfont {
  color: #ff607b !important;
}

.ts-eye-btn.is-disabled .iconfont {
  color: #c4c8d4;
}

.ts-device-right {
  width: 24px;
  margin-top: 11px;
  display: flex;
  justify-content: center;
  flex-shrink: 0;
}

.ts-empty-state {
  text-align: center;
  color: #9ba1b6;
  font-size: 12px;
  padding: 28px 10px;
}

/* 5. MAP AREA & FLOATING CONTROLS */
.ts-map-area.dashboard-card {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  height: calc(100% - 16px);
  margin: 8px 8px 8px 6px !important;
  padding: 0 !important;
  border-radius: 6px !important;
  overflow: hidden;
  background: #ffffff;
  box-shadow: 0 2px 10px rgba(24, 39, 75, 0.06);
  position: relative;
}

.ts-fullscreen-map .ts-map-area.dashboard-card,
.ts-map-area.dashboard-card.map-expanded {
  position: fixed;
  inset: 0;
  margin: 0 !important;
  height: 100vh;
  border-radius: 0 !important;
  z-index: 9999;
}

.ts-map-viewport.map-viewport {
  width: 100%;
  height: 100% !important;
  border: 0;
  border-radius: 0;
  position: relative;
}

/* Hide default Leaflet top-right layers widget visually since TrackSolid uses Default dropdown + right rail */
:deep(.leaflet-top.leaflet-right .leaflet-control-layers) {
  display: none;
}

:deep(.leaflet-bottom.leaflet-left) {
  bottom: 6px;
  left: 6px;
}

/* Top-Left Floating Address Search & Map Switcher */
.ts-map-topleft-bar {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ts-map-address-box {
  width: 230px;
  height: 36px;
  background: #ffffff;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.12);
  display: flex;
  align-items: center;
  padding: 0 8px 0 12px;
  box-sizing: border-box;
}

.ts-map-address-box input {
  flex: 1;
  border: 0;
  outline: none;
  font-size: 12px;
  color: #262626;
  background: transparent;
}

.ts-map-address-box input::placeholder {
  color: #9ba1b6;
}

.ts-addr-search-btn {
  border: 0;
  background: transparent;
  color: #3b7aff;
  cursor: pointer;
  padding: 4px;
  display: inline-flex;
  align-items: center;
}

.ts-map-layer-select-wrap {
  position: relative;
}

.ts-map-layer-select {
  height: 36px;
  min-width: 96px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.12);
  color: #4a597a;
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
}

.ts-map-layer-dropdown {
  position: absolute;
  top: 42px;
  left: 0;
  width: 215px;
  background: #ffffff;
  border-radius: 6px;
  box-shadow: 0 6px 20px rgba(24, 39, 75, 0.16);
  padding: 8px;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ts-layer-group-label {
  font-size: 11px;
  font-weight: 700;
  color: #9ba1b6;
  padding: 4px 8px 2px;
}

.ts-layer-opt {
  border: 0;
  background: transparent;
  text-align: left;
  padding: 7px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: #4a597a;
  cursor: pointer;
}

.ts-layer-opt:hover,
.ts-layer-opt.active {
  background: #eaf1ff;
  color: #3b7aff;
  font-weight: 600;
}

.ts-layer-divider {
  height: 1px;
  background: #eef1f7;
  margin: 4px 0;
}

.ts-layer-check {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 8px;
  font-size: 12px;
  color: #4a597a;
  cursor: pointer;
}

/* Top-Right Vertical Map Control Stack */
.ts-map-right-controls {
  position: absolute;
  top: 18px;
  right: 14px;
  z-index: 650;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transition: right 0.2s ease;
}

.ts-map-right-controls.shifted-left {
  right: 378px;
}

.ts-map-ctrl-btn {
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 4px;
  background: #ffffff;
  color: #4a597a;
  box-shadow: 0 2px 6px rgba(24, 39, 75, 0.14);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: all 0.15s;
}

.ts-map-ctrl-btn .iconfont {
  font-size: 17px;
}

.ts-map-ctrl-btn:hover {
  color: #3b7aff;
}

.ts-map-ctrl-btn.is-checked {
  background: #14213d;
  color: #ffffff;
}

.ts-map-ctrl-btn.is-disabled,
.ts-map-ctrl-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
  background: #f5f7fa;
  color: #9ba1b6;
}

.ts-map-zoom-box {
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 4px;
  box-shadow: 0 2px 6px rgba(24, 39, 75, 0.14);
  overflow: hidden;
  margin-top: 2px;
}

.ts-zoom-btn {
  width: 34px;
  height: 34px;
  border: 0;
  background: #ffffff;
  color: #4a597a;
  font-size: 20px;
  font-weight: 500;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ts-zoom-btn:first-child {
  border-bottom: 1px solid #eef1f7;
}

.ts-zoom-btn:hover {
  color: #3b7aff;
  background: #f6f8fc;
}

/* Bottom-Left Refresh Pill */
.ts-refresh-pill {
  position: absolute;
  left: 12px;
  bottom: 52px;
  z-index: 1000;
  height: 32px;
  min-width: 78px;
  padding: 0 12px;
  background: #ffffff;
  border-radius: 4px;
  box-shadow: 0 2px 6px rgba(24, 39, 75, 0.14);
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: #4a597a;
  user-select: none;
}

.ts-refresh-pill .iconfont {
  font-size: 11px;
  color: #9ba1b6;
}

/* 6. RIGHT SLIDE-OVER VEHICLE DETAILS & DASHBOARD SETTINGS DRAWER (ts_03 & ts_04) */
.ts-detail-drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 365px;
  min-width: 365px;
  background: #f7f9fc;
  border-left: 1px solid #e6ebf5;
  box-shadow: -4px 0 16px rgba(24, 39, 75, 0.1);
  z-index: 1050;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* Vehicle Name Labels on Map (toggled via Scene Settings / Toolbox / Global Settings) */
/* Note: Do NOT override Leaflet's .leaflet-marker-icon position: absolute on .fleet-truck-marker */
:deep(.ts-marker-label) {
  display: none;
  position: absolute;
  top: 46px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.94);
  color: #1f2d4d;
  border: 1px solid rgba(59, 122, 255, 0.45);
  border-radius: 3px;
  padding: 1px 5px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
  pointer-events: none;
  z-index: 600;
}
.ts-show-map-labels :deep(.ts-marker-label) {
  display: block;
}

.ts-drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 16px 10px;
  background: #ffffff;
  border-bottom: 1px solid #f0f2f7;
}

.ts-drawer-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ts-drawer-name {
  font-size: 14px;
  font-weight: 700;
  color: #2f3b52;
}

.ts-drawer-imei {
  font-size: 12px;
  color: #9ba1b6;
}

.ts-drawer-close {
  border: 0;
  background: transparent;
  color: #6c7a96;
  cursor: pointer;
  padding: 4px;
}

.ts-drawer-close:hover {
  color: #2f3b52;
}

.ts-drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ts-detail-card {
  background: #ffffff;
  border: 1px solid #edf0f7;
  border-radius: 8px;
  padding: 12px 14px;
}

.ts-status-banner-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ts-status-banner-left {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ts-banner-arrow {
  font-size: 18px;
  color: #4bce2f;
}

.ts-status-banner-left.parking .ts-banner-arrow { color: #f3294c; }
.ts-status-banner-left.idling .ts-banner-arrow { color: #f6ae00; }
.ts-status-banner-left.offline .ts-banner-arrow { color: #4a597a; }

.ts-banner-state {
  font-size: 15px;
  font-weight: 700;
  color: #2f3b52;
}

.ts-banner-acc {
  font-size: 12px;
  color: #6c7a96;
}

.ts-status-banner-speed {
  display: flex;
  align-items: baseline;
  gap: 3px;
  color: #2f3b52;
}

.ts-status-banner-speed strong {
  font-size: 16px;
  font-weight: 700;
}

.ts-status-banner-speed span {
  font-size: 12px;
  color: #6c7a96;
}

.ts-field-label {
  font-size: 12px;
  color: #6c7a96;
  margin-bottom: 6px;
}

.ts-address-val {
  font-size: 13px;
  font-weight: 700;
  color: #2f3b52;
  line-height: 1.5;
  margin-bottom: 12px;
}

.ts-coord-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.ts-coord-header .ts-field-label {
  margin-bottom: 0;
}

.ts-unit-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6c7a96;
  cursor: pointer;
  user-select: none;
}

.ts-switch-track {
  width: 30px;
  height: 16px;
  border-radius: 10px;
  background: #c4c8d4;
  position: relative;
  transition: background 0.2s;
}

.ts-switch-track.on {
  background: #14213d;
}

.ts-switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #ffffff;
  transition: left 0.2s;
}

.ts-switch-track.on .ts-switch-thumb {
  left: 16px;
}

.ts-coord-val {
  font-size: 13px;
  font-weight: 700;
  color: #2f3b52;
}

.ts-card-section-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 700;
  color: #2f3b52;
}

.ts-kv-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ts-kv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

.ts-kv-row > span {
  color: #6c7a96;
}

.ts-kv-row > strong {
  color: #2f3b52;
  font-weight: 700;
  text-align: right;
}

.ts-signal-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ts-signal-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
}

.ts-signal-bars i {
  display: block;
  width: 3px;
  background: #dce2f0;
  border-radius: 1px;
}
.ts-signal-bars i:nth-child(1) { height: 4px; }
.ts-signal-bars i:nth-child(2) { height: 6px; }
.ts-signal-bars i:nth-child(3) { height: 9px; }
.ts-signal-bars i:nth-child(4) { height: 12px; }

.ts-signal-bars.bars-1 i:nth-child(-n+1) { background: #f3294c; }
.ts-signal-bars.bars-2 i:nth-child(-n+2) { background: #f6ae00; }
.ts-signal-bars.bars-3 i:nth-child(-n+3),
.ts-signal-bars.bars-4 i { background: #4bce2f; }

.ts-drawer-footer {
  background: #ffffff;
  border-top: 1px solid #eef1f7;
  padding: 10px 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ts-drawer-actions {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 2px;
}

.ts-act-item {
  border: 0;
  background: transparent;
  padding: 4px 2px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: #3b7aff;
  cursor: pointer;
  font-size: 11px;
}

.ts-act-item .iconfont {
  font-size: 18px;
}

.ts-act-item:disabled,
.ts-act-item.disabled {
  color: #c4c8d4;
  cursor: not-allowed;
}

.ts-act-item span {
  color: #4a597a;
}

.ts-act-item:disabled span {
  color: #c4c8d4;
}

.ts-dashboard-btn-row {
  display: flex;
  justify-content: center;
}

.ts-dashboard-setting-btn {
  height: 32px;
  padding: 0 22px;
  border: 0;
  border-radius: 4px;
  background: #14213d;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s;
}

.ts-dashboard-setting-btn:hover {
  background: #174e7a;
}

/* 7. LEAFLET POPUP STYLING */
:deep(.leaflet-popup-content-wrapper) {
  border-radius: 8px;
  box-shadow: 0 6px 20px rgba(24, 39, 75, 0.18);
  border: 1px solid #e6ebf5;
  padding: 0;
}

:deep(.ts-leaflet-popup) {
  min-width: 245px;
  font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
}

:deep(.ts-popup-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: #14213d;
  color: #ffffff;
  font-size: 13px;
}

:deep(.ts-popup-acc-tag) {
  background: rgba(255, 255, 255, 0.2);
  padding: 2px 7px;
  border-radius: 10px;
  font-size: 11px;
}

:deep(.ts-popup-rows) {
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: #4a597a;
  background: #ffffff;
}

:deep(.ts-popup-rows > div) {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  line-height: 1.45;
}

:deep(.ts-popup-rows strong) {
  color: #2f3b52;
  font-weight: 600;
  text-align: left;
}

@media (max-width: 1024px) {
  .ts-navbar-list > li {
    padding: 0 10px;
    font-size: 13px;
  }
  .ts-account-col.fleet-sidebar {
    flex: 0 0 205px;
    width: 205px;
    min-width: 205px;
  }
  .ts-device-col.fleet-sidebar {
    flex: 0 0 285px;
    width: 285px;
    min-width: 285px;
  }
}

/* ============================================================================
   PHASE 2 FUNCTIONAL MODALS, POPOVERS, SUBPAGES, & DASHBOARD SETTINGS DRAWER
   ============================================================================ */

.ts-tree-row {
  position: relative;
}
.ts-tree-actions {
  margin-left: auto;
  display: none;
  align-items: center;
  gap: 2px;
}
.ts-tree-row:hover .ts-tree-actions {
  display: inline-flex;
}
.ts-tree-act-btn {
  border: 0;
  background: transparent;
  color: #6c7a96;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 3px;
  display: inline-flex;
  align-items: center;
}
.ts-tree-act-btn:hover {
  color: #3b7aff;
  background: #e1ebff;
}
.ts-tree-act-btn .iconfont {
  font-size: 13px;
}

.ts-clear-input-btn {
  position: absolute;
  right: 7px;
  border: 0;
  background: transparent;
  color: #9ba1b6;
  font-size: 16px;
  cursor: pointer;
  line-height: 1;
}
.ts-clear-input-btn:hover { color: #4a597a; }

/* Popovers */
.ts-global-search-anchor,
.ts-nav-anchor,
.ts-inline-pop-anchor {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.ts-top-popover {
  position: absolute;
  top: 46px;
  right: 0;
  background: #ffffff;
  color: #2f3b52;
  border-radius: 8px;
  box-shadow: 0 8px 28px rgba(24, 39, 75, 0.2);
  border: 1px solid #e6ebf5;
  padding: 12px;
  z-index: 2200;
  min-width: 300px;
}
.ts-global-search-pop {
  left: 0;
  right: auto;
  width: 350px;
}
.ts-bell-pop {
  width: 340px;
}
.ts-user-menu-pop {
  width: 240px;
  padding: 8px;
}
.ts-user-menu-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 10px;
  border-bottom: 1px solid #eef1f7;
  margin-bottom: 4px;
}
.ts-user-menu-head strong { display: block; font-size: 13px; color: #2f3b52; }
.ts-user-menu-head small { font-size: 11px; color: #9ba1b6; }

.ts-bell-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ff4d4f;
  margin-left: -4px;
  margin-top: -10px;
}

.ts-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 13px;
}
.ts-pop-close {
  border: 0;
  background: transparent;
  font-size: 18px;
  color: #6c7a96;
  cursor: pointer;
  line-height: 1;
}
.ts-pop-note,
.ts-rail-notice {
  font-size: 11.5px;
  line-height: 1.45;
  color: #5a6987;
  background: #f3f6fc;
  border: 1px solid #e2e8f5;
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 8px;
}
.ts-global-results {
  max-height: 280px;
  overflow-y: auto;
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ts-global-hit {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 5px;
  cursor: pointer;
}
.ts-global-hit:hover { background: #f3f7ff; }
.ts-global-hit strong { display: block; font-size: 12.5px; color: #2f3b52; }
.ts-global-hit small { font-size: 11px; color: #9ba1b6; }
.ts-pop-empty { text-align: center; font-size: 12px; color: #9ba1b6; padding: 14px; }

.ts-hit-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 10px;
  color: #fff;
  background: #4a597a;
  white-space: nowrap;
}
.ts-hit-badge.online { background: #4bce2f; }
.ts-hit-badge.parking { background: #f3294c; }
.ts-hit-badge.idling { background: #f6ae00; }
.ts-hit-badge.offline { background: #4a597a; }

.ts-mini-popover {
  position: absolute;
  top: 28px;
  right: 0;
  background: #ffffff;
  border: 1px solid #e2e8f5;
  border-radius: 6px;
  box-shadow: 0 6px 20px rgba(24, 39, 75, 0.16);
  padding: 8px;
  z-index: 2100;
  min-width: 185px;
}
.ts-filter-popover { width: 225px; padding: 10px 12px; }
.ts-refresh-pop { bottom: 36px; top: auto; left: 0; right: auto; min-width: 130px; }
.ts-mini-pop-title {
  font-size: 12px;
  font-weight: 700;
  color: #2f3b52;
  margin-bottom: 8px;
}
.ts-mini-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #5a6987;
}
.ts-mini-field input,
.ts-mini-field select,
.ts-modal-input {
  height: 32px;
  padding: 0 9px;
  border: 1px solid #dce2f0;
  border-radius: 4px;
  font-size: 12px;
  color: #2f3b52;
  background: #fff;
  outline: none;
  box-sizing: border-box;
  width: 100%;
}
.ts-mini-field input:disabled {
  background: #f5f7fb;
  color: #7d8aa3;
}
.ts-mini-field input:focus,
.ts-mini-field select:focus,
.ts-modal-input:focus {
  border-color: #3b7aff;
}
.ts-mini-pop-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 6px;
}

.ts-menu-row {
  width: 100%;
  border: 0;
  background: transparent;
  padding: 7px 10px;
  border-radius: 4px;
  font-size: 12px;
  color: #2f3b52;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.ts-menu-row:hover,
.ts-menu-row.active {
  background: #eef4ff;
  color: #3b7aff;
}
.ts-menu-row.danger { color: #f3294c; }
.ts-menu-row.disabled,
.ts-menu-row:disabled {
  color: #b7c0d1;
  cursor: not-allowed;
  background: transparent;
}

.ts-group-block {
  margin-bottom: 6px;
}

/* Dashboard Setting Drawer (ts_04_dashboard_settings.png) */
.ts-dash-settings-drawer {
  background: #ffffff !important;
}
.ts-dash-tip-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 14px 16px 10px;
  font-size: 12px;
  color: #4a597a;
  border-bottom: 1px solid #f0f2f7;
}
.ts-info-badge {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #4a597a;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ts-dash-sec-block {
  border-bottom: 1px solid #f0f2f7;
  padding-bottom: 8px;
}
.ts-dash-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 4px;
}
.ts-dash-sec-left {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  color: #2f3b52;
  cursor: pointer;
}
.ts-dash-sec-order {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.ts-order-btn {
  border: 1px solid #e2e8f5;
  background: #fff;
  color: #4a597a;
  border-radius: 3px;
  width: 20px;
  height: 20px;
  font-size: 11px;
  cursor: pointer;
  padding: 0;
}
.ts-order-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.ts-grip-dots { color: #6c7a96; font-size: 13px; letter-spacing: -1px; margin-left: 2px; }
.ts-dash-fields-list {
  padding: 4px 0 4px 28px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ts-dash-field-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #4a597a;
  cursor: pointer;
}
.ts-dash-footer {
  padding: 10px 16px;
  border-top: 1px solid #eef1f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
}
.ts-dash-footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Left Rail Single Panels */
.ts-single-rail-panel {
  width: 355px;
  flex-direction: column;
}
.ts-rail-body-pad {
  padding: 4px 14px 14px;
  overflow-y: auto;
  flex: 1;
}
.ts-rail-filter-bar {
  display: flex;
  gap: 4px;
  padding: 0 12px 8px;
}
.ts-alert-card {
  border: 1px solid #e8edf7;
  border-radius: 6px;
  padding: 9px 10px;
  margin-bottom: 7px;
  cursor: pointer;
  background: #fff;
}
.ts-alert-card:hover { background: #f6f9ff; border-color: #c8d8ff; }
.ts-alert-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12.5px; color: #2f3b52; }
.ts-alert-sub { font-size: 12px; color: #4a597a; margin: 4px 0; }
.ts-alert-meta { font-size: 11px; color: #9ba1b6; }

/* Top-Nav Subpages (Device, Account, Report, Fleet, Video) */
.ts-subpage-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 10px;
  padding: 10px;
  background: #eff2f7;
  overflow: hidden;
}
.ts-subpage-tree {
  width: 250px;
  flex: 0 0 250px;
  background: #fff;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.05);
}
.ts-subpage-main {
  flex: 1;
  min-width: 0;
  background: #fff;
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.05);
}
.ts-subpage-filterbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.ts-readonly-pill {
  margin-left: auto;
  font-size: 11px;
  color: #5a6987;
  background: #f1f5fc;
  border: 1px solid #dde5f4;
  padding: 4px 10px;
  border-radius: 12px;
}
.ts-table-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid #eef1f7;
  border-radius: 4px;
}
.ts-data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.ts-data-table th {
  position: sticky;
  top: 0;
  background: #f5f7fb;
  color: #4a597a;
  font-weight: 700;
  text-align: left;
  padding: 10px 10px;
  border-bottom: 1px solid #e5eaf3;
  white-space: nowrap;
}
.ts-data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid #f1f4f9;
  color: #2f3b52;
  white-space: nowrap;
}
.ts-data-table tr:hover td { background: #f8faff; }
.ts-table-actions { display: flex; gap: 8px; }

.ts-kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(120px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.ts-kpi-card {
  background: #f7f9fc;
  border: 1px solid #e6ecf7;
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ts-kpi-card span { font-size: 12px; color: #6c7a96; }
.ts-kpi-card strong { font-size: 24px; color: #2f3b52; }
.ts-kpi-card.online strong { color: #4bce2f; }
.ts-kpi-card.moving strong { color: #3b7aff; }
.ts-kpi-card.parking strong { color: #f3294c; }
.ts-fleet-panels-row { display: flex; gap: 14px; overflow-y: auto; }

/* Modals & Buttons */
.ts-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.42);
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}
.ts-modal-dialog {
  width: 100%;
  max-width: 580px;
  background: #ffffff;
  border-radius: 8px;
  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.25);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.ts-modal-header {
  padding: 14px 18px;
  border-bottom: 1px solid #eef1f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  color: #2f3b52;
}
.ts-modal-tabs {
  display: flex;
  gap: 18px;
  padding: 0 18px;
  border-bottom: 1px solid #eef1f7;
}
.ts-modal-tabs button {
  border: 0;
  background: transparent;
  padding: 10px 2px;
  font-size: 13px;
  color: #6c7a96;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}
.ts-modal-tabs button.active {
  color: #3b7aff;
  border-bottom-color: #3b7aff;
  font-weight: 600;
}
.ts-modal-body {
  padding: 16px 18px;
  max-height: 68vh;
  overflow-y: auto;
}
.ts-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}
.ts-modal-footer {
  padding: 12px 18px;
  border-top: 1px solid #eef1f7;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ts-btn-primary {
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 4px;
  background: #14213d;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ts-btn-primary:hover { background: #174e7a; }
.ts-btn-ghost {
  height: 32px;
  padding: 0 14px;
  border: 1px solid #dce2f0;
  border-radius: 4px;
  background: #fff;
  color: #4a597a;
  font-size: 12px;
  cursor: pointer;
}
.ts-btn-ghost:hover { border-color: #3b7aff; color: #3b7aff; }
.ts-link-btn {
  border: 0;
  background: transparent;
  color: #3b7aff;
  font-size: 12px;
  cursor: pointer;
  padding: 2px 4px;
}
.ts-link-btn:hover { text-decoration: underline; }
.ts-link-btn.muted,
.ts-link-btn:disabled {
  color: #b7c0d1;
  cursor: not-allowed;
  text-decoration: none;
}

.ts-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(30, 41, 59, 0.92);
  color: #ffffff;
  font-size: 12.5px;
  padding: 8px 18px;
  border-radius: 20px;
  z-index: 4000;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
}


/* Exact Parity Styles (Bell Tabs, Map Toolbox Popper, Device 3-Col Batch Ribbon, Report Cards, Fleet Hero, Global Settings, App Icon Picker) */
.ts-alarm-option-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid #eef1f7;
  font-size: 13px;
}
.ts-alarm-tab {
  color: #6c7a96;
  cursor: pointer;
  font-weight: 500;
}
.ts-alarm-tab.active {
  color: #3b7aff;
  font-weight: 700;
}
.ts-alarm-sep { color: #dce2f0; }
.ts-alarm-more-foot {
  border-top: 1px solid #eef1f7;
  padding-top: 8px;
  margin-top: 6px;
  text-align: center;
}

.ts-map-toolbox-anchor {
  position: relative;
}
.ts-map-toolbox-popper {
  position: absolute;
  right: 42px;
  top: 0;
  display: flex;
  flex-direction: row;
  gap: 6px;
  background: #ffffff;
  padding: 4px;
  border-radius: 6px;
  box-shadow: 0 4px 14px rgba(24, 39, 75, 0.16);
}

.ts-dev-batch-ribbon {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid #f0f2f7;
  border-bottom: 1px solid #f0f2f7;
  margin-bottom: 10px;
}
.ts-batch-col {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
  border-right: 1px solid #f0f2f7;
  padding-right: 8px;
}
.ts-batch-col:last-child { border-right: 0; padding-right: 0; }
.ts-batch-btn {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: #ebf2ff;
  color: #8ea9e6;
  font-size: 12px;
  cursor: not-allowed;
}
.ts-batch-btn.active-local {
  background: #14213d;
  color: #ffffff;
  cursor: pointer;
}
.ts-batch-btn.active-local:hover { background: #174e7a; }
.ts-table-export-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.ts-saved-report-card {
  border: 1px solid #e6ebf5;
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 8px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: #fff;
}
.ts-saved-report-card:hover,
.ts-saved-report-card.active {
  border-color: #3b7aff;
  background: #f5f9ff;
}
.ts-saved-report-card strong { font-size: 13px; color: #2f3b52; }
.ts-saved-report-card small { font-size: 11px; color: #9ba1b6; }

.ts-fleet-top-cards {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr 1fr;
  gap: 12px;
}
.ts-fleet-hero-card {
  background: linear-gradient(135deg, #14213d 0%, #174e7a 100%);
  color: #ffffff;
  border-radius: 8px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 126px;
}
.ts-hero-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.ts-hero-cols span { display: block; font-size: 12.5px; opacity: 0.9; margin-bottom: 10px; }
.ts-hero-cols strong { font-size: 28px; display: inline-flex; align-items: center; gap: 8px; }
.ts-hero-date { font-size: 11.5px; opacity: 0.85; margin-top: 12px; }

.ts-fleet-metric-card {
  background: #ffffff;
  border-radius: 8px;
  padding: 18px;
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.05);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 126px;
}
.ts-metric-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; color: #4a597a; }
.ts-metric-val { font-size: 24px; color: #2f3b52; margin: 10px 0; }
.ts-metric-chip { align-self: flex-start; font-size: 11px; color: #3b7aff; background: #eef4ff; padding: 3px 10px; border-radius: 4px; }

.ts-gs-group-hdr {
  background: #3b7aff;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 14px;
  border-radius: 6px;
  margin-bottom: 6px;
}
.ts-profile-form {
  max-width: 580px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ts-pf-row {
  display: grid;
  grid-template-columns: 165px 1fr;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: #4a597a;
}
.ts-pf-row > label { text-align: right; }
.ts-pf-row input[type="text"],
.ts-pf-row select {
  height: 36px;
  padding: 0 12px;
  border: 1px solid #dce2f0;
  border-radius: 4px;
  font-size: 13px;
  color: #2f3b52;
  background: #fff;
}
.ts-pf-row input:disabled { background: #f5f7fb; color: #8c96ad; }
.ts-radio-row { display: flex; gap: 18px; align-items: center; }
.ts-radio-row label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }

.ts-app-icon-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}
.ts-app-icon-chip {
  width: 34px;
  height: 34px;
  border-radius: 6px;
  border: 1px solid #e2e8f5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #9ba1b6;
  background: #f8faff;
}
.ts-app-icon-chip.current {
  border-color: #3b7aff;
  background: #eaf1ff;
  color: #3b7aff;
}
.ts-app-icon-chip .iconfont { font-size: 18px; }

/* Full Historical Track Playback Styles */
.ts-playback-sidebar {
  width: 325px;
  min-width: 325px;
}
.ts-playback-scroll {
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}
.ts-pb-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.ts-pb-trip-card {
  background: #ffffff;
  border: 1px solid #e6ebf5;
  border-radius: 6px;
  padding: 8px 10px;
  margin-bottom: 6px;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.ts-pb-trip-card:hover {
  border-color: #14213d;
  background: #f5f8ff;
}
.ts-pb-trip-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #1f2d4d;
  margin-bottom: 3px;
}
.ts-pb-trip-time {
  font-size: 11px;
  color: #6c7a96;
}
.ts-pb-player-bar {
  position: absolute;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  z-index: 1080;
  width: min(680px, calc(100% - 140px));
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #dce2f0;
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(20, 33, 61, 0.22);
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ts-pb-player-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ts-pb-icon-btn {
  height: 28px;
  min-width: 30px;
  padding: 0 8px;
  border: 1px solid #dce2f0;
  border-radius: 4px;
  background: #ffffff;
  color: #14213d;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}
.ts-pb-icon-btn.primary {
  background: #14213d;
  border-color: #14213d;
  color: #ffffff;
}
.ts-pb-speed-sel {
  height: 28px;
  border: 1px solid #dce2f0;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  color: #1f2d4d;
  background: #ffffff;
}
.ts-pb-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #4a597a;
  margin-left: auto;
  cursor: pointer;
}
.ts-pb-slider-wrap {
  width: 100%;
}
.ts-pb-slider {
  width: 100%;
  accent-color: #14213d;
  cursor: pointer;
}
.ts-pb-readouts {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #4a597a;
  gap: 8px;
  flex-wrap: wrap;
}
.ts-pb-details-drawer {
  position: absolute;
  left: 12px;
  right: 60px;
  bottom: 122px;
  height: 230px;
  z-index: 1075;
  background: #ffffff;
  border: 1px solid #dce2f0;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(20, 33, 61, 0.22);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.ts-pb-details-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid #eef1f6;
  font-size: 13px;
  color: #1f2d4d;
  background: #f8fafd;
}
.ts-pb-details-table-wrap {
  flex: 1;
  overflow: auto;
}
.ts-pb-active-row {
  background: #e8f0fe !important;
  font-weight: 600;
}
:deep(.ts-pb-pin-wrap) {
  background: transparent;
  border: 0;
}
:deep(.ts-pb-pin) {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  color: #ffffff;
  font-weight: 700;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
}
:deep(.ts-pb-pin.start) { background: #4bce2f; }
:deep(.ts-pb-pin.end) { background: #f3294c; }
:deep(.ts-pb-pin.stop) { background: #14213d; font-size: 10px; }

/* =====================================================================
   LANGUAGE SWITCHER (English / العربية) & COMPLETE RTL LAYOUT SUPPORT
   ===================================================================== */
.ts-lang-switcher {
  display: inline-flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
  margin-inline-end: 8px;
}
.ts-lang-btn {
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.85);
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  line-height: 1.2;
  transition: background 0.15s ease, color 0.15s ease;
  white-space: nowrap;
}
.ts-lang-btn:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.14);
}
.ts-lang-btn.active {
  background: #ffffff;
  color: #14213d;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}

/* Keep Leaflet map internals LTR so panning/tiles/coordinates never invert */
.ts-web-main-frame.is-rtl .leaflet-map-container {
  direction: ltr;
}
.ts-web-main-frame.is-rtl .leaflet-popup-content {
  direction: rtl;
  text-align: right;
}

/* Keep coordinates, timestamps, IMEI, and phone/ID codes readable LTR inside RTL */
.ts-web-main-frame.is-rtl .ts-coord-val,
.ts-web-main-frame.is-rtl .ts-device-time,
.ts-web-main-frame.is-rtl .ts-drawer-imei,
.ts-web-main-frame.is-rtl code {
  direction: ltr;
  unicode-bidi: isolate;
}

/* RTL Top Header & Popovers */
.ts-web-main-frame.is-rtl {
  font-family: "Segoe UI", "Tahoma", "Cairo", Arial, sans-serif;
}
.ts-web-main-frame.is-rtl .ts-navbar-account-info {
  margin-left: 0;
  margin-right: auto;
}
.ts-web-main-frame.is-rtl .ts-top-popover {
  right: auto;
  left: 0;
}
.ts-web-main-frame.is-rtl .ts-global-search-pop {
  left: auto;
  right: 0;
}

/* RTL Left Rail, Account List & Device List */
.ts-web-main-frame.is-rtl .ts-tree-children {
  padding-left: 0;
  padding-right: 16px;
}
.ts-web-main-frame.is-rtl .ts-input-wrap input {
  padding-left: 28px;
  padding-right: 10px;
}
.ts-web-main-frame.is-rtl .ts-input-suffix,
.ts-web-main-frame.is-rtl .ts-clear-input-btn {
  right: auto;
  left: 8px;
}
.ts-web-main-frame.is-rtl .ts-mid-collapse-btn,
.ts-web-main-frame.is-rtl .ts-mid-expand-btn {
  right: auto;
  left: -10px;
  transform: scaleX(-1);
}
.ts-web-main-frame.is-rtl .ts-outer-collapse-btn {
  left: auto;
  transform: scaleX(-1);
}
.ts-web-main-frame.is-rtl .ts-device-status-dot {
  right: auto;
  left: 0;
}
.ts-web-main-frame.is-rtl .ts-row-menu,
.ts-web-main-frame.is-rtl .ts-filter-popover,
.ts-web-main-frame.is-rtl .ts-sort-popover {
  right: auto;
  left: 0;
}

/* RTL Map Floating Controls & Drawers */
.ts-web-main-frame.is-rtl .ts-map-topleft-bar {
  left: auto;
  right: 14px;
}
.ts-web-main-frame.is-rtl .ts-map-right-controls {
  right: auto;
  left: 14px;
}
.ts-web-main-frame.is-rtl .ts-map-right-controls.shifted-left {
  right: auto;
  left: 374px;
}
.ts-web-main-frame.is-rtl .ts-map-toolbox-popper {
  right: auto;
  left: 44px;
}
.ts-web-main-frame.is-rtl .ts-refresh-pill {
  left: auto;
  right: 14px;
}
.ts-web-main-frame.is-rtl .ts-detail-drawer {
  right: auto;
  left: 0;
  border-left: 0;
  border-right: 1px solid #e4e9f2;
}
.ts-web-main-frame.is-rtl .ts-data-table th,
.ts-web-main-frame.is-rtl .ts-data-table td {
  text-align: right;
}
.ts-web-main-frame.is-rtl .ts-menu-row {
  text-align: right;
}

/* Fuel-parity Edit Vehicle Info Modal & Plate Badge Styles */
.ts-device-name-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

.ts-vehicle-plate-badge,
:deep(.ts-vehicle-plate-badge) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 1px 6px;
  border-radius: 4px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
  font-family: var(--font-mono, ui-monospace, Consolas, monospace);
  font-size: 11px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: 0.03em;
  white-space: nowrap;
  flex-shrink: 0;
}

:deep(.ts-popup-title-wrap) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}

:deep(.ts-popup-veh-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
  overflow: hidden;
}

:deep(.ts-popup-veh-icon svg),
:deep(.ts-popup-veh-icon img) {
  max-height: 18px;
  width: auto;
  display: block;
}

.ts-add-member-modal {
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.28);
  border: 1px solid #e2e8f0;
  overflow: hidden;
  color: #0f172a;
}

.ts-add-member-modal .ts-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px;
  background: #14213d;
  color: #ffffff;
  font-size: 14px;
}

.ts-add-member-modal .ts-modal-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
}

.ts-add-member-modal .ts-modal-close {
  border: 0;
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.ts-add-member-modal .ts-modal-body {
  padding: 14px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ts-add-member-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ts-veh-type-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.ts-veh-type-opt {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 4px;
  border-radius: 7px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}

.ts-veh-type-opt:hover {
  border-color: #93c5fd;
  background: #f8fafc;
}

.ts-veh-type-opt.active {
  border-color: #2563eb;
  background: #eff6ff;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15);
}

.ts-veh-type-opt-icon {
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 1px 1.5px rgba(15, 23, 42, 0.2));
}

.ts-veh-type-opt-icon :deep(svg),
.ts-veh-type-opt-icon :deep(img) {
  max-width: 44px;
  max-height: 34px;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}

.ts-veh-type-opt-label {
  font-size: 10.5px;
  font-weight: 600;
  color: #334155;
  text-align: center;
  line-height: 1.2;
}

.ts-veh-type-opt.active .ts-veh-type-opt-label {
  color: #1d4ed8;
}

.ts-edit-form-error {
  padding: 8px 10px;
  border-radius: 6px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 12px;
  font-weight: 600;
}

/* Default Expanded Account Hierarchy Tree (Sub-Account -> Vehicles) */
.ts-tree-subaccount-group {
  display: flex;
  flex-direction: column;
}

.ts-tree-vehicles {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 2px 0 4px 0;
  margin-left: 0;
  border-left: 0;
  border-top: 1px solid #eef2f7;
  background: #ffffff;
}

.ts-web-main-frame.is-rtl .ts-tree-vehicles {
  padding: 2px 0 4px 0;
  margin-left: 0;
  margin-right: 0;
  border-left: 0;
  border-right: 0;
}

.ts-tree-full-card .ts-device-cont {
  padding: 6px 4px 10px 6px;
}

.ts-daily-route-status {
  height: 36px;
  padding: 0 10px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.12);
  color: #475569;
  font-size: 11.5px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ts-daily-route-status.is-error {
  color: #b91c1c;
  border: 1px solid #fecaca;
}

.ts-route-retry-btn {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #1e293b;
  border-radius: 4px;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.ts-tree-vehicle-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}

.ts-web-main-frame.is-rtl .ts-tree-vehicle-row {
  text-align: right;
}

.ts-tree-vehicle-row:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.ts-tree-vehicle-row.active {
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 600;
}

.ts-tree-veh-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #94a3b8;
  flex-shrink: 0;
}

.ts-tree-veh-dot.online {
  background: #16a34a;
}

.ts-tree-veh-dot.idling {
  background: #f59e0b;
}

.ts-tree-veh-dot.parking {
  background: #64748b;
}

.ts-tree-veh-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ts-tree-veh-plate {
  font-size: 10px;
  padding: 0 5px;
}

.ts-tree-empty-sub {
  padding: 4px 8px;
  font-size: 11px;
  color: #94a3b8;
  font-style: italic;
}
</style>

<style>
/* Quiet Precision Telematics Shell & Report Layout (shared across Overview & GpsProductionReports) */
.gr-shell { display: flex; flex: 1 1 auto; min-width: 0; height: 100%; width: 100%; background: var(--awa-bg, #F7F8FA); color: var(--awa-ink, #14213D); overflow: hidden; font-size: 13px; position: relative; font-family: var(--awa-font-sans, 'Rubik', 'Cairo', system-ui, sans-serif); }
.gr-nav { width: 244px; flex: 0 0 244px; background: var(--awa-surface, #FFFFFF); border-inline-end: 1px solid var(--awa-line, #E6EBF1); display: flex; flex-direction: column; transition: width .18s ease, flex-basis .18s ease; }
.gr-shell.nav-collapsed .gr-nav { width: 64px; flex: 0 0 64px; }
.gr-shell.nav-collapsed .gr-item { justify-content: center; padding: 8px 6px; position: relative; }
.gr-nav-head { padding: 16px 16px 12px; border-bottom: 1px solid var(--awa-line, #E6EBF1); }
.gr-nav-title { display: flex; align-items: center; gap: 8px; }
.gr-nav-title h2 { margin: 0; font-size: 14.5px; font-weight: 600; color: var(--awa-ink, #14213D); letter-spacing: -0.015em; }
.gr-nav-sub { margin: 4px 0 0; font-size: 11.5px; color: var(--awa-ink-muted, #52617A); }
.gr-badge { background: var(--awa-royal, #283A88); color: #fff; font-size: 10px; font-weight: 600; padding: 2px 7px; border-radius: 6px; letter-spacing: 0.03em; }
.gr-nav-scroll { flex: 1; overflow-y: auto; padding: 10px 10px 12px; }
.gr-group { margin-bottom: 14px; }
.gr-group-label { font-size: 11px; font-weight: 600; color: var(--awa-slate, #7B8A9E); padding: 4px 10px 5px; letter-spacing: 0.01em; }
.gr-item { width: 100%; height: 34px; display: flex; align-items: center; gap: 10px; padding: 0 10px; margin-bottom: 2px; border: 0; border-inline-start: 2px solid transparent; border-radius: 8px; background: transparent; cursor: pointer; text-align: start; transition: background .14s ease, color .14s ease, border-color .14s ease; }
.gr-item:hover { background: var(--awa-surface-soft, #F4F6F9); }
.gr-item.active { background: var(--awa-primary-50, #EDF5FB); border-inline-start-color: var(--awa-ocean-strong, #236CA6); }
.gr-ico { width: 20px; height: 20px; color: var(--awa-slate, #7B8A9E); display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; transition: color .14s ease; }
.gr-ico.live { color: var(--awa-success-ink, #1B6346); }
.gr-item:hover .gr-ico { color: var(--awa-ink, #14213D); }
.gr-item.active .gr-ico { color: var(--awa-ocean-strong, #236CA6); }
.gr-item-label { font-size: 13px; font-weight: 500; color: var(--awa-ink-muted, #52617A); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; min-width: 0; }
.gr-item:hover .gr-item-label { color: var(--awa-ink, #14213D); }
.gr-item.active .gr-item-label { color: var(--awa-ocean-strong, #236CA6); font-weight: 600; }
.gr-ref { margin: 10px; padding: 11px 12px; border-radius: 10px; background: var(--awa-surface-soft, #F4F6F9); border: 1px solid var(--awa-line, #E6EBF1); color: var(--awa-ink, #14213D); display: flex; flex-direction: column; gap: 2px; }
.gr-ref small { color: var(--awa-slate, #7B8A9E); font-size: 10.5px; font-weight: 500; }
.gr-ref b { font-size: 12.5px; font-weight: 600; color: var(--awa-ink, #14213D); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gr-ref span { font-size: 11.5px; color: var(--awa-ink-muted, #52617A); font-variant-numeric: tabular-nums; }

.gr-main { flex: 1; min-width: 0; display: flex; flex-direction: column; height: 100%; overflow: hidden; }
.gr-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding: 16px 24px 14px; background: var(--awa-surface, #FFFFFF); border-bottom: 1px solid var(--awa-line, #E6EBF1); flex-shrink: 0; }
.gr-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.gr-header h1 { margin: 0; font-size: 20px; font-weight: 600; color: var(--awa-ink, #14213D); letter-spacing: -0.02em; line-height: 1.25; }
.gr-header p { margin: 4px 0 0; color: var(--awa-ink-muted, #52617A); font-size: 12.5px; }
.gr-pill { font-size: 11px; font-weight: 500; color: var(--awa-info-ink, #1F5F94); background: var(--awa-info-bg, #EDF5FB); border: 1px solid var(--awa-info-border, #B8D8F0); padding: 2px 9px; border-radius: 999px; }
.gr-pill.live { color: var(--awa-success-ink, #1B6346); background: var(--awa-success-bg, #E8F6F0); border-color: var(--awa-success-border, #B4E3CE); }
.gr-scroll { flex: 1; overflow-y: auto; padding: 18px 24px 32px; display: flex; flex-direction: column; gap: 16px; min-height: 0; }
.gr-scroll.gr-scroll-live { padding: 14px 18px 16px; gap: 12px; }
.gr-live-map-frame { flex: 1 1 auto; min-height: 500px; height: auto !important; border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); overflow: hidden; box-shadow: var(--awa-shadow-card); background: var(--awa-surface, #FFFFFF); }

.gr-controls-card { background: var(--awa-surface, #FFFFFF); border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); padding: 12px 16px; box-shadow: var(--awa-shadow-card); display: flex; flex-direction: column; gap: 10px; flex-shrink: 0; }
.gr-controls-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.gr-controls-left { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; flex: 1; min-width: 0; }
.gr-controls-right { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.gr-ctrl-box { display: inline-flex; align-items: center; gap: 7px; height: 36px; padding: 0 11px; border-radius: var(--awa-radius-btn, 10px); border: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface, #FFFFFF); transition: border-color .15s ease; }
.gr-ctrl-box:focus-within { border-color: var(--awa-ocean, #2A7EBD); box-shadow: 0 0 0 3px rgba(42, 126, 189, .14); }
.gr-ctrl-box select, .gr-ctrl-box input { border: 0; outline: none; background: transparent; font-size: 13px; font-weight: 500; color: var(--awa-ink, #14213D); }
.gr-ctrl-box.search { min-width: 210px; }
.gr-ctrl-box.search input { width: 100%; }
.gr-ctrl-ico { color: var(--awa-slate, #7B8A9E); display: inline-flex; align-items: center; flex-shrink: 0; }
.gr-search-dropdown { position: absolute; top: calc(100% + 4px); inset-inline-start: 0; min-width: 260px; background: var(--awa-surface, #FFFFFF); border: 1px solid var(--awa-line, #E6EBF1); border-radius: 10px; box-shadow: 0 12px 28px rgba(15, 23, 42, 0.18); z-index: 1500; padding: 4px; display: flex; flex-direction: column; gap: 2px; }
.gr-search-hit { border: 0; background: transparent; text-align: start; padding: 8px 10px; border-radius: 7px; cursor: pointer; display: flex; flex-direction: column; gap: 2px; color: var(--awa-ink, #14213D); }
.gr-search-hit:hover { background: var(--awa-primary-50, #EDF5FB); }
.gr-search-hit span { font-size: 11.5px; color: var(--awa-ink-muted, #52617A); }

.gr-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0; background: var(--awa-surface, #FFFFFF); border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); box-shadow: var(--awa-shadow-card); overflow: hidden; flex-shrink: 0; }
.gr-kpis.cols-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.gr-kpi { background: transparent; border: 0; border-inline-start: 1px solid var(--awa-line, #E6EBF1); padding: 13px 16px; display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.gr-kpi:first-child { border-inline-start: 0; }
.gr-kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.gr-kpi small { color: var(--awa-ink-muted, #52617A); font-size: 11.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gr-kpi-ico { color: var(--awa-slate, #7B8A9E); flex-shrink: 0; }
.gr-kpi b { font-size: 21px; color: var(--awa-ink, #14213D); font-weight: 600; font-variant-numeric: tabular-nums; letter-spacing: -0.025em; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gr-kpi b.sm-val { font-size: 14.5px; }
.gr-kpi span { font-size: 11px; color: var(--awa-slate, #7B8A9E); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gr-kpi.blue b { color: var(--awa-ocean-strong, #236CA6); }
.gr-kpi.green b { color: var(--awa-success-ink, #1B6346); }
.gr-kpi.amber b { color: var(--awa-warning-ink, #8C5A08); }
.gr-kpi.red b { color: var(--awa-danger-ink, #9B2C2C); }

.gr-live-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 600; }
.gr-live-chip.online { background: var(--awa-success-bg, #E8F6F0); color: var(--awa-success-ink, #1B6346); }
.gr-live-chip.offline { background: var(--awa-danger-bg, #FCECEB); color: var(--awa-danger-ink, #9B2C2C); }
.gr-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; display: inline-block; }

.gr-report-body { display: flex; flex-direction: column; gap: 18px; flex-shrink: 0; }
.gr-charts { display: grid; grid-template-columns: 1.45fr 1fr; gap: 18px; flex-shrink: 0; }
.gr-charts.trips-split { grid-template-columns: 1fr 1.35fr; }
.gr-charts.one { grid-template-columns: 1fr; }
.gr-card { background: var(--awa-surface, #FFFFFF); border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); padding: 16px 18px; box-shadow: var(--awa-shadow-card); min-width: 0; flex-shrink: 0; }
.gr-card-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; flex-wrap: wrap; }
.gr-card h3 { margin: 0; font-size: 14.5px; font-weight: 600; color: var(--awa-ink, #14213D); }
.gr-chart { position: relative; height: 245px; }
.gr-map { height: 255px; border-radius: 11px; overflow: hidden; border: 1px solid var(--awa-line, #E6EBF1); }
.gr-table-wrap { overflow-x: auto; }
.gr-table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.gr-table th { text-align: start; color: var(--awa-ink-muted, #52617A); font-size: 12px; font-weight: 500; padding: 9px 12px; border-bottom: 1px solid var(--awa-line, #E6EBF1); white-space: nowrap; }
.gr-table td { padding: 10px 12px; border-bottom: 1px solid var(--awa-line-soft, #EFF3F7); color: var(--awa-ink, #14213D); white-space: nowrap; }
.gr-table tr.clickable { cursor: pointer; }
.gr-table tr.clickable:hover td { background: var(--awa-surface-soft, #F4F6F9); }
.gr-table tr.sel td { background: var(--awa-primary-50, #EDF5FB); }
.gr-empty { text-align: center; color: var(--awa-slate, #7B8A9E); padding: 26px !important; }
.gr-pager { display: flex; justify-content: flex-end; align-items: center; gap: 10px; padding-top: 12px; font-size: 12px; color: var(--awa-ink-muted, #52617A); }
.gr-tag { display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 600; background: var(--awa-info-bg, #EDF5FB); color: var(--awa-info-ink, #1F5F94); }
.gr-tag.online { background: var(--awa-success-bg, #E8F6F0); color: var(--awa-success-ink, #1B6346); }
.gr-tag.offline { background: var(--awa-danger-bg, #FCECEB); color: var(--awa-danger-ink, #9B2C2C); }
.gr-info-banner { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--awa-info-border, #B8D8F0); background: var(--awa-info-bg, #EDF5FB); color: var(--awa-ink, #14213D); font-size: 12.5px; line-height: 1.45; }
.gr-info-banner.sample { border-color: var(--awa-warning-border, #F3D497); background: var(--awa-warning-bg, #FEF6E6); }
.gr-info-banner b { font-weight: 600; margin-inline-end: 6px; }
.gr-btn { height: 34px; padding: 0 13px; border-radius: var(--awa-radius-btn, 10px); border: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface, #FFFFFF); color: var(--awa-ink, #14213D); font-size: 12.5px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: all .14s ease; }
.gr-btn:hover:not(:disabled) { background: var(--awa-surface-soft, #F4F6F9); border-color: var(--awa-ocean, #2A7EBD); }
.gr-btn.sm { height: 30px; padding: 0 10px; font-size: 12px; }
.gr-btn.primary { background: var(--awa-ocean-strong, #236CA6); border-color: var(--awa-ocean-strong, #236CA6); color: #fff; }
.gr-btn.primary:hover:not(:disabled) { background: var(--awa-ocean-hover, #1D5A8A); }
.gr-muted { color: var(--awa-ink-muted, #52617A); font-size: 12px; }
.gr-shell.theme-dark .gr-header, .gr-shell.theme-dark .gr-nav, .gr-shell.theme-dark .gr-controls-card, .gr-shell.theme-dark .gr-kpis, .gr-shell.theme-dark .gr-card, .gr-shell.theme-dark .gr-live-map-frame { background: var(--awa-surface); border-color: var(--awa-line); color: var(--awa-ink); }
.gr-shell.theme-dark .gr-ctrl-box { background: var(--awa-surface-soft); border-color: var(--awa-line); }
.gr-shell.theme-dark .gr-ctrl-box select, .gr-shell.theme-dark .gr-ctrl-box input { color: var(--awa-ink); }
.gr-shell.theme-dark .gr-btn.secondary { background: var(--awa-surface-soft); border-color: var(--awa-line); color: var(--awa-ink); }
@media (max-width: 1280px) { .gr-kpis.cols-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 960px) {
  .gr-nav { width: 64px; flex: 0 0 64px; }
  .gr-nav-brand-txt, .gr-group-label, .gr-item-label, .gr-ref { display: none; }
  .gr-item { justify-content: center; padding: 8px 6px; }
  .gr-charts, .gr-charts.trips-split { grid-template-columns: 1fr; }
  .gr-kpis.cols-6 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gr-scroll.gr-scroll-live { overflow-y: auto !important; }
  .gr-shell .gr-live-map-frame { display: flex !important; flex-direction: column !important; flex: none !important; height: auto !important; min-height: 700px !important; overflow: visible !important; }
  .gr-shell .gr-live-map-frame .ts-left-panels-card { width: 100% !important; height: 220px !important; max-height: 220px !important; flex: 0 0 auto !important; border-inline-end: 0 !important; border-bottom: 1px solid var(--awa-line, #E6EBF1); }
  .gr-shell .gr-live-map-frame .ts-account-col.fleet-sidebar { width: 100% !important; flex: 1 1 auto !important; }
  .gr-shell .gr-live-map-frame .ts-map-area { display: flex !important; height: 460px !important; min-height: 460px !important; width: 100% !important; flex: 0 0 460px !important; }
  .gr-shell .gr-live-map-frame .ts-map-viewport { height: 460px !important; min-height: 460px !important; width: 100% !important; }
}
</style>
