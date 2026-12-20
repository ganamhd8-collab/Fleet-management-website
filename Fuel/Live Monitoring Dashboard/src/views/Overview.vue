<template>
  <div
    class="ts-web-main-frame"
    :dir="isRtl ? 'rtl' : 'ltr'"
    :class="{ 'ts-fullscreen-map': isMapExpanded, 'ts-show-map-labels': sceneSettings.showMapDeviceLabels, 'is-rtl': isRtl }"
    @click="closeFloatingMenus"
  >
    <!-- MINIMAL STANDALONE LANGUAGE BAR (Logo & Bell removed; hidden completely when embedded in parent dashboard) -->
    <header v-show="!isMapExpanded && !isEmbeddedInParent" class="ts-navbar-header ts-navbar-minimal" @click.stop>
      <div class="ts-navbar-account-info">
        <!-- Arabic / English Language Switcher (standalone mode only) -->
        <div class="ts-lang-switcher" role="group" :aria-label="t('lang.label')">
          <button
            type="button"
            class="ts-lang-btn"
            :class="{ active: currentLang === 'en' }"
            :title="t('tip.langEn')"
            @click="switchLanguage('en')"
          >English</button>
          <button
            type="button"
            class="ts-lang-btn"
            :class="{ active: currentLang === 'ar' }"
            :title="t('tip.langAr')"
            @click="switchLanguage('ar')"
          >العربية</button>
        </div>
      </div>
    </header>

    <!-- =====================================================================
         VIEW 1: APPROVED MONITOR WORKSPACE (v-show keeps Leaflet alive 100%)
         ===================================================================== -->
    <main
      v-show="activeTopNav === 'Monitor'"
      class="ts-monitor-body gps-map-app fleet-layout"
      :class="{ 'fleet-expanded': isMapExpanded }"
    >
      <!-- LEFT RAIL MODULE A: OBJECTS (Single Tall Drill-Down Panel: Accounts → Subgroups → Vehicles) -->
      <div
        v-show="!isMapExpanded && !isDevicePanelCollapsed && activeLeftRail === 'Objects'"
        class="ts-left-panels-card"
      >
        <aside
          class="ts-device-col ts-drill-panel fleet-sidebar fleet-vehicle-sidebar"
          :style="devicePanelStyle"
        >
          <!-- Compact Top Navigation & Breadcrumb Bar -->
          <div class="ts-col-header ts-breadcrumb-bar ts-drill-header" :aria-label="currentDevicePanelTitle">
            <button
              v-if="drillLevel !== 'accounts'"
              type="button"
              class="ts-drill-back-btn"
              :title="t('breadcrumb.back')"
              @click="goBackDrillLevel"
            >
              <span aria-hidden="true">{{ isRtl ? '→' : '←' }}</span>
            </button>

            <nav class="ts-breadcrumb-nav">
              <template v-if="drillLevel === 'accounts'">
                <span class="ts-crumb-item is-current">{{ t('breadcrumb.allAccounts') }}</span>
              </template>
              <template v-else-if="drillLevel === 'subgroups'">
                <button
                  type="button"
                  class="ts-crumb-item is-parent"
                  :title="t('breadcrumb.allAccounts')"
                  @click="goToAccountsLevel"
                >
                  {{ activeMainAccountName }}
                </button>
                <span class="ts-crumb-sep" aria-hidden="true">{{ isRtl ? '‹' : '›' }}</span>
                <span class="ts-crumb-item is-current">{{ t('breadcrumb.allSubgroups') }}</span>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="ts-crumb-item is-parent"
                  :title="t('breadcrumb.backToAccount', { account: activeMainAccountName })"
                  @click="enterSubgroupsLevel()"
                >
                  {{ activeMainAccountName }}
                </button>
                <span class="ts-crumb-sep" aria-hidden="true">{{ isRtl ? '‹' : '›' }}</span>
                <span class="ts-crumb-item is-current" :title="currentSelectedSubgroupName">
                  {{ currentSelectedSubgroupName }}
                </span>
              </template>
            </nav>

            <span class="ts-col-meta-pill is-primary">
              {{ drillLevel === 'accounts' ? filteredHierarchyMainAccounts.length : (drillLevel === 'subgroups' ? orderedFilteredAccounts.length : sidebarVehicles.length) }}
            </span>
          </div>

          <!-- STEP 1: MAIN ACCOUNTS LEVEL -->
          <div v-if="drillLevel === 'accounts'" class="ts-drill-stage">
            <div class="ts-account-search-row">
              <div class="ts-input-wrap ts-customer-input">
                <input
                  v-model="mainAccountSearch"
                  type="text"
                  :placeholder="t('accounts.searchMainPlaceholder')"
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

            <div class="ts-drill-scroll ts-hier-scroll" data-testid="fuel-account-hierarchy">
              <div
                v-for="mainAcc in filteredHierarchyMainAccounts"
                :key="mainAcc.id"
                class="ts-hier-account-block"
                :data-main-account="mainAcc.id"
              >
                <!-- Level 1: Account Header (Expanded by default, click to collapse/expand) -->
                <div
                  class="ts-hier-account-header"
                  :class="{ collapsed: !isMainAccountExpanded(mainAcc.id) && !mainAccountSearch.trim() }"
                  :data-testid="'fuel-account-toggle-' + mainAcc.id"
                  role="button"
                  tabindex="0"
                  :aria-expanded="isMainAccountExpanded(mainAcc.id) || Boolean(mainAccountSearch.trim())"
                  @click="toggleMainAccountExpanded(mainAcc.id)"
                  @keydown.enter.prevent="toggleMainAccountExpanded(mainAcc.id)"
                  @keydown.space.prevent="toggleMainAccountExpanded(mainAcc.id)"
                >
                  <span
                    class="ts-hier-caret"
                    :class="{ collapsed: !isMainAccountExpanded(mainAcc.id) && !mainAccountSearch.trim() }"
                    aria-hidden="true"
                  >▾</span>
                  <span class="ts-acc-badge gold ts-drill-badge" aria-hidden="true">
                    <i class="iconfont icon-account"></i>
                  </span>
                  <span class="ts-drill-card-body">
                    <span class="ts-drill-card-title">{{ mainAcc.name }}</span>
                    <span class="ts-drill-card-sub">
                      {{ t('accounts.subgroupsBadge', { count: mainAcc.subgroupCount }) }} · {{ t('devices.vehiclesCount', { count: mainAcc.vehicleCount }) }}
                    </span>
                  </span>
                  <span class="ts-tree-count-pill is-parent">{{ mainAcc.vehicleCount }}</span>
                  <button
                    type="button"
                    class="ts-hier-open-btn"
                    :title="isRtl ? 'عرض المجموعات الفرعية' : 'Open account subgroups'"
                    @click.stop="enterSubgroupsLevel(mainAcc.id)"
                  >
                    <span aria-hidden="true">{{ isRtl ? '‹' : '›' }}</span>
                  </button>
                </div>

                <!-- Level 2: Sub-Accounts (Expanded by default, click to collapse/expand) -->
                <div
                  v-if="isMainAccountExpanded(mainAcc.id) || mainAccountSearch.trim()"
                  class="ts-hier-subgroups"
                  :data-testid="'fuel-account-subgroups-' + mainAcc.id"
                >
                  <div
                    v-for="sub in mainAcc.subgroups"
                    :key="sub.target"
                    class="ts-hier-sub-block"
                    :data-account-target="sub.target"
                  >
                    <div
                      class="ts-hier-sub-header"
                      :class="{ active: selectedAccount === sub.target }"
                      :data-testid="'fuel-subaccount-toggle-' + sub.target"
                      role="button"
                      tabindex="0"
                      :aria-expanded="isSubAccountExpanded(sub.target) || Boolean(mainAccountSearch.trim())"
                      @click="toggleSubAccountExpanded(sub.target)"
                      @keydown.enter.prevent="toggleSubAccountExpanded(sub.target)"
                      @keydown.space.prevent="toggleSubAccountExpanded(sub.target)"
                    >
                      <span
                        class="ts-hier-caret"
                        :class="{ collapsed: !isSubAccountExpanded(sub.target) && !mainAccountSearch.trim() }"
                        aria-hidden="true"
                      >▾</span>
                      <span
                        class="ts-acc-badge ts-hier-sub-badge"
                        :class="sub.target === 'cam.fox' ? 'gold' : 'blue'"
                        aria-hidden="true"
                      >
                        <i class="iconfont icon-account"></i>
                      </span>
                      <span class="ts-hier-sub-title">{{ sub.displayName }}</span>
                      <span class="ts-tree-count-pill">{{ sub.vehicleCount }}</span>
                      <button
                        type="button"
                        class="ts-hier-open-btn"
                        :title="isRtl ? 'فتح مركبات المجموعة' : 'Open subgroup vehicles'"
                        @click.stop="openSubgroupFromHierarchy(mainAcc.id, sub.target)"
                      >
                        <span aria-hidden="true">{{ isRtl ? '‹' : '›' }}</span>
                      </button>
                    </div>

                    <!-- Level 3: Complete Vehicle Cards under this Sub-Account (Exact Subgroup Card Parity) -->
                    <div
                      v-if="isSubAccountExpanded(sub.target) || mainAccountSearch.trim()"
                      class="ts-hier-vehicles"
                      :data-testid="'fuel-subaccount-vehicles-' + sub.target"
                    >
                      <article
                        v-for="vehicle in sub.vehicles"
                        :key="vehicle.key"
                        :data-vehicle-key="vehicle.key"
                        :data-hier-vehicle-imei="vehicle.imei"
                        class="ts-devices-item ts-hier-full-card"
                        @click="vehicle.marker ? selectFleetVehicle(vehicle) : openVehicleFromHierarchy(mainAcc.id, sub.target, vehicle)"
                      >
                        <div
                          class="ts-device-cont"
                          :class="[
                            getVehicleStateClass(vehicle),
                            { active: selectedFleetVehicle && selectedFleetVehicle.imei === vehicle.imei }
                          ]"
                        >
                          <div class="ts-device-leftcol">
                            <div class="ts-device-lefticon has-map-icon">
                              <div
                                class="ts-sidebar-custom-veh-icon"
                                :data-sidebar-vehicle-type="getResolvedVehicleCategory(vehicle)"
                                v-html="getSidebarUnifiedVehicleSvg(vehicle)"
                              ></div>
                              <span class="ts-device-status-dot"></span>
                            </div>
                            <span class="ts-devices-statetime ts-device-speed-under" dir="ltr">{{ getVehicleStatLabel(vehicle) }}</span>
                          </div>

                          <div class="ts-device-center">
                            <div class="ts-device-top">
                              <div class="ts-device-name-wrap">
                                <span class="ts-device-name" :title="vehicle.name">{{ vehicle.name }}</span>
                                <span v-if="getVehiclePlateNumber(vehicle)" class="ts-vehicle-plate-badge" dir="ltr">{{ getVehiclePlateNumber(vehicle) }}</span>
                              </div>
                              <!-- Custom Detailed Inline SVG Miniature Vehicle Fuel Tank(s) -->
                              <div v-if="getRowFuelInfo(vehicle).isDualTank" class="ts-dual-mini-tanks" data-testid="fuel-dual-mini-tanks">
                                <button
                                  v-for="tankSlot in [
                                    { key: 'major', label: isRtl ? 'تانك ١' : 'Tank 1', info: getRowFuelInfo(vehicle).majorTank, metrics: getTankLiquidMetrics(vehicle, 'major') },
                                    { key: 'minor', label: isRtl ? 'تانك ٢' : 'Tank 2', info: getRowFuelInfo(vehicle).minorTank, metrics: getTankLiquidMetrics(vehicle, 'minor') },
                                  ]"
                                  :key="tankSlot.key"
                                  type="button"
                                  class="ts-mini-fuel-tank ts-mini-fuel-tank--compact"
                                  :class="tankSlot.info.colorClass"
                                  :title="`${tankSlot.label}: ${tankSlot.info.summaryText}`"
                                  @click.stop="promptVehicleTankCapacity(vehicle)"
                                >
                                  <span class="ts-mini-tank-tag">{{ tankSlot.label }}</span>
                                  <svg class="ts-mini-tank-svg" viewBox="0 0 48 30" width="40" height="24" aria-hidden="true">
                                    <defs>
                                      <clipPath :id="'hier-ft-clip-' + tankSlot.key + '-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_')">
                                        <rect x="4" y="9" width="40" height="17" rx="4.5" />
                                      </clipPath>
                                    </defs>
                                    <path d="M31.5 7.5 L33 4.2 L38.8 4.2 L40.2 7.5 Z" fill="#94a3b8" stroke="#475569" stroke-width="1" stroke-linejoin="round" />
                                    <rect x="30.5" y="1.2" width="10.8" height="3.4" rx="1.2" :fill="tankSlot.metrics.capFill" stroke="#334155" stroke-width="0.9" />
                                    <rect x="2" y="7" width="44" height="21" rx="6" fill="#d8e0eb" :stroke="tankSlot.metrics.border" stroke-width="1.5" />
                                    <rect x="4" y="9" width="40" height="17" rx="4.5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8" />
                                    <g :clip-path="'url(#hier-ft-clip-' + tankSlot.key + '-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_') + ')'">
                                      <rect
                                        v-if="tankSlot.metrics.h > 0"
                                        x="4"
                                        :y="tankSlot.metrics.y"
                                        width="40"
                                        :height="tankSlot.metrics.h"
                                        :fill="tankSlot.metrics.fill"
                                      />
                                      <path
                                        v-if="tankSlot.metrics.h > 0"
                                        :d="tankSlot.metrics.wavePath"
                                        :fill="tankSlot.metrics.surface"
                                        opacity="0.85"
                                      />
                                      <rect x="5.5" y="10" width="2.2" height="15" rx="1" fill="rgba(255,255,255,0.42)" />
                                    </g>
                                    <rect x="9.5" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                                    <rect x="36.2" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                                    <rect x="13" y="12.5" width="22" height="10" rx="3" :fill="tankSlot.metrics.pillBg" />
                                    <text
                                      x="24"
                                      y="19.8"
                                      text-anchor="middle"
                                      font-size="7.8"
                                      font-weight="800"
                                      :fill="tankSlot.metrics.textFill"
                                      font-family="Rubik, system-ui, sans-serif"
                                    >{{ tankSlot.metrics.pctLabel }}</text>
                                  </svg>
                                  <span v-if="tankSlot.info.hasReading && tankSlot.info.liters !== null" class="ts-mini-tank-liters" dir="ltr">{{ formatFuelLitersValue(tankSlot.info.liters, t('fuel.litersUnit')) }}<template v-if="tankSlot.info.capacityLiters !== null"> / {{ formatFuelLitersValue(tankSlot.info.capacityLiters, t('fuel.litersUnit')) }}</template></span>
                                </button>
                              </div>
                              <button
                                v-else
                                type="button"
                                class="ts-mini-fuel-tank"
                                :class="getRowFuelInfo(vehicle).colorClass"
                                :title="t('fuel.miniTankTooltip', { summary: getRowFuelInfo(vehicle).summaryText })"
                                @click.stop="promptVehicleTankCapacity(vehicle)"
                              >
                                <svg class="ts-mini-tank-svg" viewBox="0 0 48 30" width="44" height="27" aria-hidden="true">
                                  <defs>
                                    <clipPath :id="'hier-ft-clip-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_')">
                                      <rect x="4" y="9" width="40" height="17" rx="4.5" />
                                    </clipPath>
                                  </defs>
                                  <path d="M31.5 7.5 L33 4.2 L38.8 4.2 L40.2 7.5 Z" fill="#94a3b8" stroke="#475569" stroke-width="1" stroke-linejoin="round" />
                                  <rect x="30.5" y="1.2" width="10.8" height="3.4" rx="1.2" :fill="getTankLiquidMetrics(vehicle).capFill" stroke="#334155" stroke-width="0.9" />
                                  <line x1="33.2" y1="1.6" x2="33.2" y2="4.2" stroke="rgba(255,255,255,0.55)" stroke-width="0.8" />
                                  <line x1="35.9" y1="1.6" x2="35.9" y2="4.2" stroke="rgba(255,255,255,0.55)" stroke-width="0.8" />
                                  <line x1="38.6" y1="1.6" x2="38.6" y2="4.2" stroke="rgba(255,255,255,0.55)" stroke-width="0.8" />
                                  <rect x="2" y="7" width="44" height="21" rx="6" fill="#d8e0eb" :stroke="getTankLiquidMetrics(vehicle).border" stroke-width="1.5" />
                                  <rect x="4" y="9" width="40" height="17" rx="4.5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8" />
                                  <g :clip-path="'url(#hier-ft-clip-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_') + ')'">
                                    <rect
                                      v-if="getTankLiquidMetrics(vehicle).h > 0"
                                      x="4"
                                      :y="getTankLiquidMetrics(vehicle).y"
                                      width="40"
                                      :height="getTankLiquidMetrics(vehicle).h"
                                      :fill="getTankLiquidMetrics(vehicle).fill"
                                    />
                                    <path
                                      v-if="getTankLiquidMetrics(vehicle).h > 0"
                                      :d="getTankLiquidMetrics(vehicle).wavePath"
                                      :fill="getTankLiquidMetrics(vehicle).surface"
                                      opacity="0.85"
                                    />
                                    <rect x="5.5" y="10" width="2.2" height="15" rx="1" fill="rgba(255,255,255,0.42)" />
                                  </g>
                                  <rect x="9.5" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                                  <rect x="36.2" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                                  <rect x="13" y="12.5" width="22" height="10" rx="3" :fill="getTankLiquidMetrics(vehicle).pillBg" />
                                  <text
                                    x="24"
                                    y="19.8"
                                    text-anchor="middle"
                                    font-size="7.8"
                                    font-weight="800"
                                    :fill="getTankLiquidMetrics(vehicle).textFill"
                                    font-family="Rubik, system-ui, sans-serif"
                                  >{{ getTankLiquidMetrics(vehicle).pctLabel }}</text>
                                </svg>
                                <span v-if="getRowFuelInfo(vehicle).hasReading && getRowFuelInfo(vehicle).liters !== null" class="ts-mini-tank-liters" dir="ltr">{{ formatFuelLitersValue(getRowFuelInfo(vehicle).liters, t('fuel.litersUnit')) }}<template v-if="getRowFuelInfo(vehicle).capacityLiters !== null"> / {{ formatFuelLitersValue(getRowFuelInfo(vehicle).capacityLiters, t('fuel.litersUnit')) }}</template></span>
                              </button>
                            </div>
                            <div class="ts-device-time">{{ getVehicleGpsTime(vehicle) }}</div>
                            <div class="ts-device-foot" @click.stop>
                              <div class="ts-mini-fuel-group">
                                <button
                                  type="button"
                                  class="ts-card-btn ts-mini-fuel-bell ts-fuel-indicator refuel"
                                  :class="{ 'is-ringing': !!getVehicleActiveFuelAlert(vehicle.imei, 'refuel') }"
                                  data-fuel-indicator="refuel"
                                  :title="getVehicleFuelBellTitle(vehicle.imei, 'refuel')"
                                  :aria-label="getVehicleFuelBellTitle(vehicle.imei, 'refuel')"
                                  @click="handleVehicleFuelBellClick(vehicle.imei, 'refuel')"
                                >
                                  <svg class="ts-fuel-ind-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14" />
                                    <path d="M3 20h12" />
                                    <rect x="6.5" y="7" width="5" height="4" rx="0.6" fill="currentColor" stroke="none" opacity="0.28" />
                                    <path d="M14 9h1.5a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 0 3 0v-3.5" />
                                    <path d="M18.5 9V3.5" stroke-width="2.2" />
                                    <path d="M16 6l2.5-2.5L21 6" stroke-width="2.2" />
                                  </svg>
                                  <span class="ts-fuel-ind-label">{{ isRtl ? 'تزود' : 'Refuel' }}</span>
                                </button>
                                <button
                                  type="button"
                                  class="ts-card-btn ts-mini-fuel-bell ts-fuel-indicator drop"
                                  :class="{ 'is-ringing': !!getVehicleActiveFuelAlert(vehicle.imei, 'drop') }"
                                  data-fuel-indicator="leak"
                                  :title="getVehicleFuelBellTitle(vehicle.imei, 'drop')"
                                  :aria-label="getVehicleFuelBellTitle(vehicle.imei, 'drop')"
                                  @click="handleVehicleFuelBellClick(vehicle.imei, 'drop')"
                                >
                                  <svg class="ts-fuel-ind-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14" />
                                    <path d="M3 20h12" />
                                    <rect x="6.5" y="7" width="5" height="4" rx="0.6" fill="currentColor" stroke="none" opacity="0.28" />
                                    <path d="M14 9h1.5a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 0 3 0v-1.5" />
                                    <path d="M18.5 3.5V9" stroke-width="2.2" />
                                    <path d="M16 6.5L18.5 9 21 6.5" stroke-width="2.2" />
                                  </svg>
                                  <span class="ts-fuel-ind-label">{{ isRtl ? 'تسريب' : 'Leak' }}</span>
                                </button>
                              </div>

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
                              @click="openDeviceMenuKey = openDeviceMenuKey === ('hier:' + vehicle.key) ? null : ('hier:' + vehicle.key); openGroupMenuId = null"
                            >
                              <i class="iconfont icon-more"></i>
                            </button>
                            <div v-if="openDeviceMenuKey === ('hier:' + vehicle.key)" class="ts-mini-popover ts-row-menu">
                              <button type="button" class="ts-menu-row" @click="openEditVehicleModal(vehicle); openDeviceMenuKey = null">
                                <i class="iconfont icon-edit"></i><span>{{ isRtl ? 'تعديل المعلومات' : 'Edit' }}</span>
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
                      <div v-if="sub.vehicles.length === 0" class="ts-hier-empty">
                        {{ isRtl ? 'لا توجد مركبات' : 'No vehicles' }}
                      </div>
                    </div>
                  </div>

                  <div v-if="mainAcc.subgroups.length === 0" class="ts-hier-empty">
                    {{ isRtl ? 'لا توجد مجموعات فرعية' : 'No sub-accounts' }}
                  </div>
                </div>
              </div>

              <p v-if="filteredHierarchyMainAccounts.length === 0" class="ts-empty-state">{{ t('devices.emptyMatch') }}</p>

              <button
                type="button"
                class="ts-drill-add-btn"
                data-testid="add-account-btn"
                @click="openAddAccountModal"
              >
                <span class="ts-drill-add-plus" aria-hidden="true">+</span>
                <span>{{ isRtl ? 'إضافة حساب' : 'Add Account' }}</span>
              </button>
            </div>
          </div>

          <!-- STEP 2: SUBGROUPS LEVEL -->
          <div v-else-if="drillLevel === 'subgroups'" class="ts-drill-stage">
            <div class="ts-account-search-row">
              <div class="ts-input-wrap ts-customer-input">
                <input
                  v-model="accountSearch"
                  type="text"
                  :placeholder="t('accounts.searchSubgroupPlaceholder')"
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

            <div class="ts-drill-scroll">
              <button
                v-for="account in orderedFilteredAccounts"
                :key="account.target"
                type="button"
                :data-account-target="account.target"
                class="ts-drill-card"
                :class="{ active: selectedAccount === account.target }"
                :title="`${getAccountDisplayName(account.target, account.name)} (${formatAccountCountPair(account.target)})`"
                @click="enterVehiclesLevel(account.target)"
              >
                <span
                  class="ts-acc-badge ts-drill-badge"
                  :class="account.target === 'cam.fox' ? 'gold' : 'blue'"
                  aria-hidden="true"
                >
                  <i class="iconfont icon-account"></i>
                </span>
                <span class="ts-drill-card-body">
                  <span class="ts-drill-card-title">{{ getAccountDisplayName(account.target, account.name) }}</span>
                </span>
                <span class="ts-tree-count-pill">{{ getAccountVehicleCount(account.target) }}</span>
                <span class="ts-drill-chevron" aria-hidden="true">{{ isRtl ? '‹' : '›' }}</span>
              </button>

              <p v-if="orderedFilteredAccounts.length === 0" class="ts-empty-state">{{ t('devices.emptyMatch') }}</p>

              <button
                type="button"
                class="ts-drill-add-btn"
                data-testid="add-subgroup-btn"
                @click="openAddSubgroupModal"
              >
                <span class="ts-drill-add-plus" aria-hidden="true">+</span>
                <span>{{ isRtl ? 'إضافة مجموعة فرعية' : 'Add Subgroup' }}</span>
              </button>
            </div>
          </div>

          <!-- STEP 3: VEHICLES / DEVICES LEVEL -->
          <div v-else class="ts-drill-stage">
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

          <div class="ts-add-group-row ts-member-action-row">
            <button
              type="button"
              class="ts-add-member-btn"
              data-testid="add-member-btn"
              @click="openAddMemberModal"
            >
              <span aria-hidden="true">+</span>
              <span>{{ isRtl ? 'إضافة عضو' : 'Add Member' }}</span>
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
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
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

          <!-- Non-blocking Live Sync / Last-Known Position Notice -->
          <div
            v-if="liveSyncBanner"
            class="ts-live-sync-banner"
            :class="'is-' + liveSyncBanner.severity"
            role="status"
            aria-live="polite"
            data-testid="live-sync-banner"
          >
            <div class="ts-live-sync-banner-head">
              <span class="ts-live-sync-badge">{{ liveSyncBanner.badge }}</span>
              <span v-if="liveSyncBanner.gpsTimeDisplay" class="ts-live-sync-time" dir="ltr">
                GPS: {{ liveSyncBanner.gpsTimeDisplay }}
              </span>
            </div>
            <div class="ts-live-sync-reason">{{ liveSyncBanner.reasonText }}</div>
          </div>

          <!-- Organized Subgroup / Group Accordions (Sticky headers when browsing multiple subgroups) -->
          <div class="ts-group-container">
            <div class="ts-devices-scroll fleet-vehicle-list">
              <div v-for="grp in groupedDisplayedVehicles" :key="grp.id" class="ts-group-block">
                <div
                  class="ts-group-header"
                  :class="{
                    'is-sticky': groupedDisplayedVehicles.length > 1,
                    'is-subgroup-hdr': grp.isSubgroup
                  }"
                  @click="toggleGroupExpand(grp.id)"
                >
                  <div class="ts-group-left">
                    <i class="iconfont icon-dropdown-down ts-group-chevron" :class="{ collapsed: !isGroupExpanded(grp.id) }"></i>
                    <span
                      v-if="grp.isSubgroup"
                      class="ts-subgroup-dot"
                      :class="grp.subgroupTarget === 'cam.fox' ? 'gold' : 'blue'"
                      aria-hidden="true"
                    ></span>
                    <span class="ts-group-title-txt" :title="grp.name">{{ grp.name }}</span>
                    <span class="ts-group-count-badge">{{ grp.vehicles.length }}</span>
                  </div>
                  <div class="ts-group-right" @click.stop>
                    <button
                      v-if="grp.isSubgroup && grp.subgroupTarget"
                      type="button"
                      class="ts-tool-icon ts-focus-sub-btn"
                      :title="t('devices.focusSubgroup')"
                      @click="selectAccount(grp.subgroupTarget)"
                    >
                      <span aria-hidden="true">{{ isRtl ? '←' : '→' }}</span>
                    </button>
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
                      <div class="ts-device-leftcol">
                        <div class="ts-device-lefticon has-map-icon">
                        <div
                          class="ts-sidebar-custom-veh-icon"
                          :data-sidebar-vehicle-type="getResolvedVehicleCategory(vehicle)"
                          v-html="getSidebarUnifiedVehicleSvg(vehicle)"
                        ></div>
                        <span class="ts-device-status-dot"></span>
                        </div>
                        <span class="ts-devices-statetime ts-device-speed-under" dir="ltr">{{ getVehicleStatLabel(vehicle) }}</span>
                      </div>

                      <div class="ts-device-center">
                        <div class="ts-device-top">
                          <div class="ts-device-name-wrap">
                            <span class="ts-device-name" :title="vehicle.name">{{ vehicle.name }}</span>
                            <span v-if="getVehiclePlateNumber(vehicle)" class="ts-vehicle-plate-badge" dir="ltr">{{ getVehiclePlateNumber(vehicle) }}</span>
                          </div>
                          <!-- Custom Detailed Inline SVG Miniature Vehicle Fuel Tank(s) Beside Vehicle Name -->
                          <div v-if="getRowFuelInfo(vehicle).isDualTank" class="ts-dual-mini-tanks" data-testid="fuel-dual-mini-tanks">
                            <button
                              v-for="tankSlot in [
                                { key: 'major', label: isRtl ? 'تانك ١' : 'Tank 1', info: getRowFuelInfo(vehicle).majorTank, metrics: getTankLiquidMetrics(vehicle, 'major') },
                                { key: 'minor', label: isRtl ? 'تانك ٢' : 'Tank 2', info: getRowFuelInfo(vehicle).minorTank, metrics: getTankLiquidMetrics(vehicle, 'minor') },
                              ]"
                              :key="tankSlot.key"
                              type="button"
                              class="ts-mini-fuel-tank ts-mini-fuel-tank--compact"
                              :class="tankSlot.info.colorClass"
                              :title="`${tankSlot.label}: ${tankSlot.info.summaryText}`"
                              @click.stop="promptVehicleTankCapacity(vehicle)"
                            >
                              <span class="ts-mini-tank-tag">{{ tankSlot.label }}</span>
                              <svg class="ts-mini-tank-svg" viewBox="0 0 48 30" width="40" height="24" aria-hidden="true">
                                <defs>
                                  <clipPath :id="'ft-clip-' + tankSlot.key + '-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_')">
                                    <rect x="4" y="9" width="40" height="17" rx="4.5" />
                                  </clipPath>
                                </defs>
                                <path d="M31.5 7.5 L33 4.2 L38.8 4.2 L40.2 7.5 Z" fill="#94a3b8" stroke="#475569" stroke-width="1" stroke-linejoin="round" />
                                <rect x="30.5" y="1.2" width="10.8" height="3.4" rx="1.2" :fill="tankSlot.metrics.capFill" stroke="#334155" stroke-width="0.9" />
                                <rect x="2" y="7" width="44" height="21" rx="6" fill="#d8e0eb" :stroke="tankSlot.metrics.border" stroke-width="1.5" />
                                <rect x="4" y="9" width="40" height="17" rx="4.5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8" />
                                <g :clip-path="'url(#ft-clip-' + tankSlot.key + '-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_') + ')'">
                                  <rect
                                    v-if="tankSlot.metrics.h > 0"
                                    x="4"
                                    :y="tankSlot.metrics.y"
                                    width="40"
                                    :height="tankSlot.metrics.h"
                                    :fill="tankSlot.metrics.fill"
                                  />
                                  <path
                                    v-if="tankSlot.metrics.h > 0"
                                    :d="tankSlot.metrics.wavePath"
                                    :fill="tankSlot.metrics.surface"
                                    opacity="0.85"
                                  />
                                  <rect x="5.5" y="10" width="2.2" height="15" rx="1" fill="rgba(255,255,255,0.42)" />
                                </g>
                                <rect x="9.5" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                                <rect x="36.2" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                                <rect x="13" y="12.5" width="22" height="10" rx="3" :fill="tankSlot.metrics.pillBg" />
                                <text
                                  x="24"
                                  y="19.8"
                                  text-anchor="middle"
                                  font-size="7.8"
                                  font-weight="800"
                                  :fill="tankSlot.metrics.textFill"
                                  font-family="Rubik, system-ui, sans-serif"
                                >{{ tankSlot.metrics.pctLabel }}</text>
                              </svg>
                              <span v-if="tankSlot.info.hasReading && tankSlot.info.liters !== null" class="ts-mini-tank-liters" dir="ltr">{{ formatFuelLitersValue(tankSlot.info.liters, t('fuel.litersUnit')) }}<template v-if="tankSlot.info.capacityLiters !== null"> / {{ formatFuelLitersValue(tankSlot.info.capacityLiters, t('fuel.litersUnit')) }}</template></span>
                            </button>
                          </div>
                          <button
                            v-else
                            type="button"
                            class="ts-mini-fuel-tank"
                            :class="getRowFuelInfo(vehicle).colorClass"
                            :title="t('fuel.miniTankTooltip', { summary: getRowFuelInfo(vehicle).summaryText })"
                            @click.stop="promptVehicleTankCapacity(vehicle)"
                          >
                            <svg class="ts-mini-tank-svg" viewBox="0 0 48 30" width="44" height="27" aria-hidden="true">
                              <defs>
                                <clipPath :id="'ft-clip-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_')">
                                  <rect x="4" y="9" width="40" height="17" rx="4.5" />
                                </clipPath>
                              </defs>
                              <!-- Offset Filler Neck & Ribbed Fuel Cap (Top-Right) -->
                              <path d="M31.5 7.5 L33 4.2 L38.8 4.2 L40.2 7.5 Z" fill="#94a3b8" stroke="#475569" stroke-width="1" stroke-linejoin="round" />
                              <rect x="30.5" y="1.2" width="10.8" height="3.4" rx="1.2" :fill="getTankLiquidMetrics(vehicle).capFill" stroke="#334155" stroke-width="0.9" />
                              <line x1="33.2" y1="1.6" x2="33.2" y2="4.2" stroke="rgba(255,255,255,0.55)" stroke-width="0.8" />
                              <line x1="35.9" y1="1.6" x2="35.9" y2="4.2" stroke="rgba(255,255,255,0.55)" stroke-width="0.8" />
                              <line x1="38.6" y1="1.6" x2="38.6" y2="4.2" stroke="rgba(255,255,255,0.55)" stroke-width="0.8" />
                              <!-- Tank Outer Metallic Shell -->
                              <rect x="2" y="7" width="44" height="21" rx="6" fill="#d8e0eb" :stroke="getTankLiquidMetrics(vehicle).border" stroke-width="1.5" />
                              <!-- Inner Glass / Cutaway Tank Cavity -->
                              <rect x="4" y="9" width="40" height="17" rx="4.5" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="0.8" />
                              <!-- Real Dynamic Fuel Liquid + Curved Surface Meniscus -->
                              <g :clip-path="'url(#ft-clip-' + vehicle.key.replace(/[^a-zA-Z0-9_-]/g, '_') + ')'">
                                <rect
                                  v-if="getTankLiquidMetrics(vehicle).h > 0"
                                  x="4"
                                  :y="getTankLiquidMetrics(vehicle).y"
                                  width="40"
                                  :height="getTankLiquidMetrics(vehicle).h"
                                  :fill="getTankLiquidMetrics(vehicle).fill"
                                />
                                <path
                                  v-if="getTankLiquidMetrics(vehicle).h > 0"
                                  :d="getTankLiquidMetrics(vehicle).wavePath"
                                  :fill="getTankLiquidMetrics(vehicle).surface"
                                  opacity="0.85"
                                />
                                <!-- Subtle Vertical Tank Glass Highlight -->
                                <rect x="5.5" y="10" width="2.2" height="15" rx="1" fill="rgba(255,255,255,0.42)" />
                              </g>
                              <!-- Two Steel Mounting Straps Around Vehicle Tank -->
                              <rect x="9.5" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                              <rect x="36.2" y="6.6" width="2.3" height="21.8" rx="0.8" fill="rgba(71,85,105,0.38)" />
                              <!-- Percentage Readout Pill Centered Inside Tank -->
                              <rect x="13" y="12.5" width="22" height="10" rx="3" :fill="getTankLiquidMetrics(vehicle).pillBg" />
                              <text
                                x="24"
                                y="19.8"
                                text-anchor="middle"
                                font-size="7.8"
                                font-weight="800"
                                :fill="getTankLiquidMetrics(vehicle).textFill"
                                font-family="Rubik, system-ui, sans-serif"
                              >{{ getTankLiquidMetrics(vehicle).pctLabel }}</text>
                            </svg>
                            <span v-if="getRowFuelInfo(vehicle).hasReading && getRowFuelInfo(vehicle).liters !== null" class="ts-mini-tank-liters" dir="ltr">{{ formatFuelLitersValue(getRowFuelInfo(vehicle).liters, t('fuel.litersUnit')) }}<template v-if="getRowFuelInfo(vehicle).capacityLiters !== null"> / {{ formatFuelLitersValue(getRowFuelInfo(vehicle).capacityLiters, t('fuel.litersUnit')) }}</template></span>
                          </button>
                        </div>
                        <div class="ts-device-time">{{ getVehicleGpsTime(vehicle) }}</div>
                        <div class="ts-device-foot" @click.stop>
                          <div class="ts-mini-fuel-group">
                            <!-- Fuel Increase / Refueling Indicator (Fuel Pump + Up Arrow + Label) -->
                            <button
                              type="button"
                              class="ts-card-btn ts-mini-fuel-bell ts-fuel-indicator refuel"
                              :class="{ 'is-ringing': !!getVehicleActiveFuelAlert(vehicle.imei, 'refuel') }"
                              data-fuel-indicator="refuel"
                              :title="getVehicleFuelBellTitle(vehicle.imei, 'refuel')"
                              :aria-label="getVehicleFuelBellTitle(vehicle.imei, 'refuel')"
                              @click="handleVehicleFuelBellClick(vehicle.imei, 'refuel')"
                            >
                              <svg class="ts-fuel-ind-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14" />
                                <path d="M3 20h12" />
                                <rect x="6.5" y="7" width="5" height="4" rx="0.6" fill="currentColor" stroke="none" opacity="0.28" />
                                <path d="M14 9h1.5a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 0 3 0v-3.5" />
                                <path d="M18.5 9V3.5" stroke-width="2.2" />
                                <path d="M16 6l2.5-2.5L21 6" stroke-width="2.2" />
                              </svg>
                              <span class="ts-fuel-ind-label">{{ isRtl ? 'تزود' : 'Refuel' }}</span>
                            </button>

                            <!-- Fuel Decrease / Leak Indicator (Fuel Pump + Down Arrow + Label) -->
                            <button
                              type="button"
                              class="ts-card-btn ts-mini-fuel-bell ts-fuel-indicator drop"
                              :class="{ 'is-ringing': !!getVehicleActiveFuelAlert(vehicle.imei, 'drop') }"
                              data-fuel-indicator="leak"
                              :title="getVehicleFuelBellTitle(vehicle.imei, 'drop')"
                              :aria-label="getVehicleFuelBellTitle(vehicle.imei, 'drop')"
                              @click="handleVehicleFuelBellClick(vehicle.imei, 'drop')"
                            >
                              <svg class="ts-fuel-ind-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M4 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14" />
                                <path d="M3 20h12" />
                                <rect x="6.5" y="7" width="5" height="4" rx="0.6" fill="currentColor" stroke="none" opacity="0.28" />
                                <path d="M14 9h1.5a1.5 1.5 0 0 1 1.5 1.5V15a1.5 1.5 0 0 0 3 0v-1.5" />
                                <path d="M18.5 3.5V9" stroke-width="2.2" />
                                <path d="M16 6.5L18.5 9 21 6.5" stroke-width="2.2" />
                              </svg>
                              <span class="ts-fuel-ind-label">{{ isRtl ? 'تسريب' : 'Leak' }}</span>
                            </button>
                          </div>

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
                          <button type="button" class="ts-menu-row" @click="openEditVehicleModal(vehicle); openDeviceMenuKey = null">
                            <i class="iconfont icon-edit"></i><span>{{ isRtl ? 'تعديل المعلومات' : 'Edit' }}</span>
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
          </div>
        </aside>

        <!-- DRAGGABLE VERTICAL RESIZE HANDLE FOR SINGLE NAVIGATION PANEL -->
        <div
          class="ts-account-resizer ts-device-resizer"
          :class="{ 'is-dragging': isResizingDevicePanel }"
          role="separator"
          aria-orientation="vertical"
          :aria-valuenow="devicePanelWidth"
          :aria-valuemin="DEVICE_PANEL_MIN_WIDTH"
          :aria-valuemax="getDevicePanelMaxWidth()"
          :title="isRtl ? 'اسحب لتغيير عرض اللوحة (نقر مزدوج للإعادة)' : 'Drag to resize panel (double-click to reset)'"
          @mousedown.prevent="startDevicePanelResize"
          @touchstart.prevent="startDevicePanelResize"
          @dblclick="resetDevicePanelWidth"
        >
          <span class="ts-resizer-grip" aria-hidden="true"></span>
        </div>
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
        v-show="!isMapExpanded"
        type="button"
        class="ts-outer-collapse-btn"
        :class="{ collapsed: isDevicePanelCollapsed }"
        :title="isDevicePanelCollapsed ? t('map.expandPanel') : t('map.collapsePanel')"
        @click="toggleDevicePanel"
      >
        <span>{{ isDevicePanelCollapsed ? '▶' : '◀' }}</span>
      </button>

      <!-- MAP AREA + FLOATING TRACKSOLID CONTROLS + RIGHT VEHICLE DETAILS / DASHBOARD SETTINGS DRAWER -->
      <section class="ts-map-area dashboard-card col-100" :class="{ 'map-expanded': isMapExpanded }">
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
                :title="t('tip.mapStyle')"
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

            <button
              type="button"
              class="ts-export-gps-btn"
              data-testid="export-gps-btn"
              :title="isRtl ? 'تصدير سجل GPS للفترة المحددة' : 'Export GPS historical report'"
              @click="openExportGpsModal"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>Export GPS</span>
            </button>

            <div
              v-if="dailyRouteError || (dailyRouteLoaded && dailyRoutePoints.length === 0)"
              class="ts-daily-route-status"
              :class="{ 'is-error': !!dailyRouteError }"
              data-testid="daily-route-status"
            >
              <span>{{ dailyRouteError || (isRtl ? 'لا توجد نقاط مسار GPS مسجلة اليوم' : 'No GPS route points recorded today') }}</span>
              <button type="button" class="ts-route-retry-btn" @click="loadDailyGpsRoute({ reason: 'manual' })">
                {{ isRtl ? 'إعادة المحاولة' : 'Retry' }}
              </button>
            </div>
          </div>

          <!-- Top-Right Vertical Floating Map Control Rail (Restored functional controls with bilingual hover tooltips) -->
          <div class="ts-map-right-controls">
            <button
              type="button"
              class="ts-map-ctrl-btn ts-map-tip"
              :title="selectedFleetVehicle ? t('map.centerSelected') : t('map.fitVisible')"
              :data-tooltip="selectedFleetVehicle ? t('map.centerSelected') : t('map.fitVisible')"
              @click="fitVisibleVehiclesOnMap"
            >
              <i class="iconfont icon-positionings"></i>
            </button>
            <div class="ts-map-toolbox-anchor" @click.stop>
              <button
                type="button"
                class="ts-map-ctrl-btn ts-map-tip"
                :class="{ 'is-checked': showMapToolboxPopover || measureModeActive }"
                :title="t('map.toolbox')"
                :data-tooltip="t('map.toolbox')"
                @click="showMapToolboxPopover = !showMapToolboxPopover"
              >
                <i class="iconfont icon-toolbox"></i>
              </button>
              <div v-if="showMapToolboxPopover" class="ts-map-toolbox-popper">
                <button
                  type="button"
                  class="ts-map-ctrl-btn ts-map-tip ts-map-tip-bottom"
                  :class="{ 'is-checked': measureModeActive }"
                  :title="t('map.measureTitle')"
                  :data-tooltip="t('map.measureTitle')"
                  @click="toggleMeasureDistanceMode"
                >
                  <i class="iconfont icon-measures"></i>
                </button>
                <button
                  type="button"
                  class="ts-map-ctrl-btn ts-map-tip ts-map-tip-bottom"
                  :class="{ 'is-checked': sceneSettings.showMapDeviceLabels }"
                  :title="t('map.toggleLabelsTitle')"
                  :data-tooltip="t('map.toggleLabelsTitle')"
                  @click="sceneSettings.showMapDeviceLabels = !sceneSettings.showMapDeviceLabels; saveSceneSettings()"
                >
                  <i class="iconfont icon-devicename"></i>
                </button>
              </div>
            </div>
            <button
              type="button"
              class="ts-map-ctrl-btn ts-map-tip"
              :class="{ 'is-checked': activeLeftRail === 'Tracks' && !isDevicePanelCollapsed }"
              :title="t('tip.rail.Tracks')"
              :data-tooltip="t('tip.rail.Tracks')"
              @click="toggleRightRailPanel('Tracks')"
            >
              <i class="iconfont icon-track"></i>
            </button>
            <button
              type="button"
              class="ts-map-ctrl-btn ts-map-tip"
              :class="{ 'is-checked': activeLeftRail === 'Multi-track' && !isDevicePanelCollapsed }"
              :title="t('tip.rail.Multi-track')"
              :data-tooltip="t('tip.rail.Multi-track')"
              @click="toggleRightRailPanel('Multi-track')"
            >
              <i class="iconfont icon-multitrack"></i>
            </button>
            <button
              type="button"
              class="ts-map-ctrl-btn ts-map-tip"
              :class="{ 'is-checked': activeBaseMap === 'satellite' }"
              :title="t('map.switchBaseMap')"
              :data-tooltip="t('map.switchBaseMap')"
              @click="setBaseMapLayer(activeBaseMap === 'street' ? 'satellite' : 'street')"
            >
              <i class="iconfont icon-maptypes"></i>
            </button>
            <button
              type="button"
              class="ts-map-ctrl-btn ts-map-tip"
              :class="{ 'is-checked': isMapExpanded }"
              :title="isMapExpanded ? t('map.exitFullscreen') : t('map.fullscreen')"
              :data-tooltip="isMapExpanded ? t('map.exitFullscreen') : t('map.fullscreen')"
              @click="toggleMapExpand"
            >
              <i class="iconfont icon-mapfullscreen"></i>
            </button>

            <div class="ts-map-zoom-box">
              <button type="button" class="ts-zoom-btn ts-map-tip" :title="t('map.zoomIn')" :data-tooltip="t('map.zoomIn')" @click="zoomIn">+</button>
              <button type="button" class="ts-zoom-btn ts-map-tip" :title="t('map.zoomOut')" :data-tooltip="t('map.zoomOut')" @click="zoomOut">−</button>
            </div>
          </div>

          <!-- Bottom-Left Refresh Interval Selector Pill -->
          <div class="ts-refresh-pill" :title="t('tip.refreshInterval')" @click.stop="showRefreshMenu = !showRefreshMenu">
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

        </div>
      </section>
    </main>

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

        <!-- Active Group Action Bar -->
        <div class="ts-dev-batch-ribbon ts-active-only-ribbon">
          <button type="button" class="ts-batch-btn active-local" :title="t('devPage.setGroup')" @click="openBatchSetGroupModal">{{ t('devPage.setGroup') }}{{ selectedDeviceImeis.length > 0 ? ` (${selectedDeviceImeis.length})` : '' }}</button>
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

    <!-- Add Account Modal -->
    <div v-if="showAddAccountModal" class="ts-modal-backdrop" @click.self="showAddAccountModal = false">
      <div class="ts-modal-card" style="width:440px;" data-testid="add-account-modal">
        <div class="ts-modal-header">
          <strong>{{ isRtl ? 'إضافة حساب رئيسي جديد' : 'Add Main Account' }}</strong>
          <button type="button" class="ts-modal-close" @click="showAddAccountModal = false">×</button>
        </div>
        <form class="ts-modal-body" @submit.prevent="submitAddAccount">
          <div class="ts-local-storage-note">
            {{ isRtl
              ? 'ملاحظة: يتم الحفظ محليًا في هذا المتصفح (localStorage). الحفظ الدائم على السيرفر يتطلب واجهات قاعدة بيانات في الباك-إند.'
              : 'Note: Saved locally in this browser (localStorage). Permanent server-side persistence requires backend database API endpoints.' }}
          </div>
          <div v-if="addAccountError" class="ts-form-error-banner" role="alert">{{ addAccountError }}</div>
          <label class="ts-mini-field">
            <span>{{ isRtl ? 'اسم الحساب *' : 'Account Name *' }}</span>
            <input
              v-model="newAccountForm.name"
              type="text"
              :placeholder="isRtl ? 'مثال: أسطول الدلتا' : 'e.g. Delta Fleet'"
              required
            />
          </label>
          <label class="ts-mini-field">
            <span>{{ isRtl ? 'معرف الحساب (Code/ID) *' : 'Account ID / Code *' }}</span>
            <input
              v-model="newAccountForm.code"
              type="text"
              :placeholder="isRtl ? 'مثال: delta-fleet' : 'e.g. delta-fleet'"
              required
            />
          </label>
          <div class="ts-modal-footer" style="padding:12px 0 0;border-top:none;">
            <span></span>
            <div class="ts-dash-footer-right">
              <button type="button" class="ts-btn-ghost" @click="showAddAccountModal = false">{{ isRtl ? 'إلغاء' : 'Cancel' }}</button>
              <button type="submit" class="ts-btn-primary" data-testid="submit-add-account">{{ isRtl ? 'حفظ الحساب' : 'Save Account' }}</button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Add Subgroup Modal -->
    <div v-if="showAddSubgroupModal" class="ts-modal-backdrop" @click.self="showAddSubgroupModal = false">
      <div class="ts-modal-card" style="width:440px;" data-testid="add-subgroup-modal">
        <div class="ts-modal-header">
          <strong>{{ isRtl ? 'إضافة مجموعة فرعية جديدة' : 'Add Subgroup' }}</strong>
          <button type="button" class="ts-modal-close" @click="showAddSubgroupModal = false">×</button>
        </div>
        <form class="ts-modal-body" @submit.prevent="submitAddSubgroup">
          <div class="ts-local-storage-note">
            {{ isRtl
              ? 'ملاحظة: يتم الحفظ محليًا في هذا المتصفح (localStorage). الحفظ الدائم على السيرفر يتطلب واجهات قاعدة بيانات في الباك-إند.'
              : 'Note: Saved locally in this browser (localStorage). Permanent server-side persistence requires backend database API endpoints.' }}
          </div>
          <div v-if="addSubgroupError" class="ts-form-error-banner" role="alert">{{ addSubgroupError }}</div>
          <label class="ts-mini-field">
            <span>{{ isRtl ? 'الحساب الرئيسي' : 'Parent Account' }}</span>
            <input :value="activeMainAccountName" type="text" disabled />
          </label>
          <label class="ts-mini-field">
            <span>{{ isRtl ? 'اسم المجموعة الفرعية *' : 'Subgroup Name *' }}</span>
            <input
              v-model="newSubgroupForm.name"
              type="text"
              :placeholder="isRtl ? 'مثال: نقل ثقيل' : 'e.g. Heavy Trucks'"
              required
            />
          </label>
          <div class="ts-modal-footer" style="padding:12px 0 0;border-top:none;">
            <span></span>
            <div class="ts-dash-footer-right">
              <button type="button" class="ts-btn-ghost" @click="showAddSubgroupModal = false">{{ isRtl ? 'إلغاء' : 'Cancel' }}</button>
              <button type="submit" class="ts-btn-primary" data-testid="submit-add-subgroup">{{ isRtl ? 'حفظ المجموعة' : 'Save Subgroup' }}</button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Add Member Modal -->
    <div v-if="showAddMemberModal" class="ts-modal-backdrop" @click.self="showAddMemberModal = false">
      <div class="ts-modal-card ts-add-member-modal" style="width:520px;max-width:94vw;" data-testid="add-member-modal">
        <div class="ts-modal-header">
          <strong>{{ isRtl ? 'إضافة عضو / مركبة جديدة' : 'Add Member / Vehicle' }}</strong>
          <button type="button" class="ts-modal-close" @click="showAddMemberModal = false">×</button>
        </div>
        <form class="ts-modal-body" @submit.prevent="submitAddMember">
          <div class="ts-local-storage-note">
            {{ isRtl
              ? 'ملاحظة: يتم الحفظ محليًا في هذا المتصفح (localStorage). ربط جهاز جديد بشكل دائم يتطلب واجهات قاعدة بيانات في الباك-إند.'
              : 'Note: Saved locally in this browser (localStorage). Permanent server-side persistence requires backend database API endpoints.' }}
          </div>
          <div v-if="addMemberError" class="ts-form-error-banner" role="alert">{{ addMemberError }}</div>
          <label class="ts-mini-field">
            <span>{{ isRtl ? 'المجموعة الفرعية' : 'Subgroup' }}</span>
            <input :value="currentSelectedSubgroupName" type="text" disabled />
          </label>
          <label class="ts-mini-field">
            <span>{{ isRtl ? 'اسم السائق / العضو *' : 'Member / Driver Name *' }}</span>
            <input
              v-model="newMemberForm.driverName"
              type="text"
              :placeholder="isRtl ? 'مثال: أحمد محمود' : 'e.g. Ahmed Mahmoud'"
              required
            />
          </label>
          <div class="ts-member-two-col">
            <label class="ts-mini-field">
              <span>{{ isRtl ? 'رقم المركبة / اللوحة *' : 'Vehicle Number / Plate *' }}</span>
              <input
                v-model="newMemberForm.plateNumber"
                type="text"
                :placeholder="isRtl ? 'مثال: 4821' : 'e.g. 4821'"
                required
              />
            </label>
            <label class="ts-mini-field">
              <span>{{ isRtl ? 'رقم جهاز GPS (IMEI) *' : 'GPS IMEI (10–20 digits) *' }}</span>
              <input
                v-model="newMemberForm.imei"
                type="text"
                inputmode="numeric"
                :placeholder="isRtl ? 'مثال: 865116089999999' : 'e.g. 865116089999999'"
                required
              />
            </label>
          </div>

          <!-- Visual Vehicle Type Selector (All 8 Egyptian Vehicle Icons) -->
          <div class="ts-mini-field">
            <span>{{ isRtl ? 'نوع المركبة / الأيقونة *' : 'Vehicle Type / Icon *' }}</span>
            <div class="ts-veh-type-preview-bar" data-testid="selected-vehicle-type-preview">
              <div class="ts-veh-type-preview-icon" v-html="getMemberVehiclePreviewSvg(newMemberForm.vehicleType, 'moving')"></div>
              <div class="ts-veh-type-preview-meta">
                <small>{{ isRtl ? 'الأيقونة المختارة:' : 'Selected Vehicle Icon:' }}</small>
                <strong>{{ getMemberVehicleTypeLabel(newMemberForm.vehicleType) }}</strong>
              </div>
            </div>
            <div class="ts-veh-type-grid" role="radiogroup" :aria-label="isRtl ? 'اختيار نوع المركبة' : 'Select vehicle type'">
              <button
                v-for="opt in MEMBER_VEHICLE_TYPE_OPTIONS"
                :key="opt.value"
                type="button"
                class="ts-veh-type-opt"
                :class="{ active: newMemberForm.vehicleType === opt.value }"
                :data-testid="'veh-type-opt-' + opt.value"
                @click="newMemberForm.vehicleType = opt.value"
              >
                <span class="ts-veh-type-opt-icon" v-html="getMemberVehiclePreviewSvg(opt.value, 'moving')"></span>
                <span class="ts-veh-type-opt-label">{{ isRtl ? opt.labelAr : opt.labelEn }}</span>
              </button>
            </div>
          </div>

          <div class="ts-modal-footer" style="padding:12px 0 0;border-top:none;">
            <span></span>
            <div class="ts-dash-footer-right">
              <button type="button" class="ts-btn-ghost" @click="showAddMemberModal = false">{{ isRtl ? 'إلغاء' : 'Cancel' }}</button>
              <button type="submit" class="ts-btn-primary" data-testid="submit-add-member">{{ isRtl ? 'حفظ العضو' : 'Save Member' }}</button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Export GPS Historical Report Modal (GPS Tracker IMEI 863379051098618 ONLY) -->
    <div v-if="exportGpsModalOpen" class="ts-modal-backdrop" @click.self="closeExportGpsModal">
      <div class="ts-modal-card ts-export-gps-modal" data-testid="export-gps-modal" :dir="isRtl ? 'rtl' : 'ltr'">
        <div class="ts-modal-header">
          <strong>{{ isRtl ? 'تصدير تقرير GPS التاريخي' : 'Export GPS Report' }}</strong>
          <button type="button" class="ts-panel-close" @click="closeExportGpsModal">×</button>
        </div>
        <div class="ts-modal-body ts-export-gps-body">
          <div class="ts-export-gps-meta">
            <div>
              <span>{{ isRtl ? 'المركبة' : 'Vehicle' }}:</span>
              <strong>{{ DAILY_ROUTE_VEHICLE_NAME }}</strong>
            </div>
            <div>
              <span>{{ isRtl ? 'رقم IMEI لجهاز GPS' : 'GPS Tracker IMEI' }}:</span>
              <strong dir="ltr">{{ DAILY_ROUTE_IMEI }}</strong>
            </div>
            <div>
              <span>{{ isRtl ? 'المنطقة الزمنية' : 'Timezone' }}:</span>
              <strong>{{ isRtl ? 'توقيت القاهرة المحلي (Africa/Cairo)' : 'Cairo Local Time (Africa/Cairo)' }}</strong>
            </div>
          </div>

          <div class="ts-export-gps-grid">
            <label class="ts-fleet-field">
              <span>{{ isRtl ? 'تاريخ البداية' : 'Start Date' }}</span>
              <input v-model="exportGpsForm.startDate" type="date" data-testid="export-gps-start-date" required />
            </label>
            <label class="ts-fleet-field">
              <span>{{ isRtl ? 'وقت البداية (القاهرة)' : 'Start Time (Cairo)' }}</span>
              <input v-model="exportGpsForm.startTime" type="time" data-testid="export-gps-start-time" required />
            </label>
            <label class="ts-fleet-field">
              <span>{{ isRtl ? 'تاريخ النهاية' : 'End Date' }}</span>
              <input v-model="exportGpsForm.endDate" type="date" data-testid="export-gps-end-date" required />
            </label>
            <label class="ts-fleet-field">
              <span>{{ isRtl ? 'وقت النهاية (القاهرة)' : 'End Time (Cairo)' }}</span>
              <input v-model="exportGpsForm.endTime" type="time" data-testid="export-gps-end-time" required />
            </label>
          </div>

          <div v-if="exportGpsRangeMeta.valid" class="ts-export-gps-note">
            <div>
              {{ isRtl ? 'نطاق الاستعلام (UTC):' : 'API Query Range (UTC):' }}
              <strong dir="ltr">{{ exportGpsRangeMeta.beginUtcStr }} → {{ exportGpsRangeMeta.endUtcStr }}</strong>
            </div>
            <div v-if="exportGpsRangeMeta.chunkCount > 1" class="ts-export-gps-chunk-warn">
              {{
                isRtl
                  ? `الفترة تتجاوز 7 أيام — سيتم جلب البيانات على ${exportGpsRangeMeta.chunkCount} طلبات متتالية (7 أيام كحد أقصى لكل طلب) دون حذف أي سجلات.`
                  : `Selected range exceeds the 7-day per-request limit — will fetch in ${exportGpsRangeMeta.chunkCount} sequential chunks without omitting records.`
              }}
            </div>
          </div>
          <div v-else-if="exportGpsRangeMeta.error" class="ts-export-gps-error">
            {{ exportGpsRangeMeta.error }}
          </div>

          <div v-if="exportGpsError" class="ts-export-gps-error" data-testid="export-gps-error">
            {{ exportGpsError }}
          </div>

          <div v-if="exportGpsStatus" class="ts-export-gps-status" data-testid="export-gps-status">
            {{ exportGpsStatus }}
          </div>

          <div class="ts-export-gps-actions">
            <button
              type="button"
              class="ts-btn-primary"
              data-testid="export-gps-csv-btn"
              :disabled="exportGpsLoading || !exportGpsRangeMeta.valid"
              @click="runGpsExport('csv')"
            >
              {{ exportGpsLoading ? (isRtl ? 'جارٍ التصدير...' : 'Exporting...') : (isRtl ? 'تصدير CSV' : 'Export CSV') }}
            </button>
            <button
              type="button"
              class="ts-btn-primary ts-btn-excel"
              data-testid="export-gps-excel-btn"
              :disabled="exportGpsLoading || !exportGpsRangeMeta.valid"
              @click="runGpsExport('excel')"
            >
              {{ isRtl ? 'تصدير Excel' : 'Export Excel' }}
            </button>
            <button
              type="button"
              class="ts-btn-ghost"
              data-testid="export-gps-pdf-btn"
              :disabled="exportGpsLoading || !exportGpsRangeMeta.valid"
              @click="runGpsExport('pdf')"
            >
              {{ isRtl ? 'تصدير PDF' : 'Export PDF' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit Vehicle Information Modal (3-dots -> Edit) -->
    <div v-if="showEditVehicleModal" class="ts-modal-backdrop" @click.self="showEditVehicleModal = false">
      <div class="ts-modal-card ts-add-member-modal" style="max-width:480px;width:94vw;">
        <div class="ts-modal-header">
          <h3>{{ isRtl ? 'تعديل معلومات المركبة' : 'Edit Vehicle Info' }}</h3>
          <button type="button" class="ts-modal-close" @click="showEditVehicleModal = false">&times;</button>
        </div>
        <form class="ts-modal-body ts-add-member-body" @submit.prevent="submitEditVehicleModal">
          <div class="ts-add-member-grid">
            <label class="ts-mini-field">
              <span>{{ isRtl ? 'اسم المركبة / السائق *' : 'Vehicle / Driver Name *' }}</span>
              <input v-model="editVehicleForm.name" type="text" required />
            </label>
            <label class="ts-mini-field">
              <span>{{ isRtl ? 'رقم اللوحة' : 'Plate Number' }}</span>
              <input v-model="editVehicleForm.plateNumber" type="text" />
            </label>
          </div>

          <div class="ts-add-member-grid">
            <label class="ts-mini-field">
              <span>{{ editVehicleForm.isDualTank ? (isRtl ? 'سعة التانك ١ - الكبير (لتر)' : 'Tank 1 - big - capacity (L)') : (isRtl ? 'سعة التانك (لتر)' : 'Tank Capacity (L)') }}</span>
              <input v-model.number="editVehicleForm.majorCapacity" type="number" min="1" step="1" />
            </label>
            <label v-if="editVehicleForm.isDualTank" class="ts-mini-field">
              <span>{{ isRtl ? 'سعة التانك ٢ - الصغير (لتر)' : 'Tank 2 - small - capacity (L)' }}</span>
              <input v-model.number="editVehicleForm.minorCapacity" type="number" min="1" step="1" />
            </label>
          </div>

          <div class="ts-mini-field">
            <span>{{ isRtl ? 'نوع المركبة / الشكل' : 'Vehicle Type / Shape' }}</span>
            <div class="ts-veh-type-grid" role="radiogroup">
              <button
                v-for="opt in MEMBER_VEHICLE_TYPE_OPTIONS"
                :key="opt.value"
                type="button"
                class="ts-veh-type-opt"
                :class="{ active: editVehicleForm.vehicleType === opt.value }"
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
              <button type="button" class="ts-btn-ghost" @click="showEditVehicleModal = false">{{ isRtl ? 'إلغاء' : 'Cancel' }}</button>
              <button type="submit" class="ts-btn-primary">{{ isRtl ? 'حفظ التعديلات' : 'Save Changes' }}</button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- Subtle Copy / Save Toast Notification -->
    <div v-if="toastMessage" class="ts-toast">{{ toastMessage }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue';
import Chart from 'chart.js/auto';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { PMTiles, leafletRasterLayer } from 'pmtiles';
import tracksolidDeviceIcons from '../assets/tracksolid-device-icons.json';
import { buildEgyptianVehicleSvg, normalizeEgyptianVehicleCategory } from '../utils/egyptianVehicleIcons.js';
import { buildEgyptian3dSidebarSvg } from '../utils/egyptian3dSidebarIcons.js';
import { createEspCompare } from '../utils/espCompare.js';
import {
  loadLastValidVehicleSnapshot,
  saveLastValidVehicleSnapshot,
  resolveDeviceLocationUpdate,
  formatLiveSyncBanner,
} from '../utils/liveVehiclePersistence.js';
import 'leaflet/dist/leaflet.css';
import { currentLang, isRtl, setLanguage, t, getDashSectionTitle, getDashFieldLabel, localizeApiError } from '../i18n.js';
import {
  DEMO_MAIN_ACCOUNT_ID,
  DEMO_MAIN_ACCOUNT_NAME,
  DEMO_SUBGROUPS,
  isDemoSession,
  setDemoSessionMode,
} from '../utils/demoMockData.js';

const IS_DEMO_MODE = isDemoSession();


// =====================================================================
// FOX FUEL GAUGE (REAL DATA ONLY) & PERSISTENT FUEL ALERTS
// =====================================================================
const FUEL_CAPACITIES_KEY = IS_DEMO_MODE ? 'demo-vehicle-tank-capacities' : 'fox-vehicle-tank-capacities';
const FUEL_ALERTS_KEY = IS_DEMO_MODE ? 'demo-fuel-alerts' : 'fox-fuel-alerts';

const vehicleTankCapacities = ref({});
try {
  const savedCaps = JSON.parse(localStorage.getItem(FUEL_CAPACITIES_KEY) || '{}');
  if (savedCaps && typeof savedCaps === 'object') vehicleTankCapacities.value = savedCaps;
} catch {}

const persistentFuelAlerts = ref([]);
try {
  const savedAlerts = JSON.parse(localStorage.getItem(FUEL_ALERTS_KEY) || '[]');
  if (Array.isArray(savedAlerts)) persistentFuelAlerts.value = savedAlerts;
} catch {}

const openFuelAlertPopover = ref(null);
const fuelCapacityDraft = ref('');
const lastVehicleFuelReadings = new Map();

const activeRefuelAlerts = computed(() =>
  persistentFuelAlerts.value.filter(a => a.type === 'refuel' && !a.acknowledged)
);
const activeDropAlerts = computed(() =>
  persistentFuelAlerts.value.filter(a => a.type === 'drop' && !a.acknowledged)
);

function persistFuelAlerts() {
  try {
    localStorage.setItem(FUEL_ALERTS_KEY, JSON.stringify(persistentFuelAlerts.value.slice(0, 100)));
  } catch {}
}

function toggleFuelAlertPopover(kind) {
  showGlobalSearchPopover.value = false;
  showBellPopover.value = false;
  showUserMenuPopover.value = false;
  openFuelAlertPopover.value = null;
  openFuelAlertPopover.value = openFuelAlertPopover.value === kind ? null : kind;
}

// Acknowledging is saved on the Fuel Monitor server (the same alert on the fuel dashboard and in the app), so
// the bell does not come back when the alerts are reloaded every minute. The alert stays in the list, marked.
function saveFuelAcknowledgements(ids) {
  if (!ids.length) return;
  fetch('/api/fuel/alerts/acknowledge', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ ids, acknowledged: true }),
  }).then(res => {
    if (!res.ok) throw new Error(String(res.status));
  }).catch(() => {
    showToast(t('fuel.ackNotSaved'));
  });
}

