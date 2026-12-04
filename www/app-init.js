// ★2026-09-06 分页新手引导（用户定稿 v3）：哪一页讲哪一件事——概览/记录/计划/设置各一张小引导卡，
//   点卡内按钮只做动作并跳转（绝不自动关闭引导）；右上 ✕ 只关闭【当前页面】这一张卡，其它页卡照常——每卡独立记忆（互不影响）
var GUIDE_CARDS = ['welcomeBanner', 'guideRecords', 'guidePlans', 'guideSettings'];
var guideSeen = {};              // ★v3 每卡独立关闭状态：{ 卡id: true }
var welcomeBannerShown = false;  // 兼容占位（旧引用），实际逻辑由 guideSeen 取代

function resetGuideSeen() { guideSeen = {}; }   // ★测试钩子：清空全部卡的已关状态（_test_p0p3.js 用它重置引导状态；test.js 有断言保护 —— 勿删）
function loadGuideSeenState() {
    try {
        var i, k;
        // v1.1.9.8 及以前是「整体 ✕」（welcome_seen_v1）→ 老用户已关过视为四卡全 seen
        if (AppStore.getItem('welcome_seen_v1') === true) {
            for (i = 0; i < GUIDE_CARDS.length; i++) guideSeen[GUIDE_CARDS[i]] = true;
            return;
        }
        for (i = 0; i < GUIDE_CARDS.length; i++) {
            k = 'hiking_guide_seen_' + GUIDE_CARDS[i];
            if (AppStore.getItem(k) === true) guideSeen[GUIDE_CARDS[i]] = true;
        }
    } catch (e) { /* 忽略 */ }
}
function currentGuideCardId() {
    var tab = (typeof currentTabId !== 'undefined') ? currentTabId : 'overview';
    var map = { overview: 'welcomeBanner', records: 'guideRecords', plans: 'guidePlans', settings: 'guideSettings' };
    var id = map[tab] || 'welcomeBanner';
    // ★2026-09-18 用户要求：山册视图也照常显示记录卡（原「切山册就隐藏」与计划页「切日历仍有卡」不一致）
    return id;
}
function showTabGuides() {
    try {
        var want = currentGuideCardId();
        for (var i = 0; i < GUIDE_CARDS.length; i++) {
            var id = GUIDE_CARDS[i], el = document.getElementById(id);
            if (!el) continue;
            // 只显示「当前页对应且该卡未 ✕」的卡
            el.style.display = (id === want && !guideSeen[id]) ? 'block' : 'none';
        }
    } catch (e) { /* 引导绝不影响主流程 */ }
}
function dismissGuide(cardId) {
    if (!cardId || guideSeen[cardId]) return;
    guideSeen[cardId] = true;
    try { AppStore.setItem('hiking_guide_seen_' + cardId, true); } catch (e) { /* 忽略 */ }
    showTabGuides();   // 只隐藏本卡（其它卡未 seen，切页后照常显示）
}
function bindTabGuides() {
    try {
        // ✕ 关闭：定位点击的 ✕ 属于哪张卡，只关那一张（v3 用户要求：不能一关全关）
        document.addEventListener('click', function (ev) {
            var c = ev.target && ev.target.closest ? ev.target.closest('.wb-guide-close') : null;
            if (!c) return;
            var card = c.closest ? c.closest('#welcomeBanner,#guideRecords,#guidePlans,#guideSettings') : null;
            dismissGuide(card ? card.id : null);
        });
        // 概览卡：去记录页写第一笔（★2026-10-19 用户要求「去掉示例功能」→ 「先看看示例」按钮与其绑定已删除，
        //   改为在卡片上用一句话说明「记录 / 计划」两个 ＋ 入口的位置，见 index.html 的 #wbWhereHint）
        var go = document.getElementById('welcomeGoBtn');
        if (go) go.addEventListener('click', function () {
            try { switchTab('records'); showTabGuides(); } catch (e) { /* 忽略 */ }
            setTimeout(function () {
                var h = (typeof handleAddRecordFlow === 'function') ? handleAddRecordFlow : (typeof addNewRecord === 'function' ? addNewRecord : null);
                if (h) h();
            }, 350);
        });
        // 记录卡：记下第一笔 / 去山册看看（均不关闭引导）
        var rg = document.getElementById('rGoBtn');
        if (rg) rg.addEventListener('click', function () {
            var h = (typeof handleAddRecordFlow === 'function') ? handleAddRecordFlow : (typeof addNewRecord === 'function' ? addNewRecord : null);
            if (h) { try { h(); } catch (e) { /* 忽略 */ } }
        });
        var rm = document.getElementById('rMbBtn');
        if (rm) rm.addEventListener('click', function () {
            try { if (typeof recordsViewMode !== 'undefined') recordsViewMode = 'mountain'; if (typeof applyRecordsView === 'function') applyRecordsView(); showTabGuides(); } catch (e) { /* 忽略 */ }
        });
        // 计划卡：添加一条计划（触发标题行「＋」按钮同一流程）
        var pg = document.getElementById('pGoBtn');
        if (pg) pg.addEventListener('click', function () {
            try { var addBtn = document.getElementById('addPlannedTripBtn'); if (addBtn) addBtn.click(); } catch (e) { /* 忽略 */ }
        });
        // 设置卡：去看看导出
        var sg = document.getElementById('sGoBtn');
        if (sg) sg.addEventListener('click', function () {
            try { if (typeof showExportModal === 'function') showExportModal(); else if (typeof openExportModal === 'function') openExportModal(); } catch (e) { /* 忽略 */ }
        });
    } catch (e2) { /* 忽略 */ }
}


