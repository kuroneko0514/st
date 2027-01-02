<template>
  <main
    ref="host"
    class="md-deck-editor"
    aria-label="卡组编辑"
    @keydown.stop="keyboard"
    @pointermove="pointerMove"
    @pointerup="pointerUp"
    @pointercancel="cancelPointer"
    @lostpointercapture="onLostPointerCapture"
    @click.capture="suppressDragClick"
  >
    <div ref="stage" class="deck-stage" :class="{ compact, inspecting: compact && inspecting }" :style="stageStyle">
      <header class="editor-header">
        <button class="back-button" aria-label="返回决斗场" @click="guard(() => emit('close'))" />
        <h1 class="sr-only">卡组编辑</h1>
        <div class="header-actions">
          <button class="info-button" aria-label="卡片信息" :aria-pressed="showInfo" @click="showInfo = !showInfo">
            <img :src="resourceImageURL(icon(showInfo ? 'Icon_InfoSwitching1' : 'Icon_InfoSwitching0'))" alt="" />
          </button>
          <label class="regulation"
            ><select v-model="store.banName" aria-label="禁限卡表">
              <option v-for="b in store.banlists" :key="b.name">{{ b.name }}</option>
            </select></label
          >
          <button @click="openDialog('protector')">卡套</button>
          <button @click="openDialog('diy')">
            DIY 卡包<span v-if="store.diyCardIds.size"> ({{ store.diyCardIds.size }})</span>
          </button>
          <button @click="sortDeck">排序</button>
          <button class="save-button" :disabled="!store.ready || saving" @click="save">
            保存<span v-if="store.dirty"> *</span>
          </button>
          <button class="menu-button" aria-label="卡组菜单" :aria-expanded="menu" @click="inspecting = false; menu = !menu">
            <img :src="resourceImageURL(icon('Icon_Hamburger'))" alt="" />
          </button>
        </div>
      </header>

      <aside class="detail-panel panel" aria-label="卡片详情">
        <template v-if="selectedCard">
          <h2>{{ selectedCard.name }}<img class="detail-attribute" :src="resourceImageURL(attributeIcon(selectedCard))" alt="" /></h2>
          <div class="detail-top">
            <button class="large-card" aria-label="放大卡片" @click="openDialog('zoom')">
              <DeckCard :card="selectedCard" :code="selectedCard.id" :base="base" :finish="store.finishFor(selectedCard.id)" />
            </button>
            <div class="detail-stats">
              <strong class="sr-only"
                >{{
                  attributeNames.find(([n]) => n === selectedCard.attribute)?.[1] ??
                  (selectedCard.type & 2 ? '魔法' : '陷阱')
                }}<span v-if="selectedCard.type & 1">属性</span></strong
              >
              <span class="detail-race">{{
                selectedCard.type & 1
                  ? describeRace(selectedCard.race)
                  : describeType(selectedCard)
              }}</span>
              <span v-if="selectedCard.type & 1" class="parameter-value"
                ><img
                  :src="resourceImageURL(
                    typeIcon(selectedCard.type & 0x4000000 ? 'Link' : selectedCard.type & 0x800000 ? 'Rank' : 'Level')
                  )"
                  :alt="selectedCard.type & 0x4000000 ? 'LINK' : selectedCard.type & 0x800000 ? '阶级' : '等级'"
                />
                {{ cardLevel(selectedCard) }}</span
              >
              <span v-if="selectedCard.type & 1" class="parameter-value"
                ><img :src="resourceImageURL(ui('GUI_Icon_Atk'))" alt="ATK" />{{ stat(selectedCard.atk) }}</span
              >
              <span v-if="selectedCard.type & 1 && !(selectedCard.type & 0x4000000)" class="parameter-value"
                ><img :src="resourceImageURL(ui('GUI_Icon_Def'))" alt="DEF" />{{ stat(selectedCard.def) }}</span
              >
              <span v-if="selectedCard.type & 0x1000000" class="parameter-value"
                ><img :src="resourceImageURL(typeIcon('Pendulum'))" alt="灵摆刻度" />{{ cardScale(selectedCard) }}</span
              >
              <small>{{ String(selectedCard.id).padStart(8, '0') }}</small>
            </div>
          </div>
          <div class="card-action-row">
            <button aria-label="减少一张选中卡片" @click="removeSelected">
              <img :src="resourceImageURL(icon('CardActionMenu_IconCardRemove'))" alt="" />−1
            </button>
            <span
              >使用中 {{ countCard(store.deck, selectedCard, store.db) }} /
              {{ quantity(selectedCard, store.ban, store.db) }}</span
            >
            <button aria-label="增加一张选中卡片" @click="add(selectedCard)">
              <img :src="resourceImageURL(icon('CardActionMenu_IconCardAdd'))" alt="" />＋1
            </button>
            <button
              :aria-pressed="store.favorites.includes(selectedCard.id)"
              aria-label="收藏选中卡片"
              @click="favorite(selectedCard.id)"
            >
              <img :src="resourceImageURL(icon('CardActionMenu_IconFavorite'))" alt="" />
            </button>
          </div>
          <div class="card-finish-row" aria-label="卡面处理">
            <button v-for="option in finishOptions" :key="option.value"
              :aria-label="option.label" :aria-pressed="store.finishFor(selectedCard.id) === option.value"
              @click="attempt(() => store.changeFinish(selectedCard!.id, store.finishFor(selectedCard!.id) === option.value ? 1 : option.value))">
              {{ option.label }}
            </button>
          </div>
          <h3>{{ describeType(selectedCard) }}</h3>
          <p class="card-description">{{ selectedCard.desc }}</p>
        </template>
        <div v-else class="detail-empty">选择卡片查看详情</div>
      </aside>

      <section class="deck-panel panel" aria-label="当前卡组">
        <header class="deck-name-row">
          <button class="deck-library-button" aria-label="卡组列表" @click="openDialog('library')">
            <img :src="resourceImageURL(icon('Icon_Deck0'))" alt="" /></button
          ><input v-model="store.deck.name" aria-label="卡组名称" maxlength="100" /><span
            v-if="store.dirty"
            title="尚未保存"
            >*</span
          ><img class="edit-name-icon" :src="resourceImageURL(`${base}/ui/GUI/GUI_CommonIcon_TextEdit.png`)" alt="" />
        </header>
        <div v-if="menu" class="deck-menu">
          <button @click="openDialog('library')">卡组列表</button>
          <button @click="openDialog('protector')">卡组卡套</button>
          <button @click="openDialog('diy')">
            DIY 卡包<span v-if="store.diyCardIds.size"> ({{ store.diyCardIds.size }})</span>
          </button>
          <button @click="sortDeck">排序</button><button @click="shuffle">打乱主卡组</button
          ><button @click="store.undo()" :disabled="!store.past.length">撤销</button
          ><button @click="store.redo()" :disabled="!store.future.length">重做</button>
          <button @click="duplicate">复制卡组</button><button @click="guard(() => store.load(emptyDeck()))">新建</button
          ><button @click="openDialog('clear')">清空</button><button @click="openDialog('import')">导入 YDK</button
          ><button @click="download">导出 YDK</button
          ><button v-if="store.selectedKey && store.saved[store.selectedKey]" @click="deleteCurrentDeck">删除卡组</button>
        </div>
        <nav v-if="compact" class="section-jumps" aria-label="跳转卡组区域">
          <button v-for="s in sections" :key="s" @click="jumpToSection(s)">{{ sectionNames[s] }}</button>
        </nav>
        <div class="deck-scroll" @scroll.passive="onContainerScroll">
          <section
            v-for="s in sections"
            :key="s"
            class="deck-section"
            :class="[s, { 'drop-active': drag && !dragError(s) }]"
            :aria-label="sectionNames[s]"
            :data-deck-section="s"
            @dragover.prevent
            @drop.prevent.stop="drop(s)"
          >
            <header>
              <h2>
                <img :src="resourceImageURL(icon(`Icon_Deck${sections.indexOf(s)}`))" alt="" />{{ sectionNames[s] }}
                <b>{{ store.deck[s].length }}</b>
              </h2>
              <div class="section-counts">
                <span
                  v-for="counter in counters(s)"
                  :key="counter.label"
                  :aria-label="`${counter.label} ${counter.count}`"
                  ><img
                    :src="resourceImageURL(`${base}/ui/Icons_Types/GUI_T_Icon_CardType_${counter.icon}.png`)"
                    :alt="counter.label"
                  />{{ counter.count }}</span
                >
              </div>
            </header>
            <div class="deck-grid" :style="gridStyle(s)">
              <button
                v-for="(id, index) in store.deck[s]"
                :key="`${s}-${index}-${id}`"
                class="card-slot"
                :class="{ selected: selectedId === id }"
                :aria-label="`${sectionNames[s]} ${index + 1} ${store.db.get(id)?.name ?? id}`"
                :data-card-index="index"
                draggable="false"
                @click="select(id, s, index)"
                @focus="focusCard(id, s, index)"
                @contextmenu.prevent="allowCardMenu($event) && remove(s, index)"
                @auxclick.middle.prevent="addById(id)"
                @pointerdown="startPointer($event, id, s, index)"
                @dragstart.prevent
                @dragend="drag = null"
                @dragover.prevent.stop
                @drop.prevent.stop="drop(s, index)"
              >
                <DeckCard :card="store.db.get(id)" :code="id" :base="base" :finish="store.finishFor(id)" />
                <img
                  v-if="limit(id) < 3"
                  class="limit-badge"
                  :src="resourceImageURL(limitIcon(limit(id)))"
                  :alt="`限用 ${limit(id)} 张`"
                />
                <span v-if="showInfo && store.db.get(id)" class="card-info">{{
                  store.db.get(id)!.type & 1
                    ? `★${cardLevel(store.db.get(id)!)}`
                    : store.db.get(id)!.type & 2
                      ? '魔法'
                      : '陷阱'
                }}</span>
              </button>
            </div>
            <div v-if="!store.deck[s].length" class="empty-section">
              {{ drag ? (dragError(s) ?? '放开以加入卡片') : '将卡片拖至此处' }}
            </div>
          </section>
        </div>
        <button
          class="validation"
          :disabled="!store.ready"
          :class="{ invalid: issues.length }"
          @click="openDialog('validation')"
        >
          {{
            !store.ready
              ? '正在读取卡组规则…'
              : issues.length
                ? `⚠ ${issues[0]}${issues.length > 1 ? `（另 ${issues.length - 1} 项）` : ''}`
                : '✓ 卡组符合当前禁限数量与构筑张数'
          }}
        </button>
      </section>

      <section class="collection-panel panel" aria-label="卡片一览">
        <nav class="collection-tabs" aria-label="卡片来源">
          <button
            v-for="(t, index) in tabs"
            :key="t.id"
            :aria-label="t.label"
            :aria-pressed="activeTab === t.id"
            @click="activeTab = t.id"
          >
            <img :src="resourceImageURL(icon(`CardCollection_TabIcon${index}`))" alt="" /><span v-if="activeTab === t.id"
              >{{ t.label }} <small>({{ filtered.length.toLocaleString() }})</small></span
            >
          </button>
        </nav>
        <form class="search-row" @submit.prevent="submitSearch">
          <div class="search-input">
            <img :src="resourceImageURL(ui('GUI_IconSearch'))" alt="" /><input
              :value="queryInput"
              @input="onQueryInput"
              aria-label="搜索卡片"
              placeholder="搜索卡名"
            />
          </div>
          <button type="submit" aria-label="搜索">搜索</button>
        </form>
        <div class="filter-toolbar">
          <button :aria-pressed="filtersOpen" @click="filtersOpen = !filtersOpen">
            <img :src="resourceImageURL(icon('Icon_DeckEdit_Filter'))" alt="" />筛选</button
          ><select v-model="sort" aria-label="卡片排序">
            <option value="type">卡片种类</option>
            <option value="levelDown">等级 ↓</option>
            <option value="levelUp">等级 ↑</option>
            <option value="atkDown">攻击力 ↓</option>
            <option value="atkUp">攻击力 ↑</option>
            <option value="defDown">守备力 ↓</option>
            <option value="defUp">守备力 ↑</option></select
          ><button aria-label="重置筛选" @click="resetFilter"><img :src="resourceImageURL(icon('Icon_Trash'))" alt="" /></button>
        </div>
        <div v-if="filtersOpen" class="filter-fields">
          <label
            >种类<select v-model.number="filter.type">
              <option :value="0">全部</option>
              <option v-for="[n, label] in typeNames" :key="n" :value="n">{{ label }}</option>
            </select></label
          >
          <label
            >属性<select v-model.number="filter.attribute">
              <option :value="0">全部</option>
              <option v-for="[n, label] in attributeNames" :key="n" :value="n">{{ label }}</option>
            </select></label
          >
          <label
            >种族<select v-model.number="filter.race">
              <option :value="0">全部</option>
              <option v-for="(label, i) in raceNames" :key="label" :value="2 ** i">{{ label }}族</option>
            </select></label
          >
          <label>等级／阶级<input v-model="filter.level" placeholder="如 4 或 >=4" /></label>
          <label>攻击力<input v-model="filter.attack" placeholder="如 >=2000 或 ?" /></label>
          <label>守备力<input v-model="filter.defense" placeholder="如 <=1500" /></label>
          <label>灵摆刻度<input v-model="filter.scale" placeholder="如 8" /></label>
          <label
            >禁限<select v-model="filter.limit">
              <option value="">全部</option>
              <option value="0">禁止</option>
              <option value="1">限制</option>
              <option value="2">准限制</option>
              <option value="3">无限制</option>
            </select></label
          >
          <label
            >收录<select v-model.number="filter.pool">
              <option :value="0">全部</option>
              <option :value="1">OCG</option>
              <option :value="2">TCG</option>
              <option :value="-1">已导入 DIY</option>
              <option :value="4">DIY / 其他</option>
            </select></label
          >
        </div>
        <div v-if="activeDiyPackFilterName" class="diy-filter-banner" role="status">
          <span>正在筛选 DIY 卡包：{{ activeDiyPackFilterName }}</span>
          <button type="button" @click="diyPackFilterId = ''">清除</button>
        </div>
        <div v-if="store.loading" class="collection-state" role="status">正在读取卡片数据库…</div>
        <div v-else-if="store.error && !store.ready" class="collection-state" role="alert">
          {{ store.error }}<button @click="store.initialize(base)">重试</button>
        </div>
        <div v-else class="collection-scroll" ref="collectionScroll" @scroll.passive="onContainerScroll" @dragover.prevent @drop.prevent="dropOutside">
          <div class="collection-grid">
            <button
              v-for="card in pageCards"
              :key="card.id"
              class="collection-card"
              :class="{ selected: selectedId === card.id }"
              :aria-label="`卡片库 ${card.name}`"
              draggable="false"
              @click="select(card.id)"
              @focus="focusCard(card.id)"
              @contextmenu.prevent="allowCardMenu($event) && add(card)"
              @pointerdown="startPointer($event, card.id)"
              @dragstart.prevent
              @dragend="drag = null"
            >
              <DeckCard :card="card" :code="card.id" :base="base" :finish="store.finishFor(card.id)" />
              <img
                v-if="quantity(card, store.ban, store.db) < 3"
                class="limit-badge"
                :src="resourceImageURL(limitIcon(quantity(card, store.ban, store.db)))"
                :alt="`限用 ${quantity(card, store.ban, store.db)} 张`"
              />
              <span
                class="use-count"
                :class="{ full: countCard(store.deck, card, store.db) >= quantity(card, store.ban, store.db) }"
                ><img
                  v-for="i in Math.min(3, countCard(store.deck, card, store.db))"
                  :key="i"
                  :src="resourceImageURL(`${base}/ui/GUI/GUI_DeckEdit_IconCardUse_0.png`)"
                  alt="已使用一张"
              /></span>
              <span v-if="showInfo" class="card-info">{{
                card.type & 1 ? `★${cardLevel(card)}　${stat(card.atk)}` : describeType(card)
              }}</span>
            </button>
          </div>
          <p v-if="!filtered.length" class="collection-state">没有符合条件的卡片</p>
        </div>
        <footer class="collection-pagination">
          <button :disabled="page === 0" aria-label="上一页卡片" @click="page--">‹</button
          ><span>{{ page + 1 }} / {{ pageCount }}</span
          ><button :disabled="page + 1 >= pageCount" aria-label="下一页卡片" @click="page++">›</button>
        </footer>
      </section>
      <footer class="editor-footer" @dragover.prevent @drop.prevent="dropOutside">
        <template v-if="compact">
          <button :disabled="!selectedCard && !inspecting" :aria-expanded="inspecting" @click="menu = false; inspecting = !inspecting">
            {{ inspecting ? '返回' : '详情' }}
          </button>
          <button :disabled="!selectedCard" aria-label="减少一张" @click="removeSelected">−1</button>
          <button :disabled="!selectedCard" aria-label="增加一张" @click="selectedCard && add(selectedCard)">＋1</button>
        </template>
        <span v-else-if="drag">{{ drag.section ? '拖至此处移除卡片' : '将卡片拖入主卡组、额外卡组或副卡组' }}</span>
        <span v-else>左键：查看　右键：加入／移除　拖动：移动卡片　Ctrl+S：保存</span>
        <button :disabled="!currentOrigin" @click="switchSide">主／额外 ⇄ 副卡组</button>
      </footer>
      <div v-if="notice || store.error || store.finishError" class="editor-toast" role="status" aria-live="polite">
        {{ notice || store.error || store.finishError }}
      </div>
      <div v-if="drag" class="drag-ghost" :style="{ left: `${dragPosition.x}px`, top: `${dragPosition.y}px` }">
        <DeckCard :card="store.db.get(drag.id)" :code="drag.id" :base="base" :finish="store.finishFor(drag.id)" />
      </div>
    </div>

    <dialog ref="dialog" class="editor-dialog" @cancel="invalidateImportRead" @close="onDialogClose">
      <header>
        <h2>{{ dialogTitles[dialogKind] ?? '卡组编辑' }}</h2>
        <button aria-label="关闭窗口" @click="closeDialog">×</button>
      </header>
      <template v-if="dialogKind === 'library'">
        <h3>已保存的卡组</h3>
        <p v-if="!Object.keys(store.saved).length">尚无保存记录。保存后会保存在当前浏览器。</p>
        <div class="deck-library">
          <button
            v-for="(d, key) in store.saved"
            :key="key"
            @click="
              guard(() => {
                const latest = store.saved[key];
                if (!latest) {
                  notify('这副卡组已在其他标签页删除。');
                  return;
                }
                store.load(latest, key);
                closeDialog();
              })
            "
          >
            <b>{{ d.name }}</b
            ><span>{{ d.main.length }} / {{ d.extra.length }} / {{ d.side.length }}</span>
          </button>
        </div>
        <h3>原版示例卡组</h3>
        <div class="deck-library">
          <button
            v-for="d in store.samples"
            :key="d.name"
            @click="
              guard(() => {
                store.load(parseYdk(d.ydk, d.name), '', true);
                closeDialog();
              })
            "
          >
            {{ d.name }}
          </button>
        </div>
        <footer>
          <button
            @click="
              guard(() => {
                store.load(emptyDeck());
                closeDialog();
              })
            "
          >
            新建卡组</button
          ><button @click="openDialog('import')">导入 YDK</button
          ><button @click="openDialog('diy')">DIY 卡包</button
          ><button v-if="store.selectedKey && store.saved[store.selectedKey]" @click="deleteCurrentDeck">
            删除当前卡组
          </button>
        </footer>
      </template>
      <template v-else-if="dialogKind === 'import'">
        <label>选择 YDK 文件<input type="file" accept=".ydk,text/plain" @change="readFile" /></label>
        <label>卡组名称<input v-model="importDraft.name" :disabled="importReading" maxlength="100" /></label
        ><label
          >YDK 内容<textarea v-model="importDraft.text" :disabled="importReading" rows="12" placeholder="#main&#10;89631139&#10;#extra&#10;!side" />
        </label>
        <p>保留所有分区、未知卡号和外观设置；不符合构筑规则的内容会单独提示。</p>
        <footer><button :disabled="importReading" @click="importDeck">{{ importReading ? '正在读取…' : '导入' }}</button></footer>
      </template>
      <template v-else-if="dialogKind === 'unsaved'"
        ><p>“{{ store.deck.name }}”有尚未保存的修改。</p>
        <footer>
          <button @click="closeDialog">继续编辑</button><button @click="leave(false)">放弃修改</button
          ><button class="accent" :disabled="!store.ready || saving" @click="leave(true)">保存后继续</button>
        </footer></template
      >
      <template v-else-if="dialogKind === 'clear'"
        ><p>清空主卡组、额外卡组和副卡组？此操作可以撤销。</p>
        <footer><button @click="closeDialog">取消</button><button @click="clearDeck">清空</button></footer></template
      >
      <template v-else-if="dialogKind === 'validation'"
        ><p>禁限卡表：{{ store.ban.name }}</p>
        <ul v-if="issues.length">
          <li v-for="issue in issues" :key="issue">{{ issue }}</li>
        </ul>
        <p v-else>卡组张数、卡片分区与同名卡数量检查通过。</p></template
      >
      <template v-else-if="dialogKind === 'protector'">
        <input v-model="protectorQuery" class="protector-search" type="search" aria-label="搜索卡套" placeholder="搜索卡套名称或编号…" />
        <p v-if="protectorLoading">正在加载卡套列表…</p>
        <p v-else-if="!filteredProtectors.length">没有匹配的卡套</p>
        <div v-else class="protector-grid">
          <button
            v-for="item in pageProtectors"
            :key="item.id"
            class="protector-tile"
            :aria-pressed="store.deck.protector === item.id"
            @click="selectProtector(item)"
          >
            <div class="protector-thumb">
              <img v-if="protectorThumb(item.image)" :src="protectorThumb(item.image)" :alt="item.name" />
            </div>
            <span>{{ item.name }}</span>
          </button>
        </div>
        <footer class="protector-footer">
          <div v-if="protectorPageCount > 1" class="protector-pager">
            <button :disabled="protectorPage === 0" aria-label="上一页卡套" @click="protectorPage--">‹</button>
            <span>{{ protectorPage + 1 }} / {{ protectorPageCount }}</span>
            <button :disabled="protectorPage + 1 >= protectorPageCount" aria-label="下一页卡套" @click="protectorPage++">›</button>
          </div>
          <button @click="closeDialog">关闭</button>
        </footer>
      </template>
      <template v-else-if="dialogKind === 'diy'">
        <label class="diy-upload-row">
          导入 DIY 卡包（支持 .ypk / .zip / .cdb，可多选）
          <input
            type="file"
            accept=".ypk,.zip,.cdb"
            multiple
            :disabled="store.diyBusy"
            @change="onDiyFileSelect"
          />
        </label>
        <p class="diy-help">
          兼容 YGOPro / MDPro3 / KoishiPro / YGOMobile 标准 <code>.ypk</code>（内含 <code>*.cdb</code>、<code>script/c*.lua</code>、<code>pics/</code> 或 <code>art/</code> 与可选 <code>strings.conf</code>）。基础官方卡与核心脚本默认受保护不被覆盖；EDOPro 专属语法（如 <code>GetID()</code>）脚本可能会在开局时提示警告。
        </p>
        <p v-if="store.diyBusy" role="status">正在解析并保存 DIY 卡包…</p>
        <p v-if="store.diyError" class="diy-error" role="alert">{{ store.diyError }}</p>
        <div v-if="store.diyPacks.length" class="diy-pack-list">
          <article v-for="pack in store.diyPacks" :key="pack.id" class="diy-pack-item" :class="{ disabled: !pack.enabled }">
            <div class="diy-pack-head">
              <label class="diy-pack-toggle">
                <input
                  type="checkbox"
                  :checked="pack.enabled"
                  :disabled="store.diyBusy"
                  @change="onToggleDiyPack(pack.id, ($event.target as HTMLInputElement).checked)"
                />
                <strong>{{ pack.name }}</strong>
                <span v-if="pack.builtin" class="diy-builtin-tag">内置</span>
              </label>
              <div class="diy-pack-actions">
                <button type="button" :disabled="!pack.enabled" @click="filterByDiyPack(pack.id)">查看卡片</button>
                <button v-if="!pack.builtin" type="button" :disabled="store.diyBusy" @click="onDeleteDiyPack(pack.id, pack.name)">删除</button>
              </div>
            </div>
            <p class="diy-pack-meta">
              {{ pack.cardCount }} 张卡 · {{ pack.scriptCount }} 份脚本 · {{ pack.artCount }} 张卡图<template v-if="pack.setNameCount"> · {{ pack.setNameCount }} 个字段</template>
            </p>
            <ul v-if="pack.warnings.length" class="diy-pack-warnings">
              <li v-for="(warn, idx) in pack.warnings" :key="idx">{{ warn }}</li>
            </ul>
          </article>
        </div>
        <p v-else class="diy-empty">尚未导入任何 DIY 卡包。导入后卡片将保存在本地浏览器中，可直接在组卡器搜索并在决斗中使用。</p>
        <footer>
          <button v-if="store.diyCardIds.size" type="button" @click="showAllDiyCards">筛选全部 DIY 卡 ({{ store.diyCardIds.size }})</button>
          <button type="button" @click="closeDialog">关闭</button>
        </footer>
      </template>
      <template v-else-if="dialogKind === 'zoom' && selectedCard"
        ><div class="zoom-card"><DeckCard :card="selectedCard" :code="selectedCard.id" :base="base" :finish="store.finishFor(selectedCard.id)" /></div
      ></template>
    </dialog>
  </main>