function markFuelAlertsAcknowledged(match) {
  const ids = [];
  persistentFuelAlerts.value = persistentFuelAlerts.value.map(a => {
    if (a.acknowledged || !match(a)) return a;
    ids.push(a.id);
    return { ...a, acknowledged: true };
  });
  persistFuelAlerts();
  saveFuelAcknowledgements(ids.filter(id => String(id).startsWith('ALT-')));
  showToast(t('fuel.acknowledgedToast'));
}

function acknowledgeFuelAlert(alertId) {
  markFuelAlertsAcknowledged(a => a.id === alertId);
}

function acknowledgeAllFuelAlerts(kind) {
  markFuelAlertsAcknowledged(a => a.type === kind);
}

function extractRawFuelReading(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const pctCandidates = [raw.fuelPercent, raw.oilPercent, raw.fuelPct];
  for (const val of pctCandidates) {
    if (val !== undefined && val !== null && val !== '') {
      const n = Number(String(val).replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(n) && n >= 0 && n <= 100) return { kind: 'percent', value: n };
    }
  }
  const genericCandidates = [raw.oil, raw.fuel, raw.fuelLevel, raw.oilLevel];
  for (const val of genericCandidates) {
    if (val !== undefined && val !== null && val !== '') {
      const s = String(val).trim();
      const n = Number(s.replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(n) || n < 0) continue;
      if (s.includes('%')) return { kind: 'percent', value: Math.min(100, n) };
      if (/l$/i.test(s) || s.toLowerCase().includes('liter')) return { kind: 'liters', value: n };
      if (n <= 100) return { kind: 'percent', value: n };
      return { kind: 'liters', value: n };
    }
  }
  return null;
}