async function init() {
    if (isInitialized) {
        return;
    }

    isInitialized = true;
    const startTime = performance.now();

    try {
        // ★2026-08-28 底层优化：启动不再预渲染记录表——此时数据未加载（records=空），
        //   渲染空表 + 空数据统计纯属浪费（且与数据加载后的 updateStatistics 重复执行两次）；
        //   启动默认在概览页，记录/计划表由 switchTab 懒渲染兜底（v1.1.1.5 机制）
        
        const [storageData, darkModeData, themeModeData, titleData, statsTitleData, recordsTitleData, plannedTitleData, settingsTitleData, heatmapTitleData, fpsData, hapticData] = await Promise.allSettled([
            AppStore.getItem(STORAGE_KEY),
            AppStore.getItem(DARK_MODE_KEY),
            AppStore.getItem(THEME_MODE_KEY),
            AppStore.getItem(APP_TITLE_KEY),
            AppStore.getItem(STATS_TITLE_KEY),
            AppStore.getItem(RECORDS_TITLE_KEY),
            AppStore.getItem(PLANNED_TITLE_KEY),
            AppStore.getItem(SETTINGS_TITLE_KEY),
            AppStore.getItem(HEATMAP_TITLE_KEY),
            AppStore.getItem(SHOW_FPS_KEY),
            AppStore.getItem(HAPTIC_KEY)
        ]);
        
        if (storageData.status === 'fulfilled' && storageData.value && Array.isArray(storageData.value.records)) {
            // ★2026-09-05 P0-2 记录数据先过 schema 迁移链（老数据 v0 自动透传）
            // ★2026-09-17 加载也走归一化：原先的严格 filter 会在启动时静默丢掉类型不符的记录（比保存路径更早生效）
            records = applySchemaMigrations(storageData.value.records, RECORD_SCHEMA_MIGRATIONS)
                .map(record => normalizeRecordFields(record))
                .filter(record => record !== null)
                .map(record => ({
                ...record,
                name: record.name.trim(),
                difficulty: Math.min(5, Math.max(1, Math.round(record.difficulty))),
                elevation: Math.max(0, Math.round(record.elevation))
            }));
        }
        
        // ★2026-09-20 上次读取数据若发现损坏，已把原始串隔离保存 → 明确告知用户（不静默、不丢数据）
        try {
            if (localStorage.getItem('hiking_records_corrupt')) {
                setTimeout(function () {
                    try { showErrorMessage('本地数据读取异常：原始数据已备份保留，未丢失'); } catch (eW) { /* 忽略 */ }
                }, 900);
            }
        } catch (eW2) { /* 忽略 */ }

        // 主题模式加载（v1.4.10.2 三态：优先读新 themeMode，兼容旧 isDarkMode 布尔）
        let loadedTheme = null;
        if (themeModeData.status === 'fulfilled' && themeModeData.value && typeof themeModeData.value.mode === 'string') {
            loadedTheme = themeModeData.value.mode;
        }
        if (!loadedTheme && darkModeData.status === 'fulfilled' && darkModeData.value && typeof darkModeData.value.isDarkMode === 'boolean') {
            // 旧数据：isDarkMode=true → dark，false → light（不是 auto，避免与用户手动选择冲突）
            loadedTheme = darkModeData.value.isDarkMode ? 'dark' : 'light';
        }
        themeMode = (loadedTheme === 'light' || loadedTheme === 'dark' || loadedTheme === 'auto') ? loadedTheme : 'auto';
        applyThemeMode();
        
        if (titleData.status === 'fulfilled' && titleData.value && typeof titleData.value.title === 'string') {
            const titleElement = document.getElementById('appTitle');
            if (titleElement) {
                titleElement.textContent = titleData.value.title;
            }
        }
        
        // 加载区块标题
        if (statsTitleData.status === 'fulfilled' && statsTitleData.value && typeof statsTitleData.value.title === 'string') {
            const titleElement = document.getElementById('statsTitle');
            if (titleElement) {
                const titleTextElement = titleElement.querySelector('.title-text');
                if (titleTextElement) {
                    titleTextElement.textContent = statsTitleData.value.title;
                }
            }
        }
        
        if (recordsTitleData.status === 'fulfilled' && recordsTitleData.value && typeof recordsTitleData.value.title === 'string') {
            const titleElement = document.getElementById('recordsTitle');
            if (titleElement) {
                const titleTextElement = titleElement.querySelector('.title-text');
                if (titleTextElement) {
                    titleTextElement.textContent = recordsTitleData.value.title;
                }
            }
        }
        
        if (plannedTitleData.status === 'fulfilled' && plannedTitleData.value && typeof plannedTitleData.value.title === 'string') {
            const titleElement = document.getElementById('plannedTitle');
            if (titleElement) {
                const titleTextElement = titleElement.querySelector('.title-text');
                if (titleTextElement) {
                    titleTextElement.textContent = plannedTitleData.value.title;
                }
            }
        }
        
        if (settingsTitleData.status === 'fulfilled' && settingsTitleData.value && typeof settingsTitleData.value.title === 'string') {
            const titleElement = document.getElementById('settingsTitle');
            if (titleElement) {
                const titleTextElement = titleElement.querySelector('.title-text');
                if (titleTextElement) {
                    titleTextElement.textContent = settingsTitleData.value.title;
                }
            }

        if (heatmapTitleData.status === 'fulfilled' && heatmapTitleData.value && typeof heatmapTitleData.value.title === 'string') {
            const titleElement = document.getElementById('heatmapTitle');
            if (titleElement) {
                const titleTextElement = titleElement.querySelector('.title-text');
                if (titleTextElement) {
                    titleTextElement.textContent = heatmapTitleData.value.title;
                }
            }
        }
        }
        
        // 帧率显示开关
        // ★2026-10-22 三层优先级：用户手动设置 > 远程 config（fpsDefault）> 代码内默认 false
        var _fpsUserSet = (fpsData.status === 'fulfilled' && fpsData.value && typeof fpsData.value.showFps === 'boolean');
        if (_fpsUserSet) {
            showFps = fpsData.value.showFps;
        } else {
            showFps = RemoteConfig.get('fpsDefault', false);
        }
        applyFpsPreference();

        // ★2026-10-23 B2/B3 + 2026-12-04 B2b：公告/诊断卡/停更弹窗 —— 先用本地缓存渲染一次（离线表现一致），
        //   拉到新配置后各 render 内部有幂等判断，不会重复插入
        try { RemoteConfig.loadCache(); applyRemoteTexts(); renderRemoteNotice(); renderDebugCard(); renderStopNotice(); } catch (e) { /* 忽略 */ }

        // 远程配置：后台拉取（不阻塞启动；3s 超时 / 离线跳过 / 失败静默）
        if (typeof RemoteConfig !== 'undefined' && RemoteConfig.init) {
            try {
                RemoteConfig.init().then(function (ok) {
                    if (!ok) return;   // 离线 / 超时 / 格式错 —— 继续用缓存或默认值
                    // ① 帧率：用户手动设过就不覆盖他的选择
                    if (!_fpsUserSet) {
                        var want = RemoteConfig.get('fpsDefault', showFps);
                        if (want !== showFps) { showFps = want; try { applyFpsPreference(); } catch (e) { /* 忽略 */ } }
                    }
                    // ③ 公告 / 诊断卡 / 停更弹窗：远程可能刚改了内容或开关
                    try { applyRemoteTexts(); renderRemoteNotice(); renderDebugCard(); renderStopNotice(); } catch (eN) { /* 忽略 */ }
                }).catch(function () { /* 静默 */ });
            } catch (e) { /* 环境不支持时不中断启动 */ }
        }
        
        // 震动反馈开关（v1.1.1.1，默认开）
        if (hapticData.status === 'fulfilled' && hapticData.value && typeof hapticData.value.enabled === 'boolean') {
            hapticEnabled = hapticData.value.enabled;
        }
        const hapticToggleEl = document.getElementById('hapticToggle');
        if (hapticToggleEl) hapticToggleEl.checked = hapticEnabled;

        // ★2026-10-23 隐藏当前环境用不了的设置项（iOS 网页：震动 / 检查更新）
        try { hideUnsupportedSettings(); } catch (eH) { /* 忽略 */ }
        
        // ★2026-08-21 v1.1.1.5 启动优化：启动只渲染当前概览页，记录/计划表格延迟到切 tab 时渲染
        updateStatistics();
        // ★2026-09-15 里程碑补领（启动时机）：升级后把历史已达成的档位静默补上（入口红点提示，不弹窗）
        if (typeof checkMilestones === 'function') { try { checkMilestones(true); } catch (e) { /* 忽略 */ } }
                // ★2026-09-05 提示灵活化：视图说明灰字单击即收起（收起的是该视图这条；切换视图 apply 时自动恢复显示）
        document.addEventListener('click', function (ev) {
            try {
                var cap = ev.target && ev.target.closest ? ev.target.closest('.view-caption') : null;
                if (cap) cap.style.display = 'none';
            } catch (e) { /* 忽略 */ }
        });
        // ★2026-09-06 分页引导 v3：恢复每卡独立 ✕ 状态（老版整体 seen 兼容四卡全关）→ 绑定 → 显示当前页卡
        try { loadGuideSeenState(); } catch (eS) { /* 忽略 */ }
        bindTabGuides();
        showTabGuides();
        // ★2026-09-05 P1-7 本地每周自动备份检查（App 且有数据才触发，不阻塞启动）
        setTimeout(function () { try { if (typeof autoLocalBackupIfDue === 'function') autoLocalBackupIfDue(); } catch (e) { /* ignore */ } }, 1500);
        // ★2026-09-05 P1-⑦ 计划过期关怀：数据渲染后一次性弹窗（引导卡显示中则等下次启动，避免叠窗）
        setTimeout(function () {
            try {
                if (typeof maybeShowOverdueCare !== 'function') return;
                var wb = document.getElementById('welcomeBanner');
                if (wb && wb.style.display === 'block') return;
                maybeShowOverdueCare();
            } catch (e8) { /* 忽略 */ }
        }, 2600);
        
        // ★2026-08-27 启动并行：计划 + 同步配置/状态并行加载（原串行 await，省一次 IndexedDB 往返，启动更快）
        await Promise.all([
            loadPlannedTripsFromStorage(),
            loadSyncState().catch(function () { /* 同步初始化失败不阻塞启动 */ })
        ]);
        // ★2026-08-28 底层优化：数据全部就绪后，仅当用户已在记录/计划页（数据未加载完就切页的边界）才补渲染；
        //   正常启动停在概览页，表格继续由 switchTab 懒渲染兜底，零额外开销
        try {
            if (currentTabId === 'records' && typeof renderTable === 'function') renderTable();
            else if (currentTabId === 'plans' && typeof renderPlannedTripsTable === 'function') renderPlannedTripsTable();
        } catch (e) { /* 补渲染失败不影响启动 */ }
        // ★2026-08-30 通知点击动作消费（冷启动路径）：点通知本体 → 按 navigate 跳转
        //（consumeNotifyAction 取走即清空，重复调用幂等）
        // ★2026-09-01 通知分级：备份提醒点通知 → 跳设置页（navigate=settings）
        var _notifyConsumeRetry = 0;   // ★2026-10-19 桥就绪前的重试计数（见函数内注释）
        function consumeNotifyActionOnce() {
            try {
                if (!window.XixiFileBridge || typeof window.XixiFileBridge.consumeNotifyAction !== 'function') {
                    // ★★2026-10-19 修「点快捷方式/通知没反应」：原生把 addJavascriptInterface 挂在
                    //   `onPageLoaded`（≈ onPageFinished）里，而页面 JS 在那之前就跑完了
                    //   ⇒ 冷启动时这里读不到 XixiFileBridge，旧代码第一行就 return，**动作被彻底丢掉**。
                    //   现改为延迟重试（300ms × 8 ≈ 2.4s），等桥注入后继续消费；桥永远不可用（网页版）也只是空跑。
                    _notifyConsumeRetry = (_notifyConsumeRetry || 0) + 1;
                    if (_notifyConsumeRetry <= 8) setTimeout(consumeNotifyActionOnce, 300);
                    return;
                }
                var notifyAction = window.XixiFileBridge.consumeNotifyAction();
                if (!notifyAction) return;
                var notifyObj = JSON.parse(notifyAction);
                if (notifyObj && notifyObj.navigate === 'plans') {
                    try { switchTab('plans'); } catch (e) { /* 跳转失败不影响 */ }
                } else if (notifyObj && notifyObj.navigate === 'settings') {
                    try { switchTab('settings'); } catch (e) { /* 跳转失败不影响 */ }
                } else if (notifyObj && notifyObj.navigate === 'addplan') {
                    // ★2026-10-19 用户要求：桌面快捷方式「记一笔徒步」→ **直达「添加计划」弹窗**
                    //   （原先 quickadd 是直达「添加记录」；两条分支并存，改 shortcuts.xml 的 value 即可切换）
                    //   沿用 quickadd 的「轮询直到弹窗出现」思路：先检测是否已弹出，未弹出才调 addNewPlannedTrip，
                    //   避免重复新建空计划（addNewPlannedTrip 会 unshift 一条空 trip 并打开编辑弹窗）。
                    try {
                        switchTab('plans');
                        var _apTry = 0;
                        var _apTimer = setInterval(function () {
                            _apTry++;
                            var _pdTitle = null;
                            try { _pdTitle = document.querySelector('.record-detail-modal .rd-tt'); } catch (e6) { /* ignore */ }
                            if (_pdTitle && _pdTitle.textContent.indexOf('计划') >= 0) { clearInterval(_apTimer); return; }
                            try { if (typeof addNewPlannedTrip === 'function') addNewPlannedTrip(); } catch (e7) { /* 单次失败忽略，下轮重试 */ }
                            if (_apTry > 10) clearInterval(_apTimer);
                        }, 200);
                    } catch (e) { /* 跳转失败不影响启动 */ }
                } else if (notifyObj && notifyObj.navigate === 'quickadd') {
                    // ★2026-09-04 桌面快捷方式「记一笔」：切记录 tab 后直接打开添加流程
                    try {
                        switchTab('records');
                        // ★2026-09-04 加固：弹添加直到「下拉(#apNew) 或 直接新建的编辑弹窗」出现（最长 ~2s）
                        //   每轮先检测已弹出就停；未弹出才调 handleAddRecordFlow（防无历史时重复新建空记录）
                        var _qaTry = 0;
                        var _qaTimer = setInterval(function () {
                            _qaTry++;
                            var _qaEditModal = null;
                            try {
                                var _rd = document.querySelector('.record-detail-modal .rd-tt');
                                if (_rd && _rd.textContent.indexOf('编辑') >= 0) _qaEditModal = true;
                            } catch (e9) { /* ignore */ }
                            if (document.querySelector('#apNew') || _qaEditModal) { clearInterval(_qaTimer); return; }
                            try { if (typeof handleAddRecordFlow === 'function') handleAddRecordFlow(); } catch (e8) { /* 单次失败忽略，下轮重试 */ }
                            if (_qaTry > 10) clearInterval(_qaTimer);
                        }, 200);
                    } catch (e) { /* 失败不影响启动 */ }
                }
            } catch (e) { /* 消费失败不影响启动 */ }
        }
        // ★2026-10-19 暴露给原生：桥注入完成后（onPageLoaded）由原生主动调一次，
        //   兜住「JS 先跑完、桥后注入」造成的丢动作（详见函数内注释）
        window.__consumeNotifyAction = function () { _notifyConsumeRetry = 0; consumeNotifyActionOnce(); };
        consumeNotifyActionOnce();
        // ★2026-08-30 热启动路径：App 存活时点通知回前台 → visibilitychange visible 触发消费（幂等，不会重复执行）
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
                // ★2026-10-19 每次回前台都重置重试计数：否则上一次启动把 8 次配额耗尽后，
                //   再点快捷方式/通知就永远不重试了（桥可能此时才可用）
                try { _notifyConsumeRetry = 0; consumeNotifyActionOnce(); } catch (e) { /* 忽略 */ }
            }
        });

        // ★2026-09-16 五项优化③：切后台暂停常驻无限动画（混沌光斑 / 图标脉动等），
        //   省电与 GPU；回前台自动恢复。只切一个 body class，不拆任何监听器（避开 pagehide 坑）
        document.addEventListener('visibilitychange', function () {
            document.body.classList.toggle('app-bg-paused', document.hidden === true);
        });
        // ★2026-08-30 启动同步计划闹钟：不打开 App 也能收到计划提醒（原生 AlarmManager，每天 08:00）
        syncPlanAlarmsBridge();
        // ★2026-08-25 计划日期提醒（今天有/已过期未完成）：延迟 1s 显示、toast 停留 2s
        setTimeout(checkPlannedTripReminders, 1000);
        
        setupEventListeners();
        updateSortIcons();
        initGlobalSearch(); // ★2026-08-27 记录/计划搜索（方案A 滚动显示）
        initYearReview(); // ★2026-09-02 年度回顾（入口绑定 + 每年 1/1 自动展示）
        // ★2026-09-18 同意留存：首次进入「关于应用」所在页（设置）时也征求同意
        const _legalTab = document.querySelector('.tab-btn[data-tab="settings"]');
        if (_legalTab && !_legalTab.dataset.legalBound) {
            _legalTab.dataset.legalBound = '1';
            _legalTab.addEventListener('click', function () {
                setTimeout(function () {
                    if (typeof maybePromptLegalConsent === 'function') maybePromptLegalConsent(true);
                }, 280);   // 等切页动画起来再弹，避免与页面切换撞在一起
            });
        }
        initRecordsView(); // ★2026-09-02 记录页 列表/山册 双视图
        initMilestoneEntry(); // ★2026-09-15 里程碑入口绑定（点开看 8 档与进度）
        
        // WebDAV 同步：配置已由 loadSyncState 并行加载，这里绑定事件 + 若开启自动同步则静默合并
        try {
            setupSyncEventListeners();
            bindAutoCheckOnSettingsTab();
            if (typeof refreshNotifyPermRow === 'function') refreshNotifyPermRow(); // ★2026-09-01 通知权限引导行首帧检测
            initSystemThemeListener(); // ★跟随系统深色模式监听（v1.4.10.2）
            if (syncAuto && syncConfig.server && syncConfig.username) {
                // ★2026-08-19 v1.1.0.1 根治启动卡死：0.8s→3s（等首屏稳定后再同步；原生同步桥超时已缩，双保险）
                // ★2026-08-27 离线优化：断网启动直接跳过自动同步（避免必失败的请求 + 白弹错误提示），联网后下次数据变更再同步
                if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                    /* 离线：跳过自动同步，静默等待恢复网络 */
                } else {
                    setTimeout(function () { mergeSyncBackup(true); }, 3000);
                }
            }
        } catch (e) {
            console.error('Sync init error:', e);
        }
        
    } catch (error) {
        console.error('Initialization error:', error);
        records = [];
        renderTable();
    }
}

