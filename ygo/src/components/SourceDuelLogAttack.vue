<template>
  <div class="source-log-attack" :class="{ indented: entry.indent }" :data-index="entry.index"
    data-prefab="DuelLogAttack" role="group" :aria-label="entry.defender ? '攻击卡片' : '直接攻击'"
    :style="{ '--owner': entry.from.controller === viewer ? 'rgb(0 18% 76% / .75)' : 'rgb(100% 0% 0% / .75)', '--attack-arrow': entry.arrowColor }">
    <span class="source-log-attack-line" /><span class="source-log-attack-side" />
    <SourceDuelLogText class="source-log-attack-reason" text="攻击" :minimum="2" />
    <SourceDuelLogCard class="source-log-attack-attacker" :card="entry.attacker" :rotation="entry.attackerRotation"
      :cover="entry.attackerCover" @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
    <SourceDuelLogLocation class="source-log-attack-from" :state="entry.fromState" />
    <span class="source-log-attack-arrow" />
    <template v-if="entry.defender">
      <SourceDuelLogLocation v-if="entry.toState" class="source-log-attack-to" :state="entry.toState" />
      <SourceDuelLogCard class="source-log-attack-defender" :card="entry.defender" :rotation="entry.defenderRotation"
        :cover="entry.defenderCover" @inspect="emit('inspect', $event)" @select-sound="emit('selectSound')" />
    </template>
    <SourceAvatar v-else snapshot :plain="plainAvatar" class="source-log-attack-avatar" :frame="avatarFrame" :data-player="entry.targetPlayer" />
  </div>
</template>
<script setup lang="ts">
import SourceDuelLogCard from './SourceDuelLogCard.vue';
import SourceDuelLogLocation from './SourceDuelLogLocation.vue';
import SourceDuelLogText from './SourceDuelLogText.vue';
import SourceAvatar from './SourceAvatar.vue';
import type { SourceLogAttackDeclarationEntry } from '../core/duel/SourceDuelLogAttacks';
import type { SourceDuelLogInspectRequest } from '../core/duel/SourceDuelLogInteraction';
defineProps<{ entry: SourceLogAttackDeclarationEntry; viewer: number; plainAvatar?: boolean; avatarFrame?: string }>();
const emit = defineEmits<{ inspect: [request: SourceDuelLogInspectRequest]; selectSound: [] }>();
</script>
<style scoped>
.source-log-attack { position: relative; width: 100%; height: 95px; }
.source-log-attack-line { position: absolute; left: -50px; right: 0; top: 0; height: 2px; background: #808080; }
.source-log-attack-side { position: absolute; left: 0; top: 2px; bottom: 0; width: 201.4px; background: var(--owner); mask: url('mdpro3-asset:duel-log/GUI_Log_TeamBg.png') 0 0 / 100% 100%; }
.source-log-attack-reason { position: absolute; left: 77.5px; top: 10px; width: 165px; height: 40px; align-items: center; text-align: center; }
.source-log-attack-attacker { left: 21.5px; top: 15px; width: 47px; height: 70px; }
.source-log-attack-defender { left: 250.5px; top: 15px; width: 47px; height: 70px; }
.source-log-attack-from { left: 82.5px; top: 50.5px; }
.source-log-attack-to { left: 202.5px; top: 50.5px; }
.source-log-attack-arrow { position: absolute; left: 126px; top: 55.5px; width: 68px; height: 25px; background: var(--attack-arrow); mask: url('mdpro3-asset:duel-log-attack/GUI_Attack_Arrow.png') 0 0 / 100% 100%; }
.source-log-attack-avatar { position: absolute; left: 207px; top: 5px; width: 86px; height: 86px; }
.indented { margin-left: 50px; width: calc(100% - 50px); }
.indented .source-log-attack-line, .indented .source-log-attack-side { display: none; }
</style>
