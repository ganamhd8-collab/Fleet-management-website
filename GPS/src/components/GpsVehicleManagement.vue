<template>
  <div class="vm-wrap" :dir="isRtl ? 'rtl' : 'ltr'" data-testid="vehicle-management-view">
    <!-- Top Header & Add New Vehicle CTA -->
    <div class="vm-header">
      <div>
        <div class="vm-title-row">
          <h2>{{ isRtl ? 'إدارة المركبات' : 'Vehicle Management' }}</h2>
          <span class="vm-badge-local">{{ isRtl ? 'الأسطول الفعلي · التعديلات محفوظة محليًا' : 'Live Fleet · Customizations Saved Locally' }}</span>
        </div>
        <p class="vm-sub">
          {{ isRtl
            ? 'عرض المركبات المسجلة وتعديل الاسم ورقم اللوحة والشعار محليًا في هذا المتصفح.'
            : 'View registered fleet vehicles and customize names, plate numbers, and vehicle icons locally in this browser.' }}
        </p>
      </div>
      <button v-if="allowAdd" type="button" class="vm-btn primary" data-testid="add-vehicle-btn" @click="emit('open-add')">
        <GpsIcon name="plus" :size="15" />
        <span>{{ isRtl ? 'إضافة مركبة جديدة' : 'Add New Vehicle' }}</span>
      </button>
    </div>

    <!-- KPI Strip -->
    <section class="vm-kpis">
      <div class="vm-kpi">
        <small>Total Registered</small>
        <b>{{ vehicles.length }}</b>
        <span>{{ activeVehicles.length }} active · {{ archivedVehicles.length }} archived</span>
      </div>
      <div class="vm-kpi green">
        <small>Online Now</small>
        <b>{{ onlineCount }}</b>
        <span>connected GPS trackers</span>
      </div>
      <div class="vm-kpi blue">
        <small>Moving</small>
        <b>{{ movingCount }}</b>
        <span>active on road</span>
      </div>
      <div class="vm-kpi amber">
        <small>Fleet Groups</small>
        <b>{{ allGroups.length }}</b>
        <span>configured groups</span>
      </div>
    </section>

    <!-- Search & Filter Bar -->
    <section class="vm-toolbar">
      <div class="vm-toolbar-left">
        <div class="vm-tabs" role="tablist">
          <button type="button" :class="{ on: statusTab === 'active' }" @click="statusTab = 'active'">
            Active ({{ activeVehicles.length }})
          </button>
          <button type="button" :class="{ on: statusTab === 'archived' }" data-testid="vm-tab-archived" @click="statusTab = 'archived'">
            Archived ({{ archivedVehicles.length }})
          </button>
          <button type="button" :class="{ on: statusTab === 'all' }" @click="statusTab = 'all'">
            All ({{ vehicles.length }})
          </button>
        </div>

        <select v-model="groupFilter" class="vm-select" aria-label="Filter by group">
          <option value="all">All Groups</option>
          <option v-for="g in allGroups" :key="g" :value="g">{{ g }}</option>
        </select>

        <label class="vm-search">
          <GpsIcon name="search" :size="14" class="vm-search-ico" />
          <input v-model="search" type="text" placeholder="Search name, plate, driver, type, group..." data-testid="vm-search-input" />
        </label>
      </div>
      <button
        v-if="hasCustomEdits"
        type="button"
        class="vm-btn ghost sm"
        data-testid="vm-reset-fleet-btn"
        @click="resetConfirmOpen = true"
      >
        <GpsIcon name="reset" :size="13" />
        <span>{{ isRtl ? 'استعادة الافتراضي' : 'Reset Customizations' }}</span>
      </button>
    </section>

    <!-- Vehicles Table -->
    <div class="vm-card">
      <div class="vm-table-wrap">
        <table class="vm-table" data-testid="vm-vehicles-table">
          <thead>
            <tr>
              <th>Logo</th>
              <th>Vehicle Name</th>
              <th>Plate Number</th>
              <th>Driver</th>
              <th>Vehicle Type</th>
              <th>Fleet Group</th>
              <th>Online Status</th>
              <th>Movement Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="v in filteredVehicles" :key="v.imei" :class="{ archived: v.archived }" :data-vehicle-row="v.imei">
              <td>
                <div class="vm-logo-cell" :style="{ '--vm-accent': v.iconColor || '#236CA6' }">
                  <span v-html="renderLogo(v.iconCategory || v.type, `tbl-${v.imei}`)"></span>
                </div>
              </td>
              <td>
                <div class="vm-name-cell">
                  <b>{{ v.name }}</b>
                  <small v-if="v.description">{{ v.description }}</small>
                  <span v-if="v.archived" class="vm-tag archived">Archived</span>
                </div>
              </td>
              <td><span class="vm-plate">{{ v.plate }}</span></td>
              <td>
                <div class="vm-driver-cell">
                  <b>{{ v.driver || 'Unassigned' }}</b>
                  <small v-if="v.driverPhone">{{ v.driverPhone }}</small>
                </div>
              </td>
              <td>{{ v.type }}</td>
              <td>{{ v.group }}</td>
              <td>
                <span class="vm-tag" :class="liveOf(v.imei).online ? 'online' : 'offline'">
                  {{ liveOf(v.imei).online ? 'Online' : 'Offline' }}
                </span>
              </td>
              <td>
                <span class="vm-tag" :class="liveOf(v.imei).movement === 'Moving' ? 'moving' : 'parked'">
                  {{ liveOf(v.imei).movement === 'Moving' ? 'Moving' : 'Parked' }}
                </span>
              </td>
              <td>
                <div class="vm-actions">
                  <button type="button" class="vm-btn sm secondary" :data-edit-vehicle="v.imei" @click="emit('open-edit', v)">
                    Edit
                  </button>
                  <button
                    v-if="!v.archived"
                    type="button"
                    class="vm-btn sm danger"
                    :data-delete-vehicle="v.imei"
                    @click="confirmTarget = v"
                  >
                    Archive
                  </button>
                  <button
                    v-else
                    type="button"
                    class="vm-btn sm success"
                    :data-restore-vehicle="v.imei"
                    @click="emit('restore-vehicle', v.imei)"
                  >
                    Restore
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!filteredVehicles.length">
              <td colspan="9" class="vm-empty">No vehicles match the selected filter.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Archive Confirmation Dialog (Preserves Historical Data) -->
    <div v-if="confirmTarget" class="vm-backdrop" @click.self="confirmTarget = null">
      <div class="vm-modal sm" role="dialog" aria-modal="true" data-testid="vm-archive-dialog">
        <div class="vm-modal-head">
          <h3>Archive Vehicle?</h3>
          <button type="button" class="vm-x" @click="confirmTarget = null">✕</button>
        </div>
        <div class="vm-confirm-body">
          <p>
            Are you sure you want to archive <b>{{ confirmTarget.name }}</b> ({{ confirmTarget.plate }})?
          </p>
          <p class="vm-note">
            The vehicle will be deactivated from active fleet lists and live map monitoring, while <b>all existing historical trips, mileage, stops, and alert records remain preserved</b> in reports. You can restore it anytime from the Archived tab.
          </p>
        </div>
        <div class="vm-modal-foot">
          <button type="button" class="vm-btn secondary" @click="confirmTarget = null">Cancel</button>
          <button type="button" class="vm-btn danger" data-testid="vm-confirm-archive-btn" @click="confirmArchive">
            Archive Vehicle
          </button>
        </div>
      </div>
    </div>

    <!-- Explicit Reset Sample Fleet Confirmation Dialog (Protects User Customizations) -->
    <div v-if="resetConfirmOpen" class="vm-backdrop" @click.self="resetConfirmOpen = false">
      <div class="vm-modal sm" role="dialog" aria-modal="true" data-testid="vm-reset-dialog">
        <div class="vm-modal-head">
          <h3>Reset Custom Vehicle Settings?</h3>
          <button type="button" class="vm-x" @click="resetConfirmOpen = false">✕</button>
        </div>
        <div class="vm-confirm-body">
          <p>
            This will overwrite all custom vehicle names, driver details, logos, and added vehicles saved in this browser and restore the default sample fleet.
          </p>
          <p class="vm-note">
            Your custom changes are never reset automatically — please confirm if you really want to discard them.
          </p>
        </div>
        <div class="vm-modal-foot">
          <button type="button" class="vm-btn secondary" @click="resetConfirmOpen = false">Keep My Settings</button>
          <button type="button" class="vm-btn danger" data-testid="vm-confirm-reset-btn" @click="confirmReset">
            Confirm Reset
          </button>
        </div>
      </div>
    </div>

    <!-- Feedback Toast -->
    <div v-if="notice" class="vm-toast" role="status" data-testid="vm-toast">✓ {{ notice }}</div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { buildEgyptian3dSidebarSvg } from '../utils/egyptian3dSidebarIcons.js';