// ★2026-08-21 v1.1.1.1 震动反馈：App 走原生桥（跟随系统触摸反馈强度），网页版 navigator.vibrate
// v1.1.1.2 修复：桥名是 XixiFileBridge（vibrate 挂在该桥下），原 XixiVibration 不存在导致 App 不震
function triggerHaptic(ms) {
    if (!hapticEnabled) return;
    // ★2026-10-23 环境没有震动能力（iOS 网页是典型）→ 直接返回，不做任何尝试
    if (typeof Caps !== 'undefined' && !Caps.canVibrate) return;
    var dur = ms || 15;
    try {
        if (window.XixiFileBridge && typeof window.XixiFileBridge.vibrate === 'function') {
            window.XixiFileBridge.vibrate(dur);
            return;
        }
        // 网页版：安卓浏览器支持，不支持则静默跳过（iOS 不报错）
        if (navigator.vibrate) navigator.vibrate(dur);
    } catch (e) { /* 震动失败静默 */ }
}

function setupEventListeners() {
    // ★2026-08-21 照片占用统计（设置页）
    refreshPhotoUsage();
    // ★2026-09-07 P0 照片库上限：照片占用行 → 详情弹窗绑定
    bindPhotoUsageRow();
    // ★2026-08-21 v1.1.1.1 震动反馈：全局点击委托——只对按钮/可点击控件短震，空白处不震
    const hapticClickHandler = function (e) {
        if (!hapticEnabled) return;
        if (typeof Caps !== 'undefined' && !Caps.canVibrate) return;   // iOS 网页：没有震动接口
        var t = e.target;
        if (!t || !t.closest) return;
        // 命中按钮类才震：原生 <button> + 全 App 模拟按钮/可点击行
        var btn = t.closest('button, .tab-btn, .glass-btn, .confirm-btn-cancel, .confirm-btn-delete, .btn-click-effect, .restore-file-item, .sort-header, .settings-item, .settings-switch, [data-testid$="-button"]');
        // ★2026-09-11 修复「震动偶发失效」：显式列表之外，再向上找「光标为手型」的可点击元素兜底。
        //   原因：热力图日期格 .hm-day（30 个）、顶栏标题、视图说明灰字 .view-caption、设置页 info 图标
        //   都是可点击控件却不在列表内 → 点了不震，点别的按钮却震，用户感知为「不知为啥偶发失效」
        //   （实测全 App 共 43 处；原注释本就写「只对按钮/可点击控件短震」，属实现漏网）
        if (!btn) {
            var n = t;
            while (n && n.nodeType === 1 && n !== document.documentElement) {
                try { if (getComputedStyle(n).cursor === 'pointer') { btn = n; break; } } catch (err) { break; }
                n = n.parentElement;
            }
        }
        if (btn) triggerHaptic();
    };
    document.addEventListener('click', hapticClickHandler);
    cleanupFunctions.push(() => document.removeEventListener('click', hapticClickHandler));
    
    // 顶栏标题编辑（v1.4.12.9：点击标题或铅笔图标弹窗修改；只绑 wrap，子元素冒泡触发一次）
    const appTitleWrap = document.getElementById('appTitleWrap');
    if (appTitleWrap) {
        const titleHandler = showEditTitleModal;
        appTitleWrap.addEventListener('click', titleHandler);
        cleanupFunctions.push(() => appTitleWrap.removeEventListener('click', titleHandler));
    // 徒步足迹热力图初始化（v1.0.7.7）
    initHeatmap();
    }
    const addBtn = document.getElementById('addBtn');
    if (addBtn) {
        // ★2026-09-03 P0 定稿：点「＋添加」先弹「添加徒步记录」选择卡（从历史复制 / 直接新建）
        const handler = (typeof handleAddRecordFlow === 'function') ? handleAddRecordFlow : addNewRecord;
        addBtn.addEventListener('click', handler);
        cleanupFunctions.push(() => addBtn.removeEventListener('click', handler));
    }

    // 检查更新（★2026-08-27 直接检查：确认弹窗已删，更新内容看关于页「查看更新日志」）
    const checkUpdateItem = document.getElementById('checkUpdateItem');
    if (checkUpdateItem) {
        const handler = checkForUpdate;
        checkUpdateItem.addEventListener('click', handler);
        cleanupFunctions.push(() => checkUpdateItem.removeEventListener('click', handler));
    }

    // 数据管理 i 标识 → 说明弹窗（2026-08-11）
    const dataInfoIcon = document.getElementById('dataInfoIcon');
    if (dataInfoIcon) {
        const handler = showDataInfoModal;
        dataInfoIcon.addEventListener('click', handler);
        cleanupFunctions.push(() => dataInfoIcon.removeEventListener('click', handler));
    }
    
    // ★2026-08-27 关于页：查看更新日志按钮
    const changelogBtn = document.getElementById('changelogBtn');
    if (changelogBtn) {
        changelogBtn.addEventListener('click', showChangelogModal);
    }
    // ★2026-09-08 关于页：支持作者弹窗
    const supportAuthorBtn = document.getElementById('supportAuthorBtn');
    if (supportAuthorBtn) {
        supportAuthorBtn.addEventListener('click', function () {
            if (typeof showSupportModal === 'function') showSupportModal();
        });
    }
    // ★2026-09-09 关于页：免责声明弹窗
    const disclaimerBtn = document.getElementById('disclaimerBtn');
    if (disclaimerBtn) {
        disclaimerBtn.addEventListener('click', function () {
            if (typeof showDisclaimerModal === 'function') showDisclaimerModal();
        });
    }
    // ★2026-09-08 关于页：隐私政策弹窗
    const privacyPolicyBtn = document.getElementById('privacyPolicyBtn');
    if (privacyPolicyBtn) {
        privacyPolicyBtn.addEventListener('click', function () {
            if (typeof showPrivacyPolicyModal === 'function') showPrivacyPolicyModal();
        });
    }    // ★2026-08-27 关于页：GitHub 图标 → 外部浏览器打开仓库（原生拦截 http/https 跳转）
    const githubBtn = document.getElementById('githubBtn');
    if (githubBtn) {
        githubBtn.addEventListener('click', function () {
            window.location.href = 'https://github.com/NiUKinGDoM/xixi-hiking';
        });
    }
    // ★2026-09-29 关于页：官网入口 → 系统浏览器打开官网（安卓由 MainActivity 拦截外部打开；网页版直接跳转）
    const officialSiteBtn = document.getElementById('officialSiteBtn');
    if (officialSiteBtn) {
        officialSiteBtn.addEventListener('click', function () {
            window.location.href = 'https://xixi-hiking-site.pages.dev/';
        });
    }
    
    // 导入按钮
    const importBtn = document.getElementById('importBtn');
    if (importBtn) {
        // ★2026-08-11 命令后 2 秒自动回正 WebDAV 状态（scheduleSyncStatusRefresh 内部防抖+判配置）
        const handler = function () {
            showImportModal();
            scheduleSyncStatusRefresh(2000);
        };
        importBtn.addEventListener('click', handler);
        cleanupFunctions.push(() => importBtn.removeEventListener('click', handler));
    }
    
    // 导出按钮
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        const handler = function () {
            exportRecords();
            scheduleSyncStatusRefresh(2000);
        };
        exportBtn.addEventListener('click', handler);
        cleanupFunctions.push(() => exportBtn.removeEventListener('click', handler));
    }
    
    // 计划徒步行添加按钮
    const addPlannedBtn = document.getElementById('addPlannedTripBtn');
    if (addPlannedBtn) {
        const handler = addNewPlannedTrip;
        addPlannedBtn.addEventListener('click', handler);
        cleanupFunctions.push(() => addPlannedBtn.removeEventListener('click', handler));
    }
    
    // ★2026-08-31 计划视图切换（列表/日历）
    const plansViewToggleBtn = document.getElementById('plansViewToggleBtn');
    if (plansViewToggleBtn) {
        const handler = togglePlansView;
        plansViewToggleBtn.addEventListener('click', handler);
        cleanupFunctions.push(() => plansViewToggleBtn.removeEventListener('click', handler));
    }
    // 恢复上次视图模式
    try { if (typeof applyPlansView === 'function') applyPlansView(); } catch (e) { /* 视图恢复失败不影响 */ }
    
    // ★主题开关绑定（v1.4.10.2）：设置页「跟随系统」+「深色模式」两开关
    const themeFollowToggle = document.getElementById('themeFollowToggle');
    if (themeFollowToggle) {
        const handler = function () {
            // 打开跟随系统 → auto；关闭 → 保持当前实际模式（若当前是暗则 dark，否则 light）
            if (themeFollowToggle.checked) {
                setThemeMode('auto');
            } else {
                setThemeMode(isDarkModeActive() ? 'dark' : 'light');
            }
        };
        themeFollowToggle.addEventListener('change', handler);
        cleanupFunctions.push(() => themeFollowToggle.removeEventListener('change', handler));
    }
    const themeDarkToggle = document.getElementById('themeDarkToggle');
    if (themeDarkToggle) {
        const handler = function () {
            // 手动切暗色：同时关闭跟随系统
            const followToggle = document.getElementById('themeFollowToggle');
            if (followToggle) followToggle.checked = false;
            setThemeMode(themeDarkToggle.checked ? 'dark' : 'light');
        };
        themeDarkToggle.addEventListener('change', handler);
        cleanupFunctions.push(() => themeDarkToggle.removeEventListener('change', handler));
    }
    
    // 顶栏标题不可修改（已锁定，移除点击编辑）
    
    // ★2026-08-25 区块标题改为不可编辑（用户要求）：统计概览/难度分布/徒步足迹/计划/记录/设置 全部移除点击编辑绑定
    
    // 帧率显示开关
    const fpsToggle = document.getElementById('fpsToggle');
    if (fpsToggle) {
        const handler = async () => {
            showFps = fpsToggle.checked;
            try {
                await AppStore.setItem(SHOW_FPS_KEY, { showFps });

            } catch (e) {
                console.error('保存帧率开关失败:', e);
            }
            applyFpsPreference();
        };
        fpsToggle.addEventListener('change', handler);
        cleanupFunctions.push(() => fpsToggle.removeEventListener('change', handler));
    }
    
    // 震动反馈开关（v1.1.1.1）
    const hapticToggle = document.getElementById('hapticToggle');
    if (hapticToggle) {
        const handler = async () => {
            hapticEnabled = hapticToggle.checked;
            try {
                await AppStore.setItem(HAPTIC_KEY, { enabled: hapticEnabled });
            } catch (e) {
                console.error('保存震动开关失败:', e);
            }
            // 开/关瞬间给一个反馈，让用户知道开关生效
            if (hapticEnabled) triggerHaptic();
        };
        hapticToggle.addEventListener('change', handler);
        cleanupFunctions.push(() => hapticToggle.removeEventListener('change', handler));
    }

    // ★2026-09-01 记录/计划表头排序统一绑定（.sort-header 共用，按 data-sort 前缀区分）
    document.querySelectorAll('.sort-header').forEach(header => {
        const handler = () => {
            const sortField = header.dataset.sort;
            if (sortField && sortField.indexOf('planned-') === 0) {
                handlePlannedTripSort(sortField);
            } else {
                handleSort(sortField);
            }
        };
        header.addEventListener('click', handler);
        cleanupFunctions.push(() => header.removeEventListener('click', handler));
    });
    
    // 启动FPS监控
    applyFpsPreference();
    cleanupFunctions.push(stopFPSMonitor);

    // ===== 底部悬浮导航栏：概览/计划/记录 切换 =====
    var tabButtons = document.querySelectorAll('#bottomTabBar .tab-btn');
    // 当前激活的 tab（2026-08-11：点击当前 tab = 手动刷新该页数据）
    // ★2026-08-27 currentTabId 已提升为全局变量（搜索功能在全局函数中引用），这里不再重复声明
    function switchTab(tabId) {
        var pages = { overview: 'tab-overview', plans: 'tab-plans', records: 'tab-records', settings: 'tab-settings' };
        var pageId = pages[tabId];
        if (!pageId) return;
        // ★2026-10-26 切到设置页时刷新通知入口（权限可能刚在系统设置里被打开）
        if (tabId === 'settings' && typeof refreshNotifyPermRow === 'function') {
            try { refreshNotifyPermRow(); } catch (e) { }
        }
        // ★2026-08-11 点击当前已激活的 tab：强制刷新该页数据（记录/计划重新渲染表格），不重播切换动画
        if (tabId === currentTabId) {
            // ★2026-08-14 四页统一：点击当前 tab 平滑滚动回屏幕顶部（内容不足一屏时无效果，无副作用）
            try {
                var scroller = document.scrollingElement || document.documentElement;
                scroller.scrollTo({ top: 0, behavior: 'smooth' });
            } catch (e) { window.scrollTo(0, 0); }
            if (tabId === 'records' && typeof renderTable === 'function') {
                // ★2026-08-26 二次点击刷新回到第一页（否则停留在第二页等会让人以为刷新没生效）
                recordPage = 1;
                // ★2026-09-03 山册模式下刷新山册（不是隐藏的列表）
                if (typeof recordsViewMode !== 'undefined' && recordsViewMode === 'mountain') {
                    if (typeof renderMountainBook === 'function') {
                        try { renderMountainBook(); } catch (e) { console.error('refresh mountain book failed:', e); }
                    }
                } else if (typeof editingId !== 'undefined' && editingId !== null) {
                    // ★2026-08-11 二次点击刷新：若正在行内编辑，先取消编辑恢复显示态再渲染
                    try { cancelEdit(); } catch (e) { console.error('cancel edit failed:', e); }
                } else {
                    try { renderTable(); } catch (e) { console.error('refresh records failed:', e); }
                }
            } else if (tabId === 'plans' && typeof renderPlannedTripsTable === 'function') {
                // ★2026-08-26 二次点击刷新回到第一页
                plannedPage = 1;
                // ★2026-08-31 日历视图二次点击：自动回到当天（月/选中/搜索定位全部复位）
                if (typeof plansViewMode !== 'undefined' && plansViewMode === 'calendar') {
                    var nowCal = new Date();
                    calendarViewYear = nowCal.getFullYear();
                    calendarViewMonth = nowCal.getMonth();
                    calendarSelKey = null;
                }
                // ★2026-08-11 二次点击刷新：先退出计划编辑态再渲染
                if (typeof plannedEditingId !== 'undefined' && plannedEditingId !== null) {
                    plannedEditingId = null;
                }
                try { renderPlannedTripsTable(); } catch (e) { console.error('refresh plans failed:', e); }
            } else if (tabId === 'overview') {
                if (typeof updateStatistics === 'function') {
                    try { updateStatistics(); } catch (e) { console.error('refresh overview failed:', e); }
                }
                // ★2026-08-11 热力图一并重置到最新日期并刷新数据（initHeatmap 已幂等）
                try { initHeatmap(); } catch (e) { console.error('refresh heatmap failed:', e); }
                // ★2026-08-11 用户要求：概览二次点击刷新要有视觉反馈（统计卡+热力图面板轻量渐入）
                // 2026-08-11 v1.0.9.2 修复：改用 WAAPI animate 一次性渐入（无类切换/无回退/绝不二次播放），
                // 且先取消统计卡内数字滚动动画（number-scroll/countUp）避免叠加成"两次刷新"
                const statCards = document.querySelectorAll('#tab-overview .glass-stat-card');
                statCards.forEach(card => {
                    card.querySelectorAll('.number-scroll').forEach(el => {
                        el.classList.remove('number-scroll');
                        if (typeof el.getAnimations === 'function') {
                            el.getAnimations().forEach(a => a.cancel());
                        }
                    });
                });
                const fadeTargets = document.querySelectorAll('#tab-overview .glass-stat-card, #tab-overview .ov-mini, #heatmapPanel, #milestoneEntry');
                fadeTargets.forEach(el => {
                    if (typeof el.animate === 'function') {
                        try {
                            // ★2026-09-17 连续点击同 tab：先清掉上一枚未播完的反馈动画，避免两枚叠加（透明度越点越深、观感像抖动）
                            if (typeof el.getAnimations === 'function') {
                                el.getAnimations().forEach(a => { if (a.id === 'ovRefresh') { try { a.cancel(); } catch (e) { /* 忽略 */ } } });
                            }
                            const refreshAnim = el.animate(
                                [{ opacity: 0.45, transform: 'scale(0.99)' }, { opacity: 1, transform: 'scale(1)' }],
                                { duration: 380, easing: 'ease-out', fill: 'both', id: 'ovRefresh' }
                            );
                            // ★2026-09-16 修复「概览渐入动画大部分失效」：`fill:'both'` 会让这枚 WAAPI 动画**播完后继续生效**，
                            //   而 WAAPI 优先级高于 CSS 动画 → 统计卡/热力图/里程碑卡自身的 fadeInUp 仍在跑却被钉在 opacity:1，
                            //   用户从别的页面切回概览时“看不见渐入”。
                            // ★2026-09-17 补齐：`.ov-mini`（三个副卡）此前不在本名单里，导致同 tab 刷新时只有它们不动 → 现已纳入。
                            //   播完即取消，交还给 CSS 状态（终态一致，无闪烁）。
                            refreshAnim.onfinish = function () { try { refreshAnim.cancel(); } catch (e) { /* 忽略 */ } };
                        } catch (e) { /* 动画失败静默，不影响刷新 */ }
                    }
                });
            } else if (tabId === 'settings') {
                // ★2026-08-11 设置页刷新：状态行 + 逐块浮现动画（不覆盖输入框、不发网络请求）
                try { refreshSettingsUI(); } catch (e) { console.error('refresh settings failed:', e); }
            }
            return;
        }
        // 切换界面时自动取消正在进行的编辑，恢复编辑前数据
        if (typeof editingId !== 'undefined' && editingId !== null) {
            cancelEdit();
        }
        if (typeof plannedEditingId !== 'undefined' && plannedEditingId !== null) {
            plannedEditingId = null;
            renderPlannedTripsTable();
        }
        // ★2026-08-27 批量模式切页自动退出（防忘了退出带着批量状态误点）
        if (batchMode) exitBatchMode();
        if (plannedBatchMode) exitPlannedBatchMode();
        // ★2026-08-27 切页时清空搜索（搜索框收起，下次进页重新滚动呼出）
        if (window.__clearGlobalSearch) window.__clearGlobalSearch();
        document.querySelectorAll('.tab-page').forEach(function (p) {
            p.style.display = 'none';
        });
        var page = safeGetElementById(pageId);
        if (page) {
            page.style.display = 'block';
            // 2026-08-10 修复切tab卡顿：去掉强制重排（animation重置+offsetHeight），设置页DOM大重排慢
            // 页面自带 tabPageFadeIn 淡入，无需手动重启动画
        }
        // ★设置页逐块动画（2026-08-10 机制修复）：切到设置页时临时加 .block-anim 触发逐块浮现，
        //   播完(0.9s)自动移除——平时元素无动画，主题切换不会被重触发，数据管理框不再空白
        if (tabId === 'settings') {
            // ★2026-09-01 切到设置页刷新徒步年资（避免未进记录页时年资不显示）
            if (typeof fillAboutSince === 'function') { try { fillAboutSince(); } catch (e) { /* 忽略 */ } }
            try {
                var settingsChildren = document.querySelectorAll('#tab-settings .glass-panel > *');
                settingsChildren.forEach(function (child) {
                    child.classList.add('block-anim');
                });
                setTimeout(function () {
                    settingsChildren.forEach(function (child) {
                        child.classList.remove('block-anim');
                    });
                }, 950);
            } catch (e) { console.error('settings block anim failed:', e); }
        }
        tabButtons.forEach(function (b) {
            b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
        });
        // 切到概览时刷新统计数据
        if (tabId === 'overview' && typeof updateStatistics === 'function') {
            try { updateStatistics(); } catch (e) { console.error('updateStatistics failed:', e); }
        }
        // ★2026-09-15 里程碑补领（切页时机）：静默补齐 + 红点提示（不弹窗，不挡操作）
        if (tabId === 'overview' && typeof checkMilestones === 'function') {
            try { checkMilestones(true); } catch (e) { console.error('checkMilestones failed:', e); }
        }
        // ★2026-08-21 v1.1.1.5 懒渲染：切到记录/计划页时渲染对应表格（启动不再全量渲染）
        // ★2026-09-03 记录页双视图修复：recordsViewMode 为 mountain 时渲染山册而非列表——
        //   否则状态是山册却显示列表，切换钮要点两次才「看起来」生效（首次点击实际是回列表，无视觉变化）
        if (tabId === 'records') {
            if (typeof recordsViewMode !== 'undefined' && recordsViewMode === 'mountain') {
                try { applyRecordsView(); } catch (e) { console.error('lazy render mountain book failed:', e); }
            } else if (typeof renderTable === 'function') {
                try { renderTable(); } catch (e) { console.error('lazy render records failed:', e); }
            }
        }
        if (tabId === 'plans' && typeof renderPlannedTripsTable === 'function') {
            try { renderPlannedTripsTable(); } catch (e) { console.error('lazy render plans failed:', e); }
        }
        // ★2026-08-27 计划页搜索修复：placeholder 按页切换（计划页不再显示"搜索记录…"）
        // ★2026-10-09 山册视图 / 计划日历视图不提供搜索（用户要求）→ 统一交给 pokeSearchBar 判断，
        //   只有「记录页列表视图 / 计划页列表视图」才会显示搜索框，另两个视图自动隐藏
        if (tabId === 'records' || tabId === 'plans') {
            // ★2026-09-11 修复：pokeSearchBar 第一行按 currentTabId 判断当前页，必须先同步为 tabId——
            //   本块原先早于 currentTabId 赋值执行，poke 时读到的还是上一个 tab，直接判定「不在记录/计划页」并隐藏，
            //   导致切到记录/计划页时搜索框从不自动出现（计划/记录条数少时用户感知为「搜索栏失效」）
            currentTabId = tabId;
            var gsi = safeGetElementById('globalSearchInput');
            if (gsi) gsi.placeholder = tabId === 'records' ? '搜索记录…' : '搜索计划…';
            if (window.__pokeSearchBar) { try { window.__pokeSearchBar(); } catch (e) { /* 忽略 */ } }
        }
        // 切到记录/计划时表格横向滚动归位
        if (tabId === 'records' || tabId === 'plans') {
            var tbl = safeGetElementById(tabId === 'records' ? 'recordsTable' : 'plannedTripsTable');
            if (tbl && tbl.parentElement && tbl.parentElement.parentElement) {
                tbl.parentElement.parentElement.scrollLeft = 0;
            }
        }
        currentTabId = tabId;
        // ★2026-09-06 分页引导：切 tab 后显示该页引导卡（零记录新用户；无则全隐藏）
        try { if (typeof showTabGuides === 'function') showTabGuides(); } catch (e9) { /* 忽略 */ }
    }
    // ★2026-08-31 暴露全局：计划完成补记录（app-data.js markPlannedComplete）需跨文件调用切页
    window.switchTab = switchTab;
    tabButtons.forEach(function (btn) {
        btn._switchTabHandler = function () {
            // 图标点击弹跳动画
            var icon = btn.querySelector('.material-icons');
            if (icon) {
                icon.classList.remove('tab-icon-bounce');
                void icon.offsetWidth;
                icon.classList.add('tab-icon-bounce');
            }
            switchTab(btn.getAttribute('data-tab'));
        };
        btn.addEventListener('click', btn._switchTabHandler);
    });
    cleanupFunctions.push(function () {
        tabButtons.forEach(function (btn) {
            btn.removeEventListener('click', btn._switchTabHandler);
        });
    });
    // ★2026-08-19 v1.1.0.3 底栏按住滑动切换：拖动时只做果冻视觉（不切页面），松手时确认切换到手指所在 tab（点击行为保留）
    var tabDragActive = false;
    var tabDragMoved = false;
    var tabDragSuppressClick = false;
    var tabDragTouchId = null;
    var tabDragTarget = null; // 拖动过程中手指当前所在的 tab
    var tabDragBar = document.getElementById('bottomTabBar');
    // 果冻视觉：手指下按钮拉伸 + 相邻按钮粘连；无目标时清除全部
    function setTabDragVisual(targetBtn) {
        var all = document.querySelectorAll('.bottom-tabbar .tab-btn.drag-target, .bottom-tabbar .tab-btn.drag-adj-left, .bottom-tabbar .tab-btn.drag-adj-right, .bottom-tabbar .tab-btn.drag-preview');
        all.forEach(function (el) { el.classList.remove('drag-target', 'drag-adj-left', 'drag-adj-right', 'drag-preview'); });
        if (!targetBtn) return;
        targetBtn.classList.add('drag-target');
        // ★tabButtons 是 NodeList，无 indexOf —— 用 Array.prototype 调（2026-08-19 修崩溃）
        var idx = Array.prototype.indexOf.call(tabButtons, targetBtn);
        if (idx > 0) tabButtons[idx - 1].classList.add('drag-adj-left');
        if (idx < tabButtons.length - 1) tabButtons[idx + 1].classList.add('drag-adj-right');
    }
    if (tabDragBar) {
        tabDragBar.addEventListener('touchstart', function (e) {
            var t = e.touches[0];
            var el = document.elementFromPoint(t.clientX, t.clientY);
            if (!el || !el.closest('.tab-btn')) return;
            tabDragActive = true;
            tabDragMoved = false;
            tabDragTouchId = t.identifier;
            var btn = el.closest('.tab-btn');
            tabDragTarget = btn.getAttribute('data-tab');
            setTabDragVisual(btn); // 按下即有果冻反馈
        }, { passive: true });
        tabDragBar.addEventListener('touchmove', function (e) {
            if (!tabDragActive) return;
            var t = null;
            for (var i = 0; i < e.touches.length; i++) {
                if (e.touches[i].identifier === tabDragTouchId) { t = e.touches[i]; break; }
            }
            if (!t) return;
            e.preventDefault(); // 拖动时不滚动页面
            var el = document.elementFromPoint(t.clientX, t.clientY);
            if (!el) return;
            var btn = el.closest('.tab-btn');
            if (btn) {
                var tb = btn.getAttribute('data-tab');
                tabDragMoved = true;
                if (tb !== tabDragTarget) {
                    tabDragTarget = tb;
                    setTabDragVisual(btn); // 果冻视觉跟随（页面不变）
                }
            }
        }, { passive: false });
        tabDragBar.addEventListener('touchend', function () {
            if (tabDragActive && tabDragMoved) {
                tabDragSuppressClick = true; // 抑制拖动后自动触发的 click（防"刷新+回顶"误触发）
                setTimeout(function () { tabDragSuppressClick = false; }, 120);
                // ★松手确认切换：手指最终所在 tab ≠ 当前才切换（NodeList 用 Array.prototype.find）
                if (tabDragTarget && tabDragTarget !== currentTabId) {
                    var targetBtn = Array.prototype.find.call(tabButtons, function (b) { return b.getAttribute('data-tab') === tabDragTarget; }) || null;
                    if (targetBtn) {
                        targetBtn.classList.remove('drag-target', 'drag-adj-left', 'drag-adj-right', 'drag-preview');
                        targetBtn.classList.add('drag-confirm'); // 松手果冻弹跳
                        setTimeout(function () { targetBtn.classList.remove('drag-confirm'); }, 400);
                    }
                    switchTab(tabDragTarget);
                } else {
                    setTabDragVisual(null); // 松开仍在当前 tab：直接恢复
                }
            } else {
                setTabDragVisual(null); // 无拖动（轻点）：恢复视觉，点击逻辑照常
            }
            tabDragActive = false;
            tabDragMoved = false;
            tabDragTouchId = null;
            tabDragTarget = null;
        });
        tabDragBar.addEventListener('touchcancel', function () {
            setTabDragVisual(null);
            tabDragActive = false;
            tabDragMoved = false;
            tabDragTouchId = null;
            tabDragTarget = null;
        });
        // 捕获阶段拦截拖拽后的 click
        document.addEventListener('click', function (e) {
            if (tabDragSuppressClick) {
                e.preventDefault();
                e.stopPropagation();
                tabDragSuppressClick = false;
            }
        }, true);
    }
}

