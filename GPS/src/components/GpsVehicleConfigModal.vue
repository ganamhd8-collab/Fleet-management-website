<template>
  <div v-if="open" class="vc-backdrop" @click.self="$emit('close')">
    <div class="vc-modal" role="dialog" aria-modal="true" data-testid="vehicle-form-modal">
      <div class="vc-modal-head">
        <div>
          <h3>{{ isEditing ? `Edit Vehicle — ${form.name || vehicle?.name || ''}` : 'Add New Vehicle' }}</h3>
          <p class="vc-head-sub">Changes are saved locally in this browser and are not shared across different users or devices.</p>
        </div>
        <button type="button" class="vc-x" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <form class="vc-form" @submit.prevent="submitForm">
        <div v-if="formError" class="vc-error" role="alert" data-testid="vm-form-error">{{ formError }}</div>

        <!-- Section 1: Vehicle Details & Driver Information -->
        <div class="vc-sec-title">1. Vehicle Details &amp; Driver Information</div>
        <div class="vc-grid-2">
          <label class="vc-field">
            <span>Vehicle Name *</span>
            <input v-model="form.name" type="text" placeholder="e.g. Heavy Semi-Truck 05" data-testid="vm-input-name" required />
          </label>
          <label class="vc-field">
            <span>Plate Number *</span>
            <input v-model="form.plate" type="text" placeholder="e.g. س ط ع ٤٥١٢" data-testid="vm-input-plate" required />
          </label>
          <label class="vc-field">
            <span>Assigned Driver Name</span>
            <input v-model="form.driver" type="text" placeholder="e.g. Mahmoud Hassan" data-testid="vm-input-driver" />
          </label>
          <label class="vc-field">
            <span>Driver Phone Number</span>
            <input v-model="form.driverPhone" type="tel" placeholder="e.g. +20 100 555 1234" data-testid="vm-input-driver-phone" />
          </label>
          <label class="vc-field">
            <span>Vehicle Type *</span>
            <select v-model="form.type" data-testid="vm-input-type" @change="syncIconWithType">
              <option v-for="t in TYPE_OPTIONS" :key="t.label" :value="t.label">{{ t.label }}</option>
            </select>
          </label>
          <label class="vc-field">
            <span>Fleet Group *</span>
            <input v-model="form.group" type="text" list="vc-group-datalist" placeholder="e.g. Cairo Heavy Fleet" data-testid="vm-input-group" required />
            <datalist id="vc-group-datalist">
              <option v-for="g in groupSuggestions" :key="g" :value="g"></option>
            </datalist>
          </label>
        </div>
        <label class="vc-field">
          <span>Vehicle Description (Optional)</span>
          <input v-model="form.description" type="text" placeholder="e.g. Long-haul refrigerated semi-trailer" data-testid="vm-input-desc" />
        </label>

        <!-- Section 2: Vehicle Appearance (Logo Gallery + Live Preview + Accent Color) -->
        <div class="vc-sec-title">2. Vehicle Appearance &amp; Logo</div>
        <div class="vc-appearance">
          <div class="vc-preview-box">
            <small>Live Preview</small>
            <div class="vc-preview-circle" :style="{ '--vc-accent': form.iconColor }">
              <span v-html="renderLogo(form.iconCategory, 'modal-preview')"></span>
            </div>
            <b>{{ form.name || 'New Vehicle' }}</b>
            <span>{{ form.plate || 'Plate' }} · {{ form.type }}</span>
            <span v-if="form.driver" class="vc-preview-driver">👤 {{ form.driver }}</span>
          </div>
          <div class="vc-gallery-wrap">
            <div class="vc-gallery" role="radiogroup" aria-label="Choose vehicle icon">
              <button
                v-for="opt in ICON_GALLERY"
                :key="opt.key"
                type="button"
                class="vc-icon-opt"
                :class="{ selected: form.iconCategory === opt.key }"
                :data-icon-option="opt.key"
                @click="form.iconCategory = opt.key"
              >
                <span v-html="renderLogo(opt.key, `gal-${opt.key}`)"></span>
                <small>{{ opt.label }}</small>
              </button>
            </div>
            <div class="vc-color-row">
              <span>Logo Accent Color</span>
              <div class="vc-swatches">
                <button
                  v-for="c in COLOR_SWATCHES"
                  :key="c"
                  type="button"
                  class="vc-swatch"
                  :class="{ selected: form.iconColor === c }"
                  :style="{ background: c }"
                  :aria-label="`Color ${c}`"
                  @click="form.iconColor = c"
                ></button>
                <input v-model="form.iconColor" type="color" class="vc-color-input" aria-label="Custom icon color" />
              </div>
            </div>
          </div>
        </div>

        <!-- Section 3: Optional GPS Device Info -->
        <div class="vc-sec-title">3. GPS Device Information (Optional)</div>
        <label class="vc-field">
          <span>GPS Device ID / IMEI (Optional — never shown in Live Telemetry Details)</span>
          <input v-model="form.imei" type="text" placeholder="Auto-generated if left blank" :disabled="isEditing" data-testid="vm-input-imei" />
        </label>

        <div class="vc-modal-foot">
          <button type="button" class="vc-btn secondary" @click="$emit('close')">Cancel</button>
          <button type="submit" class="vc-btn primary" data-testid="vm-save-btn">
            {{ isEditing ? 'Save Vehicle Configuration' : 'Add Vehicle' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { buildEgyptian3dSidebarSvg } from '../utils/egyptian3dSidebarIcons.js';
import { normalizeEgyptianVehicleCategory } from '../utils/egyptianVehicleIcons.js';

const props = defineProps({
  open: { type: Boolean, default: false },
  vehicle: { type: Object, default: null }, // null = Add mode, object = Edit mode
  allVehicles: { type: Array, required: true },
  groupSuggestions: { type: Array, default: () => [] },
});

const emit = defineEmits(['close', 'save']);

const ICON_GALLERY = [
  { key: 'semiTrailer', label: 'Semi-Trailer' },
  { key: 'truck', label: 'Jumbo Truck' },
  { key: 'pickup', label: 'Pickup' },
  { key: 'taxi', label: 'Cairo Taxi' },
  { key: 'bus', label: 'City Bus' },
  { key: 'schoolBus', label: 'Minibus' },
  { key: 'automobile', label: 'Automobile' },
  { key: 'policeCar', label: 'Police Car' },
  { key: 'tricycle', label: 'Tuk-Tuk' },
];

const TYPE_OPTIONS = [
  { label: 'Semi-Trailer', icon: 'semiTrailer' },
  { label: 'Jumbo Truck', icon: 'truck' },
  { label: 'Semi-Truck', icon: 'semiTrailer' },
  { label: 'Truck', icon: 'truck' },
  { label: 'Pickup', icon: 'pickup' },
  { label: 'Van', icon: 'pickup' },
  { label: 'City Bus', icon: 'bus' },
  { label: 'School Bus / Minibus', icon: 'schoolBus' },
  { label: 'Cairo Taxi', icon: 'taxi' },
  { label: 'Automobile', icon: 'automobile' },
  { label: 'Police Car', icon: 'policeCar' },
  { label: 'Tuk-Tuk', icon: 'tricycle' },
];

const COLOR_SWATCHES = ['#236CA6', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0ea5e9', '#14213D'];

const isEditing = computed(() => !!props.vehicle?.imei);
const formError = ref('');

const form = reactive({
  name: '',
  plate: '',
  driver: '',
  driverPhone: '',
  type: 'Jumbo Truck',
  group: 'Cairo Heavy Fleet',
  description: '',
  iconCategory: 'truck',
  iconColor: '#236CA6',
  imei: '',
});

function populateForm() {
  formError.value = '';
  const v = props.vehicle;
  if (!v) {
    Object.assign(form, {
      name: '',
      plate: '',
      driver: '',
      driverPhone: '',
      type: 'Jumbo Truck',
      group: props.groupSuggestions[0] || 'Cairo Heavy Fleet',
      description: '',
      iconCategory: 'truck',
      iconColor: '#236CA6',
      imei: '',
    });
    return;
  }
  Object.assign(form, {
    name: v.name || '',
    plate: v.plate || '',
    driver: v.driver || '',
    driverPhone: v.driverPhone || '',
    type: v.type || 'Jumbo Truck',
    group: v.group || 'Cairo Heavy Fleet',
    description: v.description || '',
    iconCategory: v.iconCategory || normalizeEgyptianVehicleCategory(v.type),
    iconColor: v.iconColor || '#236CA6',
    imei: v.imei || '',
  });
}

watch(() => [props.open, props.vehicle], ([isOpen]) => {
  if (isOpen) populateForm();
}, { immediate: true });

function renderLogo(cat, hint) {
  return buildEgyptian3dSidebarSvg(cat, hint);
}

function syncIconWithType() {
  const match = TYPE_OPTIONS.find((t) => t.label === form.type);
  if (match) form.iconCategory = match.icon;
}

function submitForm() {
  const name = form.name.trim();
  const plate = form.plate.trim();
  const group = form.group.trim();
  if (!name || !plate || !group) {
    formError.value = 'Vehicle Name, Plate Number, and Fleet Group are required.';
    return;
  }
  const normPlate = plate.replace(/\s+/g, ' ').toLowerCase();
  const currentImei = props.vehicle?.imei || null;
  const dup = props.allVehicles.find(
    (v) => v.imei !== currentImei && String(v.plate || '').trim().replace(/\s+/g, ' ').toLowerCase() === normPlate
  );
  if (dup) {
    formError.value = `Plate number "${plate}" is already registered to "${dup.name}".`;
    return;
  }

  emit('save', {
    isEditing: isEditing.value,
    imei: currentImei || form.imei.trim(),
    name,
    plate,
    driver: form.driver.trim(),
    driverPhone: form.driverPhone.trim(),
    type: form.type,
    group,
    description: form.description.trim(),
    iconCategory: form.iconCategory,
    iconColor: form.iconColor,
  });
}
</script>

<style scoped>
.vc-backdrop { position: fixed; inset: 0; background: rgba(11, 18, 32, 0.62); backdrop-filter: blur(2px); z-index: 1800; display: flex; align-items: center; justify-content: center; padding: 16px; }
.vc-modal { width: 760px; max-width: 100%; max-height: 92vh; overflow-y: auto; background: var(--awa-surface, #fff); border: 1px solid var(--awa-line, #DDE3EA); border-radius: var(--awa-radius-panel, 16px); box-shadow: var(--awa-shadow-modal); }
.vc-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 22px; border-bottom: 1px solid var(--awa-line, #E6EBF1); background: var(--awa-surface-soft, #F4F6F9); }
.vc-modal-head h3 { margin: 0; font-size: 16.5px; font-weight: 600; color: var(--awa-ink, #14213D); letter-spacing: -0.015em; }
.vc-head-sub { margin: 3px 0 0; font-size: 12px; color: var(--awa-ink-muted, #52617A); }
.vc-x { border: 0; background: transparent; font-size: 16px; color: var(--awa-ink-muted, #52617A); cursor: pointer; padding: 2px 6px; border-radius: 6px; }
.vc-x:hover { background: var(--awa-mist, #EEF2F6); color: var(--awa-ink, #14213D); }

.vc-form { padding: 18px 22px; display: flex; flex-direction: column; gap: 14px; }
.vc-sec-title { font-size: 12px; font-weight: 600; color: var(--awa-ocean-strong, #236CA6); margin-top: 4px; }
.vc-sec-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; }
.vc-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.vc-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; color: var(--awa-ink, #14213D); }
.vc-field input, .vc-field select { height: 38px; border-radius: var(--awa-radius-btn, 10px); border: 1px solid var(--awa-line, #DDE3EA); background: var(--awa-surface, #fff); color: var(--awa-ink, #14213D); padding: 0 11px; font-size: 13px; }
.vc-field input:disabled { opacity: 0.65; cursor: not-allowed; }
.vc-error { background: var(--awa-danger-bg, #FCECEB); border: 1px solid var(--awa-danger-border, #F4B8B4); color: var(--awa-danger-ink, #8B2621); padding: 9px 12px; border-radius: 10px; font-size: 12.5px; font-weight: 600; }

.vc-appearance { display: grid; grid-template-columns: 180px 1fr; gap: 14px; align-items: start; }
.vc-preview-box { background: var(--awa-surface-soft, #F8FAFC); border: 1px solid var(--awa-line, #DDE3EA); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
.vc-preview-box small { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--awa-ink-muted, #4A5872); }
.vc-preview-circle { width: 64px; height: 56px; border-radius: 14px; background: #fff; border: 2.5px solid var(--vc-accent, #236CA6); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(20,33,61,.14); }
.vc-preview-box b { font-size: 12.5px; color: var(--awa-ink, #14213D); }
.vc-preview-box span { font-size: 11px; color: var(--awa-ink-muted, #4A5872); }
.vc-preview-driver { color: var(--awa-ocean, #2A7EBD) !important; font-weight: 600; }

.vc-gallery-wrap { display: flex; flex-direction: column; gap: 10px; }
.vc-gallery { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.vc-icon-opt { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 6px; border-radius: 10px; border: 1.5px solid var(--awa-line, #DDE3EA); background: var(--awa-surface, #fff); cursor: pointer; transition: all .14s ease; }
.vc-icon-opt:hover { border-color: var(--awa-ocean, #2A7EBD); background: var(--awa-primary-50, #EDF5FB); }
.vc-icon-opt.selected { border-color: var(--awa-ocean-strong, #236CA6); background: var(--awa-primary-50, #EDF5FB); box-shadow: 0 0 0 2px rgba(42, 126, 189, 0.25); }
.vc-icon-opt small { font-size: 10.5px; font-weight: 600; color: var(--awa-ink, #14213D); }

.vc-color-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; font-size: 12px; font-weight: 600; color: var(--awa-ink-muted, #4A5872); }
.vc-swatches { display: flex; align-items: center; gap: 6px; }
.vc-swatch { width: 22px; height: 22px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; }
.vc-swatch.selected { border-color: var(--awa-ink, #14213D); transform: scale(1.15); }
.vc-color-input { width: 28px; height: 26px; border: 1px solid var(--awa-line, #DDE3EA); border-radius: 6px; padding: 1px; cursor: pointer; background: var(--awa-surface, #fff); }

.vc-btn { padding: 8px 14px; border-radius: var(--awa-radius-btn, 10px); border: 1px solid var(--awa-line, #DDE3EA); background: var(--awa-surface, #fff); color: var(--awa-ink, #14213D); font-size: 12.5px; font-weight: 600; cursor: pointer; }
.vc-btn.sm { padding: 5px 10px; font-size: 11.5px; border-radius: 8px; }
.vc-btn.primary { background: var(--awa-ocean-strong, #236CA6); border-color: var(--awa-ocean-strong, #236CA6); color: #fff; }
.vc-btn.primary:hover { background: var(--awa-ocean-hover, #1D5A8A); }
.vc-btn.secondary { background: var(--awa-surface, #fff); border-color: var(--awa-line, #DDE3EA); color: var(--awa-ink, #14213D); }
.vc-btn.secondary:hover { background: var(--awa-surface-soft, #F8FAFC); }
.vc-btn.danger { background: var(--awa-danger-bg, #FCECEB); border-color: var(--awa-danger-border, #F4B8B4); color: var(--awa-danger-ink, #8B2621); }
.vc-modal-foot { display: flex; justify-content: flex-end; gap: 8px; padding-top: 12px; border-top: 1px solid var(--awa-line, #DDE3EA); }

@media (max-width: 720px) { .vc-grid-2, .vc-appearance { grid-template-columns: 1fr; } .vc-gallery { grid-template-columns: repeat(2, 1fr); } }
</style>
