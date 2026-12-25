# LUMA HDR · 光影宇宙

**[在线体验 LUMA HDR](https://eggfine.github.io/HDRTest/)** · [杜比视界](https://eggfine.github.io/HDRTest/#dolby) · [专项测试](https://eggfine.github.io/HDRTest/#patterns)

离线体验请按下方说明构建，然后双击 `dist/LUMA.html`。移动到其他电脑时请保留整个 `dist` 目录。

开场约 0.43 秒是全黑的。第一束光从日珥边缘爆发，随后逐层照亮恒星表面。十二幕都由着色器和粒子系统逐帧生成，不加载预制图片或视频。移动、按住或拖动鼠标就能改变画面，触屏同样可用。

**按 R 或点击右上角的星芒，重放当前一幕的黑场和光爆。** 按 F 全屏，按 H 隐藏界面，按 M 打开音效。要降低明暗变化，在「光影调节」中调低「光爆强度」，调至零即可使用柔和淡入淡出。系统开启减少动态效果时，自动使用柔和转场。

**第一次点击「开启音效」或按 M，会从黑场带声音重放当前一幕。** 再按 M 可静音或恢复，不会重新开始。页面初始静音，保留上次混音参数。建议先从较低的播放音量开始，戴耳机听声源的远近移动。

![实时渲染的恒星风暴，SDR 截图](docs/solar.jpg)

| 按键 | 世界 | 玩法 |
| --- | --- | --- |
| 1 | 恒星风暴 | 拖动旋转星体，按住表面，在恒星边缘牵起日珥 |
| 2 | 引力之眼 | 拖动倾斜吸积盘，蓄力引出双极喷流，松手释放冲击波 |
| 3 | 雷霆深海 | 按住引雷，让落点沿海面移动 |
| 4 | 极夜潮汐 | 掀动极光，轻点放出流星，让月光在涟漪里破碎 |
| 5 | 霓虹追逐 | 左右变道，沿雨夜高架加速穿过光栅 |
| 6 | 光速穿行 | 控制方向，按住加速穿越星门与 58,000 条粒子轨迹 |
| 7 | 幽蓝浮生 | 引导水母游动，轻触水流释放冷光 |
| 8 | 琉璃幻相 | 旋转三维玻璃结，观察彩色光带在曲面上分离 |
| 9 | 镜界回廊 | 拖动旋转镜面，按住收拢回廊 |
| 0 | 流光绘境 | 在屏幕上画光，转动笔尖产生涡流，松手释放彩色光环 |
| - | 风吹星野 | 在发光的草场上掀起风浪，轻触发出蓝色光波 |
| = | 星火之夜 | 点按叠加花火，长按释放金色垂柳，观察水面上的倒影 |

默认每幕停留约 14 秒，互动时会延长停留。滚轮和方向键也能切换。按空格暂停，隐藏界面后仍能继续互动，按 H、Esc 或双击画面恢复。右上角的滑杆按钮可调节光强、泛光、速度、渲染精度和自动漫游。选择「停留在当前场景」即可一直玩同一幕。

## 空间音效

打开右上角的调节面板，选择「声音」。主音量、低频冲击和空间混响可以分别调节。音画微调范围为 −180 至 +180 毫秒。若声音落后于画面，试着往负值方向调整，再点「重放本幕」。正值让声音延后。只调整网页内的混音，不会改动系统音量。

十二组环境声和六种近景素材由 Sound 生成。经过高通、动态整形、电平匹配和 MP3 编码，存放在 `src/sound/beds/`。网页版在启用声音后按场景加载。离线入口内嵌全部音效，运行时不依赖网络或 FFmpeg。

- [场景声学参数](src/sound/rooms.ts) 为每一幕设置环境、反射、混响长度、声源运动和低频包络。环境床在解码后交叉淡化循环，独立的移动声源使用 HRTF 双耳定位。输出是立体声。
- [低频合成](src/sound/dsp.ts) 从瞬态下扫至 30–49 Hz。冲击声保留居中的低频和较高的谐波。在黑场中预排声源，让压力波最大值落在光爆包络峰值。光爆强度为零时关闭对应的主冲击，仍播放环境声。
- [同步调度](src/sound/stage.ts) 利用 [AudioContext.getOutputTimestamp](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp) 把音频播放位置映射到预计显示时间。没有有效时间戳时使用浏览器延迟估计。浏览器内的对齐无法测出显示器、蓝牙或功放额外引入的物理延迟。
- [场景事件](src/sound/events.ts) 直接读取动画时钟、光爆进度和手势。雷击位置、烟花扇形齐射、路灯掠过、镜厅开合与画面共用事件公式。切幕时收掉上一幕的混响，静音、暂停和切到后台时停止当前声源。

## 实时渲染

[演出时序](src/live/direction.ts) 独立于粒子流速，分别控制每幕的收光、全黑、爆发与余辉。转场时，上一幕的光形先向下一幕的焦点收拢。黑场会同时关闭画面抖动与界面，并让环境声减弱。[镜头着色器](src/live/glsl/cinema.glsl) 按每个光源的位置和几何形状控制照明范围。主场景中段还有一次由弱到强的变化，例如太阳喷发、镜片折射和扇形烟火。连续切幕时，时序会给相邻爆发留出间隔。

Bun + React + TypeScript + Vite。构建插件将 [GLSL](src/live/glsl) 转为 WGSL，WebGPU 和 WebGL 2 共用场景逻辑。渲染器使用半浮点中间缓冲、实例化粒子、六级泛光和高光映射。绘境通过交替读写两张纹理来保留和输运上一帧的颜色。窗口隐藏后停止渲染，回到前台时继续。

WebGPU 使用 [rgba16float 与 extended 色调映射](https://developer.chrome.com/blog/new-in-webgpu-129#hdr_support_with_canvas_tone_mapping_mode)，输出采用 Display P3。默认跟随当前窗口的 HDR 媒体查询。在支持扩展画布的浏览器里可手动切换 HDR 扩展信号和 SDR。高光倍数代表相对网页白的线性上限，实际输出受系统映射和面板能力影响。WebGL 2 使用 SDR 显示映射。两个 GPU 接口都不可用时会退回简化的 Canvas 2D 粒子动画。

Dolby Vision 的动态元数据属于独立的视频路径。实时画布输出不带 Dolby Vision 标记。原有的杜比放映、静帧画廊和图卡都收在光影调节面板底部，点左上角 LUMA 标志即可返回演出。

## 运行

```sh
bun install
bun run build
```

每次构建生成两种入口。直接在本机打开 `dist/LUMA.html`，或者将整个 `dist/` 发布到静态站点目录，使用 `index.html` 作为网页入口。开发时可选用 `bun run dev`。发布时保留 AVIF 色彩标记，MP4 使用 `video/mp4` 并支持 HTTP Range。内置媒体约 110 MB，首页不加载影片。

推送到 `main` 时，[GitHub Actions](https://github.com/EggFine/HDRTest/actions/workflows/pages.yml) 会按锁文件安装依赖，运行单元测试和构建，再将 `dist/` 部署到 GitHub Pages。也可以从该工作流页面手动重新部署。

## 可选画廊与工具

1. 在系统显示设置中启用 HDR，将浏览器窗口移到待测屏幕，关闭夜间色温和自动亮度。点右上角状态查看当前窗口的色域、动态范围与编解码器声明。
2. 选择「专项测试 → 高光阶梯」。在 PQ 模式下打开「网页白参照」，观察小块外圈能否比中心的普通网页白更亮。再测暗部、白窗、星场和运动。高亮白窗从小面积开始，短时观察。
3. 在「静帧画廊」里选择日蚀，点击「沉浸播放」或「SDR 对比」。拖动分界线检查日冕、暗山和水面的亮度层次。左侧是独立映射的 SDR 参考，右侧为当前模式。SDR 环境下两边都受 SDR 输出限制。
4. 在「Dolby Vision」里播放三段光效，切换 HDR10 对照版，或点击下方时间点跳到指定镜头。两个 4K 文件使用相同的 HEVC 基层。以电视或显示器的信号信息确认是否触发杜比视界。无法解码 HEVC 时可以播放 1080p AV1 PQ 版，也可以下载 4K 原片交给兼容播放器。
5. 图卡中的「正常 / 异常」记录的是主观观察。亮度阶梯可先标注最高或最低可分辨档位。同一图卡再次点击相同记录会清除，切换参数后记录将覆盖上一次结果。记录和页面偏好只保存在当前浏览器，可在专项测试页导出 JSON。

| 快捷键 | 用途 |
| --- | --- |
| ← / → | 上一个或下一个场景、图卡。分界线获得焦点时调整对比位置 |
| 空格 | 开始或暂停场景轮播，暂停或继续移动光斑 |
| C | 切换分屏对比 |
| H | 显示或隐藏测试控件 |
| F | 浏览器允许时切换全屏 |
| Esc | 退出测试、全屏或对话框 |

## 信号与限制

- 默认通过 [dynamic-range](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/dynamic-range) 和实际 10-bit AVIF 解码探测选择场景与图卡。可在设置中指定 PQ 或 SDR 预览。指定 PQ 只改变页面提交的图像格式，无法更改系统显示模式。视频始终保持所选片源的编码。
- 五幅场景为内置 image_gen 生成的原创静帧，经过创意亮度扩展，再转换为 BT.2020 / ST 2084 / 10-bit AVIF，亮部目标为 1,000 nits。生成时的 8 位原图没有原生 HDR 摄影数据。缩略图与普通预览为 WebP。见 [完整提示词与成品路径](tools/scene-prompts.md) 和 [场景目录](public/scenes)。
- 专项测试包含高光阶梯、暗部层次、渐变精度、色域对比、峰值白窗、动态控光、棋盘对比、星场控光、纯色检查。PQ 阶梯和白窗使用无损 10-bit AVIF，0 至 10,000 nits 对应 ST 2084 全范围码值。渐变图分别按 8 位与 10 位量化，二者均存入 10 位文件。纯色检查使用原生 sRGB。系统色调映射、抖动、缩放和环境光都会影响结果。物理峰值、色准、实际面板位深需要单独验证。
- 4K 无声短片由 [C++ 渲染器](tools/lights.cpp) 以显示线性光合成，包含流金、蓝焰、光谱三个五秒镜头。3840 × 2160，24 fps，360 帧，HEVC Main 10，BT.2020 / PQ，母版上限 1,000 nits，编码前估算 MaxCLL 765、MaxFALL 10 nits。杜比版使用 [dovi_tool](https://github.com/quietvoid/dovi_tool/blob/main/docs/generator.md) 写入按镜头生成的 CM v4.0 RPU，MP4 为 hvc1 + dvvC，Profile 8.1，Level 6，HDR10 兼容。详见 [RPU 参数](tools/rpu.json) 与 [Dolby 对 Profile 8.1 兼容性的说明](https://professional.dolby.com/siteassets/pdfs/dolbyvisioninmpegdashspecification_v2_0_public_20190107.pdf#page=11)。样片未经杜比认证，能播放不代表终端采用了 RPU。
- 本地播放使用浏览器原生解码器。容器探测仅解析 MP4/MOV 的首个可识别视频描述，跳过媒体负载和超过 32 MiB 的 moov，读取位深、色彩与 Dolby Vision 配置声明，无法验证任意文件的逐帧元数据。

## 校验与复现

| 命令 | 内容 |
| --- | --- |
| `bun run test` | 24、60、144 Hz 转场时序、柔和模式、PQ 参考码、图像色彩标记、MP4 编码信息和损坏容器处理 |
| `bun run test:live` | 用本机 Chrome 直接打开构建好的离线入口，核验十二幕、交互、重放、自动漫游和降级路径，从 WebGPU 浮点画布分别读回黑场、光爆和稳定帧的码值。测试值位于系统合成之前，无法直接代表屏幕亮度 |
| `bun run test:audio` | 使用 Chrome 和 FFmpeg 检查十二幕的离线混音、黑场、声道差异和限幅，再用实际 WebGPU 提交时刻和音频时间戳估算峰值同步偏差，检查静音、恢复、音画微调 |
| `bun run check:media` | 用 FFmpeg / FFprobe 解码全部灰阶块，检查 360 帧 RPU，并核对两条 4K 片源的基层帧校验和与时间戳 |
| `bun run test:browser` | 用本机 Chrome 验证离线版画廊、图卡、视频回退、本地文件和 axe 无障碍检查。两个浏览器测试均可用 `SITE_URL` 指定网页地址 |
| `bun run build` | TypeScript 检查并构建静态站 |

以下只用于重新制作素材，会覆盖同名成品。编码工具需要 FFmpeg 的 libaom、libwebp、libx265、zscale，以及 dovi_tool 2.3.5。生成视频需留出约 10 GB 临时空间。可以通过 `DOVI_TOOL` 指定工具路径。Windows 的 MSVC 开发终端可运行以下命令。

```powershell
bun tools/encode-scenes.ts
New-Item -ItemType Directory -Force -Path .work
cl /nologo /O2 /fp:fast /EHsc /std:c++20 /Fo.work/lights.obj /Fe.work/lights.exe tools/lights.cpp
bun tools/render.ts .work/lights.exe
bun tools/master.ts
bun run check:media
```

原始渲染分块、码流和浏览器测试截图只存在于被忽略的 `.work/`。