import GpsIcon from './GpsIcon.vue';

const props = defineProps({
  vehicles: { type: Array, required: true },
  liveStates: { type: Object, required: true },
  hasCustomEdits: { type: Boolean, default: false },
  notice: { type: String, default: '' },
  isRtl: { type: Boolean, default: false },
  allowAdd: { type: Boolean, default: false },
});

const emit = defineEmits(['open-add', 'open-edit', 'archive-vehicle', 'restore-vehicle', 'reset-registry']);

const statusTab = ref('active');
const groupFilter = ref('all');
const search = ref('');
const confirmTarget = ref(null);
const resetConfirmOpen = ref(false);

const activeVehicles = computed(() => props.vehicles.filter((v) => !v.archived));
const archivedVehicles = computed(() => props.vehicles.filter((v) => v.archived));
const allGroups = computed(() => [...new Set(props.vehicles.map((v) => v.group).filter(Boolean))].sort());

const liveOf = (imei) => props.liveStates[imei] || { online: false, movement: 'Parked' };
const onlineCount = computed(() => activeVehicles.value.filter((v) => liveOf(v.imei).online).length);
const movingCount = computed(() => activeVehicles.value.filter((v) => liveOf(v.imei).online && liveOf(v.imei).movement === 'Moving').length);

const filteredVehicles = computed(() => {
  const q = search.value.trim().toLowerCase();
  return props.vehicles.filter((v) => {
    if (statusTab.value === 'active' && v.archived) return false;
    if (statusTab.value === 'archived' && !v.archived) return false;
    if (groupFilter.value !== 'all' && v.group !== groupFilter.value) return false;
    if (q) {
      return [v.name, v.plate, v.driver || '', v.driverPhone || '', v.type, v.group, v.description || ''].some((s) =>
        String(s).toLowerCase().includes(q)
      );
    }
    return true;
  });
});

