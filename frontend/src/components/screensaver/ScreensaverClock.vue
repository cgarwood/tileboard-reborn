<template>
  <div class="screensaver-clock" :class="{ 'screensaver-clock--compact': mode === 'compact' }">
    <div class="clock-time">
      <template v-for="part in timeParts.mainParts" :key="part.type">
        <span v-if="part.type === 'literal'" class="clock-colon">{{ part.value }}</span>
        <template v-else>{{ part.value }}</template>
      </template>
      <span class="clock-ampm">{{ timeParts.period }}</span>
    </div>
    <div v-if="mode !== 'compact'" class="clock-date">{{ date }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useMinuteClock } from '../../composables/useMinuteClock';
import { longDateFormat, timeFormat } from '../../utils/formatters';
import type { OverlayMode, ScreensaverOverlayConfig } from '../../types/screensaver';

// Compact is a single line (time only) at about a third of the size.
defineProps<{ config: ScreensaverOverlayConfig; mode: OverlayMode }>();

// The display has no seconds, so the shared minute tick is enough.
const now = useMinuteClock();

const timeParts = computed(() => {
  const parts = timeFormat.formatToParts(now.value);
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const mainParts = parts.filter((p) => p.type !== 'dayPeriod' && p.value.trim() !== '');
  return { mainParts, period };
});

const date = computed(() => longDateFormat.format(now.value));
</script>

<style lang="scss" scoped>
.screensaver-clock {
  max-width: 100%;
  text-align: center;
  color: #fff;
  text-shadow:
    0 2px 12px rgba(0, 0, 0, 0.9),
    0 4px 40px rgba(0, 0, 0, 0.8);
  pointer-events: none;
  user-select: none;
  font-family: 'Source Sans Pro';
}

.clock-time {
  /*font-size: 8rem;*/
  font-size: 128px;
  font-weight: 700;
  line-height: 1;
}

.clock-colon {
  animation: colon-blink 3s ease-in-out infinite;
  font-size: 128px;
  padding: 10px;
}

@keyframes colon-blink {
  0%,
  35% {
    opacity: 1;
  }
  65% {
    opacity: 0.05;
  }
  100% {
    opacity: 1;
  }
}

.clock-ampm {
  font-size: 4.5rem;
  font-weight: 500;
  margin-left: 0.35rem;
}

.screensaver-clock--compact {
  .clock-time,
  .clock-colon {
    font-size: 48px;
  }

  .clock-colon {
    padding: 4px;
  }

  .clock-ampm {
    font-size: 1.6rem;
    margin-left: 0.2rem;
  }
}

.clock-date {
  font-size: 3rem;
  font-weight: 500;
  margin-top: 0px;
  line-height: 1;
}
</style>