if (document.readyState === 'loading') {
    // 延迟初始化，给 WebView 足够时间完成布局，防止移动端闪退
    document.addEventListener('DOMContentLoaded', function() {
        setTimeout(function() {
            init().catch(function(err) {
                console.error('Init failed:', err);
            });
            // ★2026-09-18 同意留存：未同意时先征求同意，之后再触发自动检查更新
            //   （两者都是弹窗，必须串行，否则「发现新版本」会盖住同意弹窗）
            setTimeout(function () {
                const _p = (typeof maybePromptLegalConsent === 'function') ? maybePromptLegalConsent() : Promise.resolve(true);
                _p.then(function () {
                    // ★2026-08-19 打开应用自动检测更新（有网大弹窗/没网小提示+恢复重试）
                    setTimeout(autoCheckUpdateOnLaunch, 300);
                }, function () { setTimeout(autoCheckUpdateOnLaunch, 300); });
            }, 600);
            // ★2026-09-08 崩溃自动上报（App 内已配 WebDAV 时；无崩溃/当日已上报则跳过）
            setTimeout(function () { if (typeof maybeUploadCrashReport === 'function') maybeUploadCrashReport(); }, 2500);
        }, 100);
    });
} else {
    init();
    setTimeout(function () {
        const _p = (typeof maybePromptLegalConsent === 'function') ? maybePromptLegalConsent() : Promise.resolve(true);
        _p.then(function () { setTimeout(autoCheckUpdateOnLaunch, 300); }, function () { setTimeout(autoCheckUpdateOnLaunch, 300); });
    }, 600);

}


