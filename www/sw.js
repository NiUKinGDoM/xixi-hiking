/* XiXiの徒步小记 - Service Worker（★2026-08-27 网页版离线可用）
 * network-first：在线取最新（更新立即可见），断网回退缓存（App 壳可离线打开，数据在本地 IndexedDB）
 * ★2026-08-27 CACHE_NAME v1→v2：强制旧 SW 失效重缓存（用户反馈网页版功能未更新，疑似缓存旧壳）
 * ★2026-08-30 v2→v3：方案A 主 JS 拆外部文件，缓存清单加 app-*.js
 * ★2026-08-31 v3→v4：计划日历视图 + 计划完成补记录
 * ★2026-09-03 v4→v5：v1.1.8.4 大版本（年度回顾/我的山册/过期提醒）+ iOS 网页适配
 * ★2026-09-03 v5→v6：＋添加弹窗(从历史复制/直接新建) + 年回和去年比 + 弹窗设计统一
 * ★2026-09-03 v6→v7：v1.1.8.6（小结文案活泼化 + XSS 转义加固）
 * ★2026-09-03 v7→v8：山册照片回忆横排带 + 同步健康行（v1.1.8.6 后积累，未 bump）
 * ★2026-09-03 v8→v9：v1.1.8.7（山册照片回忆/健康行融合/滚动条玻璃）
 * ★2026-09-03 v9→v10：v1.1.8.8（概览主次卡布局/热力图前置/年月单框弹窗）
 * ★2026-09-03 v10→v11：v1.1.8.9（添加 v3 下拉 + 全选中态玻璃 + 弹窗可读性提升）
 * ★2026-09-03 v11→v12：山册改版（双列/集章序号/书脊色带/原地下拉展开）——强制旧缓存失效
 * ★2026-09-04 v12→v13：v1.1.8.10（山册双列圆章书脊 + 难度分布图删除）
 * ★2026-09-04 v13→v14：v1.1.9.0（难度玻璃弹窗 + 深浅双色 + 死代码清理）
 * ★2026-09-04 v14→v15：阅读态 v2（列表瘦身名称+操作 / 居中详情弹窗 / 弹窗内编辑 / 表格列宽修复）——强制旧缓存失效
 * ★2026-09-04 v15→v16：列表三列定稿（名称+记录/计划时间+操作，table-layout:fixed 铺满）+ 强制作废用户端全部旧缓存
 * ★2026-09-04 v16→v17：v1.1.9.1（阅读态详情弹窗 + 列表瘦身 + 弹窗文字提亮 + 照片24 + 引导）——强制旧缓存失效
 * ★2026-09-10 v17→v18：收款码外置 assets 收录（离线也能看码/保存）+ 强制刷新客户端旧壳
 * ★2026-09-10 v18→v19：**去外部 CDN 依赖**——图标字体（原阿里 CDN，断网图标全失效）+ Tailwind 运行时（原阿里 CDN，断网布局塌）本地化；SW 收录字体/vendor/PWA 图标/manifest
 * ★2026-09-29 v19→v20 起略（详见各版 CACHE_NAME 行注释）：v1.2.3.2 → v54 多镜像冗余；v1.2.3.3 → v55 关于页去署名 + 政策补官网
 * ★2026-10-09 v59→v60：v1.2.3.7 折叠屏【外屏】窄屏适配（≤350px 底栏收窄/矮卡单列/标题可折行）
 * ★2026-10-10 v61→v62：CSS 外置到 www/app.css（index.html 6721→726 行）—— 必须 bump 强制作废旧缓存
 * ★2026-10-10 v62→v63：同号重发(第4次) —— .glass-btn 去光泽带渐变 + 修 box-shadow 声明失效（www 内容变了，必须 bump 强制旧壳失效）
 */