// Explicit hardware device mapping: GPS Tracker IMEI -> Fuel Sensor IMEI (same physical vehicle)
const GPS_TO_FUEL_SENSOR_IMEI = Object.freeze({
  '865116081389155': '865116081389155', // نبيل عبد العال (جامبو): the same ProTrack tracker as the fuel server
});

function resolveFuelSensorImei(gpsImei) {
  const key = String(gpsImei || '').trim();
  return key ? (GPS_TO_FUEL_SENSOR_IMEI[key] || key) : '';
}

function buildSingleTankMetrics({
  percent = null,
  liters = null,
  capacityLiters = null,
  hasDropAlert = false,
  isLoading = false,
}) {
  const rtl = isRtl.value;
  if (percent === null && liters === null) {
    return {
      hasReading: false,
      isLoading,
      percent: null,
      liters: null,
      capacityLiters,
      colorClass: 'unavailable',
      statusLabel: isLoading ? (rtl ? 'جارٍ التحميل...' : 'Loading...') : t('fuel.statusUnavailable'),
      litersDisplay: isLoading ? (rtl ? 'جارٍ تحميل بيانات الوقود...' : 'Loading fuel data...') : t('fuel.sensorUnavailable'),
      summaryText: isLoading ? (rtl ? 'جارٍ التحميل...' : 'Loading...') : t('fuel.statusUnavailable'),
      popupText: isLoading ? (rtl ? 'جارٍ التحميل...' : 'Loading...') : t('fuel.statusUnavailable'),
    };
  }

  let finalPct = percent !== null ? Math.max(0, Math.min(100, Number(percent))) : null;
  let finalLiters = liters !== null ? Number(liters) : null;
  if (finalPct === null && finalLiters !== null && capacityLiters) {
    finalPct = Math.max(0, Math.min(100, (finalLiters / capacityLiters) * 100));
  } else if (finalLiters === null && finalPct !== null && capacityLiters) {
    finalLiters = (finalPct / 100) * capacityLiters;
  }

  let colorClass = 'good';
  let statusLabel = t('fuel.statusGood');
  if ((finalPct !== null && finalPct < 20) || hasDropAlert) {
    colorClass = 'critical';
    statusLabel = t('fuel.statusCritical');
  } else if (finalPct !== null && finalPct < 50) {
    colorClass = 'decreasing';
    statusLabel = t('fuel.statusDecreasing');
  }

  const unit = t('fuel.litersUnit');
  const litersDisplay = finalLiters !== null ? `${finalLiters.toFixed(1)} ${unit}` : t('fuel.capacityNotSet');
  const pctStr = finalPct !== null ? `${Math.round(finalPct)}%` : '--%';
  const popupText = finalLiters !== null ? `${pctStr} (${finalLiters.toFixed(1)} ${unit}) · ${statusLabel}` : `${pctStr} · ${statusLabel}`;

  return {
    hasReading: true,
    isLoading: false,
    percent: finalPct,
    liters: finalLiters,
    capacityLiters,
    colorClass,
    statusLabel,
    litersDisplay,
    summaryText: popupText,
    popupText,
  };
}

function getVehicleFuelInfo(raw, imei) {
  const key = String(imei || raw?.imei || '').trim();
  const fuelKey = resolveFuelSensorImei(key);
  const ours = (key && serverFuel.value[key]) || (fuelKey && serverFuel.value[fuelKey]) || null;
  const hasDropAlert = activeDropAlerts.value.some(a => a.imei === key || a.imei === fuelKey);

  if (key === TRAILER_DEVICE_IMEI) {
    // Vehicle 3272 محمد عبدالغفار (esp32-3C6755148964):
    // Tank 1 = the big tank,   Mercedes-Benz A 960 470 39 03 — 630 L ("major"; it refills tank 2)
    // Tank 2 = the small tank, Mercedes-Benz A 960 470 40 03 — 320 L ("minor"; the engine draws from it)
    // The server sends them by these names as tank1 / tank2 (live-monitoring; for this truck it names the unit's
    // sensor 2 "tank 1" - python -m app.tanks swap). Never fabricated or duplicated.
    const customDual = savedDualTankCapacities.value[key] || {};
    const t1Raw = ours?.tank1 || ours?.majorTank || null;            // major (630 L) = tank 1
    const t2Raw = ours?.tank2 || ours?.minorTank || (ours && Number.isFinite(Number(ours.liters)) ? ours : null);   // minor (320 L) = tank 2

    const majorCap = Number(customDual.major ?? t1Raw?.capacityLiters ?? 630);
    const majorLiters = t1Raw && Number.isFinite(Number(t1Raw.liters)) ? Number(t1Raw.liters) : null;
    const majorPct = t1Raw && Number.isFinite(Number(t1Raw.percent))
      ? Number(t1Raw.percent)
      : (majorLiters !== null && majorCap > 0 ? (majorLiters / majorCap) * 100 : null);

    const minorCap = Number(customDual.minor ?? t2Raw?.capacityLiters ?? 320);
    const minorLiters = t2Raw && Number.isFinite(Number(t2Raw.liters)) ? Number(t2Raw.liters) : null;
    const minorPct = t2Raw && Number.isFinite(Number(t2Raw.percent))
      ? Number(t2Raw.percent)
      : (minorLiters !== null && minorCap > 0 ? (minorLiters / minorCap) * 100 : null);

    const majorTank = buildSingleTankMetrics({
      percent: majorPct,
      liters: majorLiters,
      capacityLiters: majorCap,
      hasDropAlert: majorLiters !== null ? hasDropAlert : false,
    });
    const minorTankBase = buildSingleTankMetrics({
      percent: minorPct,
      liters: minorLiters,
      capacityLiters: minorCap,
      hasDropAlert: minorLiters !== null ? hasDropAlert : false,
    });
    const t2FuelTimestamp = t2Raw?.lastFuelReadingAt || t2Raw?.fuelTimestamp || (ours?.isFuelStale ? null : ours?.lastReading) || null;
    const isT2Stale = minorTankBase.hasReading && (Boolean(ours?.isFuelStale) || !t2FuelTimestamp);
    const minorTank = isT2Stale
      ? {
          ...minorTankBase,
          colorClass: 'stale',
          isStale: true,
          statusLabel: isRtl.value ? 'آخر قراءة • قديمة' : 'Last Known · Stale',
          staleNote: isRtl.value ? 'وقت قراءة الوقود غير متاح (غير مباشر)' : 'Fuel timestamp unavailable (not live)',
        }
      : minorTankBase;

    const unit = t('fuel.litersUnit');
    const t1Text = majorTank.hasReading
      ? `${Math.round(majorTank.percent ?? 0)}% (${majorTank.liters?.toFixed(1)} / ${majorCap} ${unit})`
      : `-- (${majorCap} ${unit})`;
    const t2Text = minorTank.hasReading
      ? `${Math.round(minorTank.percent ?? 0)}% (${minorTank.liters?.toFixed(1)} / ${minorCap} ${unit}${isT2Stale ? (isRtl.value ? ' — آخر قراءة قديمة' : ' — Last known · Stale') : ''})`
      : `-- (${minorCap} ${unit})`;
    // t1Text is the big tank (tank 1), t2Text the small one (tank 2)
    const dualSummary = isRtl.value
      ? `تانك ١: ${t1Text} · تانك ٢: ${t2Text}`
      : `Tank 1: ${t1Text} · Tank 2: ${t2Text}`;

    const hasAnyReading = majorTank.hasReading || minorTank.hasReading;
    const totalCap = majorCap + minorCap;
    const knownLiters = (majorTank.hasReading ? (majorTank.liters ?? 0) : 0) + (minorTank.hasReading ? (minorTank.liters ?? 0) : 0);

    return {
      ...(minorTank.hasReading ? minorTank : majorTank),
      hasReading: hasAnyReading,
      percent: majorTank.hasReading && minorTank.hasReading && totalCap > 0
        ? Math.round((knownLiters / totalCap) * 100)
        : (minorTank.hasReading ? minorTank.percent : majorTank.percent),
      liters: hasAnyReading ? knownLiters : null,
      capacityLiters: totalCap,
      isDualTank: true,
      majorTank,
      minorTank,
      litersDisplay: hasAnyReading ? `${knownLiters.toFixed(1)} ${unit}` : '--',
      summaryText: dualSummary,
      popupText: dualSummary,
    };
  }

  const capRaw = ours?.capacityLiters ?? (key ? Number(vehicleTankCapacities.value[key]) : NaN);
  const capacityLiters = Number.isFinite(Number(capRaw)) && Number(capRaw) > 0 ? Number(capRaw) : null;
  const reading = ours && ours.liters !== null && ours.liters !== undefined && Number.isFinite(Number(ours.liters))
    ? { kind: 'liters', value: Number(ours.liters) }
    : (ours && ours.percent !== null && ours.percent !== undefined && Number.isFinite(Number(ours.percent))
      ? { kind: 'percent', value: Number(ours.percent) }
      : extractRawFuelReading(raw));

  if (!reading) {
    const isLoading = !ours && serverFuelStatus.value === 'loading';
    return {
      hasReading: false,
      isLoading,
      percent: null,
      liters: null,
      capacityLiters,
      colorClass: 'unavailable',
      statusLabel: isLoading ? (isRtl.value ? 'جارٍ التحميل...' : 'Loading...') : t('fuel.statusUnavailable'),
      litersDisplay: isLoading ? (isRtl.value ? 'جارٍ تحميل بيانات الوقود...' : 'Loading fuel data...') : t('fuel.sensorUnavailable'),
      summaryText: isLoading ? (isRtl.value ? 'جارٍ التحميل...' : 'Loading...') : t('fuel.statusUnavailable'),
      popupText: isLoading ? (isRtl.value ? 'جارٍ التحميل...' : 'Loading...') : t('fuel.statusUnavailable'),
    };
  }

  let percent = null;
  let liters = null;
  if (reading.kind === 'percent') {
    percent = Math.max(0, Math.min(100, reading.value));
    if (capacityLiters !== null) {
      liters = (percent / 100) * capacityLiters;
    }
  } else {
    liters = reading.value;
    if (capacityLiters !== null) {
      percent = Math.max(0, Math.min(100, (liters / capacityLiters) * 100));
    } else if (ours && ours.percent !== null && ours.percent !== undefined && Number.isFinite(Number(ours.percent))) {
      percent = Math.max(0, Math.min(100, Number(ours.percent)));
    }
  }

  let colorClass = 'good';
  let statusLabel = t('fuel.statusGood');
  if ((percent !== null && percent < 20) || hasDropAlert) {
    colorClass = 'critical';
    statusLabel = t('fuel.statusCritical');
  } else if (percent !== null && percent < 50) {
    colorClass = 'decreasing';
    statusLabel = t('fuel.statusDecreasing');
  }

  const unit = t('fuel.litersUnit');
  const litersDisplay = liters !== null ? `${liters.toFixed(1)} ${unit}` : t('fuel.capacityNotSet');
  const pctStr = percent !== null ? `${Math.round(percent)}%` : '--%';
  const popupText = liters !== null ? `${pctStr} (${liters.toFixed(1)} ${unit}) · ${statusLabel}` : `${pctStr} · ${statusLabel}`;

  return {
    hasReading: true,
    isLoading: false,
    percent,
    liters,
    capacityLiters,
    colorClass,
    statusLabel,
    litersDisplay,
    summaryText: popupText,
    popupText,
  };
}

// Fuel alerts come from the Fuel Monitor server only (its refuels and PROVEN losses, the same ones the customer
// app gets). The map no longer guesses alerts from level jumps between two refreshes: a jump of a frozen or
// sloshing sensor is not a theft, and guessing them here brought back exactly those false alarms.
function evaluateVehicleFuelTelemetry() {}

// Fuel-monitored vehicles (by tracker IMEI): level, capacity and their recent alerts, from the website's
// /api/fuel/gps-fuel (forwarded with its key to the Fuel Monitor server).
const serverFuel = ref({});
const serverFuelStatus = ref('loading');

async function loadServerFuel() {
  try {
    const res = await fetch('/api/fuel/gps-fuel', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) {
      if (Object.keys(serverFuel.value).length === 0) serverFuelStatus.value = 'error';
      return;
    }
    const list = await res.json();
    if (!Array.isArray(list)) {
      if (Object.keys(serverFuel.value).length === 0) serverFuelStatus.value = 'error';
      return;
    }
    const map = {};
    // acknowledged here a moment ago (the server may not have it yet when this list was made)
    const ackedHere = new Set(persistentFuelAlerts.value.filter(a => a.acknowledged).map(a => a.id));
    const incoming = [];
    for (const v of list) {
      const key = String(v.imei || '');
      if (!key) continue;
      map[key] = v;
      for (const a of v.alerts || []) {
        incoming.push({
          id: a.id,
          type: a.type === 'refuel' ? 'refuel' : 'drop',
          imei: key,
          vehicleName: String(savedFleetNames[key] || v.vehicleNo || key),
          accountName: IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_NAME : 'Fox',
          prevText: '',
          currText: `${Number(a.liters || 0).toFixed(1)} ${t('fuel.litersUnit')}`,
          time: String(a.timestamp || '').replace('T', ' '),
          acknowledged: !!a.acknowledged || ackedHere.has(a.id),
        });
      }
    }
    // Supplement with live-monitoring endpoint for ESP32 sensor devices (e.g. esp32-3C6755148964)
    // that are not yet included in /api/fuel/gps-fuel. Never fabricate missing channels.
    if (!map[TRAILER_DEVICE_IMEI]) {
      try {
        const liveRes = await fetch('/api/fuel/operational/live-monitoring', { credentials: 'same-origin', cache: 'no-store' });
        if (liveRes.ok) {
          const livePayload = await liveRes.json().catch(() => null);
          const liveVehicles = Array.isArray(livePayload?.vehicles) ? livePayload.vehicles : [];
          const trailerRec = liveVehicles.find(item => {
            const vNo = String(item?.vehicleNo || '').trim();
            return vNo === TRAILER_DEVICE_IMEI || vNo === '3C6755148964';
          });
          if (trailerRec && Number.isFinite(Number(trailerRec.currentTankLevel))) {
            const verifiedFuelTs = trailerRec.lastFuelReadingAt || trailerRec.fuelTimestamp || null;
            map[TRAILER_DEVICE_IMEI] = {
              imei: TRAILER_DEVICE_IMEI,
              vehicleNo: String(trailerRec.vehicleNo || TRAILER_DEVICE_IMEI),
              liters: Number(trailerRec.currentTankLevel),
              capacityLiters: Number.isFinite(Number(trailerRec.tankCapacity)) ? Number(trailerRec.tankCapacity) : 320,
              percent: Number.isFinite(Number(trailerRec.tankPercentage)) ? Number(trailerRec.tankPercentage) : null,
              online: Boolean(trailerRec.isOnline),
              // Never treat GPS lastPing as a fuel sensor measurement timestamp
              lastReading: verifiedFuelTs,
              isFuelStale: !verifiedFuelTs,
              tank1: trailerRec.tank1 || trailerRec.majorTank || null,
              tank2: trailerRec.tank2 || trailerRec.minorTank || null,
            };
          }
        }
      } catch {}
    }
    serverFuel.value = map;
    serverFuelStatus.value = 'ready';
    vehicleListVersion.value++;
    refreshOpenPopupsForLanguage();
    // the list is the server's alerts of the last 24 h, as they are now (acknowledged or not)
    const before = JSON.stringify(persistentFuelAlerts.value.map(a => [a.id, a.acknowledged]));
    const after = JSON.stringify(incoming.map(a => [a.id, a.acknowledged]));
    if (before !== after) {
      persistentFuelAlerts.value = incoming.slice(0, 100);
      persistFuelAlerts();
    }
  } catch {
    if (Object.keys(serverFuel.value).length === 0) serverFuelStatus.value = 'error';
  }
}

let serverFuelTimer = null;
onMounted(() => {
  loadServerFuel();
  serverFuelTimer = setInterval(loadServerFuel, 60000);
});
onUnmounted(() => {
  if (serverFuelTimer) clearInterval(serverFuelTimer);
});

function getPopupVehicleStatusInfo(raw) {
  const lat = Number(raw?.lat);
  const lng = Number(raw?.lng);
  if (Number(lat) === 0 && Number(lng) === 0) {
    return { cls: 'offline', label: t('state.inactive') };
  }
  const st = String(raw?.status ?? '');
  const spd = Number(raw?.speed);
  const acc = String(raw?.accStatus ?? '');
  if (st === '0' || st.toLowerCase() === 'offline') {
    return { cls: 'offline', label: t('state.offline') };
  }
  if (Number.isFinite(spd) && spd > 0) {
    return { cls: 'online', label: t('state.moving') };
  }
  if (acc === '1') {
    return { cls: 'idling', label: t('state.idling') };
  }
  return { cls: 'parking', label: t('state.parked') };
}

const selectedVehicleFuelInfo = computed(() => {
  vehicleListVersion.value;
  vehicleTankCapacities.value;
  serverFuel.value;
  persistentFuelAlerts.value;
  currentLang.value;
  if (!selectedFleetVehicle.value) {
    return getVehicleFuelInfo(null, '');
  }
  return getVehicleFuelInfo(selectedVehicleRawData.value, selectedFleetVehicle.value.imei);
});


function getRowFuelInfo(vehicle) {
  vehicleListVersion.value;
  vehicleTankCapacities.value;
  serverFuel.value;
  persistentFuelAlerts.value;
  currentLang.value;
  const raw = vehicle?.marker?.options?.vehicleData || null;
  return getVehicleFuelInfo(raw, vehicle?.imei || '');
}

function computeTankLiquidMetrics(info) {
  const pct = info?.hasReading && info?.percent !== null ? Math.max(0, Math.min(100, info.percent)) : 0;
  const h = Number(((pct / 100) * 17).toFixed(2));
  const y = Number((26 - h).toFixed(2));
  const wavePath = `M4 ${y} Q14 ${(y - 1.3).toFixed(2)} 24 ${y} T44 ${y} L44 ${(y + 2.2).toFixed(2)} L4 ${(y + 2.2).toFixed(2)} Z`;
  const palette = {
    good: { fill: '#22c55e', surface: '#86efac', border: '#15803d', capFill: '#16a34a', pillBg: 'rgba(15, 23, 42, 0.72)', textFill: '#ffffff' },
    stale: { fill: '#d97706', surface: '#fcd34d', border: '#b45309', capFill: '#d97706', pillBg: 'rgba(146, 64, 14, 0.88)', textFill: '#ffffff' },
    decreasing: { fill: '#f59e0b', surface: '#fde68a', border: '#c2410c', capFill: '#ea580c', pillBg: 'rgba(15, 23, 42, 0.72)', textFill: '#ffffff' },
    critical: { fill: '#ef4444', surface: '#fca5a5', border: '#b91c1c', capFill: '#dc2626', pillBg: 'rgba(15, 23, 42, 0.76)', textFill: '#ffffff' },
    unavailable: { fill: 'transparent', surface: 'transparent', border: '#64748b', capFill: '#64748b', pillBg: 'rgba(226, 232, 240, 0.88)', textFill: '#475569' },
  }[info?.colorClass] || { fill: 'transparent', surface: 'transparent', border: '#64748b', capFill: '#64748b', pillBg: 'rgba(226, 232, 240, 0.88)', textFill: '#475569' };

  return {
    pct,
    h,
    y,
    wavePath,
    pctLabel: info?.percent !== null && info?.percent !== undefined ? `${Math.round(info.percent)}%` : '--%',
    ...palette,
  };
}

function getTankLiquidMetrics(vehicle, tankKey = null) {
  const info = getRowFuelInfo(vehicle);
  if (tankKey === 'major' && info?.majorTank) {
    return computeTankLiquidMetrics(info.majorTank);
  }
  if (tankKey === 'minor' && info?.minorTank) {
    return computeTankLiquidMetrics(info.minorTank);
  }
  return computeTankLiquidMetrics(info);
}

function getVehicleActiveFuelAlert(imei, type) {
  const key = String(imei || '').trim();
  if (!key) return null;
  const fuelKey = resolveFuelSensorImei(key);
  return persistentFuelAlerts.value.find(
    a => (a.imei === key || a.imei === fuelKey) && a.type === type && !a.acknowledged
  ) || null;
}

function getVehicleFuelBellTitle(imei, type) {
  const alert = getVehicleActiveFuelAlert(imei, type);
  if (type === 'refuel') {
    return alert
      ? t('fuel.bellRefuelActive', { prev: alert.prevText, curr: alert.currText })
      : t('fuel.bellRefuelIdle');
  }
  return alert
    ? t('fuel.bellDropActive', { prev: alert.prevText, curr: alert.currText })
    : t('fuel.bellDropIdle');
}

function handleVehicleFuelBellClick(imei, type) {
  const alert = getVehicleActiveFuelAlert(imei, type);
  if (!alert) return;
  acknowledgeFuelAlert(alert.id);
}

function promptVehicleTankCapacity(vehicle) {
  const imei = String(vehicle?.imei || '');
  if (!imei) return;
  const current = vehicleTankCapacities.value[imei];
  const input = window.prompt(
    t('fuel.promptCapacity', { name: vehicle.name || imei }),
    current ? String(current) : ''
  );
  if (input === null) return;
  const trimmed = input.trim();
  if (!trimmed) {
    const next = { ...vehicleTankCapacities.value };
    delete next[imei];
    vehicleTankCapacities.value = next;
    try { localStorage.setItem(FUEL_CAPACITIES_KEY, JSON.stringify(vehicleTankCapacities.value)); } catch {}
    refreshOpenPopupsForLanguage();
    showToast(t('fuel.capacityCleared'));
    return;
  }
  const val = Number(trimmed);
  if (!Number.isFinite(val) || val <= 0) return;
  vehicleTankCapacities.value = { ...vehicleTankCapacities.value, [imei]: val };
  try { localStorage.setItem(FUEL_CAPACITIES_KEY, JSON.stringify(vehicleTankCapacities.value)); } catch {}
  refreshOpenPopupsForLanguage();
  showToast(t('fuel.capacitySaved', { liters: val }));
}

function saveSelectedVehicleTankCapacity() {
  const imei = String(selectedFleetVehicle.value?.imei || '');
  if (!imei) return;
  const val = Number(fuelCapacityDraft.value);
  if (!Number.isFinite(val) || val <= 0) return;
  vehicleTankCapacities.value = { ...vehicleTankCapacities.value, [imei]: val };
  try {
    localStorage.setItem(FUEL_CAPACITIES_KEY, JSON.stringify(vehicleTankCapacities.value));
  } catch {}
  refreshOpenPopupsForLanguage();
  showToast(t('fuel.capacitySaved', { liters: val }));
}

function clearSelectedVehicleTankCapacity() {
  const imei = String(selectedFleetVehicle.value?.imei || '');
  if (!imei) return;
  const next = { ...vehicleTankCapacities.value };
  delete next[imei];
  vehicleTankCapacities.value = next;
  fuelCapacityDraft.value = '';
  try {
    localStorage.setItem(FUEL_CAPACITIES_KEY, JSON.stringify(vehicleTankCapacities.value));
  } catch {}
  refreshOpenPopupsForLanguage();
  showToast(t('fuel.capacityCleared'));
}

const assetBase = import.meta.env.BASE_URL;

const GPS_API_BASE_URL = String(import.meta.env.VITE_GPS_API_BASE_URL || '').trim().replace(/\/+$/, '');
function gpsApiUrl(path) {
  return `${GPS_API_BASE_URL}${path}`;
}