</template>

<script setup lang="ts">
import { resourceImageURL } from '../core/resources/ResourceMedia';

import { assetURL } from "../core/resources/ResourceConfig";

import { computed, nextTick, onMounted, onUnmounted, provide, reactive, ref, watch } from 'vue';
import DeckCard from './DeckCard.vue';
import { useDeckEditorStore } from '../core/deck/DeckEditorStore';
import { isSupersededPrereleaseCard } from '../core/cards/PrereleaseCards';
import { DeckFinishRenderer } from '../core/deck/DeckFinishRenderer';
import { finishOptions } from '../core/deck/SourceCardFinish';
import {
  addCard,
  attributeNames,
  cardLevel,
  cardScale,
  cloneDeck,
  compareCards,
  compareDefense,
  countCard,
  describeRace,
  describeType,
  emptyDeck,
  emptyFilter,
  findCardForRemoval,
  isExtra,
  matchesCard,
  moveCard,
  parseYdk,
  quantity,
  raceNames,
  sections,
  targetError,
  typeNames,
  validateDeck,
  writeYdk,
  type Card,
  type Section,
} from '../core/deck/DeckEditorModel';

const props = defineProps<{ requestedDeckKey?: string; deckSyncNonce?: number }>();
const emit = defineEmits<{ close: [] }>();
const store = useDeckEditorStore();
let lastAppliedDeckSyncNonce = 0;
watch(
  [() => props.deckSyncNonce, () => store.ready],
  ([nonce, isReady]) => {
    const current = nonce ?? 0;
    if (!isReady || current <= 0 || current === lastAppliedDeckSyncNonce) return;
    lastAppliedDeckSyncNonce = current;
    store.syncFromStorage(props.requestedDeckKey);
  },
  { immediate: true },
);
const base = assetURL('deck-editor');
let finishRenderer: DeckFinishRenderer | undefined;
provide('deckFinishRenderer', () => finishRenderer ??= new DeckFinishRenderer(base));
onUnmounted(() => finishRenderer?.dispose());
const host = ref<HTMLElement>(),
  stage = ref<HTMLElement>(),
  dialog = ref<HTMLDialogElement>(),
  collectionScroll = ref<HTMLElement>();