/* ★★2026-11-12 iOS 软键盘适配（TASK_iOS-PWA 第10项）
 * iOS 弹出键盘时 window.innerHeight 不变，只有 visualViewport.height 变小；
 * 靠它算出键盘高度 → 给 body 打 kb-open → CSS 把底栏藏起来，避免被顶飞/压住输入框。
 * 没有 visualViewport 的浏览器（老 Safari / 部分 WebView）直接跳过，行为与改动前完全一致。 */
(function () {
    var vv = window.visualViewport;
    if (!vv) return;
    var upd = function () {
        var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        document.body.classList.toggle('kb-open', kb > 80);
    };
    vv.addEventListener('resize', upd);
    vv.addEventListener('scroll', upd);
    upd();
})();


/* ★★2026-11-12 iOS PWA 云备份常驻提醒（TASK_iOS-PWA 二期）
 * 只在 navigator.standalone === true（从主屏图标启动）且云备份未配置时显示，
 * 配好后永久隐藏。不拦人、不弹窗，就是概览页顶部一行小字。
 * 「去配置」= 切到设置页并滚到云备份卡片。 */
(function () {
    function refreshCloudHint() {
        var el = document.getElementById('cloudBackupHint');
        if (!el) return;
        if (window.navigator.standalone !== true) { el.style.display = 'none'; return; }
        var cfg = null;
        try { cfg = AppStore.getItem(SYNC_CONFIG_KEY); } catch (e) { cfg = null; }
        var configured = !!(cfg && cfg.server && cfg.username && cfg.password);
        el.style.display = configured ? 'none' : 'flex';
    }
    window.refreshCloudHint = refreshCloudHint;

    document.addEventListener('click', function (e) {
        var t = e.target;
        if (t && t.closest && t.closest('#bottomTabBar .tab-btn')) { setTimeout(refreshCloudHint, 80); }
        if (t && t.id === 'cloudHintGo') {
            var btn = document.querySelector('#bottomTabBar .tab-btn[data-tab="settings"]');
            if (btn) btn.click();
            setTimeout(function () {
                var card = document.getElementById('syncAccountCard');
                if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 260);
        }
    }, true);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { setTimeout(refreshCloudHint, 300); });
    } else { setTimeout(refreshCloudHint, 300); }
})();