const isEmbeddedInParent = typeof window !== 'undefined' && window.self !== window.top;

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
  if (window.parent !== window && document.referrer) {
    try {
      const parentOrigin = new URL(document.referrer).origin;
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
watch(selectedFleetVehicle, (v) => {
  if (!v || !v.imei) {
    fuelCapacityDraft.value = '';
    return;
  }
  const existing = vehicleTankCapacities.value[String(v.imei)];
  fuelCapacityDraft.value = existing ? String(existing) : '';
});
const vehicleListVersion = ref(0);
const fleetFavorites = ref([]);
const fleetHiddenVehicles = ref([]);
try {
  fleetFavorites.value = JSON.parse(localStorage.getItem('gps-fleet-favorites') || '[]');
  fleetHiddenVehicles.value = JSON.parse(localStorage.getItem('gps-fleet-hidden') || '[]');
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
  localStorage.setItem('gps-fleet-favorites', JSON.stringify(fleetFavorites.value));
}
function isFleetVehicleHidden(vehicle) {
  return fleetHiddenVehicles.value.includes(fleetVehicleId(vehicle));
}
function toggleFleetVehicleVisibility(vehicle) {
  const id = fleetVehicleId(vehicle);
  fleetHiddenVehicles.value = isFleetVehicleHidden(vehicle)
    ? fleetHiddenVehicles.value.filter(item => item !== id)
    : [...fleetHiddenVehicles.value, id];
  localStorage.setItem('gps-fleet-hidden', JSON.stringify(fleetHiddenVehicles.value));
  applyAccountFilter();
}

let savedFleetNames = {};
let savedFleetPlates = {};
let savedFleetTypes = {};
const savedDualTankCapacities = ref({});
try {
  savedFleetNames = JSON.parse(localStorage.getItem('gps-fleet-custom-names') || '{}');
} catch {
  savedFleetNames = {};
}
try {
  savedFleetPlates = JSON.parse(localStorage.getItem('gps-fleet-custom-plates') || '{}');
} catch {
  savedFleetPlates = {};
}
try {
  savedFleetTypes = JSON.parse(localStorage.getItem('gps-fleet-custom-types') || '{}');
} catch {
  savedFleetTypes = {};
}
try {
  savedDualTankCapacities.value = JSON.parse(localStorage.getItem('gps-fleet-dual-capacities') || '{}') || {};
} catch {
  savedDualTankCapacities.value = {};
}

const showEditVehicleModal = ref(false);
const editVehicleForm = reactive({
  imei: '',
  name: '',
  plateNumber: '',
  vehicleType: 'automobile',
  majorCapacity: '',
  minorCapacity: '',
  isDualTank: false,
  targetVehicle: null,
});

function openEditVehicleModal(vehicle) {
  if (!vehicle) return;
  const imei = String(vehicle.imei || '').trim();
  const fuelInfo = getRowFuelInfo(vehicle);
  editVehicleForm.imei = imei;
  editVehicleForm.name = String((imei && savedFleetNames[imei]) || vehicle.name || '');
  editVehicleForm.plateNumber = String(getVehiclePlateNumber(vehicle, imei) || '');
  editVehicleForm.vehicleType = String((imei && savedFleetTypes[imei]) || vehicle.vehicleType || getDeviceCategory(vehicle) || 'automobile');
  editVehicleForm.isDualTank = Boolean(fuelInfo?.isDualTank || imei === TRAILER_DEVICE_IMEI);
  editVehicleForm.majorCapacity = editVehicleForm.isDualTank
    ? (fuelInfo?.majorTank?.capacityLiters ?? 630)
    : (fuelInfo?.capacityLiters ?? '');
  editVehicleForm.minorCapacity = editVehicleForm.isDualTank
    ? (fuelInfo?.minorTank?.capacityLiters ?? 320)
    : '';
  editVehicleForm.targetVehicle = vehicle;
  showEditVehicleModal.value = true;
}

function submitEditVehicleModal() {
  const imei = editVehicleForm.imei;
  const nextName = String(editVehicleForm.name || '').trim();
  if (!imei || !nextName) return;

  savedFleetNames[imei] = nextName;
  localStorage.setItem('gps-fleet-custom-names', JSON.stringify(savedFleetNames));

  const nextPlate = String(editVehicleForm.plateNumber || '').trim();
  if (nextPlate) {
    savedFleetPlates[imei] = nextPlate;
  } else {
    delete savedFleetPlates[imei];
  }
  localStorage.setItem('gps-fleet-custom-plates', JSON.stringify(savedFleetPlates));

  const nextType = String(editVehicleForm.vehicleType || '').trim();
  if (nextType) {
    savedFleetTypes[imei] = nextType;
    localStorage.setItem('gps-fleet-custom-types', JSON.stringify(savedFleetTypes));
  }

  if (editVehicleForm.isDualTank) {
    const majorNum = Number(editVehicleForm.majorCapacity);
    const minorNum = Number(editVehicleForm.minorCapacity);
    savedDualTankCapacities.value = {
      ...savedDualTankCapacities.value,
      [imei]: {
        ...(Number.isFinite(majorNum) && majorNum > 0 ? { major: majorNum } : {}),
        ...(Number.isFinite(minorNum) && minorNum > 0 ? { minor: minorNum } : {}),
      },
    };
    localStorage.setItem('gps-fleet-dual-capacities', JSON.stringify(savedDualTankCapacities.value));
  } else {
    const capNum = Number(editVehicleForm.majorCapacity);
    if (Number.isFinite(capNum) && capNum > 0) {
      vehicleTankCapacities.value = { ...vehicleTankCapacities.value, [imei]: capNum };
      localStorage.setItem('gps-fleet-tank-capacities', JSON.stringify(vehicleTankCapacities.value));
    }
  }

  const idx = customMembers.value.findIndex(m => String(m.imei || '').trim() === imei);
  if (idx !== -1) {
    customMembers.value[idx] = {
      ...customMembers.value[idx],
      driverName: nextName,
      plateNumber: nextPlate,
      vehicleType: nextType || customMembers.value[idx].vehicleType,
    };
    saveStoredJsonArray(CUSTOM_MEMBERS_KEY, customMembers.value);
  }

  const marker = editVehicleForm.targetVehicle?.marker;
  if (marker) {
    const vData = marker.options.vehicleData || {};
    marker.options.vehicleData = {
      ...vData,
      deviceName: nextName,
      plateNumber: nextPlate,
      vehicleType: nextType || vData.vehicleType,
    };
    marker.setIcon(createTruckIcon({ ...marker.options.vehicleData, imei }));
    marker.setPopupContent(buildOtherAccountPopup(marker.options.vehicleData, marker.options.vehicleAddress || null));
  }

  vehicleListVersion.value++;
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

const FOX_FLEET_ACCOUNT_ID = IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_ID : 'fox-company-fleet';
const FOX_FLEET_JUMBO_TARGET = 'fox-company-fleet:jumbo';
const FOX_FLEET_TRAILER_TARGET = 'fox-company-fleet:trailer';
// نبيل's truck: the ProTrack tracker the fuel server reads (the map no longer uses TrackSolid)
const JUMBO_ACTIVE_IMEI = '865116081389155';
const JUMBO_INACTIVE_IMEI = '353701092524020';
const JUMBO_DISPLAY_NAME = 'نبيل عبد العال (جامبو)';
const TRAILER_DEVICE_IMEI = 'esp32-3C6755148964';
const TRAILER_DISPLAY_NAME = '3272 محمد عبدالغفار';

const CUSTOM_ACCOUNTS_KEY = IS_DEMO_MODE ? 'demo_awa_custom_accounts_v1' : 'awa_custom_accounts_v1';
const CUSTOM_SUBGROUPS_KEY = IS_DEMO_MODE ? 'demo_awa_custom_subgroups_v1' : 'awa_custom_subgroups_v1';
const CUSTOM_MEMBERS_KEY = IS_DEMO_MODE ? 'demo_awa_custom_members_v1' : 'awa_custom_members_v1';

function loadStoredJsonArray(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const parsed = JSON.parse(window.localStorage.getItem(key) || '[]');
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          item =>
            item &&
            item.id !== 'audit-test-fleet' &&
            item.parentAccountId !== 'audit-test-fleet' &&
            item.target !== 'audit-test-fleet:audit-group' &&
            item.subgroupTarget !== 'audit-test-fleet:audit-group' &&
            item.imei !== '869999999999999'
        );
        if (cleaned.length !== parsed.length) {
          window.localStorage.setItem(key, JSON.stringify(cleaned));
        }
        return cleaned;
      }
    }
  } catch {}
  return [];
}

function saveStoredJsonArray(key, arr) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(arr));
    }
  } catch {}
}

const activeMainAccountId = ref(FOX_FLEET_ACCOUNT_ID);
const customMainAccounts = ref(loadStoredJsonArray(CUSTOM_ACCOUNTS_KEY));
const customSubgroups = ref(loadStoredJsonArray(CUSTOM_SUBGROUPS_KEY));
const customMembers = ref(loadStoredJsonArray(CUSTOM_MEMBERS_KEY));

function getJumboActiveMarker() {
  return (
    otherAccountMarkers.find(
      m => String(m?.options?.vehicleImei || '').trim() === JUMBO_ACTIVE_IMEI
    ) ||
    realVehicleMarkers.find(
      m => String(m?.options?.vehicleImei || '').trim() === JUMBO_ACTIVE_IMEI
    ) ||
    null
  );
}

function getTrailerActiveMarker() {
  return (
    otherAccountMarkers.find(
      m => String(m?.options?.vehicleImei || '').trim() === TRAILER_DEVICE_IMEI
    ) ||
    null
  );
}

// 3272's marker is its TrackSolid tracker (IMEI 863379051116451, as on the GPS map); the fuel unit's own GPS (ESP)
// is drawn over it as a yellow truck by utils/espCompare.js. Only when the tracker gives no position is the
// ESP's used for the marker. No made-up position: until a real one arrives there is no marker.
const TRAILER_TRACKER_IMEI = '863379051116451';
let trailerEspFetchAt = 0;
let trailerEspBusy = false;
async function trailerPosition(url, source) {
  const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
  const json = res.ok ? await res.json().catch(() => null) : null;
  const p = Array.isArray(json?.result) ? json.result[0] : (json?.data || null);
  const lat = Number(p?.lat), lng = Number(p?.lng);
  if (!p || !Number.isFinite(lat) || !Number.isFinite(lng) || isZeroCoords(lat, lng)) return null;
  return { ...p, lat, lng, _source: source, _stale: Boolean(json?.stale) || String(p.status) !== '1' };
}
async function refreshTrailerFromEsp() {
  if (IS_DEMO_MODE || !mapInstance || trailerEspBusy) return;
  trailerEspBusy = true;
  trailerEspFetchAt = Date.now();
  try {
    let p = null;
    try {
      p = await trailerPosition('/api/tracksolid/device-location?imei=' + encodeURIComponent(TRAILER_TRACKER_IMEI), 'tracksolid');
    } catch { p = null; }
    if (!p) p = await trailerPosition('/api/fuel/gps/device-location?imei=' + encodeURIComponent(TRAILER_DEVICE_IMEI), 'esp');
    if (!p) return;
    const live = !p._stale;
    upsertOtherAccountVehicleMarker(
      {
        ...p,
        imei: TRAILER_DEVICE_IMEI,
        deviceName: TRAILER_DISPLAY_NAME,
        plateNumber: '3272',
        mcType: p._source === 'tracksolid' ? (p.mcType || 'TrackSolid') : 'ESP32-FUEL',
        vehicleType: 'trailerTruck',
        account: FOX_FLEET_TRAILER_TARGET,
        accountName: 'Trailer',
        speed: Number(p.speed) || 0,
        direction: Number(p.direction) || 0,
        online: live,
        hasAlert: false,
        _isStale: !live,
      },
      { fromLivePoll: live, syncInventory: false }
    );
    applyAccountFilter();
    vehicleListVersion.value++;
  } catch {
    /* keep the last real position */
  } finally {
    trailerEspBusy = false;
  }
}

function ensureBuiltInTrailerMarker() {
  if (IS_DEMO_MODE || !mapInstance) return null;
  if (Date.now() - trailerEspFetchAt > 20000) refreshTrailerFromEsp();
  return getTrailerActiveMarker();
}

function getCustomMembersForSubgroup(target) {
  return customMembers.value.filter(m => m.subgroupTarget === target);
}

const MEMBER_VEHICLE_TYPE_OPTIONS = Object.freeze([
  { value: 'automobile', labelEn: 'Automobile',           labelAr: 'سيارة ملاكي' },
  { value: 'taxi',       labelEn: 'Cairo Taxi',           labelAr: 'تاكسي القاهرة' },
  { value: 'policeCar',  labelEn: 'Police Car',           labelAr: 'سيارة شرطة' },
  { value: 'bus',        labelEn: 'City Bus',             labelAr: 'أتوبيس نقل عام' },
  { value: 'schoolBus',  labelEn: 'School Bus / Minibus', labelAr: 'أتوبيس مدرسة / ميني باص' },
  { value: 'tricycle',   labelEn: 'Tuk Tuk',              labelAr: 'توك توك' },
  { value: 'pickup',       labelEn: 'Pickup',               labelAr: 'بيك أب' },
  { value: 'truck',        labelEn: 'Jumbo Truck',          labelAr: 'جامبو / شاحنة' },
  { value: 'trailerTruck', labelEn: 'Trailer Truck',        labelAr: 'تريلا / شاحنة مقطورة' },
]);

function getMemberVehicleTypeLabel(typeKey) {
  const found = MEMBER_VEHICLE_TYPE_OPTIONS.find(o => o.value === typeKey) || MEMBER_VEHICLE_TYPE_OPTIONS[0];
  return isRtl.value ? found.labelAr : found.labelEn;
}

function getMemberVehiclePreviewSvg(typeKey, statusKey = 'moving') {
  return buildEgyptian3dSidebarSvg(typeKey || 'automobile');
}

function getResolvedVehicleCategory(vehicle) {
  const imei = String(vehicle?.imei || '').trim();
  if (imei && savedFleetTypes[imei]) {
    return normalizeEgyptianVehicleCategory(savedFleetTypes[imei]);
  }
  if (imei === JUMBO_ACTIVE_IMEI || imei === '863379051098618') {
    return 'truck';
  }
  if (imei === TRAILER_DEVICE_IMEI || imei === TRAILER_TRACKER_IMEI || imei === '863379051116451') {
    return 'trailerTruck';
  }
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

function getSidebarUnifiedVehicleSvg(vehicle) {
  return buildEgyptian3dSidebarSvg(getResolvedVehicleCategory(vehicle));
}

function buildCustomMemberVehicleRow(member) {
  const displayName = member.driverName || member.imei;
  return {
    key: `custom:${member.subgroupTarget}:${member.imei}`,
    imei: member.imei,
    marker: null,
    name: displayName,
    originalName: displayName,
    plateNumber: member.plateNumber || '',
    vehicleType: member.vehicleType || 'automobile',
    accountTarget: member.subgroupTarget,
    accountName: currentSelectedSubgroupName.value || member.subgroupTarget,
    isCustomLocal: true,
  };
}

const sidebarVehicles = computed(() => {
  vehicleListVersion.value;

  if (selectedAccount.value === FOX_FLEET_JUMBO_TARGET) {
    const jumboMarker = getJumboActiveMarker();
    const list = [];
    if (jumboMarker && String(jumboMarker.options.vehicleImei || '').trim() !== JUMBO_INACTIVE_IMEI) {
      list.push({
        key: `${FOX_FLEET_JUMBO_TARGET}:${JUMBO_ACTIVE_IMEI}`,
        imei: JUMBO_ACTIVE_IMEI,
        marker: jumboMarker,
        name: JUMBO_DISPLAY_NAME,
        originalName: JUMBO_DISPLAY_NAME,
        vehicleType: 'truck',
        accountTarget: FOX_FLEET_JUMBO_TARGET,
        accountName: 'Jumbo',
      });
    }
    const extra = getCustomMembersForSubgroup(FOX_FLEET_JUMBO_TARGET).map(buildCustomMemberVehicleRow);
    return [...list, ...extra];
  }

  if (selectedAccount.value === FOX_FLEET_TRAILER_TARGET) {
    const trailerMarker = getTrailerActiveMarker() || ensureBuiltInTrailerMarker();
    const list = [
      {
        key: `${FOX_FLEET_TRAILER_TARGET}:${TRAILER_DEVICE_IMEI}`,
        imei: TRAILER_DEVICE_IMEI,
        marker: trailerMarker,
        name: savedFleetNames[TRAILER_DEVICE_IMEI] || TRAILER_DISPLAY_NAME,
        originalName: TRAILER_DISPLAY_NAME,
        vehicleType: 'trailerTruck',
        accountTarget: FOX_FLEET_TRAILER_TARGET,
        accountName: 'Trailer',
      },
    ];
    const extra = getCustomMembersForSubgroup(FOX_FLEET_TRAILER_TARGET).map(buildCustomMemberVehicleRow);
    return [...list, ...extra];
  }

  const isCustomSub = customSubgroups.value.some(s => s.target === selectedAccount.value);
  if (isCustomSub) {
    return getCustomMembersForSubgroup(selectedAccount.value).map(buildCustomMemberVehicleRow);
  }

  const markers = [...realVehicleMarkers, ...otherAccountMarkers];

  const baseList = markers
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
        accountName: accountInfo ? accountInfo.name : 'Bus100'
      };
    });

  const extra = selectedAccount.value !== 'all'
    ? getCustomMembersForSubgroup(selectedAccount.value).map(buildCustomMemberVehicleRow)
    : [];

  return [...baseList, ...extra];
});