const scale = ref(1),
  stageHeight = ref(1080),
  stageOffsetX = ref(0);
const compact = ref(false), inspecting = ref(false);
function jumpToSection(section: Section) {
  host.value?.querySelector(`[data-deck-section="${section}"]`)?.scrollIntoView({ block: 'start' });
}
const stageStyle = computed(() => compact.value ? {} : {
  width: '1920px',
  height: `${stageHeight.value}px`,
  left: `${stageOffsetX.value}px`,
  transform: `scale(${scale.value})`,
});
const sectionNames: Record<Section, string> = { main: '主卡组', extra: '额外卡组', side: '副卡组' };
const selectedId = ref(0),
  selectedOrigin = ref<{ section: Section; index: number } | null>(null);
const selectedCard = computed(() => store.db.get(selectedId.value));
const currentOrigin = computed(() => {
  const origin = selectedOrigin.value;
  return origin && store.deck[origin.section][origin.index] === selectedId.value ? origin : null;
});
const filter = reactive(emptyFilter()),
  queryInput = ref(filter.query),
  sort = ref('type'),
  filtersOpen = ref(false),
  showInfo = ref(false),
  menu = ref(false);
let queryDebounceTimer: ReturnType<typeof setTimeout> | undefined;
function clearQueryDebounce() {
  if (queryDebounceTimer !== undefined) {
    clearTimeout(queryDebounceTimer);
    queryDebounceTimer = undefined;
  }
}
function onQueryInput(event: Event) {
  const next = (event.target as HTMLInputElement).value;
  queryInput.value = next;
  clearQueryDebounce();
  queryDebounceTimer = setTimeout(() => {
    queryDebounceTimer = undefined;
    filter.query = next;
  }, 150);
}
function submitSearch() {
  clearQueryDebounce();
  filter.query = queryInput.value;
  page.value = 0;
}
watch(
  () => filter.query,
  q => {
    if (queryDebounceTimer === undefined && queryInput.value !== q) queryInput.value = q;
  },
);
const activeTab = ref('collection'),
  history = ref<number[]>([]),
  diyPackFilterId = ref(''),
  page = ref(0),
  pageSize = 90;