// ★2026-11-23 v100→v101：iOS 数据导出改系统分享 + 键盘底栏 CSS 嵌套修复 —— www 内容变了，必须 bump 强制作废旧壳失效，
//   否则现有 PWA 用户 stale-while-revalidate 第一次仍拿旧 JS/CSS，本次修复不生效。
// ★2026-12-04 v102→v103：新增远程停更提示弹窗（renderStopNotice）—— www 内容变了，bump 强制作废旧壳失效
const CACHE_NAME = 'xixi-hiking-v104';   // ★2026-12-04：停更弹窗对 iOS 跳过（UA 判断），强制旧壳失效
// 静态资源（cache-first：离线最稳、二次加载最快）
const STATIC_RE = /\.(js|css|woff2?|png|jpe?g|svg|webp|ico)$/i;
const CORE_ASSETS = ['./', './index.html', './app.css', './app-modal.css', './app-form.css', './share-bg.jpg', './app-core.js', './app-data.js', './app-data-detail.js', './app-data-lightbox.js', './app-data-heatmap.js', './app-data-plans.js', './app-data-plan-detail.js', './app-sync.js', './app-init.js', './assets/support-qr-wechat.jpg', './assets/support-qr-alipay.jpg', './assets/fonts/material-icons.woff2', './assets/vendor/tailwind4.1.13.js', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
    e.waitUntil(
        caches.open(CACHE_NAME).then(function (c) {
            // ★★2026-10-22 关键修复：c.addAll() 是**原子**的 —— CORE_ASSETS 里只要有一个资源 404/超时，
            //   整批 addAll 直接 reject ⇒ install 失败 ⇒ SW 永不激活 ⇒ **离线打开就是白屏**（iOS 上尤其明显）。
            //   改为逐个 add 并各自捕获，单个失败只跳过它，其余照样进缓存。
            return Promise.all(CORE_ASSETS.map(function (u) {
                return c.add(u).catch(function (err) {
                    console.warn('[SW] precache 跳过（不影响其它）', u, err && err.message);
                });
            }));
        }).then(function () { return self.skipWaiting(); })
    );
});

self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
        }).then(function () { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function (e) {
    var req = e.request;
    if (req.method !== 'GET') return;
    // 只处理同源页面/资源，API/跨域不动
    var url = new URL(req.url);
    if (url.origin !== location.origin) return;

    // ① 页面导航：network-first + 3s 超时 → 回退缓存页
    //    （网络差时 iOS 的 fetch 可能挂很久，超时后直接吃缓存，避免长时间白屏）
    if (req.mode === 'navigate') {
        e.respondWith(
            Promise.race([
                fetch(req),
                new Promise(function (_, reject) { setTimeout(function () { reject(new Error('sw-timeout')); }, 3000); })
            ]).then(function (res) {
                if (res && res.ok) {
                    var copy = res.clone();
                    caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
                }
                return res;
            }).catch(function () {
                return caches.match(req, { ignoreSearch: true }).then(function (hit) {
                    return hit || caches.match('./index.html') || caches.match('./');
                });
            })
        );
        return;
    }

    // ② 静态资源（js/css/字体/图片）：cache-first + 后台静默更新（stale-while-revalidate）
    if (STATIC_RE.test(url.pathname)) {
        e.respondWith(
            caches.match(req, { ignoreSearch: true }).then(function (hit) {
                if (hit) {
                    fetch(req).then(function (res) {
                        if (res && res.ok) {
                            var copy = res.clone();
                            caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
                        }
                    }).catch(function () { /* 离线忽略 */ });
                    return hit;
                }
                return fetch(req).then(function (res) {
                    if (res && res.ok) {
                        var copy = res.clone();
                        caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
                    }
                    return res;
                }).catch(function () {
                    return caches.match('./index.html');
                });
            })
        );
        return;
    }

    // ③ 其它同源请求：network-first → 回退缓存
    e.respondWith(
        fetch(req).then(function (res) {
            var copy = res.clone();
            caches.open(CACHE_NAME).then(function (c) { c.put(req, copy); });
            return res;
        }).catch(function () {
            return caches.match(req).then(function (hit) { return hit || caches.match('./index.html'); });
        })
    );
});