const filteredVehicles = computed(() => {
  const query = vehicleSearch.value.trim().toLowerCase();
  return sidebarVehicles.value.filter(vehicle =>
    !query ||
    vehicle.name.toLowerCase().includes(query) ||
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
  const wasCollapsed = isDevicePanelCollapsed.value || isAccountPanelCollapsed.value;

  // 1. Ensure Monitor -> Objects -> Account List + Device List are open
  activeLeftRail.value = 'Objects';
  isDevicePanelCollapsed.value = false;
  // 1. Open left panel on Objects -> Vehicles level for this vehicle's subgroup
  activeTopNav.value = 'Monitor';
  if (activeLeftRail.value === 'Tracks' && playbackActive.value) {
    exitTrackPlayback(false);
  }
  activeLeftRail.value = 'Objects';
  isDevicePanelCollapsed.value = false;
  isAccountPanelCollapsed.value = false;
  accountParentExpanded.value = true;
  drillLevel.value = 'vehicles';

  // 2. Ensure target subgroup is visible & selected (without refetching APIs)
  if (accountSearch.value.trim()) {
    const q = accountSearch.value.trim().toLowerCase();
    const disp = getAccountDisplayName(targetAcc, vehicle.accountName || targetAcc).toLowerCase();
    if (!disp.includes(q) && !targetAcc.toLowerCase().includes(q)) {
      accountSearch.value = '';
    }
  }
  if (selectedAccount.value !== targetAcc) {
    selectedAccount.value = targetAcc;
    selectedAccountName.value = vehicle.accountName || targetAcc;
    applyAccountFilter();
  }

  // 3. Ensure vehicle is visible in Device List (clear blocking search/tab/filters/collapsed groups)
  if (vehicleSearch.value.trim()) {
    const vq = vehicleSearch.value.trim().toLowerCase();
    const matchesSearch =
      String(vehicle.name || '').toLowerCase().includes(vq) ||
      String(vehicle.imei || '').toLowerCase().includes(vq) ||
      String(vehicle.originalName || '').toLowerCase().includes(vq);
    if (!matchesSearch) vehicleSearch.value = '';
  }
  const gid = deviceGroupAssignments.value[vehicle.imei] || 'default';
  const idsToExpand = new Set([gid, 'default', `sub::${targetAcc}`]);
  if (collapsedGroupIds.value.some(id => idsToExpand.has(id))) {
    collapsedGroupIds.value = collapsedGroupIds.value.filter(id => !idsToExpand.has(id));
  }
  if (statusTab.value !== 'all' && !displayedVehicles.value.some(v => v.key === vehicle.key)) {
    statusTab.value = 'all';
  }
  if (!displayedVehicles.value.some(v => v.key === vehicle.key)) {
    advFilterState.value = 'all';
    advFilterIcon.value = 'all';
    advFilterVisibility.value = 'all';
  }

  // 4. After DOM updates, scroll exact selected vehicle into view
  nextTick(() => {
    if (wasCollapsed && mapInstance) {
      requestAnimationFrame(() => mapInstance?.invalidateSize({ animate: false }));
    }
    requestAnimationFrame(() => {
      const vehEl = document.querySelector(`[data-vehicle-key="${CSS.escape(String(vehicle.key))}"]`);
      if (vehEl) {
        vehEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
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
  const targetZoom = Math.max(mapInstance.getZoom(), 16);
  applyAccountFilter();
  focusClusteredMarker(marker, targetZoom);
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
const showRealVehicles = ref(false);
let realVehicleMarkers = [];
let vehicleRefreshTimer = null;
let vehicleRefreshInProgress = false;
let selectedVehicleRefreshTimer = null;
let selectedVehicleMarker = null;

const showOtherAccountVehicles = ref(false);

const selectedAccount = ref('all');
const selectedAccountName = ref('كل الحسابات');
const accountTreeExpanded = ref(false);
const accountParentExpanded = ref(true);

const accountOptions = IS_DEMO_MODE
  ? [...DEMO_SUBGROUPS]
  : [
      { target: FOX_FLEET_JUMBO_TARGET, name: 'Jumbo' },
      { target: FOX_FLEET_TRAILER_TARGET, name: 'Trailer' },
    ];

function getAccountVehicleCount(target) {
  vehicleListVersion.value;

  if (target === FOX_FLEET_JUMBO_TARGET) {
    return (getJumboActiveMarker() ? 1 : 0) + getCustomMembersForSubgroup(target).length;
  }

  if (target === FOX_FLEET_TRAILER_TARGET) {
    return 1 + getCustomMembersForSubgroup(target).length;
  }

  if (customSubgroups.value.some(s => s.target === target)) {
    return getCustomMembersForSubgroup(target).length;
  }

  if (target === 'HK-Bus100') {
    return realVehicleMarkers.length + getCustomMembersForSubgroup(target).length;
  }

  return otherAccountMarkers.filter(
    marker => marker.options.vehicleAccount === target
  ).length + getCustomMembersForSubgroup(target).length;
}
function toggleFoxAccount() {
  accountParentExpanded.value = !accountParentExpanded.value;
  selectAccount('all');
}

const TRUCK_STATUS_PALETTE = Object.freeze({
  moving:  { fill: '#16a34a', border: '#14532d' },
  idle:    { fill: '#f59e0b', border: '#b45309' },
  stopped: { fill: '#64748b', border: '#334155' },
  offline: { fill: '#94a3b8', border: '#475569' },
  alert:   { fill: '#dc2626', border: '#991b1b' },
});

function resolveTruckMarkerStatus(vehicle = {}) {
  const imei = String(vehicle.imei || '').trim();
  const fuelKey = resolveFuelSensorImei(imei);
  const rawStatus = String(
    vehicle.status ?? vehicle.state ?? vehicle.movementStatus ?? ''
  ).toLowerCase().trim();

  const hasActiveAlert =
    vehicle.hasAlert === true ||
    rawStatus.includes('alert') ||
    (imei && activeDropAlerts.value.some(a => a.imei === imei || a.imei === fuelKey));
  if (hasActiveAlert) return 'alert';

  const lat = Number(vehicle.lat);
  const lng = Number(vehicle.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat === 0 && lng === 0) {
    return 'offline';
  }
  if (rawStatus === '0' || rawStatus.includes('offline') || rawStatus.includes('inactive')) {
    return 'offline';
  }

  const hasSpeed =
    vehicle.speed !== undefined &&
    vehicle.speed !== null &&
    vehicle.speed !== '' &&
    Number.isFinite(Number(vehicle.speed));
  const spd = hasSpeed ? Number(vehicle.speed) : null;
  const accRaw = String(vehicle.accStatus ?? vehicle.ignition ?? '').toLowerCase().trim();
  const accOn = accRaw === '1' || accRaw === 'on' || accRaw === 'true';
  const accOff = accRaw === '0' || accRaw === 'off' || accRaw === 'false';

  if ((spd !== null && spd > 0) || rawStatus.includes('mov') || rawStatus.includes('drive')) {
    return 'moving';
  }
  if (accOn || rawStatus.includes('idle')) {
    return 'idle';
  }
  if (
    accOff ||
    spd === 0 ||
    rawStatus.includes('stop') ||
    rawStatus.includes('park') ||
    rawStatus === '1' ||
    rawStatus === 'online'
  ) {
    return 'stopped';
  }
  return 'offline';
}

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

function createTruckIcon(vehicle = {}) {
  const imei = String(vehicle.imei || '').trim();
  const statusKey = resolveTruckMarkerStatus(vehicle);
  const cabColors = TRUCK_STATUS_PALETTE[statusKey] || TRUCK_STATUS_PALETTE.offline;

  // TrackSolid heading/direction is compass azimuth clockwise from North (0=N, 90=E, 180=S, 270=W).
  // Every top-down SVG vehicle is drawn facing North (windshield at top), so heading applies with 0° offset.
  const rawHeadingVal = vehicle.heading ?? vehicle.course ?? vehicle.bearing ?? vehicle.direction;
  const parsedHeading = Number(rawHeadingVal);
  const heading =
    rawHeadingVal !== undefined && rawHeadingVal !== null && rawHeadingVal !== '' && Number.isFinite(parsedHeading)
      ? ((parsedHeading % 360) + 360) % 360
      : 0;

  const rawLabel = String((imei && savedFleetNames[imei]) || vehicle.name || vehicle.deviceName || imei || '');
  const safeLabel = rawLabel
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  // Preserve Uncle Nabil's approved white rigid Jumbo box truck (IMEI 863379051098618) 100% unchanged!
  const isUncleNabilJumbo = !savedFleetTypes[imei] && (imei === '865116081389155' || imei === '863379051098618' || !imei);

  if (!isUncleNabilJumbo) {
    const customRec = customMembers.value.find(m => String(m.imei || '').trim() === imei);
    const rawCat =
      savedFleetTypes[imei] ||
      customRec?.vehicleType ||
      vehicle.vehicleType ||
      (Object.prototype.hasOwnProperty.call(tracksolidDeviceIcons, imei) ? tracksolidDeviceIcons[imei] : null) ||
      vehicle.iconCategory ||
      vehicle.vehicleIcon ||
      vehicle.icon ||
      'automobile';
    const built = buildEgyptianVehicleSvg({ category: rawCat, statusKey, heading });
    const html = `
      <div class="ts-truck-zoom-wrap" style="width:${built.width}px;height:${built.height}px;" data-truck-category="${built.category}" data-truck-status="${statusKey}" data-truck-heading="${Math.round(heading)}">
        ${built.svg}
      </div>
      <span class="ts-marker-label">${safeLabel}</span>
    `.trim();
    return L.divIcon({
      className: 'fleet-truck-marker',
      html,
      iconSize: [built.width, built.height],
      iconAnchor: [Math.round(built.width / 2), Math.round(built.height / 2)],
      popupAnchor: [0, -Math.round(built.height / 2) - 2],
    });
  }

  const iconWidth = 18;
  const iconHeight = 40;

  const svg = `
    <div class="ts-truck-zoom-wrap" data-truck-category="jumbo" data-truck-status="${statusKey}" data-truck-heading="${Math.round(heading)}">
      <svg xmlns="http://www.w3.org/2000/svg" width="${iconWidth}" height="${iconHeight}" viewBox="0 0 18 40" aria-hidden="true" class="ts-rigid-truck-svg">
        <g transform="rotate(${heading} 9 20)">
          <!-- Four dark wheels along left and right sides -->
          <rect x="0.9" y="5.8" width="1.7" height="5.0" rx="0.7" fill="#1e293b" />
          <rect x="15.4" y="5.8" width="1.7" height="5.0" rx="0.7" fill="#1e293b" />
          <rect x="0.2" y="28.6" width="1.7" height="6.0" rx="0.7" fill="#1e293b" />
          <rect x="16.1" y="28.6" width="1.7" height="6.0" rx="0.7" fill="#1e293b" />
          <!-- Side mirrors beside front cab -->
          <rect x="0.3" y="4.3" width="2.3" height="1.2" rx="0.5" fill="#334155" />
          <rect x="15.4" y="4.3" width="2.3" height="1.2" rx="0.5" fill="#334155" />
          <!-- Short front cab (slightly narrower than cargo box), colored by live vehicle status -->
          <rect x="2.6" y="1.4" width="12.8" height="10.2" rx="2.5" fill="${cabColors.fill}" stroke="${cabColors.border}" stroke-width="1.15" />
          <!-- Dark windshield clearly marking the front of the vehicle -->
          <rect x="4.0" y="2.6" width="10.0" height="3.2" rx="1.0" fill="#0f172a" />
          <rect x="4.9" y="3.1" width="8.2" height="0.85" rx="0.4" fill="#64748b" opacity="0.55" />
          <!-- Subtle cab-to-box connector seam -->
          <rect x="3.4" y="11.2" width="11.2" height="0.9" fill="#334155" opacity="0.55" />
          <!-- Long, wide white rigid cargo box with thin gray outline & center roof line -->
          <rect x="1.6" y="11.9" width="14.8" height="26.7" rx="1.6" fill="#ffffff" stroke="#94a3b8" stroke-width="1.05" />
          <line x1="9" y1="13.4" x2="9" y2="37.2" stroke="#e2e8f0" stroke-width="1.0" />
          <line x1="2.4" y1="20.6" x2="15.6" y2="20.6" stroke="#f1f5f9" stroke-width="0.7" />
          <line x1="2.4" y1="29.4" x2="15.6" y2="29.4" stroke="#f1f5f9" stroke-width="0.7" />
        </g>
      </svg>
    </div>
    <span class="ts-marker-label">${safeLabel}</span>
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
    if (mapInstance.getZoom() < targetZoom) {
      mapInstance.setView(marker.getLatLng(), targetZoom, { animate: true });
    }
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

  const isFoxAllMode =
    !IS_DEMO_MODE &&
    selectedAccount.value === 'all' &&
    activeMainAccountId.value === FOX_FLEET_ACCOUNT_ID;
  const isJumboMode =
    !IS_DEMO_MODE &&
    (selectedAccount.value === FOX_FLEET_JUMBO_TARGET || isFoxAllMode);
  const isTrailerMode =
    !IS_DEMO_MODE &&
    (selectedAccount.value === FOX_FLEET_TRAILER_TARGET || isFoxAllMode);

  const toAdd = [];
  const toRemove = [];

  realVehicleMarkers.forEach(marker => {
    const accountVisible = !isJumboMode && !isTrailerMode && (
      selectedAccount.value === 'all' ||
      selectedAccount.value === 'HK-Bus100'
    );
    const vehicleId = `${marker.options.vehicleAccount || 'HK-Bus100'}:${marker.options.vehicleImei || ''}`;
    const visible = accountVisible && !fleetHiddenVehicles.value.includes(vehicleId) && hasValidGpsFix(marker);
    const onMap = clusterGroup.hasLayer(marker);

    if (visible && !onMap) toAdd.push(marker);
    if (!visible && onMap) toRemove.push(marker);
  });

  otherAccountMarkers.forEach(marker => {
    const imei = String(marker.options.vehicleImei || '').trim();
    const accountVisible = (isJumboMode || isTrailerMode)
      ? ((isJumboMode && imei === JUMBO_ACTIVE_IMEI) || (isTrailerMode && imei === TRAILER_DEVICE_IMEI))
      : (selectedAccount.value === 'all' || marker.options.vehicleAccount === selectedAccount.value);
    const vehicleId = `${marker.options.vehicleAccount || 'HK-Bus100'}:${imei || marker.options.vehicleKey || ''}`;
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
  const customSub = customSubgroups.value.find(item => item.target === target);

  selectedAccount.value = target;
  selectedAccountName.value =
    target === 'all'
      ? 'كل الحسابات'
      : target === FOX_FLEET_JUMBO_TARGET
        ? 'Jumbo'
        : target === FOX_FLEET_TRAILER_TARGET
          ? 'Trailer'
          : (account?.name || customSub?.name || target);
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

function formatFuelLitersValue(val, unit) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return '--';
  const num = Number(val);
  const formatted = Math.abs(num - Math.round(num)) < 0.05 ? String(Math.round(num)) : num.toFixed(1);
  return `${formatted} ${unit}`;
}

function renderSinglePopupTankCard(tankInfo, titleText = '') {
  const rtl = isRtl.value;
  const unit = rtl ? 'لتر' : 'L';
  const hasData = !!(tankInfo && tankInfo.hasReading);
  const fillPct = hasData && tankInfo.percent !== null ? Math.max(0, Math.min(100, tankInfo.percent)) : 0;
  const displayPct = hasData && tankInfo.percent !== null ? `${Math.round(fillPct)}%` : '--%';
  const currentVolLabel = tankInfo?.isStale
    ? (rtl ? 'آخر قراءة معروفة' : 'Last Known')
    : (rtl ? 'الكمية الحالية' : 'Current Volume');
  const totalCapLabel = rtl ? 'السعة الكلية' : 'Total Capacity';
  const currentVolVal = hasData ? formatFuelLitersValue(tankInfo.liters, unit) : (tankInfo?.isLoading ? (rtl ? 'جارٍ التحميل...' : 'Loading...') : (rtl ? 'غير متاح' : 'Unavailable'));
  const totalCapVal = tankInfo && tankInfo.capacityLiters !== null ? formatFuelLitersValue(tankInfo.capacityLiters, unit) : '--';
  const paletteMap = {
    good: { fill: '#22c55e', top: '#86efac', border: '#16a34a', text: '#15803d', bg: '#f0fdf4' },
    stale: { fill: '#d97706', top: '#fcd34d', border: '#b45309', text: '#92400e', bg: '#fffbeb' },
    decreasing: { fill: '#f59e0b', top: '#fde68a', border: '#d97706', text: '#b45309', bg: '#fffbeb' },
    critical: { fill: '#ef4444', top: '#fca5a5', border: '#dc2626', text: '#b91c1c', bg: '#fef2f2' },
    unavailable: { fill: '#cbd5e1', top: '#e2e8f0', border: '#94a3b8', text: '#64748b', bg: '#f8fafc' },
  };
  const pal = paletteMap[tankInfo?.colorClass] || paletteMap.unavailable;
  const innerHeight = 42;
  const liquidH = Number(((fillPct / 100) * innerHeight).toFixed(2));
  const liquidY = Number((52 - liquidH).toFixed(2));
  const liquidSvg = fillPct > 0
    ? `<rect x="7" y="${liquidY}" width="32" height="${liquidH}" rx="3" fill="${pal.fill}" />
       <rect x="7" y="${liquidY}" width="32" height="${Math.min(3, liquidH)}" rx="1.5" fill="${pal.top}" opacity="0.85" />`
    : '';
  const titleHtml = titleText
    ? `<div style="font-size:11px;font-weight:700;color:#0f172a;margin-bottom:4px;">${titleText}</div>`
    : '';
  const staleNoteHtml = tankInfo?.staleNote
    ? `<div class="ts-popup-fuel-stale-note" style="font-size:10px;font-weight:600;color:#92400e;margin-top:3px;line-height:1.25;">${tankInfo.staleNote}</div>`
    : '';

  return `
    <div class="ts-popup-fuel-card" style="background:${pal.bg};border-color:${pal.border}33;">
      <div class="ts-popup-tank-graphic" aria-label="${displayPct}">
        <svg viewBox="0 0 46 58" width="44" height="54" xmlns="http://www.w3.org/2000/svg">
          <rect x="16" y="2" width="14" height="5" rx="2" fill="${pal.border}" />
          <rect x="5" y="7" width="36" height="48" rx="6" fill="#ffffff" stroke="${pal.border}" stroke-width="2" />
          ${liquidSvg}
          <line x1="33" y1="20" x2="39" y2="20" stroke="#94a3b8" stroke-width="1" opacity="0.7" />
          <line x1="31" y1="31" x2="39" y2="31" stroke="#94a3b8" stroke-width="1" opacity="0.7" />
          <line x1="33" y1="42" x2="39" y2="42" stroke="#94a3b8" stroke-width="1" opacity="0.7" />
        </svg>
      </div>
      <div class="ts-popup-fuel-metrics">
        ${titleHtml}
        <div class="ts-popup-fuel-top">
          <span class="ts-popup-fuel-pct" style="color:${pal.text};" dir="ltr">${displayPct}</span>
          <span class="ts-popup-pill fuel-${tankInfo?.colorClass || 'unavailable'}">${tankInfo?.statusLabel || t('fuel.statusUnavailable')}</span>
        </div>
        <div class="ts-popup-fuel-line">
          <span>${currentVolLabel}:</span>
          <strong dir="ltr">${currentVolVal}</strong>
        </div>
        <div class="ts-popup-fuel-line">
          <span>${totalCapLabel}:</span>
          <strong dir="ltr">${totalCapVal}</strong>
        </div>
        ${staleNoteHtml}
      </div>
    </div>
  `;
}

function buildPopupFuelTankHtml(fuelInfo) {
  const rtl = isRtl.value;
  if (fuelInfo && fuelInfo.isDualTank && fuelInfo.majorTank && fuelInfo.minorTank) {
    // tank 1 = the big 630 L tank (major), tank 2 = the small 320 L tank (minor)
    const t1Title = rtl ? 'تانك ١ (630 لتر)' : 'Tank 1 (630 L)';
    const t2Title = rtl ? 'تانك ٢ (320 لتر)' : 'Tank 2 (320 L)';
    return `
      <div class="ts-popup-dual-tanks" data-testid="popup-dual-tanks-side-by-side" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:410px;">
        ${renderSinglePopupTankCard(fuelInfo.majorTank, t1Title)}
        ${renderSinglePopupTankCard(fuelInfo.minorTank, t2Title)}
      </div>
    `;
  }
  return renderSinglePopupTankCard(fuelInfo);
}

function getVehiclePlateNumber(vehicleOrRaw, imeiOverride = '') {
  vehicleListVersion.value;
  serverFuel.value;
  const raw = vehicleOrRaw?.marker?.options?.vehicleData || vehicleOrRaw || {};
  const imei = String(imeiOverride || vehicleOrRaw?.imei || raw.imei || '').trim();
  const inv = imei ? allDevicesInventoryMap.value?.[imei] : null;

  if (imei && savedFleetPlates[imei]) {
    return savedFleetPlates[imei];
  }

  // 1. Direct plate/registration fields from TrackSolid or device inventory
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

  // 2. Extract leading plate/registration digits from raw TrackSolid deviceName (e.g. "1375 نبيل عبد العال(جامبو)")
  const nameCandidates = [raw.rawDeviceName, inv?.deviceName, raw.deviceName];
  for (const name of nameCandidates) {
    const m = /^\s*([0-9\u0660-\u0669]{2,8})(?=\s|$|[-–—_(])/.exec(String(name || ''));
    if (m && m[1]) {
      return m[1].replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660));
    }
  }

  // 3. Fallback to linked Fuel Monitor vehicleNo registration number (e.g. "١٣٧٥ جامبو")
  const fuelKey = resolveFuelSensorImei(imei);
  const fuelRec = (imei && serverFuel.value[imei]) || (fuelKey && serverFuel.value[fuelKey]) || null;
  if (fuelRec?.vehicleNo) {
    const m = /([0-9\u0660-\u0669]{2,8})/.exec(String(fuelRec.vehicleNo));
    if (m && m[1]) {
      return m[1].replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660));
    }
  }

  return '';
}

function buildOtherAccountPopup(vehicle, addressOverride = null) {
  const account = String(vehicle.accountName || vehicle.account || '');
  const driverName = String(savedFleetNames[vehicle.imei] || vehicle.deviceName || vehicle.imei || t('popup.unavailable'));
  const plateNumber = getVehiclePlateNumber(vehicle, vehicle.imei);
  const plateHtml = plateNumber ? `<span class="ts-vehicle-plate-badge" dir="ltr">${plateNumber}</span>` : '';
  const imeiStr = String(vehicle.imei || '').trim();
  const customRec = imeiStr ? customMembers.value.find(m => String(m.imei || '').trim() === imeiStr) : null;
  const popupVehType = (imeiStr && savedFleetTypes[imeiStr])
    ? savedFleetTypes[imeiStr]
    : (imeiStr === JUMBO_ACTIVE_IMEI || imeiStr === '863379051098618')
      ? 'truck'
      : (imeiStr === TRAILER_DEVICE_IMEI || imeiStr === TRAILER_TRACKER_IMEI)
        ? 'trailerTruck'
        : getResolvedVehicleCategory(vehicle);
  const popupStatusKey = resolveTruckMarkerStatus(vehicle);
  const popupIconSvg = buildEgyptianVehicleSvg({ category: popupVehType, statusKey: popupStatusKey, heading: 0 }).svg;
  const speedText = formatPopupSpeed(vehicle.speed);
  const gpsTime = addTwoHoursToGpsTime(String(vehicle.gpsTime || t('popup.unavailable')));
  const address = resolvePopupAddress(addressOverride || vehicle.locDesc || vehicle.address || t('popup.loadingAddress'));
  const dirAttr = isRtl.value ? 'rtl' : 'ltr';
  const statusInfo = getPopupVehicleStatusInfo(vehicle);
  const fuelInfo = getVehicleFuelInfo(vehicle, vehicle.imei);
  const fuelTankHtml = buildPopupFuelTankHtml(fuelInfo);
  const stalePillHtml = vehicle._isStale
    ? `<span class="ts-popup-stale-pill">${isRtl.value ? 'آخر موقع معروف • غير مباشر' : 'Last Known • Not Live'}</span>`
    : '';

  return `
    <div class="ts-leaflet-popup" dir="${dirAttr}">
      <div class="ts-popup-head">
        <span class="ts-popup-title-wrap"><span class="ts-popup-veh-icon">${popupIconSvg}</span><strong>${driverName}</strong>${plateHtml}</span>
        <span class="ts-popup-acc-tag">${account}</span>
      </div>
      ${fuelTankHtml}
      <div class="ts-popup-rows">
        <div><span>${t('popup.account')}</span> <strong>${account}</strong></div>
        <div><span>${t('popup.driverVehicle')}</span> <strong class="ts-popup-driver-val">${driverName}${plateHtml}</strong></div>
        <div><span>${t('popup.vehicleStatus')}</span> <strong class="ts-popup-pill ${statusInfo.cls}">${statusInfo.label}</strong>${stalePillHtml}</div>
        <div><span>${t('popup.currentSpeed')}</span> <strong dir="ltr">${speedText}</strong></div>
        <div><span>${t('popup.address')}</span> <strong dir="auto">${address}</strong></div>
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
    !hasVehicleMarkerOnMap(marker)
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
      gpsApiUrl(`/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`)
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
      !hasVehicleMarkerOnMap(marker) ||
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
      hasVehicleMarkerOnMap(marker) &&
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

    const response = await fetch(
      gpsApiUrl(
        '/api/fuel/gps/other-account-device-location?account=' +
        encodeURIComponent(account) +
        '&imei=' + encodeURIComponent(imei)
      )
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || ('Request failed: ' + response.status));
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
      otherAccountSelectedVehicleMarker !== marker ||
      !showOtherAccountVehicles.value ||
      !mapInstance ||
      !hasVehicleMarkerOnMap(marker)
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

let lastSingleVehicleFetchAt = 0;

function startOtherAccountVehicleRefresh(marker) {
  stopOtherAccountVehicleRefresh();
  otherAccountSelectedVehicleMarker = marker;
  // Rely on the single visibility-aware live polling loop to prevent duplicate concurrent requests;
  // only trigger an immediate refresh if at least 25s have elapsed since the last TrackSolid fetch.
  if (!document.hidden && Date.now() - lastSingleVehicleFetchAt >= 25 * 1000) {
    loadOtherAccountVehicles();
  }
}

function clearOtherAccountMarkers() {
  stopOtherAccountVehicleRefresh();

  otherAccountMarkers.forEach(marker => {
    removeVehicleMarkerFromMap(marker);
  });

  otherAccountMarkers = [];
}

const liveSyncState = ref({
  freshness: 'loading',
  source: null,
  reason: null,
  retryAfterSeconds: null,
  lastGpsTime: null,
  cachedAt: null,
});

const liveSyncBanner = computed(() =>
  formatLiveSyncBanner(liveSyncState.value, isRtl.value, addTwoHoursToGpsTime)
);

function upsertOtherAccountVehicleMarker(vehicle, { fromLivePoll = false, syncInventory = true } = {}) {
  if (!vehicle || !mapInstance) return null;
  const lat = Number(vehicle.lat);
  const lng = Number(vehicle.lng);
  const imei = IS_DEMO_MODE ? String(vehicle.imei || '').trim() : (String(vehicle.imei || '').trim() || JUMBO_ACTIVE_IMEI);
  if (!imei || !Number.isFinite(lat) || !Number.isFinite(lng) || isZeroCoords(lat, lng)) return null;

  const account = IS_DEMO_MODE ? (vehicle.account || DEMO_SUBGROUPS[0].target) : (vehicle.account || FOX_FLEET_JUMBO_TARGET);
  const key = account + ':' + imei;

  if (fromLivePoll && !vehicle._isStale) {
    recordSessionTrackPoint(key, lat, lng, vehicle.gpsTime);
    if (!IS_DEMO_MODE || imei === DEMO_SUBGROUPS[0].target) {
      appendLivePointToDailyRoute(vehicle);
    }
    evaluateVehicleFuelTelemetry(vehicle, imei, vehicle.accountName || 'Jumbo');
  }

  let marker = otherAccountMarkers.find(item => item.options.vehicleImei === imei);

  if (marker) {
    updateClusteredMarkerPosition(marker, lat, lng);
    marker.options.vehicleKey = key;
    marker.options.vehicleAccount = account;
    marker.options.vehicleData = vehicle;
    marker.setIcon(createTruckIcon(vehicle));
    marker.setPopupContent(
      buildOtherAccountPopup(vehicle, marker.options.vehicleAddress || null)
    );
  } else {
    marker = L.marker([lat, lng], {
      icon: createTruckIcon(vehicle),
      vehicleKey: key,
      vehicleImei: imei,
      vehicleAccount: account,
      vehicleData: vehicle,
    }).bindPopup(buildOtherAccountPopup(vehicle), { maxWidth: 480 });

    addVehicleMarkerToMap(marker);

    marker.on('click', () => {
      focusVehicleByMarker(marker);
    });

    marker.on('mouseover', () => {
      startOtherAccountVehicleRefresh(marker);
    });

    marker.on('mouseout', () => {
      stopOtherAccountVehicleRefresh(marker);
    });

    marker.on('popupopen', () => {
      loadOtherAccountVehicleAddress(marker);
    });

    otherAccountMarkers.push(marker);
  }

  if (syncInventory) {
    allDevicesInventoryMap.value = {
      [imei]: {
        imei,
        deviceName: IS_DEMO_MODE ? (vehicle.deviceName || imei) : JUMBO_DISPLAY_NAME,
        mcType: vehicle.mcType || 'GT06N',
        account,
        accountName: vehicle.accountName || 'Jumbo',
        deviceGroup: vehicle.accountName || 'Jumbo',
        status: 'NORMAL',
      },
    };
    inventoryFetchedOnce = true;
  }
  return marker;
}

function hydrateLastKnownJumboVehicle() {
  if (IS_DEMO_MODE) return;
  if (!mapInstance || !showOtherAccountVehicles.value) return;
  if (getJumboActiveMarker()) return;
  const snapshot = loadLastValidVehicleSnapshot(JUMBO_ACTIVE_IMEI);
  if (!snapshot || !snapshot.vehicle) return;

  upsertOtherAccountVehicleMarker(snapshot.vehicle, { fromLivePoll: false });
  liveSyncState.value = {
    freshness: 'stale',
    source: 'local-storage',
    reason: 'local_cache_hydrating',
    retryAfterSeconds: null,
    lastGpsTime: snapshot.vehicle.gpsTime || null,
    cachedAt: snapshot.savedAt || null,
  };
  applyAccountFilter();
  vehicleListVersion.value++;
}

async function loadOtherAccountVehicles() {
  if (otherAccountRefreshBusy || !mapInstance || !showOtherAccountVehicles.value) return;

  otherAccountRefreshBusy = true;

  const existingMarker = getJumboActiveMarker();
  const existingVehicle = existingMarker?.options?.vehicleData || null;

  try {
    const response = await fetch(
      gpsApiUrl('/api/fuel/gps/device-location?imei=' + encodeURIComponent(JUMBO_ACTIVE_IMEI))
    );

    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      lastSingleVehicleFetchAt = Date.now();
    }

    if (IS_DEMO_MODE) {
      if (!response.ok) {
        console.error(
          'TrackSolid demo vehicles update error:',
          data?.error || ('Request failed: ' + response.status)
        );
        return;
      }

      const rawList = Array.isArray(data.result) ? data.result : [];
      const demoVehicles = rawList.map(v => ({
        ...v,
        rawDeviceName: v.deviceName || '',
        imei: String(v.imei || '').trim(),
        account: v.account || DEMO_SUBGROUPS[0].target,
        accountName: v.accountName || DEMO_SUBGROUPS[0].name,
        deviceName: v.deviceName || v.plateNumber || String(v.imei || ''),
        _isStale: false,
      }));

      const currentKeys = new Set();
      const nextInventory = {};

      demoVehicles.forEach(vehicle => {
        const marker = upsertOtherAccountVehicleMarker(vehicle, {
          fromLivePoll: true,
          syncInventory: false,
        });
        if (!marker) return;
        currentKeys.add(marker.options.vehicleKey);
        nextInventory[vehicle.imei] = {
          imei: vehicle.imei,
          deviceName: vehicle.deviceName || vehicle.imei,
          mcType: vehicle.mcType || 'GT06N',
          account: vehicle.account,
          accountName: vehicle.accountName || 'Jumbo',
          deviceGroup: vehicle.accountName || 'Jumbo',
          status: 'NORMAL',
        };
      });

      if (Object.keys(nextInventory).length > 0) {
        allDevicesInventoryMap.value = nextInventory;
        inventoryFetchedOnce = true;
      }

      if (currentKeys.size > 0) {
        otherAccountMarkers = otherAccountMarkers.filter(marker => {
          if (!currentKeys.has(marker.options.vehicleKey)) {
            if (otherAccountSelectedVehicleMarker === marker) {
              stopOtherAccountVehicleRefresh(marker);
            }
            removeVehicleMarkerFromMap(marker);
            return false;
          }
          return true;
        });
      }

      liveSyncState.value = {
        freshness: 'live',
        source: 'api-live',
        reason: null,
        retryAfterSeconds: null,
        lastGpsTime: null,
        cachedAt: null,
      };
      applyAccountFilter();
      vehicleClusterGroup?.refreshClusters();
      return;
    }

    const resolution = resolveDeviceLocationUpdate({
      responseOk: response.ok,
      responseStatus: response.status,
      payload: data,
      networkError: false,
      expectedImei: JUMBO_ACTIVE_IMEI,
      inactiveImei: JUMBO_INACTIVE_IMEI,
      existingVehicle,
      accountTarget: FOX_FLEET_JUMBO_TARGET,
      displayName: JUMBO_DISPLAY_NAME,
    });

    if (resolution.vehicle) {
      upsertOtherAccountVehicleMarker(resolution.vehicle, {
        fromLivePoll: resolution.syncState.freshness === 'live',
      });
      if (resolution.shouldPersist) {
        saveLastValidVehicleSnapshot(resolution.vehicle, JUMBO_ACTIVE_IMEI);
      }
    }

    liveSyncState.value = resolution.syncState;
    ensureBuiltInTrailerMarker();
    applyAccountFilter();

    if (!response.ok) {
      console.error(
        'TrackSolid single-vehicle live update error:',
        data?.error || ('Request failed: ' + response.status)
      );
    }
  } catch (error) {
    if (IS_DEMO_MODE) {
      console.error('TrackSolid demo vehicles update error:', error.message);
      return;
    }
    const resolution = resolveDeviceLocationUpdate({
      responseOk: false,
      responseStatus: 0,
      payload: null,
      networkError: true,
      expectedImei: JUMBO_ACTIVE_IMEI,
      inactiveImei: JUMBO_INACTIVE_IMEI,
      existingVehicle,
      accountTarget: FOX_FLEET_JUMBO_TARGET,
      displayName: JUMBO_DISPLAY_NAME,
    });
    if (resolution.vehicle) {
      upsertOtherAccountVehicleMarker(resolution.vehicle, { fromLivePoll: false });
    }
    liveSyncState.value = resolution.syncState;
    ensureBuiltInTrailerMarker();
    applyAccountFilter();
    console.error('TrackSolid single-vehicle live update error:', error.message);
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

onUnmounted(() => {
  if (refreshCountdownTimer) {
    clearInterval(refreshCountdownTimer);
    refreshCountdownTimer = null;
  }
  clearOtherAccountMarkers();
});
function buildVehiclePopup(data, address) {
  const imei = String(data.imei || '');
  const title = String((imei && savedFleetNames[imei]) || data.driverName || t('popup.unknown'));
  const speedText = formatPopupSpeed(data.speed);
  const resolvedAddress = resolvePopupAddress(address);
  const dirAttr = isRtl.value ? 'rtl' : 'ltr';
  const statusInfo = getPopupVehicleStatusInfo(data);
  const fuelInfo = getVehicleFuelInfo(data, imei);
  return `
    <div class="ts-leaflet-popup" dir="${dirAttr}">
      <div class="ts-popup-head">
        <strong>${title}</strong>
        <span class="ts-popup-acc-tag">Bus100</span>
      </div>
      <div class="ts-popup-rows">
        <div><span>${t('popup.driverVehicle')}</span> <strong>${title}</strong></div>
        <div><span>${t('popup.vehicleStatus')}</span> <strong class="ts-popup-pill ${statusInfo.cls}">${statusInfo.label}</strong></div>
        <div><span>${t('popup.tankLevel')}</span> <strong class="ts-popup-pill fuel-${fuelInfo.colorClass}">${fuelInfo.popupText}</strong></div>
        <div><span>${t('popup.currentSpeed')}</span> <strong dir="ltr">${speedText}</strong></div>
        <div><span>${t('popup.address')}</span> <strong dir="auto">${resolvedAddress}</strong></div>
        <div><span>${t('popup.lastGpsUpdate')}</span> <strong dir="ltr">${data.gpsTime}</strong></div>
      </div>
    </div>
  `;
}

function refreshOpenPopupsForLanguage() {
  realVehicleMarkers.forEach(marker => {
    if (!marker || !marker.options?.vehicleData || !marker.isPopupOpen?.()) return;
    const addr = marker.options.vehicleAddress || marker.options.vehicleData.locDesc || t('popup.clickForAddress');
    marker.setPopupContent(buildVehiclePopup(marker.options.vehicleData, addr));
  });
  otherAccountMarkers.forEach(marker => {
    if (!marker || !marker.options?.vehicleData || !marker.isPopupOpen?.()) return;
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
      gpsApiUrl(`/api/geocode/reverse?${params.toString()}`)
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
      gpsApiUrl(`/api/fuel/gps/device-location?imei=${encodeURIComponent(imei)}`)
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
      !hasVehicleMarkerOnMap(marker)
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
  // Dashboard is scoped exclusively to Fox Company Fleet -> Jumbo -> Uncle Nabil (863379051098618).
  return;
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

// --- Daily GPS Route (IMEI 863379051098618) & Export GPS Report (GPS Data ONLY) ---
const DAILY_ROUTE_IMEI = '865116081389155';   // the ProTrack tracker (was TrackSolid 863379051098618)
const DAILY_ROUTE_VEHICLE_NAME = 'نبيل عبد العال (جامبو)';
const CAIRO_TIMEZONE = 'Africa/Cairo';
const TRACKSOLID_MAX_CHUNK_MS = (7 * 24 * 60 * 60 - 60) * 1000; // Strictly within 7-day API limit per request
const TRACKSOLID_MAX_EXPORT_CHUNKS = 12; // Up to ~84 days via sequential 7-day chunks

const dailyRoutePoints = ref([]);
const dailyRouteLoading = ref(false);
const dailyRouteLoaded = ref(false);
const dailyRouteError = ref('');
const dailyRouteLastUpdatedCairo = ref('');
let dailyRouteLayerGroup = null;
let dailyRouteCasingLine = null;
let dailyRouteMainLine = null;
let dailyRouteMidnightTimer = null;
let lastDailyRouteDateKey = '';
let lastDailyRouteCatchupAt = 0;

const exportGpsModalOpen = ref(false);
const exportGpsLoading = ref(false);
const exportGpsError = ref('');
const exportGpsStatus = ref('');
const exportGpsForm = reactive({
  startDate: '',
  startTime: '00:00',
  endDate: '',
  endTime: '23:59',
});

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

// Convert a wall-clock Cairo local date/time (Africa/Cairo, DST-aware) to an exact UTC Date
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
  // Start with UTC+2 guess and refine twice against Intl Africa/Cairo to handle DST (UTC+2 / UTC+3)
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

function buildTrackSolidChunks(startUtcDate, endUtcDate) {
  const chunks = [];
  let cursor = startUtcDate.getTime();
  const endMs = endUtcDate.getTime();
  while (cursor < endMs) {
    const nextEnd = Math.min(endMs, cursor + TRACKSOLID_MAX_CHUNK_MS);
    chunks.push({
      beginTime: formatUtcForTrackSolid(new Date(cursor)),
      endTime: formatUtcForTrackSolid(new Date(nextEnd)),
    });
    if (nextEnd >= endMs) break;
    cursor = nextEnd;
  }
  return chunks;
}

async function fetchTrackSolidHistoryRange(imei, startUtcDate, endUtcDate, onProgress = null) {
  const chunks = buildTrackSolidChunks(startUtcDate, endUtcDate);
  if (chunks.length === 0) return { points: [], chunks: [] };
  if (chunks.length > TRACKSOLID_MAX_EXPORT_CHUNKS) {
    throw new Error(
      isRtl.value
        ? `الحد الأقصى للتصدير هو ${TRACKSOLID_MAX_EXPORT_CHUNKS * 7} يوماً (7 أيام لكل طلب). يرجى تقليل الفترة المحددة.`
        : `Maximum export span is ${TRACKSOLID_MAX_EXPORT_CHUNKS * 7} days (${TRACKSOLID_MAX_EXPORT_CHUNKS} chunks of 7 days). Please narrow your date range.`
    );
  }

  const allPoints = [];
  const seenKeys = new Set();

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    if (typeof onProgress === 'function') {
      onProgress(i + 1, chunks.length);
    }
    const qs = new URLSearchParams({
      imei: String(imei),
      beginTime: chunk.beginTime,
      endTime: chunk.endTime,
    });
    const res = await fetch(`/api/fuel/gps/device-track?${qs.toString()}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const retryInfo = payload.retryAfterSeconds ? ` (retry in ${payload.retryAfterSeconds}s)` : '';
      throw new Error((payload.error || `HTTP ${res.status}`) + retryInfo);
    }
    const rawList = Array.isArray(payload.result)
      ? payload.result
      : (Array.isArray(payload.data) ? payload.data : []);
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
        ignition: pt.ignition ?? '',
        accStatus: pt.accStatus ?? '',
        posType: pt.posType ?? '',
        satellite: pt.satellite ?? '',
        gpsMode: pt.gpsMode ?? '',
        confidence: pt.confidence ?? '',
      });
    }
  }

  // Strictly chronological ascending order
  allPoints.sort((a, b) => a.utcMs - b.utcMs);
  return { points: allPoints, chunks };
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
  return `${DAILY_ROUTE_VEHICLE_NAME} · ${points.length} GPS pts (${firstPt.gpsTimeCairo} → ${lastPt.gpsTimeCairo})`;
}

function renderDailyGpsRouteOnMap(points) {
  if (!mapInstance) return;
  if (dailyRouteLayerGroup) {
    try {
      dailyRouteLayerGroup.clearLayers();
      if (mapInstance.hasLayer(dailyRouteLayerGroup)) {
        mapInstance.removeLayer(dailyRouteLayerGroup);
      }
    } catch {}
  }
  dailyRouteCasingLine = null;
  dailyRouteMainLine = null;
  if (!Array.isArray(points) || points.length === 0) return;

  dailyRouteLayerGroup = L.layerGroup();
  const latLngs = points.map(p => [p.lat, p.lng]);

  if (latLngs.length >= 2) {
    // Crisp white casing underneath for legibility on both OSM and Satellite imagery
    dailyRouteCasingLine = L.polyline(latLngs, {
      color: '#ffffff',
      weight: 6.5,
      opacity: 0.72,
      lineJoin: 'round',
      lineCap: 'round',
      interactive: false,
    }).addTo(dailyRouteLayerGroup);

    dailyRouteMainLine = L.polyline(latLngs, {
      color: '#4a6fa5',
      weight: 4,
      opacity: 0.92,
      lineJoin: 'round',
      lineCap: 'round',
    });
    dailyRouteMainLine.bindTooltip(
      buildDailyRouteTooltipText(points),
      { sticky: true, direction: 'top' }
    );
    dailyRouteMainLine.addTo(dailyRouteLayerGroup);
  }

  // Subtle start marker showing the first recorded GPS point of the day
  const startPt = points[0];
  const startMarker = L.circleMarker([startPt.lat, startPt.lng], {
    radius: 5,
    fillColor: '#4a6fa5',
    color: '#ffffff',
    weight: 2,
    fillOpacity: 1,
  });
  startMarker.bindTooltip(
    `${isRtl.value ? 'بداية المسار اليومي' : 'Daily Route Start'}: ${startPt.gpsTimeCairo} (${isRtl.value ? 'القاهرة' : 'Cairo'})`,
    { direction: 'top' }
  );
  startMarker.addTo(dailyRouteLayerGroup);

  dailyRouteLayerGroup.addTo(mapInstance);
}

function appendLivePointToDailyRoute(vehicle, { allowCatchup = true } = {}) {
  if (!vehicle || !mapInstance) return false;
  const imei = String(vehicle.imei || '').trim();
  if (imei !== DAILY_ROUTE_IMEI) return false;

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

  // Only append points belonging to today's Cairo calendar day
  if (pointCairoParts.dateStr !== cairoNow.dateStr) {
    return false;
  }

  // If the Cairo calendar day rolled past midnight, reset cleanly before appending
  if (lastDailyRouteDateKey && lastDailyRouteDateKey !== cairoNow.dateStr) {
    dailyRoutePoints.value = [];
    lastDailyRouteDateKey = cairoNow.dateStr;
    renderDailyGpsRouteOnMap([]);
  } else if (!lastDailyRouteDateKey) {
    lastDailyRouteDateKey = cairoNow.dateStr;
  }

  const pts = dailyRoutePoints.value;
  const lastPt = pts.length > 0 ? pts[pts.length - 1] : null;

  if (lastPt) {
    // Reject out-of-order / older timestamps
    if (lastPt.utcMs > 0 && utcMs < lastPt.utcMs) {
      return false;
    }
    const distMeters = haversineMeters(lastPt.lat, lastPt.lng, lat, lng);
    const dtSec = lastPt.utcMs > 0 ? Math.max(0, (utcMs - lastPt.utcMs) / 1000) : 0;

    // Avoid duplicate coordinates & stationary GPS drift (< 3m)
    if (
      (gpsTimeUtc && gpsTimeUtc === lastPt.gpsTimeUtc) ||
      distMeters < 3
    ) {
      return false;
    }

    // Reject physically impossible GPS glitch jumps (> 75 m/s ≈ 270 km/h)
    if (dtSec > 0 && dtSec < 3600 && distMeters / dtSec > 75) {
      return false;
    }

    // If a large time/distance gap occurred (e.g. tab slept while driving), trigger a throttled
    // historical route catch-up so intermediate road turns are filled in accurately
    if (
      allowCatchup &&
      dtSec >= 180 &&
      distMeters >= 250 &&
      Date.now() - lastDailyRouteCatchupAt >= 5 * 60 * 1000
    ) {
      lastDailyRouteCatchupAt = Date.now();
      loadDailyGpsRoute({ reason: 'catchup' });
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
    ignition: vehicle.ignition ?? (String(vehicle.accStatus ?? '') === '1' ? 'ON' : String(vehicle.accStatus ?? '') === '0' ? 'OFF' : ''),
    accStatus: vehicle.accStatus ?? '',
    posType: vehicle.posType ?? '',
    satellite: vehicle.gpsNum ?? vehicle.satellite ?? '',
    gpsMode: vehicle.gpsMode ?? '',
    confidence: vehicle.confidence ?? '',
  };

  pts.push(nextPt);
  dailyRouteLastUpdatedCairo.value = cairoNow.dateTimeStr;

  // Smoothly extend existing Leaflet polylines in place without redraw flicker
  if (dailyRouteCasingLine && dailyRouteMainLine && dailyRouteLayerGroup && mapInstance.hasLayer(dailyRouteLayerGroup)) {
    dailyRouteCasingLine.addLatLng([lat, lng]);
    dailyRouteMainLine.addLatLng([lat, lng]);
    dailyRouteMainLine.setTooltipContent(buildDailyRouteTooltipText(pts));
  } else {
    renderDailyGpsRouteOnMap(pts);
  }
  return true;
}

async function loadDailyGpsRoute({ reason = 'init' } = {}) {
  if (dailyRouteLoading.value) return;
  dailyRouteLoading.value = true;
  dailyRouteError.value = '';
  try {
    const now = new Date();
    const cairoNow = getCairoParts(now);
    const startUtc = cairoLocalToUtcDate(cairoNow.dateStr, '00:00:00');
    const endUtc = now.getTime() > startUtc.getTime() + 5000 ? now : new Date(startUtc.getTime() + 60000);
    const { points } = await fetchTrackSolidHistoryRange(DAILY_ROUTE_IMEI, startUtc, endUtc);
    dailyRoutePoints.value = points;
    dailyRouteLoaded.value = true;
    dailyRouteLastUpdatedCairo.value = cairoNow.dateTimeStr;
    lastDailyRouteDateKey = cairoNow.dateStr;
    renderDailyGpsRouteOnMap(points);

    // Immediately connect the route tail to the latest live GPS marker if live position is newer than track history
    const liveMarker = otherAccountMarkers.find(m => m?.options?.vehicleImei === DAILY_ROUTE_IMEI);
    if (liveMarker?.options?.vehicleData) {
      appendLivePointToDailyRoute(liveMarker.options.vehicleData, { allowCatchup: false });
    }
  } catch (err) {
    dailyRouteLoaded.value = true;
    dailyRouteError.value = isRtl.value
      ? `تعذر تحميل مسار GPS اليومي: ${err.message}`
      : `Daily GPS route unavailable: ${err.message}`;
  } finally {
    dailyRouteLoading.value = false;
  }
}

function scheduleDailyRouteCairoMidnightRefresh() {
  if (dailyRouteMidnightTimer) {
    clearTimeout(dailyRouteMidnightTimer);
    dailyRouteMidnightTimer = null;
  }
  const waitMs = computeNextCairoMidnightMs(new Date());
  dailyRouteMidnightTimer = setTimeout(async () => {
    await loadDailyGpsRoute({ reason: 'midnight' });
    scheduleDailyRouteCairoMidnightRefresh();
  }, waitMs);
}

const exportGpsRangeMeta = computed(() => {
  if (!exportGpsForm.startDate || !exportGpsForm.startTime || !exportGpsForm.endDate || !exportGpsForm.endTime) {
    return { valid: false, error: '' };
  }
  const startUtc = cairoLocalToUtcDate(exportGpsForm.startDate, `${exportGpsForm.startTime}:00`);
  const endUtc = cairoLocalToUtcDate(exportGpsForm.endDate, `${exportGpsForm.endTime}:59`);
  if (!startUtc || !endUtc) {
    return { valid: false, error: isRtl.value ? 'يرجى إدخال تاريخ ووقت صالحين' : 'Please enter valid start and end date/time values.' };
  }
  if (endUtc.getTime() <= startUtc.getTime()) {
    return { valid: false, error: isRtl.value ? 'يجب أن يكون وقت النهاية بعد وقت البداية' : 'End Date/Time must be after Start Date/Time.' };
  }
  const chunks = buildTrackSolidChunks(startUtc, endUtc);
  if (chunks.length > TRACKSOLID_MAX_EXPORT_CHUNKS) {
    return {
      valid: false,
      error: isRtl.value
        ? `الحد الأقصى للفترة هو ${TRACKSOLID_MAX_EXPORT_CHUNKS * 7} يوماً.`
        : `Maximum export range is ${TRACKSOLID_MAX_EXPORT_CHUNKS * 7} days (${TRACKSOLID_MAX_EXPORT_CHUNKS} × 7-day requests).`,
    };
  }
  return {
    valid: true,
    startUtc,
    endUtc,
    beginUtcStr: formatUtcForTrackSolid(startUtc),
    endUtcStr: formatUtcForTrackSolid(endUtc),
    chunkCount: chunks.length,
  };
});

function openExportGpsModal() {
  const cairoNow = getCairoParts(new Date());
  if (!exportGpsForm.startDate) exportGpsForm.startDate = cairoNow.dateStr;
  if (!exportGpsForm.endDate) exportGpsForm.endDate = cairoNow.dateStr;
  exportGpsForm.startTime = exportGpsForm.startTime || '00:00';
  exportGpsForm.endTime = cairoNow.timeStr;
  exportGpsError.value = '';
  exportGpsStatus.value = '';
  mapStyleDropdownOpen.value = false;
  exportGpsModalOpen.value = true;
}

function closeExportGpsModal() {
  if (exportGpsLoading.value) return;
  exportGpsModalOpen.value = false;
}

function triggerFileDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function csvEscape(v) {
  const s = v === null || v === undefined ? '' : String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function xmlEscape(v) {
  return String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildGpsExportRows(points) {
  return points.map((p, idx) => [
    idx + 1,
    p.gpsTimeCairo,
    p.gpsTimeUtc,
    p.lat.toFixed(6),
    p.lng.toFixed(6),
    p.gpsSpeed !== null ? p.gpsSpeed : '',
    p.direction !== null ? p.direction : '',
    p.ignition,
    p.accStatus,
    p.posType,
    p.satellite,
    p.gpsMode,
    p.confidence,
  ]);
}

const GPS_EXPORT_COLUMNS = [
  '#',
  'Cairo Time (Africa/Cairo)',
  'UTC Time (Original gpsTime)',
  'Latitude',
  'Longitude',
  'Speed (km/h)',
  'Direction (deg)',
  'Ignition',
  'ACC Status',
  'Position Type',
  'Satellites',
  'GPS Mode',
  'Confidence',
];

function downloadGpsCsv(points, meta) {
  const headerLines = [
    ['Report', 'GPS Historical Route Report (TrackSolid)'].map(csvEscape).join(','),
    ['Vehicle', DAILY_ROUTE_VEHICLE_NAME].map(csvEscape).join(','),
    ['GPS Tracker IMEI', DAILY_ROUTE_IMEI].map(csvEscape).join(','),
    ['Selected Range (Africa/Cairo)', `${meta.startCairo} to ${meta.endCairo}`].map(csvEscape).join(','),
    ['Query Range (UTC)', `${meta.beginUtc} to ${meta.endUtc}`].map(csvEscape).join(','),
    ['Total GPS Records', String(points.length)].map(csvEscape).join(','),
    '',
    GPS_EXPORT_COLUMNS.map(csvEscape).join(','),
  ];
  const dataLines = buildGpsExportRows(points).map(row => row.map(csvEscape).join(','));
  const csvContent = '\uFEFF' + [...headerLines, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `GPS-Report-${DAILY_ROUTE_IMEI}-${meta.fileSlug}.csv`);
}

function downloadGpsExcel(points, meta) {
  const rows = buildGpsExportRows(points);
  const xmlRow = cells =>
    `<Row>${cells.map(c => `<Cell><Data ss:Type="${typeof c === 'number' ? 'Number' : 'String'}">${xmlEscape(c)}</Data></Cell>`).join('')}</Row>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="GPS Report">
    <Table>
      ${xmlRow(['Report', 'GPS Historical Route Report (TrackSolid)'])}
      ${xmlRow(['Vehicle', DAILY_ROUTE_VEHICLE_NAME])}
      ${xmlRow(['GPS Tracker IMEI', DAILY_ROUTE_IMEI])}
      ${xmlRow(['Selected Range (Africa/Cairo)', `${meta.startCairo} to ${meta.endCairo}`])}
      ${xmlRow(['Query Range (UTC)', `${meta.beginUtc} to ${meta.endUtc}`])}
      ${xmlRow(['Total GPS Records', points.length])}
      ${xmlRow([])}
      ${xmlRow(GPS_EXPORT_COLUMNS)}
      ${rows.map(xmlRow).join('\n      ')}
    </Table>
  </Worksheet>
</Workbook>`;
  const blob = new Blob(['\uFEFF' + xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  triggerFileDownload(blob, `GPS-Report-${DAILY_ROUTE_IMEI}-${meta.fileSlug}.xls`);
}

function buildRoutePreviewSvg(points) {
  if (!points || points.length < 2) return '';
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }
  const latSpan = Math.max(0.0005, maxLat - minLat);
  const lngSpan = Math.max(0.0005, maxLng - minLng);
  const w = 640, h = 180, pad = 18;
  const ptsStr = points
    .map(p => {
      const x = pad + ((p.lng - minLng) / lngSpan) * (w - pad * 2);
      const y = h - pad - ((p.lat - minLat) / latSpan) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const sx = (pad + ((first.lng - minLng) / lngSpan) * (w - pad * 2)).toFixed(1);
  const sy = (h - pad - ((first.lat - minLat) / latSpan) * (h - pad * 2)).toFixed(1);
  const ex = (pad + ((last.lng - minLng) / lngSpan) * (w - pad * 2)).toFixed(1);
  const ey = (h - pad - ((last.lat - minLat) / latSpan) * (h - pad * 2)).toFixed(1);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="180" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;margin:10px 0 14px;">
    <polyline fill="none" stroke="#4a6fa5" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${ptsStr}" />
    <circle cx="${sx}" cy="${sy}" r="4.5" fill="#16a34a" stroke="#fff" stroke-width="1.5" />
    <circle cx="${ex}" cy="${ey}" r="4.5" fill="#dc2626" stroke="#fff" stroke-width="1.5" />
  </svg>`;
}

function openGpsPdfPrintReport(points, meta) {
  const rowsHtml = buildGpsExportRows(points)
    .map(row => `<tr>${row.map(c => `<td>${xmlEscape(c)}</td>`).join('')}</tr>`)
    .join('');
  const routeSvg = buildRoutePreviewSvg(points);
  const html = `<!doctype html><html><head><meta charset="utf-8" /><title>GPS Report ${DAILY_ROUTE_IMEI}</title>
    <style>
      body{font-family:system-ui,-apple-system,sans-serif;color:#0f172a;padding:20px;font-size:11px;}
      h1{font-size:17px;margin:0 0 8px;color:#14213d;}
      .meta{display:grid;grid-template-columns:repeat(2,1fr);gap:6px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;margin-bottom:12px;}
      table{width:100%;border-collapse:collapse;font-size:10px;}
      th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;white-space:nowrap;}
      th{background:#14213d;color:#fff;}
      tr:nth-child(even){background:#f8fafc;}
      @media print{button{display:none;}}
    </style></head><body>
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h1>GPS Historical Route Report</h1>
      <button onclick="window.print()" style="padding:6px 12px;background:#2563eb;color:#fff;border:0;border-radius:4px;cursor:pointer;">Print / Save as PDF</button>
    </div>
    <div class="meta">
      <div><strong>Vehicle:</strong> ${xmlEscape(DAILY_ROUTE_VEHICLE_NAME)}</div>
      <div><strong>GPS Tracker IMEI:</strong> ${DAILY_ROUTE_IMEI}</div>
      <div><strong>Selected Period (Africa/Cairo):</strong> ${xmlEscape(meta.startCairo)} → ${xmlEscape(meta.endCairo)}</div>
      <div><strong>Query Period (UTC):</strong> ${xmlEscape(meta.beginUtc)} → ${xmlEscape(meta.endUtc)}</div>
      <div><strong>Total GPS Records:</strong> ${points.length}</div>
      <div><strong>Source:</strong> TrackSolid Historical Route API</div>
    </div>
    ${routeSvg}
    <table><thead><tr>${GPS_EXPORT_COLUMNS.map(c => `<th>${xmlEscape(c)}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>
    </body></html>`;
  const win = window.open('', '_blank', 'width=1024,height=760');
  if (!win) {
    throw new Error(isRtl.value ? 'تم حظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لتصدير PDF.' : 'Popup blocked. Please allow popups to open the printable PDF report.');
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

async function runGpsExport(format) {
  const range = exportGpsRangeMeta.value;
  if (!range.valid) {
    exportGpsError.value = range.error || 'Invalid date/time range.';
    return;
  }
  exportGpsLoading.value = true;
  exportGpsError.value = '';
  exportGpsStatus.value = isRtl.value ? 'جارٍ جلب سجلات GPS من TrackSolid...' : 'Fetching historical GPS records from TrackSolid...';
  try {
    const { points, chunks } = await fetchTrackSolidHistoryRange(
      DAILY_ROUTE_IMEI,
      range.startUtc,
      range.endUtc,
      (idx, total) => {
        if (total > 1) {
          exportGpsStatus.value = isRtl.value
            ? `جارٍ جلب الجزء ${idx} من ${total}...`
            : `Fetching chunk ${idx} of ${total} (7-day API chunks)...`;
        }
      }
    );

    if (points.length === 0) {
      exportGpsStatus.value = '';
      exportGpsError.value = isRtl.value
        ? 'لم يتم العثور على أي سجلات GPS فعلية لهذه الفترة.'
        : 'No actual GPS records were returned by TrackSolid for the selected period.';
      return;
    }

    const startCairo = `${exportGpsForm.startDate} ${exportGpsForm.startTime}:00`;
    const endCairo = `${exportGpsForm.endDate} ${exportGpsForm.endTime}:59`;
    const fileSlug = `${exportGpsForm.startDate}_${exportGpsForm.startTime.replace(':', '')}-to-${exportGpsForm.endDate}_${exportGpsForm.endTime.replace(':', '')}`;
    const meta = { startCairo, endCairo, beginUtc: range.beginUtcStr, endUtc: range.endUtcStr, fileSlug };

    if (format === 'csv') {
      downloadGpsCsv(points, meta);
    } else if (format === 'excel') {
      downloadGpsExcel(points, meta);
    } else if (format === 'pdf') {
      openGpsPdfPrintReport(points, meta);
    }

    exportGpsStatus.value = isRtl.value
      ? `تم تصدير ${points.length} سجل GPS فعلي (${chunks.length} طلب) بنجاح.`
      : `Exported ${points.length} actual GPS records (${chunks.length} API request${chunks.length > 1 ? 's' : ''}) successfully.`;
    showToast(exportGpsStatus.value);
  } catch (err) {
    exportGpsStatus.value = '';
    exportGpsError.value = err.message || 'Export failed.';
  } finally {
    exportGpsLoading.value = false;
  }
}

function handleLiveVisibilityChange() {
  if (typeof document === 'undefined' || document.hidden) return;
  if (refreshIntervalSec.value > 0 && Date.now() - lastSingleVehicleFetchAt >= 25 * 1000) {
    refreshCountdown.value = refreshIntervalSec.value;
    loadOtherAccountVehicles();
  }
  // If browser tab slept past 12:00 AM midnight Cairo time, start the new calendar day's route immediately
  const cairoNow = getCairoParts(new Date());
  if (lastDailyRouteDateKey && cairoNow.dateStr !== lastDailyRouteDateKey) {
    loadDailyGpsRoute({ reason: 'midnight' });
    scheduleDailyRouteCairoMidnightRefresh();
  }
}

// 3272: the fuel unit's (ESP) GPS drawn as a yellow truck over the TrackSolid tracker's, with the check panel
let espCompare = null;
function trailerTrackerPosition() {
  const m = getTrailerActiveMarker();
  if (!m || !m.options.vehicleData || m.options.vehicleData._source !== 'tracksolid') return null;
  const ll = m.getLatLng();
  return { lat: ll.lat, lng: ll.lng, gpsTime: m.options.vehicleData.gpsTime || '' };
}

onMounted(() => {
  initMap();
  if (!IS_DEMO_MODE && mapInstance) {
    espCompare = createEspCompare({ map: mapInstance, getTracker: trailerTrackerPosition, rtl: () => isRtl.value });
    espCompare.start();
  }
  hydrateLastKnownJumboVehicle();
  selectAccount('all');
  ensureInventoryLoaded();
  loadDailyGpsRoute({ reason: 'init' });
  scheduleDailyRouteCairoMidnightRefresh();
  document.addEventListener('visibilitychange', handleLiveVisibilityChange);
  refreshCountdownTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (refreshIntervalSec.value <= 0) return;
    if (refreshCountdown.value > 1) {
      refreshCountdown.value = refreshCountdown.value - 1;
    } else {
      refreshCountdown.value = refreshIntervalSec.value;
      loadOtherAccountVehicles();
    }
  }, 1000);
});

onUnmounted(() => {
  espCompare?.stop();
  espCompare = null;
  document.removeEventListener('visibilitychange', handleLiveVisibilityChange);
  if (dailyRouteMidnightTimer) {
    clearTimeout(dailyRouteMidnightTimer);
    dailyRouteMidnightTimer = null;
  }
  if (dailyRouteLayerGroup && mapInstance) {
    try {
      dailyRouteLayerGroup.clearLayers();
      mapInstance.removeLayer(dailyRouteLayerGroup);
    } catch {}
  }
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

  // Restrict map viewport and panning strictly to Egypt's geographic boundaries
  mapInstance = L.map(devicesMapRef.value, {
    zoomControl: false,
    attributionControl: true,
    scrollWheelZoom: true,
    zoomAnimation: true,
    fadeAnimation: true,
    markerZoomAnimation: true,
    wheelDebounceTime: 40,
    wheelPxPerZoomLevel: 60,
    maxBounds: EGYPT_BOUNDS,
    maxBoundsViscosity: 1.0,
    minZoom: 6,
    maxZoom: 19,
  }).setView(EGYPT_INITIAL_CENTER, 7);

  // Detailed online street map restricted to Egypt bounds
  const onlineStreetLayer = L.tileLayer(
    'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      subdomains: ['a', 'b', 'c'],
      minZoom: 6,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 8,
      updateWhenZooming: true,
      updateWhenIdle: false,
      updateInterval: 50,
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
      keepBuffer: 8,
      updateWhenZooming: true,
      updateWhenIdle: false,
      updateInterval: 50,
      attribution: 'Tiles © Esri'
    }
  );

  // Transparent road overlay for Earth View (same Egypt bounds)
  const earthRoadsLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    {
      minZoom: 6,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 8,
      updateWhenZooming: true,
      updateWhenIdle: false,
      updateInterval: 50,
      opacity: 1,
      attribution: 'Roads © Esri'
    }
  );

  // Transparent place and street-name labels overlay for Earth View (same Egypt bounds)
  const earthPlacesLayer = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    {
      minZoom: 6,
      maxZoom: 19,
      maxNativeZoom: 19,
      bounds: EGYPT_BOUNDS,
      noWrap: true,
      keepBuffer: 8,
      updateWhenZooming: true,
      updateWhenIdle: false,
      updateInterval: 50,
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

  fetch(`${assetBase}maps/egypt-border.geojson`)
    .then(response => {
      if (!response.ok) throw new Error('Egypt border GeoJSON could not be loaded');
      return response.json();
    })
    .then(data => egyptBorderLayer.addData(data))
    .catch(error => console.error('Egypt border:', error));

  const updateGovernorateLabels = () => {
    const visible = mapInstance.getZoom() >= 6;
    governorateLabels.eachLayer(marker => marker.setOpacity(visible ? 1 : 0));
  };

  fetch(`${assetBase}maps/egypt-governorates.geojson`)
    .then(response => {
      if (!response.ok) throw new Error('Governorates GeoJSON could not be loaded');
      return response.json();
    })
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
const isAccountPanelCollapsed = ref(false);
const isDevicePanelCollapsed = ref(false);

// Single-Panel Default Expanded Account Hierarchy + Drill-Down Navigation State
const drillLevel = ref('accounts');
const mainAccountSearch = ref('');
// Everything Expanded by default — user can collapse/expand any Account or Sub-Account individually.
const collapsedMainAccounts = ref({});
const collapsedSubAccounts = ref({});

function isMainAccountExpanded(mainAccId) {
  return !collapsedMainAccounts.value[mainAccId];
}

function toggleMainAccountExpanded(mainAccId) {
  collapsedMainAccounts.value = {
    ...collapsedMainAccounts.value,
    [mainAccId]: !collapsedMainAccounts.value[mainAccId],
  };
}

function isSubAccountExpanded(target) {
  return !collapsedSubAccounts.value[target];
}

function toggleSubAccountExpanded(target) {
  collapsedSubAccounts.value = {
    ...collapsedSubAccounts.value,
    [target]: !collapsedSubAccounts.value[target],
  };
}

function normalizeTreeSearchText(value) {
  return String(value || '')
    .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, ch => String(ch.charCodeAt(0) - 0x06F0))
    .toLowerCase();
}

function getVehiclesForSubgroupTree(target) {
  vehicleListVersion.value;
  const rawList = [];

  if (target === FOX_FLEET_JUMBO_TARGET) {
    const jumboMarker = getJumboActiveMarker();
    const markerImei = String(jumboMarker?.options?.vehicleImei || '').trim();
    if (!jumboMarker || markerImei !== JUMBO_INACTIVE_IMEI) {
      rawList.push({
        key: `${FOX_FLEET_JUMBO_TARGET}:${JUMBO_ACTIVE_IMEI}`,
        imei: JUMBO_ACTIVE_IMEI,
        marker: jumboMarker || null,
        name: savedFleetNames[JUMBO_ACTIVE_IMEI] || JUMBO_DISPLAY_NAME,
        originalName: JUMBO_DISPLAY_NAME,
        vehicleType: 'truck',
        accountTarget: FOX_FLEET_JUMBO_TARGET,
        accountName: 'Jumbo',
      });
    }
    rawList.push(...getCustomMembersForSubgroup(FOX_FLEET_JUMBO_TARGET).map(buildCustomMemberVehicleRow));
  } else if (target === FOX_FLEET_TRAILER_TARGET) {
    const trailerMarker = getTrailerActiveMarker();
    rawList.push({
      key: `${FOX_FLEET_TRAILER_TARGET}:${TRAILER_DEVICE_IMEI}`,
      imei: TRAILER_DEVICE_IMEI,
      marker: trailerMarker || null,
      name: savedFleetNames[TRAILER_DEVICE_IMEI] || TRAILER_DISPLAY_NAME,
      originalName: TRAILER_DISPLAY_NAME,
      vehicleType: 'trailerTruck',
      accountTarget: FOX_FLEET_TRAILER_TARGET,
      accountName: 'Trailer',
    });
    rawList.push(...getCustomMembersForSubgroup(FOX_FLEET_TRAILER_TARGET).map(buildCustomMemberVehicleRow));
  } else if (customSubgroups.value.some(s => s.target === target)) {
    rawList.push(...getCustomMembersForSubgroup(target).map(buildCustomMemberVehicleRow));
  } else {
    const markers = target === 'HK-Bus100'
      ? realVehicleMarkers
      : otherAccountMarkers.filter(marker => marker.options.vehicleAccount === target);
    for (const marker of markers) {
      const data = marker.options.vehicleData || {};
      const imei = String(marker.options.vehicleImei || '').trim();
      const originalName = data.deviceName || data.driverName || imei || 'Vehicle';
      rawList.push({
        key: marker.options.vehicleKey || imei,
        imei,
        marker,
        name: (imei && savedFleetNames[imei]) || originalName,
        originalName,
        accountTarget: target,
        accountName: target,
      });
    }
    rawList.push(...getCustomMembersForSubgroup(target).map(buildCustomMemberVehicleRow));
  }

  const seen = new Set();
  const deduped = [];
  for (const item of rawList) {
    const imei = String(item.imei || '').trim();
    const dedupeKey = imei || String(item.key || '');
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const displayName = (imei && savedFleetNames[imei]) || item.name || item.originalName || imei;
    deduped.push({
      ...item,
      imei,
      name: displayName,
      plateNumber: getVehiclePlateNumber(item, imei),
      stateClass: getVehicleStateClass(item),
    });
  }
  return deduped;
}

const filteredHierarchyMainAccounts = computed(() => {
  vehicleListVersion.value;
  const q = normalizeTreeSearchText(mainAccountSearch.value.trim());
  const baseAccounts = [
    {
      id: FOX_FLEET_ACCOUNT_ID,
      name: IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_NAME : 'Fox Company Fleet',
    },
    ...customMainAccounts.value.map(acc => ({
      id: acc.id,
      name: acc.name,
    })),
  ];

  const result = [];
  for (const acc of baseAccounts) {
    const accMatches = !q || normalizeTreeSearchText(acc.name).includes(q) || normalizeTreeSearchText(acc.id).includes(q);
    const allSubs = getSubgroupsForMainAccount(acc.id).map(sub => {
      const displayName = getAccountDisplayName(sub.target, sub.name);
      const vehicles = getVehiclesForSubgroupTree(sub.target);
      return {
        ...sub,
        displayName,
        vehicleCount: vehicles.length,
        vehicles,
      };
    });

    const filteredSubs = [];
    for (const sub of allSubs) {
      const subMatches =
        accMatches ||
        normalizeTreeSearchText(sub.displayName).includes(q) ||
        normalizeTreeSearchText(sub.name).includes(q) ||
        normalizeTreeSearchText(sub.target).includes(q);
      if (subMatches) {
        filteredSubs.push(sub);
      } else {
        const matchingVehicles = sub.vehicles.filter(v =>
          normalizeTreeSearchText(v.name).includes(q) ||
          normalizeTreeSearchText(v.plateNumber).includes(q) ||
          normalizeTreeSearchText(v.imei).includes(q)
        );
        if (matchingVehicles.length > 0) {
          filteredSubs.push({
            ...sub,
            vehicles: matchingVehicles,
          });
        }
      }
    }

    if (accMatches || filteredSubs.length > 0) {
      const totalVehs = allSubs.reduce((sum, s) => sum + s.vehicleCount, 0);
      result.push({
        id: acc.id,
        name: acc.name,
        subgroupCount: allSubs.length,
        vehicleCount: Math.max(getMainAccountVehicleCount(acc.id), totalVehs),
        subgroups: filteredSubs,
      });
    }
  }
  return result;
});

function openSubgroupFromHierarchy(mainAccId, target) {
  if (mainAccId) activeMainAccountId.value = mainAccId;
  enterVehiclesLevel(target);
}

function openVehicleFromHierarchy(mainAccId, target, veh) {
  if (mainAccId) activeMainAccountId.value = mainAccId;
  enterVehiclesLevel(target);
  nextTick(() => {
    const match = sidebarVehicles.value.find(v => v.imei === veh.imei) || veh;
    if (match) locateFleetVehicle(match);
  });
}

const activeMainAccountName = computed(() => {
  if (activeMainAccountId.value === 'fox.co') {
    return IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_NAME : getAccountDisplayName('fox.co', 'fox.co');
  }
  if (activeMainAccountId.value === FOX_FLEET_ACCOUNT_ID) {
    return IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_NAME : 'Fox Company Fleet';
  }
  const customAcc = customMainAccounts.value.find(a => a.id === activeMainAccountId.value);
  return customAcc ? customAcc.name : activeMainAccountId.value;
});

function getSubgroupsForMainAccount(mainAccId) {
  const customSubs = customSubgroups.value
    .filter(s => s.parentAccountId === mainAccId)
    .map(s => ({ target: s.target, name: s.name, isCustom: true }));
  if (mainAccId === 'fox.co') {
    return [...accountOptions, ...customSubs];
  }
  if (mainAccId === FOX_FLEET_ACCOUNT_ID) {
    if (IS_DEMO_MODE) {
      return [...DEMO_SUBGROUPS, ...customSubs];
    }
    return [
      { target: FOX_FLEET_JUMBO_TARGET, name: 'Jumbo', isBuiltInJumbo: true },
      { target: FOX_FLEET_TRAILER_TARGET, name: 'Trailer', isBuiltInTrailer: true },
      ...customSubs,
    ];
  }
  return customSubs;
}

function getMainAccountVehicleCount(mainAccId) {
  vehicleListVersion.value;
  if (mainAccId === 'fox.co') {
    const customUnderFox = customSubgroups.value
      .filter(s => s.parentAccountId === 'fox.co')
      .reduce((sum, s) => sum + getCustomMembersForSubgroup(s.target).length, 0);
    const customUnderOriginalSubs = accountOptions.reduce(
      (sum, a) => sum + getCustomMembersForSubgroup(a.target).length,
      0
    );
    return foxRootLoadedCount.value + customUnderFox + customUnderOriginalSubs;
  }
  if (mainAccId === FOX_FLEET_ACCOUNT_ID) {
    return getSubgroupsForMainAccount(FOX_FLEET_ACCOUNT_ID).reduce(
      (sum, s) => sum + getAccountVehicleCount(s.target),
      0
    );
  }
  return getSubgroupsForMainAccount(mainAccId).reduce(
    (sum, s) => sum + getAccountVehicleCount(s.target),
    0
  );
}

const filteredMainAccounts = computed(() => {
  vehicleListVersion.value;
  const q = mainAccountSearch.value.trim().toLowerCase();
  const list = [
    {
      id: FOX_FLEET_ACCOUNT_ID,
      name: IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_NAME : 'Fox Company Fleet',
      subgroupCount: getSubgroupsForMainAccount(FOX_FLEET_ACCOUNT_ID).length,
      vehicleCount: getMainAccountVehicleCount(FOX_FLEET_ACCOUNT_ID),
    },
    ...customMainAccounts.value.map(acc => ({
      id: acc.id,
      name: acc.name,
      subgroupCount: getSubgroupsForMainAccount(acc.id).length,
      vehicleCount: getMainAccountVehicleCount(acc.id),
    })),
  ];
  if (!q) return list;
  return list.filter(a => a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q));
});

function goToAccountsLevel() {
  drillLevel.value = 'accounts';
  activeMainAccountId.value = FOX_FLEET_ACCOUNT_ID;
  selectAccount('all');
}

function enterSubgroupsLevel(mainAccId = null) {
  if (typeof mainAccId === 'string' && mainAccId.trim()) {
    activeMainAccountId.value = mainAccId.trim();
  }
  drillLevel.value = 'subgroups';
  selectAccount('all');
}

function enterVehiclesLevel(target) {
  drillLevel.value = 'vehicles';
  selectAccount(target);
}

// --- Functional Add Account / Add Subgroup / Add Member Modals & Validation ---
const showAddAccountModal = ref(false);
const addAccountError = ref('');
const newAccountForm = reactive({ name: '', code: '' });

const showAddSubgroupModal = ref(false);
const addSubgroupError = ref('');
const newSubgroupForm = reactive({ name: '' });

const showAddMemberModal = ref(false);
const addMemberError = ref('');
const newMemberForm = reactive({ driverName: '', plateNumber: '', imei: '', vehicleType: 'automobile' });

function openAddAccountModal() {
  addAccountError.value = '';
  newAccountForm.name = '';
  newAccountForm.code = '';
  showAddAccountModal.value = true;
}

function submitAddAccount() {
  addAccountError.value = '';
  const name = newAccountForm.name.trim();
  const rawCode = newAccountForm.code.trim();
  const code = rawCode.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');

  if (name.length < 2) {
    addAccountError.value = isRtl.value
      ? 'يرجى إدخال اسم حساب صالح (حرفان على الأقل).'
      : 'Please enter a valid account name (at least 2 characters).';
    return;
  }
  if (code.length < 2) {
    addAccountError.value = isRtl.value
      ? 'يرجى إدخال معرف حساب صالح (حروف إنجليزية أو أرقام).'
      : 'Please enter a valid Account ID / Code (letters or numbers).';
    return;
  }

  const existingIds = new Set([
    'fox.co',
    FOX_FLEET_ACCOUNT_ID,
    ...accountOptions.map(a => a.target.toLowerCase()),
    ...customMainAccounts.value.map(a => a.id.toLowerCase()),
  ]);
  const existingNames = new Set([
    'fox.co',
    getAccountDisplayName('fox.co', 'fox.co').toLowerCase(),
    'fox company fleet',
    ...customMainAccounts.value.map(a => a.name.toLowerCase()),
  ]);

  if (existingIds.has(code) || existingNames.has(name.toLowerCase())) {
    addAccountError.value = isRtl.value
      ? 'يوجد حساب بهذا الاسم أو المعرف بالفعل. يرجى اختيار اسم مختلف.'
      : 'An account with this name or ID already exists. Duplicate accounts are not allowed.';
    return;
  }

  customMainAccounts.value = [
    ...customMainAccounts.value,
    { id: code, name, createdAt: new Date().toISOString() },
  ];
  saveStoredJsonArray(CUSTOM_ACCOUNTS_KEY, customMainAccounts.value);
  showAddAccountModal.value = false;
  showToast(
    isRtl.value
      ? `تم إضافة الحساب "${name}" محليًا (localStorage).`
      : `Account "${name}" added locally (browser localStorage).`
  );
}

function openAddSubgroupModal() {
  addSubgroupError.value = '';
  newSubgroupForm.name = '';
  showAddSubgroupModal.value = true;
}

function submitAddSubgroup() {
  addSubgroupError.value = '';
  const name = newSubgroupForm.name.trim();
  if (name.length < 2) {
    addSubgroupError.value = isRtl.value
      ? 'يرجى إدخال اسم مجموعة فرعية صالح (حرفان على الأقل).'
      : 'Please enter a valid subgroup name (at least 2 characters).';
    return;
  }

  const parentId = activeMainAccountId.value || 'fox.co';
  const currentSubs = getSubgroupsForMainAccount(parentId);
  const nameLower = name.toLowerCase();
  const slug = nameLower.replace(/[^a-z0-9\u0600-\u06FF._-]+/g, '-').replace(/^-+|-+$/g, '') || String(Date.now());
  const target = `${parentId}:${slug}`;

  const isDup = currentSubs.some(
    s =>
      s.name.toLowerCase() === nameLower ||
      getAccountDisplayName(s.target, s.name).toLowerCase() === nameLower ||
      s.target.toLowerCase() === target.toLowerCase()
  );
  if (isDup) {
    addSubgroupError.value = isRtl.value
      ? 'توجد مجموعة فرعية بهذا الاسم بالفعل داخل هذا الحساب.'
      : 'A subgroup with this name already exists in this account.';
    return;
  }

  customSubgroups.value = [
    ...customSubgroups.value,
    { target, name, parentAccountId: parentId, createdAt: new Date().toISOString() },
  ];
  saveStoredJsonArray(CUSTOM_SUBGROUPS_KEY, customSubgroups.value);
  showAddSubgroupModal.value = false;
  showToast(
    isRtl.value
      ? `تم إضافة المجموعة الفرعية "${name}" محليًا (localStorage).`
      : `Subgroup "${name}" added locally (browser localStorage).`
  );
}

function openAddMemberModal() {
  addMemberError.value = '';
  newMemberForm.driverName = '';
  newMemberForm.plateNumber = '';
  newMemberForm.imei = '';
  newMemberForm.vehicleType = 'automobile';
  showAddMemberModal.value = true;
}

function submitAddMember() {
  addMemberError.value = '';
  const driverName = newMemberForm.driverName.trim();
  const plateNumber = newMemberForm.plateNumber.trim();
  const imei = newMemberForm.imei.trim();

  if (driverName.length < 2) {
    addMemberError.value = isRtl.value
      ? 'يرجى إدخال اسم السائق / العضو (حرفان على الأقل).'
      : 'Please enter a valid member / driver name (at least 2 characters).';
    return;
  }
  if (!plateNumber) {
    addMemberError.value = isRtl.value
      ? 'يرجى إدخال رقم المركبة / اللوحة.'
      : 'Please enter the vehicle number / plate.';
    return;
  }
  if (!/^\d{10,20}$/.test(imei)) {
    addMemberError.value = isRtl.value
      ? 'يجب أن يتكون رقم IMEI من 10 إلى 20 رقمًا فقط.'
      : 'GPS IMEI must be 10 to 20 numeric digits.';
    return;
  }
  if (imei === JUMBO_INACTIVE_IMEI) {
    addMemberError.value = isRtl.value
      ? 'هذا الرقم (353701092524020) يعود لجهاز غير نشط ولا يمكن إضافته.'
      : 'IMEI 353701092524020 is an inactive device and cannot be added.';
    return;
  }

  const allExistingImeis = new Set([
    ...realVehicleMarkers.map(m => String(m?.options?.vehicleImei || '').trim()),
    ...otherAccountMarkers.map(m => String(m?.options?.vehicleImei || '').trim()),
    ...customMembers.value.map(m => String(m.imei || '').trim()),
  ]);
  if (allExistingImeis.has(imei)) {
    addMemberError.value = isRtl.value
      ? `رقم IMEI (${imei}) مسجل بالفعل لمركبة أخرى. لا يُسمح بالتكرار.`
      : `IMEI ${imei} is already registered to an existing vehicle. Duplicate IMEIs are not allowed.`;
    return;
  }

  const target = selectedAccount.value;
  const dupMember = getCustomMembersForSubgroup(target).some(
    m => m.driverName.toLowerCase() === driverName.toLowerCase() && m.plateNumber.toLowerCase() === plateNumber.toLowerCase()
  );
  if (dupMember) {
    addMemberError.value = isRtl.value
      ? 'هذا العضو ورقم المركبة مسجلان بالفعل في هذه المجموعة.'
      : 'This member and vehicle number already exist in this subgroup.';
    return;
  }

  customMembers.value = [
    ...customMembers.value,
    {
      subgroupTarget: target,
      driverName,
      plateNumber,
      imei,
      vehicleType: newMemberForm.vehicleType || 'automobile',
      createdAt: new Date().toISOString(),
    },
  ];
  saveStoredJsonArray(CUSTOM_MEMBERS_KEY, customMembers.value);
  vehicleListVersion.value++;
  showAddMemberModal.value = false;
  showToast(
    isRtl.value
      ? `تم إضافة العضو "${driverName} - ${plateNumber}" محليًا (localStorage).`
      : `Member "${driverName} - ${plateNumber}" added locally (browser localStorage).`
  );
}

function goBackDrillLevel() {
  if (drillLevel.value === 'vehicles') {
    enterSubgroupsLevel();
  } else if (drillLevel.value === 'subgroups') {
    goToAccountsLevel();
  }
}

// Single Resizable Navigation Panel (responsive viewport limits, session-persisted, LTR & RTL aware)
const DEVICE_PANEL_MIN_WIDTH = 220;
const DEVICE_PANEL_DEFAULT_WIDTH = 350;
const DEVICE_PANEL_MAX_VIEWPORT_RATIO = 0.72;
const DEVICE_PANEL_STORAGE_KEY = 'awa_gps_single_panel_width';

const MIN_MAP_RESERVED_WIDTH = 200;
const CHROME_RESERVED_WIDTH = 30;

function loadRawSessionWidth(key) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const saved = window.sessionStorage.getItem(key);
      if (saved !== null) {
        const num = Number(saved);
        if (Number.isFinite(num)) return num;
      }
    }
  } catch {}
  return null;
}

const devicePanelWidth = ref(DEVICE_PANEL_DEFAULT_WIDTH);

function getViewportWidthSafe() {
  return typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1440;
}

function getDevicePanelMaxWidth() {
  const vw = getViewportWidthSafe();
  const available = Math.floor(vw - CHROME_RESERVED_WIDTH - MIN_MAP_RESERVED_WIDTH);
  const ratioCap = Math.floor(vw * DEVICE_PANEL_MAX_VIEWPORT_RATIO);
  return Math.max(DEVICE_PANEL_MIN_WIDTH, Math.min(ratioCap, available));
}

function clampDevicePanelWidth(width) {
  const num = Number(width);
  if (!Number.isFinite(num)) return DEVICE_PANEL_DEFAULT_WIDTH;
  return Math.round(Math.min(getDevicePanelMaxWidth(), Math.max(DEVICE_PANEL_MIN_WIDTH, num)));
}

{
  const savedDev = loadRawSessionWidth(DEVICE_PANEL_STORAGE_KEY);
  if (savedDev !== null) {
    devicePanelWidth.value = clampDevicePanelWidth(savedDev);
  }
}

const isResizingDevicePanel = ref(false);
let panelResizeRafId = null;
let activePanelResizeCleanup = null;

const devicePanelStyle = computed(() => ({
  width: `${devicePanelWidth.value}px`,
  flexBasis: `${devicePanelWidth.value}px`,
  minWidth: `${devicePanelWidth.value}px`,
}));

function persistPanelWidth(key, width) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(key, String(width));
    }
  } catch {}
}

function scheduleMapResizeInvalidate() {
  if (panelResizeRafId !== null) return;
  panelResizeRafId = requestAnimationFrame(() => {
    panelResizeRafId = null;
    mapInstance?.invalidateSize({ animate: false });
  });
}

function startDevicePanelResize(event) {
  if (typeof window === 'undefined' || isDevicePanelCollapsed.value) return;

  const startX = event.touches ? event.touches[0].clientX : event.clientX;
  const startWidth = devicePanelWidth.value;

  isResizingDevicePanel.value = true;
  document.body.classList.add('ts-col-resizing');

  const onMove = (moveEvent) => {
    const clientX = moveEvent.touches ? moveEvent.touches[0].clientX : moveEvent.clientX;
    const delta = isRtl.value ? (startX - clientX) : (clientX - startX);
    const nextWidth = clampDevicePanelWidth(startWidth + delta);
    if (nextWidth !== devicePanelWidth.value) {
      devicePanelWidth.value = nextWidth;
      scheduleMapResizeInvalidate();
    }
  };

  const onEnd = () => {
    isResizingDevicePanel.value = false;
    document.body.classList.remove('ts-col-resizing');
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onEnd);
    window.removeEventListener('touchmove', onMove);
    window.removeEventListener('touchend', onEnd);
    window.removeEventListener('touchcancel', onEnd);
    activePanelResizeCleanup = null;
    persistPanelWidth(DEVICE_PANEL_STORAGE_KEY, devicePanelWidth.value);
    nextTick(() => {
      requestAnimationFrame(() => mapInstance?.invalidateSize({ animate: false }));
    });
  };

  activePanelResizeCleanup = onEnd;
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onEnd);
  window.addEventListener('touchmove', onMove, { passive: true });
  window.addEventListener('touchend', onEnd);
  window.addEventListener('touchcancel', onEnd);
}

function resetDevicePanelWidth() {
  devicePanelWidth.value = clampDevicePanelWidth(DEVICE_PANEL_DEFAULT_WIDTH);
  persistPanelWidth(DEVICE_PANEL_STORAGE_KEY, devicePanelWidth.value);
  nextTick(() => {
    requestAnimationFrame(() => mapInstance?.invalidateSize({ animate: false }));
  });
}

function handleWindowResizeForPanels() {
  const clampedDev = clampDevicePanelWidth(devicePanelWidth.value);
  if (clampedDev !== devicePanelWidth.value) {
    devicePanelWidth.value = clampedDev;
    scheduleMapResizeInvalidate();
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleWindowResizeForPanels);
  }
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleWindowResizeForPanels);
  }
  if (activePanelResizeCleanup) {
    activePanelResizeCleanup();
  }
  if (panelResizeRafId !== null) {
    cancelAnimationFrame(panelResizeRafId);
    panelResizeRafId = null;
  }
});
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
  if (subaccountsApiCache.value || subaccountsLoading.value) return;
  subaccountsLoading.value = true;
  try {
    const res = await fetch(gpsApiUrl('/api/fuel/gps/subaccounts'));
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
  if (inventoryFetchedOnce || inventoryLoading.value) return;
  inventoryLoading.value = true;
  try {
    allDevicesInventoryMap.value = {
      [JUMBO_ACTIVE_IMEI]: {
        imei: JUMBO_ACTIVE_IMEI,
        deviceName: JUMBO_DISPLAY_NAME,
        mcType: 'GT06N',
        account: FOX_FLEET_JUMBO_TARGET,
        accountName: 'Jumbo',
        deviceGroup: 'Jumbo',
        status: 'NORMAL',
      },
      [TRAILER_DEVICE_IMEI]: {
        imei: TRAILER_DEVICE_IMEI,
        deviceName: TRAILER_DISPLAY_NAME,
        mcType: 'ESP32-FUEL',
        account: FOX_FLEET_TRAILER_TARGET,
        accountName: 'Trailer',
        deviceGroup: 'Trailer',
        status: 'NORMAL',
      },
    };
    inventoryFetchedOnce = true;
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
  { key: 'Fleet', label: t('nav.Fleet'), icon: 'icon-fleet' },
]);

const tsLeftRailItems = computed(() => [
  { key: 'Objects', label: t('rail.Objects'), icon: 'icon-car' },
  { key: 'Alerts', label: t('rail.Alerts'), icon: 'icon-alerts' },
  { key: 'Tracks', label: t('rail.Tracks'), icon: 'icon-tracks' },
  { key: 'Multi-track', label: t('rail.Multi-track'), icon: 'icon-multitrack' },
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
  if (key === 'Alerts') ensureInventoryLoaded();
  nextTick(() => setTimeout(() => mapInstance?.invalidateSize(), 150));
}

function toggleRightRailPanel(key) {
  if (activeLeftRail.value === key && !isDevicePanelCollapsed.value) {
    handleLeftRailClick('Objects');
    return;
  }
  handleLeftRailClick(key);
}

// Local Account Display Overrides (Safe Browser Storage Only)
const accountLocalOverrides = ref({});
try {
  accountLocalOverrides.value = JSON.parse(localStorage.getItem('ts-account-overrides') || '{}');
} catch {
  accountLocalOverrides.value = {};
}

function getAccountDisplayName(target, fallbackName) {
  if (IS_DEMO_MODE && target === 'fox.co') {
    return accountLocalOverrides.value[target]?.displayName || DEMO_MAIN_ACCOUNT_NAME;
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
    ? { account: 'fox.co', name: 'fox.co', userId: '267789', parentId: '-', type: 8, language: 'ar', companyName: 'FOX.CO', phone: '', email: '', address: '', remark: '' }
    : (subaccountsApiCache.value || []).find(a => a.account === targetAccount) ||
      { account: targetAccount, name: accountOptions.find(o => o.target === targetAccount)?.name || targetAccount, userId: '-', parentId: '267789', type: targetAccount === 'cam.fox' ? 8 : 9, language: 'ar' };

  const ov = accountLocalOverrides.value[targetAccount] || {};
  editingAccountModal.value = {
    loginAccount: apiRow.account,
    parentAccount: isRoot ? 'Root Distributor' : 'fox.co (ID: 267789)',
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
  localStorage.setItem('ts-account-overrides', JSON.stringify(accountLocalOverrides.value));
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
  const q = accountSearch.value.trim().toLowerCase();
  const baseSubgroups = getSubgroupsForMainAccount(activeMainAccountId.value);
  return baseSubgroups
    .filter(acc => {
      if (!q) return true;
      const disp = getAccountDisplayName(acc.target, acc.name).toLowerCase();
      return disp.includes(q) || acc.name.toLowerCase().includes(q) || acc.target.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      const ia = tsAccountDisplayOrder.indexOf(a.target);
      const ib = tsAccountDisplayOrder.indexOf(b.target);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
});

const foxRootLoadedCount = computed(() => {
  vehicleListVersion.value;
  return realVehicleMarkers.length + otherAccountMarkers.length;
});

const foxRootStatsLabel = computed(() => {
  vehicleListVersion.value;
  const totalLoaded = realVehicleMarkers.length + otherAccountMarkers.length;
  return t('accounts.stockTotal', { stock: 71, total: totalLoaded > 0 ? Math.max(351, totalLoaded) : 351 });
});

const currentSelectedSubgroupName = computed(() => {
  if (selectedAccount.value === 'all') return t('breadcrumb.allSubgroups');
  if (selectedAccount.value === FOX_FLEET_JUMBO_TARGET) return 'Jumbo';
  if (selectedAccount.value === FOX_FLEET_TRAILER_TARGET) return 'Trailer';
  const customSub = customSubgroups.value.find(item => item.target === selectedAccount.value);
  if (customSub) return customSub.name;
  const acc = accountOptions.find(item => item.target === selectedAccount.value);
  return getAccountDisplayName(selectedAccount.value, acc ? acc.name : selectedAccountName.value);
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
  return Object.prototype.hasOwnProperty.call(tracksolidDeviceIcons, imei)
    ? tracksolidDeviceIcons[imei]
    : (vehicle?.marker?.options?.vehicleData?.icon || vehicle?.marker?.options?.vehicleData?.vehicleIcon || 'automobile');
}

function getDeviceIconClass(vehicle) {
  return tsCategoryToIconfont[getDeviceCategory(vehicle)] || 'icon-device-car';
}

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
  // When viewing the Main Account ("all"), preserve the real Main Account → Subgroups → Vehicles hierarchy
  // instead of flattening all subgroups into one "Default group".
  if (selectedAccount.value === 'all') {
    const subgroupBuckets = new Map();
    displayedVehicles.value.forEach(v => {
      const target = v.marker?.options?.vehicleAccount || 'HK-Bus100';
      if (!subgroupBuckets.has(target)) {
        const accMeta = accountOptions.find(a => a.target === target);
        subgroupBuckets.set(target, {
          id: `sub::${target}`,
          subgroupTarget: target,
          name: getAccountDisplayName(target, accMeta ? accMeta.name : (v.accountName || target)),
          isDefault: true,
          isSubgroup: true,
          vehicles: [],
        });
      }
      subgroupBuckets.get(target).vehicles.push(v);
    });

    return Array.from(subgroupBuckets.values()).sort((a, b) => {
      const ia = tsAccountDisplayOrder.indexOf(a.subgroupTarget);
      const ib = tsAccountDisplayOrder.indexOf(b.subgroupTarget);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }

  // When a single Subgroup is selected, show its vehicles (and any user-created custom groups within it).
  const customMap = new Map(
    customGroups.value.map(g => [g.id, { id: g.id, name: g.name, isDefault: false, isSubgroup: false, vehicles: [] }])
  );
  const defGroup = {
    id: 'default',
    name: customGroups.value.length > 0 ? t('devices.defaultGroup') : currentSelectedSubgroupName.value,
    isDefault: true,
    isSubgroup: false,
    vehicles: [],
  };

  displayedVehicles.value.forEach(v => {
    const gid = deviceGroupAssignments.value[v.imei];
    if (gid && customMap.has(gid)) customMap.get(gid).vehicles.push(v);
    else defGroup.vehicles.push(v);
  });

  const activeCustom = Array.from(customMap.values()).filter(g => g.vehicles.length > 0 || customGroups.value.length > 0);
  return [defGroup, ...activeCustom];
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
    total += haversineKm(pts[i - 1].lat, pts[i - 1].lng, pts[i].lat, pts[i].lng);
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
  playbackVehicleImei.value = v.imei;

  try {
    const url = gpsApiUrl(`/api/fuel/gps/device-track?imei=${encodeURIComponent(v.imei)}&beginTime=${encodeURIComponent(beginUtc)}&endTime=${encodeURIComponent(endUtc)}`);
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
    const res = await fetch(gpsApiUrl(`/api/geocode/reverse?lat=${pt.lat}&lon=${pt.lng}`));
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
}

function exitTrackPlayback(returnToObjects = true) {
  clearPlaybackMapLayers();
  playbackActive.value = false;
  showPlaybackDetailsTable.value = false;
  if (returnToObjects) {
    activeLeftRail.value = 'Objects';
  }
  applyAccountFilter();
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
  const rootRow = {
    account: FOX_FLEET_ACCOUNT_ID,
    name: IS_DEMO_MODE ? DEMO_MAIN_ACCOUNT_NAME : 'Fox Company Fleet',
    userId: IS_DEMO_MODE ? 'demo-fleet' : 'fox-fleet',
    type: 8,
    language: IS_DEMO_MODE ? 'en' : 'ar',
    phone: '',
    email: '',
  };
  const subList = getSubgroupsForMainAccount(FOX_FLEET_ACCOUNT_ID).map(o => ({
    account: o.target,
    name: o.name,
    userId: '-',
    type: 9,
    language: 'ar',
  }));
  const all = [rootRow, ...subList];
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

  activeBaseMap.value = targetMode;
  mapStyleDropdownOpen.value = false;

  if (targetMode === 'satellite') {
    if (!mapInstance.hasLayer(tsMapLayers.satellite)) mapInstance.addLayer(tsMapLayers.satellite);
    if (mapInstance.hasLayer(tsMapLayers.street)) mapInstance.removeLayer(tsMapLayers.street);
  } else {
    if (!mapInstance.hasLayer(tsMapLayers.street)) mapInstance.addLayer(tsMapLayers.street);
    if (mapInstance.hasLayer(tsMapLayers.satellite)) mapInstance.removeLayer(tsMapLayers.satellite);
  }

  // Restore exact geographical center & zoom immediately without animation
  mapInstance.setView(savedCenter, savedZoom, { animate: false });
  applyEgyptBoundsConstraints();

  // Preserve open vehicle popup without triggering auto-pan/recenter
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
  font-family: var(--font-sans);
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
.ts-dual-mini-tanks {
  display: flex;
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 4px;
  align-items: flex-start;
  width: 100%;
  max-width: 100%;
  margin-top: 2px;
}
.ts-mini-fuel-tank--compact {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-inline: 0;
  max-width: 100%;
}
.ts-mini-tank-tag {
  font-size: 10px;
  font-weight: 700;
  color: #334155;
  background: #e2e8f0;
  border-radius: 4px;
  padding: 1px 5px;
  min-width: 36px;
  text-align: center;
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
  width: 18px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: scale(var(--ts-truck-scale, 1));
  transform-origin: center center;
  transition: transform 0.16s ease;
  filter: drop-shadow(0 2px 3.5px rgba(15, 23, 42, 0.42));
}
:deep(.ts-rigid-truck-svg) {
  display: block;
  overflow: visible;
}
.ts-jumbo-sidebar-svg {
  width: 44px;
  height: 38px;
  display: block;
  flex-shrink: 0;
  filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.14));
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
  font-family: var(--font-sans);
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
  flex: 0 0 245px;
  width: 245px;
  min-width: 115px;
  border-right: 1px solid #eef1f7;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.ts-device-col.fleet-sidebar {
  position: relative;
  flex: 0 0 335px;
  width: 335px;
  min-width: 180px;
  border-right: 0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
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
  padding: 0 10px 10px;
  gap: 0;
  min-width: 0;
}

.ts-customer-input {
  flex: 1 1 0;
  min-width: 0;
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
  margin-inline-end: 4px;
  transition: transform 0.18s;
}

.ts-tree-caret.collapsed {
  transform: rotate(-90deg);
}

.ts-tree-children {
  padding-left: 18px;
}

.ts-acc-icon {
  font-size: 17px;
  margin-inline-end: 7px;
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
  flex-wrap: wrap;
  padding: 2px 10px 10px;
  gap: 4px;
}

.ts-status-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-wrap: nowrap;
}

.ts-stat-pill {
  border: 0;
  background: transparent;
  padding: 3px 4px;
  min-height: 26px;
  border-radius: 5px;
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
  font-size: 16px;
  line-height: 1;
}

.ts-stat-pill.stat-fav .iconfont {
  color: #ff607b;
  font-size: 16px;
  line-height: 1;
}

.ts-stat-pill.stat-offline .iconfont {
  color: #4a597a;
  font-size: 16px;
  line-height: 1;
}

.ts-list-tools {
  display: flex;
  align-items: center;
  gap: 1px;
  flex-shrink: 0;
}

.ts-tool-icon {
  width: 26px;
  height: 26px;
  border: 0;
  background: transparent;
  color: #4a597a;
  border-radius: 5px;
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
  font-size: 17px;
  line-height: 1;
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

.ts-device-cont.active .ts-device-name-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 auto;
  max-width: 100%;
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

:deep(.ts-popup-driver-val) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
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

:deep(.ts-popup-veh-icon svg) {
  max-height: 18px;
  width: auto;
  display: block;
}

.ts-sidebar-custom-veh-icon {
  width: 40px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 1.5px 2.5px rgba(15, 23, 42, 0.22));
}

.ts-sidebar-custom-veh-icon :deep(svg),
.ts-sidebar-custom-veh-icon :deep(img) {
  max-width: 38px;
  max-height: 34px;
  width: auto;
  height: auto;
  object-fit: contain;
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

.ts-member-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ts-veh-type-preview-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f0f7ff;
  border: 1px solid #bfdbfe;
  margin-bottom: 8px;
}

.ts-veh-type-preview-icon {
  width: 42px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border: 1px solid #dbeafe;
  border-radius: 6px;
  flex-shrink: 0;
  filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.16));
}

.ts-veh-type-preview-icon :deep(svg),
.ts-veh-type-preview-icon :deep(img) {
  max-width: 44px;
  max-height: 38px;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}

.ts-veh-type-preview-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ts-veh-type-preview-meta small {
  font-size: 11px;
  color: #64748b;
}

.ts-veh-type-preview-meta strong {
  font-size: 13px;
  color: #1e3a8a;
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

.ts-device-name {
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

.ts-device-leftcol {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 0 0 auto;
  margin-inline-end: 10px;
}

.ts-device-leftcol .ts-device-lefticon {
  margin-inline-end: 0 !important;
  margin-right: 0 !important;
  margin-left: 0 !important;
}

.ts-device-speed-under {
  margin-top: 4px;
  text-align: center;
  font-weight: 600;
  white-space: nowrap;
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

.ts-device-name-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 auto;
  max-width: 100%;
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

:deep(.ts-popup-driver-val) {
  display: inline-flex;
  align-items: center;
  gap: 6px;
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

:deep(.ts-popup-veh-icon svg) {
  max-height: 18px;
  width: auto;
  display: block;
}

.ts-sidebar-custom-veh-icon {
  width: 40px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  filter: drop-shadow(0 1.5px 2.5px rgba(15, 23, 42, 0.22));
}

.ts-sidebar-custom-veh-icon :deep(svg),
.ts-sidebar-custom-veh-icon :deep(img) {
  max-width: 38px;
  max-height: 34px;
  width: auto;
  height: auto;
  object-fit: contain;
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

.ts-member-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ts-veh-type-preview-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #f0f7ff;
  border: 1px solid #bfdbfe;
  margin-bottom: 8px;
}

.ts-veh-type-preview-icon {
  width: 42px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border: 1px solid #dbeafe;
  border-radius: 6px;
  flex-shrink: 0;
  filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.16));
}

.ts-veh-type-preview-icon :deep(svg),
.ts-veh-type-preview-icon :deep(img) {
  max-width: 44px;
  max-height: 38px;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}

.ts-veh-type-preview-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ts-veh-type-preview-meta small {
  font-size: 11px;
  color: #64748b;
}

.ts-veh-type-preview-meta strong {
  font-size: 13px;
  color: #1e3a8a;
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

.ts-device-name {
  padding-inline-end: 8px;
  box-sizing: border-box;
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 700;
  text-align: start;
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
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  row-gap: 2px;
  width: 100%;
}

.ts-foot-spacer {
  flex: 1;
}

.ts-device-menu {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ts-mini-fuel-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ts-card-btn {
  border: 0;
  background: transparent;
  min-width: 28px;
  height: 28px;
  padding: 4px;
  border-radius: 5px;
  color: #6c7a96;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s ease, background 0.15s ease;
}

.ts-card-btn .iconfont {
  font-size: 18px;
  line-height: 1;
}

.ts-card-btn:hover {
  color: #3b7aff;
  background: #eef4ff;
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
  width: 28px;
  margin-top: 9px;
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

.ts-export-gps-btn {
  height: 36px;
  padding: 0 13px;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(24, 39, 75, 0.12);
  color: #1e293b;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.ts-export-gps-btn:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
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

.ts-export-gps-modal {
  width: min(500px, 92vw);
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.28);
  border: 1px solid #e2e8f0;
  overflow: hidden;
  color: #0f172a;
}

.ts-export-gps-modal .ts-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px;
  background: #14213d;
  color: #ffffff;
  font-size: 14px;
}

.ts-export-gps-modal .ts-panel-close {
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

.ts-export-gps-modal .ts-fleet-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.ts-export-gps-modal .ts-fleet-field input {
  width: 100%;
  box-sizing: border-box;
  height: 36px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
}

.ts-export-gps-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px 16px;
}

.ts-export-gps-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 12px;
  color: #475569;
}

.ts-export-gps-meta > div {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.ts-export-gps-meta strong {
  color: #0f172a;
}

.ts-export-gps-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ts-export-gps-note {
  font-size: 11.5px;
  color: #334155;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 6px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ts-export-gps-chunk-warn {
  color: #9a3412;
  font-weight: 600;
}

.ts-export-gps-error {
  font-size: 12px;
  color: #b91c1c;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 6px;
  padding: 8px 10px;
}

.ts-export-gps-status {
  font-size: 12px;
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 6px;
  padding: 8px 10px;
  font-weight: 600;
}

.ts-export-gps-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.ts-btn-excel {
  background: #15803d !important;
  border-color: #15803d !important;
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
  overflow: visible;
  margin-top: 2px;
}
.ts-map-zoom-box .ts-zoom-btn:first-child {
  border-radius: 4px 4px 0 0;
}
.ts-map-zoom-box .ts-zoom-btn:last-child {
  border-radius: 0 0 4px 4px;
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

:deep(.leaflet-container),
:deep(.leaflet-popup-content),
:deep(.leaflet-tooltip) {
  font-family: var(--font-sans);
}

:deep(.ts-leaflet-popup) {
  min-width: 245px;
  font-family: var(--font-sans);
}

:deep(.ts-leaflet-popup:has(.ts-popup-dual-tanks)) {
  min-width: 436px;
  max-width: 92vw;
}

:deep(.leaflet-popup-content:has(.ts-popup-dual-tanks)) {
  width: auto !important;
  max-width: 92vw !important;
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

/* Monospace technical values matching main website JetBrains Mono */
.ts-coord-val,
.ts-drawer-imei {
  font-family: var(--font-mono);
}

/* RTL Top Header & Popovers */
.ts-web-main-frame.is-rtl {
  font-family: var(--font-arabic);
  letter-spacing: 0;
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
.ts-web-main-frame.is-rtl .ts-account-col.fleet-sidebar {
  border-right: 0;
  border-left: 1px solid #eef1f7;
}
.ts-web-main-frame.is-rtl .ts-mid-collapse-btn {
  right: auto;
  left: 0;
  border-radius: 0 6px 6px 0;
  transform: translateY(-50%) scaleX(-1);
}
.ts-web-main-frame.is-rtl .ts-mid-expand-btn {
  right: auto;
  left: auto;
  border-radius: 6px 0 0 6px;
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

/* =====================================================================
   FOX LOGO, PERSISTENT FUEL ALERTS, POPUP PILLS & FUEL TANK GAUGE
   ===================================================================== */
.ts-fox-logo {
  max-height: 44px;
  max-width: 144px;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
}

.ts-fuel-alerts-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-inline-end: 8px;
}
.ts-fuel-alert-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  padding: 0 9px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}
.ts-fuel-alert-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}
.ts-fuel-alert-btn.refuel .ts-fuel-alert-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #2eb886;
}
.ts-fuel-alert-btn.drop .ts-fuel-alert-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef4444;
}
.ts-fuel-alert-badge {
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
}
.ts-fuel-alert-btn.refuel .ts-fuel-alert-badge { background: #16a34a; }
.ts-fuel-alert-btn.drop .ts-fuel-alert-badge { background: #dc2626; }

@keyframes foxFuelPulseGreen {
  0%, 100% { box-shadow: 0 0 0 0 rgba(46, 184, 134, 0.75); transform: scale(1); }
  50% { box-shadow: 0 0 0 8px rgba(46, 184, 134, 0); transform: scale(1.04); }
}
@keyframes foxFuelPulseRed {
  0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.85); transform: scale(1); }
  50% { box-shadow: 0 0 0 9px rgba(239, 68, 68, 0); transform: scale(1.06); }
}
.ts-fuel-alert-btn.refuel.is-ringing {
  background: rgba(22, 163, 74, 0.32);
  border-color: #4ade80;
  animation: foxFuelPulseGreen 1.4s infinite;
}
.ts-fuel-alert-btn.drop.is-ringing {
  background: rgba(220, 38, 38, 0.42);
  border-color: #f87171;
  animation: foxFuelPulseRed 1.15s infinite;
}

.ts-fuel-alert-pop {
  width: 340px;
}
.ts-fuel-alert-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px;
  border-radius: 6px;
  margin-bottom: 6px;
  border: 1px solid #e5eaf3;
}
.ts-fuel-alert-row.refuel { background: #f0fdf4; border-color: #bbf7d0; }
.ts-fuel-alert-row.drop { background: #fef2f2; border-color: #fecaca; }
.ts-fuel-alert-info {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.ts-fuel-alert-info strong {
  display: block;
  font-size: 12px;
  color: #1f2d4d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ts-fuel-alert-info small {
  display: block;
  font-size: 11px;
  color: #5b6982;
}
.ts-ack-btn {
  padding: 4px 8px;
  font-size: 11px;
  white-space: nowrap;
}
.ts-btn-danger {
  background: #dc2626;
  color: #ffffff;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 600;
}
.ts-btn-danger:hover { background: #b91c1c; }

/* Popup Status & Color-Coded Tank Level Pills */
:deep(.ts-popup-pill) {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}
:deep(.ts-popup-pill.online) { background: #dcfce7; color: #15803d; }
:deep(.ts-popup-pill.idling) { background: #fef3c7; color: #b45309; }
:deep(.ts-popup-pill.parking) { background: #e0f2fe; color: #0369a1; }
:deep(.ts-popup-pill.offline) { background: #f1f5f9; color: #475569; }
:deep(.ts-popup-pill.fuel-good) { background: #dcfce7; color: #15803d; }
:deep(.ts-popup-pill.fuel-stale) { background: #fef3c7; color: #92400e; border: 1px solid #f59e0b; }
:deep(.ts-popup-pill.fuel-decreasing) { background: #ffedd5; color: #c2410c; }
:deep(.ts-popup-pill.fuel-critical) { background: #fee2e2; color: #b91c1c; }
:deep(.ts-popup-pill.fuel-unavailable) { background: #f1f5f9; color: #64748b; }

/* Compact Graphical Fuel Tank Visualization inside Vehicle Marker Popup */
:deep(.ts-popup-fuel-card) {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid #e2e8f0;
}
:deep(.ts-popup-tank-graphic) {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
}
:deep(.ts-popup-fuel-metrics) {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
:deep(.ts-popup-fuel-top) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 2px;
}
:deep(.ts-popup-fuel-pct) {
  font-size: 20px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
}
:deep(.ts-popup-fuel-line) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: #475569;
  line-height: 1.35;
}
:deep(.ts-popup-fuel-line strong) {
  color: #0f172a;
  font-weight: 700;
}

/* Reference-Inspired Prominent Vertical Colored Fuel Tank Gauge */
.ts-fuel-gauge-card {
  background: #f8fafc;
}
.ts-fuel-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.ts-fuel-status-pill {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}
.ts-fuel-status-pill.good { background: #dcfce7; color: #15803d; }
.ts-fuel-status-pill.decreasing { background: #ffedd5; color: #c2410c; }
.ts-fuel-status-pill.critical { background: #fee2e2; color: #b91c1c; }
.ts-fuel-status-pill.unavailable { background: #e2e8f0; color: #475569; }

.ts-fuel-gauge-layout {
  display: flex;
  align-items: stretch;
  gap: 12px;
}
.ts-fuel-tank-shell {
  position: relative;
  flex: 0 0 112px;
  height: 196px;
  border-radius: 18px;
  border: 3px solid #9aa4b2;
  background: #eceff4;
  overflow: hidden;
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.06);
}
.ts-fuel-tank-liquid {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  transition: height 0.45s ease, background-color 0.3s ease;
}
.ts-fuel-tank-liquid.good { background: linear-gradient(180deg, #34d399 0%, #2eb886 100%); }
.ts-fuel-tank-liquid.decreasing { background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 100%); }
.ts-fuel-tank-liquid.critical { background: linear-gradient(180deg, #f87171 0%, #ef4444 100%); }
.ts-fuel-tank-liquid.unavailable { background: transparent; }

.ts-fuel-tank-ticks {
  position: absolute;
  inset: 12px 6px 12px 6px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  pointer-events: none;
  z-index: 2;
}
.ts-fuel-tank-ticks span {
  font-size: 9px;
  font-weight: 700;
  color: #64748b;
  line-height: 1;
}
.ts-fuel-tank-readout {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  min-width: 74px;
  padding: 8px 8px;
  border-radius: 12px;
  background: rgba(38, 46, 58, 0.72);
  backdrop-filter: blur(2px);
  text-align: center;
  z-index: 3;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.18);
}
.ts-fuel-pct-big {
  display: block;
  color: #ffffff;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.3px;
}
.ts-fuel-liters-sub {
  display: block;
  color: #f1f5f9;
  font-size: 11px;
  font-weight: 600;
  margin-top: 3px;
  white-space: nowrap;
}

.ts-fuel-capacity-side {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.ts-fuel-cap-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: #64748b;
}
.ts-fuel-cap-stat strong { font-size: 12px; }
.ts-fuel-txt-good { color: #15803d; }
.ts-fuel-txt-decreasing { color: #c2410c; }
.ts-fuel-txt-critical { color: #b91c1c; }
.ts-fuel-txt-unavailable { color: #64748b; }

.ts-fuel-cap-actions {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.ts-fuel-cap-actions button {
  flex: 1;
  padding: 5px 8px;
  font-size: 11px;
}
.ts-fuel-real-note {
  margin-top: 6px;
  font-size: 10px;
  line-height: 1.35;
  color: #64748b;
}
.ts-active-only-ribbon {
  display: flex;
  align-items: center;
  padding: 6px 12px;
}

/* =====================================================================
   COMPACT VEHICLE-LIST FUEL TANK ILLUSTRATION, BELLS & MAP TOOLTIPS
   ===================================================================== */
.ts-mini-fuel-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: 1;
  min-width: 0;
}
.ts-mini-fuel-tank {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  margin-inline: 5px;
  border: 0;
  background: transparent;
  cursor: pointer;
  line-height: 1;
  flex-shrink: 0;
  transition: transform 0.14s ease;
}
.ts-mini-fuel-tank:hover {
  transform: scale(1.06);
}
.ts-mini-tank-svg {
  display: block;
  overflow: visible;
  filter: drop-shadow(0 1px 1.5px rgba(15, 23, 42, 0.14));
}
.ts-mini-tank-liters {
  font-size: 9.5px;
  font-weight: 700;
  color: #475569;
  white-space: nowrap;
}

/* Instant Bilingual Hover Tooltips for Right-Side Map Toolbar */
.ts-map-tip {
  position: relative;
}
.ts-map-tip::after {
  content: attr(data-tooltip);
  position: absolute;
  top: 50%;
  right: calc(100% + 10px);
  transform: translateY(-50%) translateX(4px);
  background: #14213d;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.25;
  padding: 5px 10px;
  border-radius: 5px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.14s ease, transform 0.14s ease;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.28);
  z-index: 2600;
}
.ts-map-tip:hover::after,
.ts-map-tip:focus-visible::after {
  opacity: 1;
  visibility: visible;
  transform: translateY(-50%) translateX(0);
}
.ts-web-main-frame.is-rtl .ts-map-tip::after {
  right: auto;
  left: calc(100% + 10px);
  transform: translateY(-50%) translateX(-4px);
}
.ts-web-main-frame.is-rtl .ts-map-tip:hover::after,
.ts-web-main-frame.is-rtl .ts-map-tip:focus-visible::after {
  transform: translateY(-50%) translateX(0);
}
/* Toolbox popper sub-tooltips open cleanly below & inside the map (never behind main rail) */
.ts-map-toolbox-anchor {
  position: relative;
  z-index: 30;
}
.ts-map-tip-bottom::after {
  top: calc(100% + 8px);
  right: 0;
  left: auto;
  transform: translateY(-3px);
}
.ts-map-tip-bottom:hover::after,
.ts-map-tip-bottom:focus-visible::after {
  transform: translateY(0);
}
.ts-web-main-frame.is-rtl .ts-map-tip-bottom::after {
  top: calc(100% + 8px);
  left: 0;
  right: auto;
  transform: translateY(-3px);
}
.ts-web-main-frame.is-rtl .ts-map-tip-bottom:hover::after,
.ts-web-main-frame.is-rtl .ts-map-tip-bottom:focus-visible::after {
  transform: translateY(0);
}

.ts-mini-fuel-bell {
  color: #9ba5b7 !important;
  transition: color 0.15s ease, transform 0.15s ease;
}
.ts-mini-fuel-bell:hover {
  color: #475569 !important;
}
@keyframes foxBellShake {
  0%, 100% { transform: rotate(0deg) scale(1); }
  15% { transform: rotate(16deg) scale(1.12); }
  30% { transform: rotate(-16deg) scale(1.12); }
  45% { transform: rotate(12deg) scale(1.08); }
  60% { transform: rotate(-12deg) scale(1.08); }
  75% { transform: rotate(6deg) scale(1.04); }
}
.ts-navbar-header.ts-navbar-minimal {
  height: 40px;
  min-height: 40px;
  padding: 0 12px;
  background: #14213d;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

@keyframes tsFuelPulseGreen {
  0%, 100% { opacity: 1; transform: scale(1); filter: drop-shadow(0 0 2px rgba(22, 163, 74, 0.35)); }
  50% { opacity: 0.45; transform: scale(1.12); filter: drop-shadow(0 0 6px rgba(22, 163, 74, 0.85)); }
}
@keyframes tsFuelPulseRed {
  0%, 100% { opacity: 1; transform: scale(1); filter: drop-shadow(0 0 2px rgba(220, 38, 38, 0.35)); }
  50% { opacity: 0.45; transform: scale(1.12); filter: drop-shadow(0 0 6px rgba(220, 38, 38, 0.85)); }
}
.ts-mini-fuel-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}
.ts-mini-fuel-bell.ts-fuel-indicator {
  width: auto !important;
  min-width: 0;
  height: 24px;
  padding: 0 6px;
  border-radius: 5px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}
.ts-fuel-ind-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.01em;
}
.ts-mini-fuel-bell.refuel.is-ringing {
  color: #16a34a !important;
  background: rgba(22, 163, 74, 0.1) !important;
}
.ts-mini-fuel-bell.refuel.is-ringing .ts-fuel-ind-svg {
  color: #16a34a;
  animation: tsFuelPulseGreen 1.35s ease-in-out infinite;
}
.ts-mini-fuel-bell.drop.is-ringing {
  color: #dc2626 !important;
  background: rgba(220, 38, 38, 0.1) !important;
}
.ts-mini-fuel-bell.drop.is-ringing .ts-fuel-ind-svg {
  color: #dc2626;
  animation: tsFuelPulseRed 1.15s ease-in-out infinite;
}
.ts-fuel-indicator {
  position: relative;
}
.ts-fuel-indicator.refuel:hover {
  color: #16a34a !important;
  background: rgba(22, 163, 74, 0.1) !important;
}
.ts-fuel-indicator.drop:hover {
  color: #dc2626 !important;
  background: rgba(220, 38, 38, 0.1) !important;
}
.ts-fuel-ind-svg {
  display: block;
  flex-shrink: 0;
}

/* Draggable Vertical Resize Handle for Account List */
.ts-account-resizer {
  flex: 0 0 7px;
  width: 7px;
  height: 100%;
  cursor: col-resize;
  position: relative;
  z-index: 16;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  user-select: none;
  touch-action: none;
  transition: background 0.15s ease;
}
.ts-account-resizer:hover,
.ts-account-resizer.is-dragging {
  background: rgba(59, 122, 255, 0.14);
}
.ts-resizer-grip {
  width: 2px;
  height: 36px;
  border-radius: 999px;
  background: #cbd5e1;
  transition: background 0.15s ease, width 0.15s ease, height 0.15s ease;
}
.ts-account-resizer:hover .ts-resizer-grip,
.ts-account-resizer.is-dragging .ts-resizer-grip {
  width: 3px;
  height: 48px;
  background: #3b7aff;
}

/* =====================================================================
   UNIFIED ACCOUNT NAVIGATION, BREADCRUMB & SUBGROUP DEVICE LIST REDESIGN
   ===================================================================== */
.ts-account-col-header,
.ts-breadcrumb-bar {
  border-bottom: 1px solid #edf1f7;
  margin-bottom: 10px;
  background: #fbfcfe;
  padding: 0 12px;
  gap: 8px;
}

.ts-col-meta-pill {
  flex-shrink: 0;
  min-width: 24px;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: #eef2f9;
  color: #475569;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.ts-col-meta-pill.is-primary {
  background: #e6f0ff;
  color: #1d4ed8;
}

/* Hierarchical Account Tree */
.ts-account-tree-scroll {
  padding: 2px 8px 14px;
}
.ts-tree-row {
  height: 34px;
  padding: 0 8px;
  border-radius: 6px;
  gap: 6px;
  position: relative;
  border-inline-start: 3px solid transparent;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.ts-tree-parent {
  font-weight: 700;
  color: #1e293b;
  background: #f8fafd;
  margin-bottom: 4px;
}
.ts-tree-parent:hover {
  background: #eef4ff;
}
.ts-tree-row.active {
  background: #edf4ff;
  color: #14213d;
  font-weight: 700;
  border-inline-start-color: #2563eb;
}
.ts-tree-children {
  padding-inline-start: 14px;
  margin-inline-start: 12px;
  border-inline-start: 1.5px solid #e2e8f2;
  padding-left: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ts-web-main-frame.is-rtl .ts-tree-children {
  padding-left: 0;
  padding-right: 0;
  padding-inline-start: 14px;
}
.ts-acc-badge {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ts-acc-badge .iconfont {
  font-size: 14px;
  line-height: 1;
}
.ts-acc-badge.gold {
  background: rgba(245, 158, 11, 0.14);
  color: #d97706;
}
.ts-acc-badge.blue {
  background: rgba(14, 165, 233, 0.12);
  color: #0284c7;
}
.ts-tree-label {
  flex: 1 1 auto;
  min-width: 0;
  text-align: start;
}
.ts-tree-count-pill {
  flex-shrink: 0;
  min-width: 24px;
  height: 19px;
  padding: 0 6px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}
.ts-tree-row.active .ts-tree-count-pill {
  background: #2563eb;
  color: #ffffff;
}
.ts-tree-count-pill.is-parent {
  background: #e2e8f0;
  color: #1e293b;
}
.ts-tree-parent.active .ts-tree-count-pill.is-parent {
  background: #14213d;
  color: #ffffff;
}

/* Breadcrumb Navigation Bar */
.ts-breadcrumb-nav {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
}
.ts-crumb-item {
  border: 0;
  background: transparent;
  padding: 3px 6px;
  border-radius: 5px;
  font-size: 13px;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.ts-crumb-item.is-parent {
  color: #2563eb;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease;
}
.ts-crumb-item.is-parent:hover {
  background: #e8f1ff;
  color: #1d4ed8;
}
.ts-crumb-item.is-current {
  color: #14213d;
  font-weight: 700;
  min-width: 0;
}
.ts-crumb-item.is-scope {
  color: #64748b;
  font-weight: 600;
  font-size: 12px;
  min-width: 0;
}
.ts-crumb-sep {
  color: #94a3b8;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
  line-height: 1;
}

/* Subgroup Accordion Headers (Sticky only when multiple subgroups are displayed) */
.ts-group-block + .ts-group-block {
  margin-top: 8px;
}
.ts-group-header {
  height: 36px;
  min-height: 36px;
  padding: 0 8px;
  background: #f1f5fb;
  border: 1px solid #e4ebf5;
  border-radius: 6px;
  transition: background 0.14s ease, border-color 0.14s ease;
}
.ts-group-header:hover {
  background: #e8effa;
  border-color: #d4e0f2;
}
.ts-group-header.is-sticky {
  position: sticky;
  top: 0;
  z-index: 6;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.06);
}
.ts-group-left {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
}
.ts-subgroup-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.ts-subgroup-dot.blue {
  background: #0ea5e9;
}
.ts-subgroup-dot.gold {
  background: #f59e0b;
}
.ts-group-title-txt {
  font-size: 12.5px;
  font-weight: 700;
  color: #1e293b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ts-group-count-badge {
  flex-shrink: 0;
  min-width: 22px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid #d9e2ef;
  color: #334155;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.ts-focus-sub-btn {
  font-size: 13px;
  font-weight: 700;
  color: #2563eb;
}
.ts-focus-sub-btn:hover {
  background: #e0edff;
  color: #1d4ed8;
}

/* Single-Panel 3-Level Drill-Down Styles */
.ts-drill-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}
.ts-drill-header {
  height: 42px;
  min-height: 42px;
  padding: 0 10px;
  gap: 6px;
}
.ts-drill-back-btn {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border: 1px solid #dce4f2;
  border-radius: 6px;
  background: #ffffff;
  color: #334155;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.ts-drill-back-btn:hover {
  background: #edf4ff;
  border-color: #93c5fd;
  color: #1d4ed8;
}
.ts-drill-stage {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.ts-drill-scroll {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ts-drill-card {
  width: 100%;
  border: 1px solid #e6ecf5;
  border-inline-start: 3px solid transparent;
  background: #ffffff;
  border-radius: 7px;
  padding: 9px 10px;
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  text-align: start;
  transition: background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.ts-drill-card:hover {
  background: #f5f9ff;
  border-color: #cbdcf5;
  box-shadow: 0 1px 4px rgba(37, 99, 235, 0.06);
}
.ts-drill-card.active {
  background: #edf4ff;
  border-color: #bfd7fe;
  border-inline-start-color: #2563eb;
}
.ts-drill-card.is-main-account {
  padding: 12px 11px;
  background: #fbfcfe;
  border-color: #dce6f5;
}
.ts-drill-card.is-main-account:hover {
  background: #f0f6ff;
  border-color: #93c5fd;
}
.ts-drill-badge {
  width: 28px;
  height: 28px;
  border-radius: 7px;
}
.ts-drill-badge .iconfont {
  font-size: 16px;
}
.ts-drill-card-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ts-drill-card-title {
  font-size: 13px;
  font-weight: 700;
  color: #14213d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ts-drill-card-sub {
  font-size: 11.5px;
  font-weight: 500;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ts-drill-chevron {
  color: #94a3b8;
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
  flex-shrink: 0;
  transition: color 0.14s ease, transform 0.14s ease;
}
.ts-drill-card:hover .ts-drill-chevron {
  color: #2563eb;
  transform: translateX(2px);
}
.ts-web-main-frame.is-rtl .ts-drill-card:hover .ts-drill-chevron {
  transform: translateX(-2px);
}

/* Refined Vehicle Row States */
.ts-device-cont {
  border-inline-start: 3px solid transparent;
  transition: background 0.14s ease, border-color 0.14s ease;
}
.ts-device-cont:hover {
  background: #f7faff;
}
.ts-device-cont.active {
  background: #edf4ff;
  border-inline-start-color: #2563eb;
}

/* Fuel Refuel (Up) / Leak (Down) Indicators Beside Vehicle Names */
.ts-device-top {
  flex-wrap: wrap;
  row-gap: 4px;
}
.ts-fuel-arrow-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.ts-fuel-arrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
  border: 1px solid transparent;
}
.ts-fuel-arrow-pill.is-refuel {
  background: #ecfdf5;
  color: #15803d;
  border-color: #86efac;
}
.ts-fuel-arrow-pill.is-leak {
  background: #fef2f2;
  color: #b91c1c;
  border-color: #fca5a5;
}

/* + Add Account / + Add Subgroup / + Add Member Controls */
.ts-drill-add-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1.5px dashed #3b82f6;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}
.ts-drill-add-btn:hover {
  background: #dbeafe;
  border-color: #2563eb;
}
.ts-drill-add-plus {
  font-size: 16px;
  line-height: 1;
}
.ts-member-action-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ts-add-member-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: 1;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease;
}
.ts-add-member-btn:hover {
  background: #1d4ed8;
}
.ts-form-error-banner {
  padding: 8px 10px;
  margin-bottom: 10px;
  border-radius: 8px;
  border: 1px solid #fca5a5;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12px;
  font-weight: 600;
}
.ts-local-storage-note {
  padding: 8px 10px;
  margin-bottom: 12px;
  border-radius: 8px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1e40af;
  font-size: 11.5px;
  line-height: 1.45;
}
.ts-live-sync-banner {
  margin: 6px 10px 4px;
  padding: 7px 10px;
  border-radius: 8px;
  font-size: 11.5px;
  line-height: 1.4;
  border: 1px solid #fcd34d;
  background: #fffbeb;
  color: #92400e;
}
.ts-live-sync-banner.is-error {
  border-color: #fca5a5;
  background: #fef2f2;
  color: #991b1b;
}
.ts-live-sync-banner-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 2px;
}
.ts-live-sync-badge {
  font-weight: 700;
  font-size: 11px;
}
.ts-live-sync-time {
  font-size: 10.5px;
  font-weight: 600;
  opacity: 0.9;
}
.ts-live-sync-reason {
  font-size: 11px;
  opacity: 0.95;
}
:deep(.ts-popup-stale-pill) {
  display: inline-block;
  margin-inline-start: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid #f59e0b;
  background: #fef3c7;
  color: #92400e;
  font-size: 10px;
  font-weight: 700;
  vertical-align: middle;
}

/* Default Expanded Account Hierarchy Tree (Accounts -> Sub-Accounts -> Vehicles) */
.ts-hier-scroll {
  gap: 8px;
}

.ts-hier-account-block {
  display: flex;
  flex-direction: column;
  border: 1px solid #dbe4f0;
  border-radius: 10px;
  background: #ffffff;
  overflow: hidden;
}

.ts-hier-account-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 10px;
  background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
  border-bottom: 1px solid #e2e8f0;
  cursor: pointer;
  user-select: none;
  transition: background 0.15s ease;
}

.ts-hier-account-header.collapsed {
  border-bottom-color: transparent;
}

.ts-hier-account-header:hover {
  background: #eff6ff;
}

.ts-hier-caret {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  font-size: 12px;
  color: #475569;
  flex-shrink: 0;
  transition: transform 0.16s ease;
}

.ts-hier-caret.collapsed {
  transform: rotate(-90deg);
}

.ts-web-main-frame.is-rtl .ts-hier-caret.collapsed {
  transform: rotate(90deg);
}

.ts-hier-open-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}

.ts-hier-open-btn:hover {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #1d4ed8;
}

.ts-hier-subgroups {
  display: flex;
  flex-direction: column;
  padding: 6px 8px 8px;
  gap: 6px;
  background: #ffffff;
}

.ts-hier-sub-block {
  display: flex;
  flex-direction: column;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fafcff;
  overflow: hidden;
}

.ts-hier-sub-header {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 8px;
  cursor: pointer;
  user-select: none;
  transition: background 0.14s ease;
}

.ts-hier-sub-header:hover {
  background: #eff6ff;
}

.ts-hier-sub-header.active {
  background: #e0ecff;
}

.ts-hier-sub-badge {
  width: 24px;
  height: 24px;
  font-size: 12px;
  border-radius: 6px;
  flex-shrink: 0;
}

.ts-hier-sub-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 700;
  color: #1e293b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ts-hier-vehicles {
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 2px 0 0;
  border-top: 1px solid #eef2f7;
  background: #ffffff;
}

.ts-web-main-frame.is-rtl .ts-hier-vehicles {
  padding: 2px 0 0;
}

.ts-hier-full-card:last-of-type {
  border-bottom: 0;
}

.ts-hier-full-card .ts-device-cont {
  padding: 6px 6px 10px 8px;
}

.ts-hier-full-card .ts-device-center {
  min-width: 0;
  overflow: hidden;
}

.ts-hier-vehicle-row {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #334155;
  font-size: 12.5px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}

.ts-web-main-frame.is-rtl .ts-hier-vehicle-row {
  text-align: right;
}

.ts-hier-vehicle-row:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.ts-hier-vehicle-row.active {
  background: #eff6ff;
  color: #1d4ed8;
  font-weight: 700;
}

.ts-hier-veh-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #94a3b8;
  flex-shrink: 0;
}

.ts-hier-veh-dot.online {
  background: #16a34a;
}

.ts-hier-veh-dot.idling {
  background: #f59e0b;
}

.ts-hier-veh-dot.parking {
  background: #64748b;
}

.ts-hier-veh-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ts-hier-veh-plate {
  font-size: 10.5px;
  padding: 0 5px;
}

.ts-hier-empty {
  padding: 6px 8px;
  font-size: 11.5px;
  color: #94a3b8;
  font-style: italic;
}
</style>

<style>
body.ts-col-resizing,
body.ts-col-resizing * {
  cursor: col-resize !important;
  user-select: none !important;
  -webkit-user-select: none !important;
}
</style>