const activeDiyPackFilterName = computed(() =>
  diyPackFilterId.value ? store.diyPacks.find(p => p.id === diyPackFilterId.value && p.enabled)?.name ?? '' : '',
);
const tabs = [
  { id: 'collection', label: '卡片列表' },
  { id: 'bookmark', label: '卡片收藏' },
  { id: 'history', label: '卡片历史' },
];
const filtered = computed(() => {
  const subset =
    activeTab.value === 'history' ? history.value : activeTab.value === 'bookmark' ? store.favorites : null;
  const packFilterSet =
    diyPackFilterId.value && activeDiyPackFilterName.value ? store.getDiyPackCardIds(diyPackFilterId.value) : null;
  const items = store.cards.filter(
    c =>
      !isSupersededPrereleaseCard(c.id) &&
      (!subset || subset.includes(c.id)) &&
      (!packFilterSet || packFilterSet.has(c.id)) &&
      matchesCard(c, filter, store.ban, store.diyCardIds),
  );
  if (activeTab.value === 'history')
    return items.sort((a, b) => history.value.indexOf(a.id) - history.value.indexOf(b.id));
  return items.sort((a, b) => {
    const key = sort.value;
    const direction = key.endsWith('Up') ? 1 : -1;
    if (key.startsWith('def')) return compareDefense(a, b, direction) || compareCards(a, b, filter.query);
    const primary = key.startsWith('level')
      ? cardLevel(a) - cardLevel(b)
      : key.startsWith('atk')
        ? a.atk - b.atk
        : 0;
    return primary * direction || compareCards(a, b, filter.query);
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)));
const pageCards = computed(() => filtered.value.slice(page.value * pageSize, (page.value + 1) * pageSize));
watch([filter, sort, activeTab, diyPackFilterId, () => store.banName], () => {
  page.value = 0;
});
watch(pageCount, count => {
  page.value = Math.max(0, Math.min(page.value, count - 1));
});
watch(page, () => {
  collectionScroll.value?.scrollTo({ top: 0 });
});
watch(
  () => store.deck,
  () => {
    selectedOrigin.value = null;
  },
  { deep: true },
);
const issues = computed(() => (store.ready ? validateDeck(store.deck, store.db, store.ban) : []));
const notice = ref('');
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
function notify(message: string) {
  notice.value = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.value = '';
  }, 4500);
}
function attempt(action: () => void) {
  try {
    action();
  } catch (cause) {
    notify(cause instanceof Error ? cause.message : '操作失败');
  }
}
function focusCard(id: number, section?: Section, index?: number) {
  selectedId.value = id;
  selectedOrigin.value = section !== undefined && index !== undefined ? { section, index } : null;
}
function select(id: number, section?: Section, index?: number) {
  focusCard(id, section, index);
  history.value = [id, ...history.value.filter(x => x !== id)].slice(0, 200);
}
function add(card: Card, section?: Section, index?: number) {
  attempt(() => {
    store.commit(addCard(store.deck, card, store.db, store.ban, section, index));
    select(card.id);
  });
}
function addById(id: number) {
  const c = store.db.get(id);
  if (c) add(c);
  else notify('此卡片不在当前数据库中');
}
function remove(section: Section, index: number) {
  const next = cloneDeck(store.deck);
  next[section].splice(index, 1);
  store.commit(next);
  selectedOrigin.value = null;
}
function removeSelected() {
  if (selectedOrigin.value) {
    const origin = currentOrigin.value;
    if (origin) remove(origin.section, origin.index);
    return;
  }
  if (!selectedCard.value) return;
  const match = findCardForRemoval(store.deck, selectedCard.value, store.db);
  if (match) remove(match.section, match.index);
}
function switchSide() {
  const origin = currentOrigin.value;
  const card = selectedCard.value;
  if (!origin || !card) return;
  attempt(() => {
    store.commit(
      moveCard(
        store.deck,
        origin.section,
        origin.index,
        origin.section === 'side' ? (isExtra(card) ? 'extra' : 'main') : 'side',
        store.db,
      ),
    );
    selectedOrigin.value = null;
  });
}
function limit(id: number) {
  const c = store.db.get(id);
  return c ? quantity(c, store.ban, store.db) : 3;
}
function favorite(id: number) {
  if (store.toggleFavorite(id)) notify('收藏已保存');
  return;
}
const stat = (value: number) => (value < 0 ? '?' : value);
const icon = (name: string) => `${base}/ui/GUI_Used/GUI_DeckEdit_${name}.png`;
const ui = (name: string) => `${base}/ui/GUI_Used/${name}.png`;
const typeIcon = (name: string) => `${base}/ui/Icons_Types/GUI_T_Icon1_Other_${name}.png`;
const limitIcon = (count: number) => `${base}/ui/Icons_Types/GUI_T_Icon1_Limit0${count}.png`;
function attributeIcon(c: Card) {
  const id =
    c.type & 2
      ? 8
      : c.type & 4
        ? 9
        : (({ 16: 1, 32: 2, 2: 3, 4: 4, 1: 5, 8: 6, 64: 7 } as Record<number, number>)[c.attribute] ?? 7);
  return `${base}/ui/Icons_Attribute/GUI_T_Icon1_Attr0${id}.png`;
}
function counters(s: Section) {
  const list = store.deck[s].map(id => store.db.get(id));
  const masks =
    s === 'extra'
      ? [
          [0x40, '融合', '#bb9bea'],
          [0x2000, '同调', '#f3f3f3'],
          [0x800000, '超量', '#a4abb2'],
          [0x4000000, '连接', '#559cdd'],
        ]
      : [
          [1, '怪兽', '#d1ae7b'],
          [2, '魔法', '#53bba6'],
          [4, '陷阱', '#cd78a7'],
        ];
  return masks.map(([mask, label, color]) => ({
    label: String(label),
    color: String(color),
    icon: ({ 1: 1, 2: 2, 4: 3, 64: 4, 8192: 5, 8388608: 6, 67108864: 7 } as Record<number, number>)[Number(mask)],
    count: list.filter(c => c && c.type & Number(mask)).length,
  }));
}
function gridStyle(s: Section) {
  const count = store.deck[s].length,
    rows = s === 'main' ? 4 : 1,
    columns = Math.max(10, Math.ceil(count / rows));
  const columnWidth = columns > 10 ? Math.max(48, (756 - 72) / (columns - 1)) : 76;
  return { gridTemplateColumns: `repeat(${columns}, ${columnWidth}px)` };
}
function sortDeck() {
  const next = cloneDeck(store.deck);
  for (const s of sections)
    next[s].sort((a, b) => {
      const x = store.db.get(a),
        y = store.db.get(b);
      return x && y ? compareCards(x, y) : a - b;
    });
  store.commit(next);
  menu.value = false;
}
function shuffle() {
  const next = cloneDeck(store.deck);
  for (let i = next.main.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next.main[i], next.main[j]] = [next.main[j], next.main[i]];
  }
  store.commit(next);
  menu.value = false;
}
function duplicate() {
  const next = cloneDeck(store.deck);
  next.name = `${next.name.slice(0, 94)} - 复制`;
  next.deckId = '';
  store.commit(next);
  store.selectedKey = '';
  pendingProtectorCover = null;
  menu.value = false;
  notify('已复制；保存后成为独立卡组');
}
function clearDeck() {
  const next = cloneDeck(store.deck);
  for (const s of sections) next[s] = [];
  store.commit(next);
  closeDialog();
}
function resetFilter() {
  clearQueryDebounce();
  queryInput.value = '';
  diyPackFilterId.value = '';
  Object.assign(filter, emptyFilter());
  sort.value = 'type';
}
async function deleteCurrentDeck() {
  const key = store.selectedKey;
  if (!key || !store.saved[key]) return;
  const name = store.saved[key].name;
  if (await store.deleteDeck(key)) {
    menu.value = false;
    notify(`已删除已保存卡组“${name}”`);
  }
}
const saving = ref(false);
let pendingProtectorCover: { id: number; label: string } | null = null;
watch(() => store.draftGeneration, () => { pendingProtectorCover = null; }, { flush: 'sync' });
async function save() {
  if (saving.value) return false;
  saving.value = true;
  try {
    const cover = pendingProtectorCover;
    const generation = store.draftGeneration;
    await store.save();
    if (cover && generation === store.draftGeneration && store.saved[store.selectedKey]?.protector === cover.id) {
      syncProtectorPreferences(cover.id, cover.label);
    }
    if (pendingProtectorCover === cover) pendingProtectorCover = null;
    notify('卡组已保存到当前浏览器');
    return true;
  } catch (cause) {
    notify(cause instanceof Error ? cause.message : '卡组保存失败');
    return false;
  } finally {
    saving.value = false;
  }
}
function download() {
  attempt(() => {
    const blob = new Blob([writeYdk(store.deck)], { type: 'text/plain;charset=utf-8' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = (store.deck.name.trim() || 'deck').replace(/[<>:"/\\|?*]/g, '_') + '.ydk';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('YDK 已导出');
  });
}

const drag = ref<{ id: number; section?: Section; index?: number } | null>(null);
const dragPosition = reactive({ x: 0, y: 0 });
let pointer: {
  pointerId: number;
  x: number;
  y: number;
  id: number;
  section?: Section;
  index?: number;
  target: HTMLElement;
  pointerType: string;
  lastX: number;
  lastY: number;
  captured: boolean;
} | null = null;
const TOUCH_LONG_PRESS_MS = 220;
const TOUCH_SCROLL_CANCEL_PX = 8;
const MOUSE_DRAG_THRESHOLD_PX = 6;
let touchHoldTimer: ReturnType<typeof setTimeout> | undefined;
let suppressClick = false;
function clearTouchHoldTimer() {
  if (touchHoldTimer !== undefined) {
    clearTimeout(touchHoldTimer);
    touchHoldTimer = undefined;
  }
}
function updateDragPosition(clientX: number, clientY: number) {
  if (!host.value) return;
  const bounds = (stage.value ?? host.value).getBoundingClientRect();
  const safeScale = Math.max(0.1, scale.value || 1);
  dragPosition.x = (clientX - bounds.left) / safeScale - 61.2;
  dragPosition.y = (clientY - bounds.top) / safeScale - 85.85;
}
// Android may emit a compatibility MouseEvent during a long press.
let lastCardPointer = '';
function allowCardMenu(event: MouseEvent) {
  const kind = ('pointerType' in event && event.pointerType) || lastCardPointer;
  return kind !== 'touch';
}
function startPointer(event: PointerEvent, id: number, section?: Section, index?: number) {
  lastCardPointer = event.pointerType;
  if (event.button !== 0 || !event.isPrimary) return;
  suppressClick = false;
  const target = event.currentTarget as HTMLElement;
  cancelPointer();
  suppressClick = false;
  const pointerId = event.pointerId;
  if (event.pointerType === 'touch') {
    pointer = {
      pointerId,
      pointerType: 'touch',
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      id,
      section,
      index,
      target,
      captured: false,
    };
    touchHoldTimer = setTimeout(() => {
      touchHoldTimer = undefined;
      if (!pointer || pointer.pointerId !== pointerId || drag.value) return;
      try {
        target.setPointerCapture(pointerId);
        pointer.captured = true;
      } catch (cause) {
        console.warn('[DeckEditor] Could not capture touch drag', cause);
        cancelPointer();
        return;
      }
      drag.value = { id, section, index };
      updateDragPosition(pointer.lastX, pointer.lastY);
    }, TOUCH_LONG_PRESS_MS);
    return;
  }
  let captured = false;
  try {
    target.setPointerCapture(pointerId);
    captured = true;
  } catch (cause) {
    console.warn('[DeckEditor] Could not capture pointer drag', cause);
  }
  pointer = {
    pointerId,
    pointerType: event.pointerType || 'mouse',
    x: event.clientX,
    y: event.clientY,
    lastX: event.clientX,
    lastY: event.clientY,
    id,
    section,
    index,
    target,
    captured,
  };
  // pointer capture handled per pointerType above
}
function pointerMove(event: PointerEvent) {
  if (!pointer || pointer.pointerId !== event.pointerId) return;
  pointer.lastX = event.clientX;
  pointer.lastY = event.clientY;
  if (pointer.pointerType === 'touch') {
    if (!drag.value) {
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) >= TOUCH_SCROLL_CANCEL_PX) {
        cancelPointer();
      }
      return;
    }
  } else if (!drag.value && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < MOUSE_DRAG_THRESHOLD_PX) {
    return;
  }
  event.preventDefault();
  if (!drag.value) drag.value = { id: pointer.id, section: pointer.section, index: pointer.index };
  updateDragPosition(event.clientX, event.clientY);
}
function pointerUp(event: PointerEvent) {
  if (!pointer || pointer.pointerId !== event.pointerId) return;
  const moving = !!drag.value;
  if (moving) {
    suppressClick = true;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const section = target?.closest<HTMLElement>('[data-deck-section]')?.dataset.deckSection as Section | undefined;
    const indexText = target?.closest<HTMLElement>('[data-card-index]')?.dataset.cardIndex;
    if (section) drop(section, indexText === undefined ? undefined : Number(indexText));
    else if (target?.closest('.collection-scroll,.editor-footer')) dropOutside();
  }
  cancelPointer();
}
function cancelPointer() {
  clearTouchHoldTimer();
  if (pointer?.captured) {
    try {
      if (pointer.target.hasPointerCapture(pointer.pointerId)) pointer.target.releasePointerCapture(pointer.pointerId);
    } catch (cause) {
      console.warn('[DeckEditor] Could not release pointer capture', cause);
    }
  }
  pointer = null;
  drag.value = null;
}
function onLostPointerCapture(event: PointerEvent) {
  if (pointer && pointer.pointerId === event.pointerId && pointer.target === event.target) cancelPointer();
}
function onContainerScroll() {
  if (pointer && !drag.value) cancelPointer();
}
function preventScrollDuringDrag(event: TouchEvent) {
  if (drag.value) event.preventDefault();
}
function suppressDragClick(event: MouseEvent) {
  if (suppressClick) {
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }
}
function dragError(s: Section) {
  const c = drag.value && store.db.get(drag.value.id);
  return c ? targetError(c, s) : '未知卡片';
}
function drop(s: Section, index?: number) {
  const d = drag.value;
  drag.value = null;
  if (!d) return;
  attempt(() => {
    if (d.section !== undefined) store.commit(moveCard(store.deck, d.section, d.index!, s, store.db, index));
    else {
      const c = store.db.get(d.id);
      if (c) store.commit(addCard(store.deck, c, store.db, store.ban, s, index));
    }
  });
}
function dropOutside() {
  const d = drag.value;
  drag.value = null;
  if (d?.section !== undefined) remove(d.section, d.index!);
}

interface ProtectorOption {
  id: number;
  name: string;
  image: string;
}
const protectorOptions = ref<ProtectorOption[]>([]);
const protectorLoading = ref(false);
const protectorQuery = ref('');
const protectorPage = ref(0);
const protectorPageSize = 18;
const filteredProtectors = computed(() => {
  const q = protectorQuery.value.trim().toLowerCase();
  if (!q) return protectorOptions.value;
  return protectorOptions.value.filter(item => item.name.toLowerCase().includes(q) || String(item.id).includes(q));
});
const protectorPageCount = computed(() => Math.max(1, Math.ceil(filteredProtectors.value.length / protectorPageSize)));
const pageProtectors = computed(() =>
  filteredProtectors.value.slice(protectorPage.value * protectorPageSize, (protectorPage.value + 1) * protectorPageSize),
);
watch(protectorQuery, () => { protectorPage.value = 0; });
function protectorThumb(image: string) {
  return image ? resourceImageURL(assetURL('protectors/' + image)) : undefined;
}
async function loadProtectorOptions() {
  if (protectorOptions.value.length || protectorLoading.value) return;
  protectorLoading.value = true;
  try {
    const mod = await import('../../assets/protectors/materials.json');
    const packet = (mod.default ?? mod) as {
      items: Array<{ id: number; name: string; material: string }>;
      materials: Record<string, { textures?: Record<string, { image?: { path?: string } }> }>;
    };
    protectorOptions.value = packet.items.map(item => {
      const mat = packet.materials[item.material];
      const tex = mat?.textures?._MainTex ?? (mat?.textures ? Object.values(mat.textures)[0] : undefined);
      return { id: item.id, name: item.name, image: tex?.image?.path ?? '' };
    });
  } catch (cause) {
    console.warn('[DeckEditor] Could not load protector catalog', cause);
    notify('卡套列表加载失败');
  } finally {
    protectorLoading.value = false;
  }
}
function syncProtectorPreferences(id: number, label: string) {
  try {
    const rawPref = JSON.parse(localStorage.getItem('mdpro3-protector-appearance') ?? 'null');
    const farId = Array.isArray(rawPref) && typeof rawPref[1] === 'number' ? rawPref[1] : 1070001;
    localStorage.setItem('mdpro3-protector-appearance', JSON.stringify([id, farId]));
  } catch {}
  try {
    const key = store.selectedKey;
    if (key) {
      const rawCovers = JSON.parse(localStorage.getItem('mdpro3-st.deck-covers.v1') ?? '{}');
      const map = rawCovers && typeof rawCovers === 'object' && !Array.isArray(rawCovers) ? rawCovers : {};
      map[key] = { type: 'protector', id, src: `assets/cosmetics/protectors/${id}.webp`, label };
      localStorage.setItem('mdpro3-st.deck-covers.v1', JSON.stringify(map));
    }
  } catch {}
}
function selectProtector(item: ProtectorOption) {
  const next = cloneDeck(store.deck);
  next.protector = item.id;
  store.commit(next);
  pendingProtectorCover = { id: item.id, label: item.name };
  notify(`已更换卡组卡套：${item.name}`);
  closeDialog();
}
const dialogKind = ref('');
const dialogTitles: Record<string, string> = {
  library: '卡组列表',
  protector: '卡组卡套',
  import: '导入卡组',
  diy: 'DIY 扩展卡包 (.ypk)',
  unsaved: '保存修改',
  clear: '清空卡组',
  validation: '卡组检查',
  zoom: '卡片详情',
};
async function onDiyFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files ? [...input.files] : [];
  input.value = '';
  if (!files.length) return;
  let totalCards = 0;
  let importedPacks = 0;
  let lastPackId = '';
  for (const file of files) {
    try {
      const summary = await store.importDiyFile(file);
      totalCards += summary.cardCount;
      importedPacks++;
      lastPackId = summary.id;
    } catch (cause) {
      notify(`导入 ${file.name} 失败：${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }
  if (importedPacks > 0) {
    notify(`已导入 ${importedPacks} 个 DIY 卡包（共 ${totalCards} 张卡片）`);
    if (importedPacks === 1 && lastPackId) {
      diyPackFilterId.value = lastPackId;
      activeTab.value = 'collection';
    }
  }
}
async function onToggleDiyPack(packId: string, enabled: boolean) {
  await store.toggleDiyPack(packId, enabled);
  if (!enabled && diyPackFilterId.value === packId) diyPackFilterId.value = '';
  notify(enabled ? '已启用 DIY 卡包' : '已停用 DIY 卡包');
}
async function onDeleteDiyPack(packId: string, name: string) {
  if (await store.deleteDiyPack(packId)) {
    if (diyPackFilterId.value === packId) diyPackFilterId.value = '';
    notify(`已删除 DIY 卡包“${name}”`);
  }
}
function filterByDiyPack(packId: string) {
  resetFilter();
  activeTab.value = 'collection';
  diyPackFilterId.value = packId;
  closeDialog();
}
function showAllDiyCards() {
  resetFilter();
  activeTab.value = 'collection';
  filter.pool = -1;
  closeDialog();
}
let pendingAction: (() => void) | undefined;
async function openDialog(kind: string) {
  if (kind !== 'import') invalidateImportRead();
  if (kind === 'protector') {
    protectorQuery.value = '';
    protectorPage.value = 0;
    void loadProtectorOptions();
  }
  dialogKind.value = kind;
  menu.value = false;
  await nextTick();
  if (!dialog.value?.open) dialog.value?.showModal();
  dialog.value?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
}
function onDialogClose() {
  if (dialog.value?.open) return;
  invalidateImportRead();
  dialogKind.value = '';
  pendingAction = undefined;
}
function closeDialog() {
  invalidateImportRead();
  dialog.value?.close();
  pendingAction = undefined;
}
function guard(action: () => void) {
  if (store.dirty) {
    pendingAction = action;
    void openDialog('unsaved');
  } else action();
}
async function leave(withSave: boolean) {
  const action = pendingAction;
  if (withSave && (!(await save()) || pendingAction !== action || dialogKind.value !== 'unsaved' || store.dirty)) return;
  if (!withSave) store.discardDraft();
  pendingAction = undefined;
  dialog.value?.close();
  action?.();
}
const importDraft = ref({ name: '导入卡组', text: '' });
const importReading = ref(false);
let importRequest = 0;
function invalidateImportRead() {
  importRequest++;
  importReading.value = false;
}
async function readFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  input.value = '';
  invalidateImportRead();
  if (file.size > 1024 * 1024) {
    notify('YDK 文件超过 1 MB');
    return;
  }
  const request = importRequest;
  importReading.value = true;
  try {
    const text = await file.text();
    if (request === importRequest) {
      importDraft.value = { name: file.name.replace(/\.ydk$/i, '').slice(0, 100), text };
    }
  } catch (cause) {
    if (request === importRequest) {
      console.warn('[DeckEditor] Could not read YDK file', cause);
      notify('无法读取此文件');
    }
  } finally {
    if (request === importRequest) importReading.value = false;
  }
}
function importDeck() {
  if (importReading.value) return;
  attempt(() => {
    const next = parseYdk(importDraft.value.text, importDraft.value.name);
    guard(() => {
      store.load(next, '', true);
      closeDialog();
      notify('已载入 YDK，请保存卡组');
    });
  });
}
function keyboard(event: KeyboardEvent) {
  if (dialog.value?.open) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    void save();
  }
  if (
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLTextAreaElement ||
    event.target instanceof HTMLSelectElement
  )
    return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    event.shiftKey ? store.redo() : store.undo();
  }
  if (event.key === 'Delete') removeSelected();
}
function beforeUnload(event: BeforeUnloadEvent) {
  if (store.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
}
function onWindowBlur() {
  cancelPointer();
}
function onVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) cancelPointer();
}
let observer: ResizeObserver | undefined;
let hostTouchBound: HTMLElement | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    compact.value = width <= 960 || height <= 500 || window.matchMedia('(pointer: coarse)').matches;
    if (!compact.value) inspecting.value = false;
    const rawW = Number.isFinite(width) && width > 0 ? width : 1920;
    const rawH = Number.isFinite(height) && height > 0 ? height : 1080;
    const minStageH = 880;
    scale.value = compact.value ? 1 : Math.max(0.1, Math.min(rawW / 1920, rawH / minStageH));
    stageHeight.value = compact.value ? rawH : Math.max(minStageH, rawH / scale.value);
    stageOffsetX.value = compact.value ? 0 : Math.max(0, (rawW - 1920 * scale.value) / 2);
  });
  if (host.value) {
    observer.observe(host.value);
    hostTouchBound = host.value;
    hostTouchBound.addEventListener('touchmove', preventScrollDuringDrag, { passive: false });
  }
  window.addEventListener('beforeunload', beforeUnload);
  window.addEventListener('blur', onWindowBlur);
  document.addEventListener('visibilitychange', onVisibilityChange);
  void store.initialize(base);
});
onUnmounted(() => {
  pendingProtectorCover = null;
  invalidateImportRead();
  cancelPointer();
  observer?.disconnect();
  clearTimeout(noticeTimer);
  clearQueryDebounce();
  hostTouchBound?.removeEventListener('touchmove', preventScrollDuringDrag);
  hostTouchBound = undefined;
  window.removeEventListener('beforeunload', beforeUnload);
  window.removeEventListener('blur', onWindowBlur);
  document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>

<style scoped src="./deck-source-skins.css"></style>
<style scoped src="./DeckEditor.css"></style>