function renderLogo(cat, hint) {
  return buildEgyptian3dSidebarSvg(cat, hint);
}

function confirmArchive() {
  if (!confirmTarget.value) return;
  emit('archive-vehicle', confirmTarget.value.imei);
  confirmTarget.value = null;
}

function confirmReset() {
  resetConfirmOpen.value = false;
  emit('reset-registry');
}
</script>

<style scoped>
.vm-wrap { display: flex; flex-direction: column; gap: 18px; }
.vm-header { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 12px; }
.vm-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.vm-title-row h2 { margin: 0; font-size: 20px; font-weight: 600; color: var(--awa-ink, #14213D); letter-spacing: -0.02em; }
.vm-badge-local { font-size: 11px; font-weight: 500; color: var(--awa-warning-ink, #8C5A08); background: var(--awa-warning-bg, #FEF6E6); border: 1px solid var(--awa-warning-border, #F3D497); padding: 2px 10px; border-radius: 999px; }
.vm-sub { margin: 4px 0 0; font-size: 13px; color: var(--awa-ink-muted, #52617A); }

/* Unified Hairline Metric Strip */
.vm-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0; background: var(--awa-surface, #fff); border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); box-shadow: var(--awa-shadow-card); overflow: hidden; }
.vm-kpi { background: transparent; border: 0; border-inline-start: 1px solid var(--awa-line, #E6EBF1); padding: 16px 18px; display: flex; flex-direction: column; gap: 4px; transition: background .14s ease; }
.vm-kpi:first-child { border-inline-start: 0; }
.vm-kpi:hover { background: var(--awa-surface-soft, #F4F6F9); }
.vm-kpi small { font-size: 12px; font-weight: 500; color: var(--awa-ink-muted, #52617A); }
.vm-kpi b { font-size: 23px; font-weight: 600; color: var(--awa-ink, #14213D); font-variant-numeric: tabular-nums; letter-spacing: -0.025em; line-height: 1.15; }
.vm-kpi span { font-size: 11.5px; color: var(--awa-slate, #7B8A9E); }
.vm-kpi.green b { color: var(--awa-success-ink, #1B6346); } .vm-kpi.blue b { color: var(--awa-ocean-strong, #236CA6); } .vm-kpi.amber b { color: var(--awa-warning-ink, #8C5A08); }

.vm-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; background: var(--awa-surface, #fff); border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); padding: 12px 16px; box-shadow: var(--awa-shadow-card); }
.vm-toolbar-left { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; flex: 1; }
.vm-tabs { display: inline-flex; background: var(--awa-surface-soft, #F4F6F9); border: 1px solid var(--awa-line, #E6EBF1); border-radius: 10px; padding: 2px; gap: 2px; }
.vm-tabs button { border: 0; background: transparent; padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 600; color: var(--awa-ink-muted, #52617A); cursor: pointer; }
.vm-tabs button.on { background: var(--awa-ocean-strong, #236CA6); color: #fff; }
.vm-select { height: 36px; border-radius: 10px; border: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface, #fff); color: var(--awa-ink, #14213D); padding: 0 10px; font-size: 13px; font-weight: 500; }
.vm-search { display: inline-flex; align-items: center; gap: 7px; height: 36px; border-radius: 10px; border: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface, #fff); padding: 0 10px; flex: 1; min-width: 200px; max-width: 320px; }
.vm-search-ico { color: var(--awa-slate, #7B8A9E); flex-shrink: 0; }
.vm-search input { border: 0; outline: 0; background: transparent; width: 100%; font-size: 13px; color: var(--awa-ink, #14213D); }

.vm-card { background: var(--awa-surface, #fff); border: 1px solid var(--awa-line, #E6EBF1); border-radius: var(--awa-radius-card, 14px); overflow: hidden; box-shadow: var(--awa-shadow-card); }
.vm-table-wrap { overflow-x: auto; }
.vm-table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.vm-table th { text-align: start; padding: 11px 14px; font-size: 12px; font-weight: 500; color: var(--awa-ink-muted, #52617A); background: transparent; border-bottom: 1px solid var(--awa-line, #E6EBF1); white-space: nowrap; }
.vm-table td { padding: 11px 14px; border-bottom: 1px solid var(--awa-line-soft, #EFF3F7); vertical-align: middle; color: var(--awa-ink, #14213D); }
.vm-table tr.archived { opacity: 0.68; }
.vm-logo-cell { width: 42px; height: 36px; border-radius: 9px; background: #fff; border: 2px solid var(--vm-accent, #236CA6); display: flex; align-items: center; justify-content: center; overflow: hidden; }
.vm-name-cell { display: flex; flex-direction: column; gap: 2px; }
.vm-name-cell b { font-size: 13px; font-weight: 700; }
.vm-name-cell small { font-size: 11.5px; color: var(--awa-ink-muted, #4A5872); }
.vm-driver-cell { display: flex; flex-direction: column; gap: 1px; }
.vm-driver-cell b { font-size: 12.5px; font-weight: 600; }
.vm-driver-cell small { font-size: 11px; color: var(--awa-ink-muted, #4A5872); font-variant-numeric: tabular-nums; }
.vm-plate { display: inline-block; padding: 2px 8px; border-radius: 6px; background: var(--awa-surface-soft, #F8FAFC); border: 1px solid var(--awa-line, #DDE3EA); font-size: 11.5px; font-weight: 700; color: var(--awa-ink, #14213D); white-space: nowrap; }
.vm-tag { display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
.vm-tag.online { background: var(--awa-success-bg, #E6F5EE); color: var(--awa-success-ink, #1E6A4C); }
.vm-tag.offline { background: var(--awa-danger-bg, #FCECEB); color: var(--awa-danger-ink, #8B2621); }
.vm-tag.moving { background: var(--awa-success-bg, #E6F5EE); color: var(--awa-success-ink, #1E6A4C); }
.vm-tag.parked { background: var(--awa-warning-bg, #FDF4E3); color: var(--awa-warning-ink, #8A5B0B); }
.vm-tag.archived { background: var(--awa-mist, #EEF2F6); color: var(--awa-ink-muted, #4A5872); align-self: flex-start; margin-top: 2px; }
.vm-actions { display: flex; align-items: center; gap: 6px; }
.vm-empty { text-align: center; padding: 28px; color: var(--awa-ink-muted, #4A5872); }

.vm-btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: var(--awa-radius-btn, 10px); border: 1px solid var(--awa-line, #DDE3EA); background: var(--awa-surface, #fff); color: var(--awa-ink, #14213D); font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.vm-btn.sm { padding: 5px 10px; font-size: 12px; border-radius: 8px; }
.vm-btn.primary { background: var(--awa-ocean-strong, #236CA6); border-color: var(--awa-ocean-strong, #236CA6); color: #fff; }
.vm-btn.primary:hover { background: var(--awa-ocean-hover, #1D5A8A); }
.vm-btn.secondary:hover { background: var(--awa-surface-soft, #F8FAFC); border-color: var(--awa-ocean, #2A7EBD); }
.vm-btn.danger { background: var(--awa-danger-bg, #FCECEB); border-color: var(--awa-danger-border, #F4B8B4); color: var(--awa-danger-ink, #8B2621); }
.vm-btn.success { background: var(--awa-success-bg, #E6F5EE); border-color: var(--awa-success-border, #A7DFC5); color: var(--awa-success-ink, #1E6A4C); }
.vm-btn.ghost { border-color: transparent; background: transparent; color: var(--awa-ink-muted, #4A5872); }

.vm-backdrop { position: fixed; inset: 0; background: rgba(11, 18, 32, 0.62); backdrop-filter: blur(2px); z-index: 1600; display: flex; align-items: center; justify-content: center; padding: 16px; }
.vm-modal { width: 460px; max-width: 100%; background: var(--awa-surface, #fff); border: 1px solid var(--awa-line, #DDE3EA); border-radius: var(--awa-radius-panel, 16px); box-shadow: var(--awa-shadow-modal); overflow: hidden; }
.vm-modal-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-bottom: 1px solid var(--awa-line, #DDE3EA); background: var(--awa-surface-soft, #F8FAFC); }
.vm-modal-head h3 { margin: 0; font-size: 16px; font-weight: 700; color: var(--awa-ink, #14213D); }
.vm-x { border: 0; background: transparent; font-size: 16px; color: var(--awa-ink-muted, #4A5872); cursor: pointer; }
.vm-confirm-body { padding: 16px 18px; display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--awa-ink, #14213D); }
.vm-confirm-body p { margin: 0; line-height: 1.5; }
.vm-note { font-size: 12px; color: var(--awa-ink-muted, #4A5872); background: var(--awa-surface-soft, #F8FAFC); padding: 10px 12px; border-radius: 10px; border: 1px solid var(--awa-line, #DDE3EA); }
.vm-modal-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 18px; border-top: 1px solid var(--awa-line, #DDE3EA); }
.vm-toast { position: fixed; bottom: 20px; inset-inline-end: 20px; z-index: 1700; background: #1E6A4C; color: #fff; font-size: 13px; font-weight: 600; padding: 10px 16px; border-radius: 12px; box-shadow: 0 10px 24px rgba(15, 23, 42, .24); }
</style>
