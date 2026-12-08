# Night Block · 夜间街区剖面微缩景观

![整个街区：地面是暖色的街道，剖开的地下是冷色的地铁站](docs/screenshots/hero.jpg)

一个在浏览器里实时运行的 WebGL（three.js）微缩景观：一块夜间的城市街区悬浮在黑色背景上，四周被整齐地剖开，露出下面的地铁站——售票厅、浅层的 1 号线站台，以及从更深处垂直穿过的 2 号线。地面是约 2,000 K 钠灯的暖光，地下是约 6,500 K 日光灯的冷光。车、行人、列车、扶梯和信号灯都由同一张时刻表驱动，每 288 秒无缝循环一次。

- **全部内容由代码生成**：不加载任何图片或模型文件，固定随机种子，每次打开都是同一个街区。
- **全部代码由 AI 编写**：用的模型、prompt、reframe 前后的对比和生成过程都记录在下面。
- **一条命令运行**：`npm start`。

## 运行

```bash
npm install
npm start
```

然后打开 <http://127.0.0.1:5173/>。需要 Node.js 20.19+ 或 22.12+（Vite 8 的要求）和支持 WebGL 2 的浏览器。`npm run build` 会把静态文件生成到 `dist/`。

页面加载时会先把模拟预跑 300 秒（开发机上整个启动约 5 秒），所以第一帧就是一个已经有车有人的街区。

## 操作

![带界面的画面：左下是人数车数和视角切换，右下是循环时间轴](docs/screenshots/hud.jpg)

| 输入 | 作用 |
|---|---|
| 鼠标拖动 / 单指拖动 | 环绕，可以转满 360° |
| 滚轮 / 双指捏合 | 缩放，距离有上下限 |
| 右键拖动 / 双指拖动 | 平移 |
| 双击 / 双击屏幕 | 视角复位 |
| 停手 4 秒 | 自动旋转缓缓恢复 |
| `1`–`6` | 切换视角：Block / Street / Hall / Line 1 / Line 2 / Plan |
| `Space` | 暂停 / 继续 |
| `[` `]` | 时间减速 / 加速 |
| `H` | 隐藏 / 显示界面 |
| `R` | 回到默认视角 |

右下角的时间轴画的是一个循环里东西向信号、南北向信号、1 号线和 2 号线各自的时段，竖线是当前时刻。

常用的 URL 参数：

| 参数 | 含义 |
|---|---|
| `t=<秒>` | 第一帧所处的循环时刻 |
| `pause=1`、`speed=<倍数>` | 启动时暂停；时间倍率 |
| `cam=<预设>` 或 `cam=方位角,仰角,距离,tx,ty,tz` | 初始机位。预设有 `hero` `corner` `street` `cross` `gates` `l1` `l1close` `l2` `l2close` `top` 等 |
| `autorotate=0` | 关闭空闲时的自动旋转 |
| `fx=nobloom,nodof,nosection` | 关掉泛光、景深或剖面封盖 |
| `exposure=<x>`、`dpr=<x>`、`msaa=<n>` | 曝光、像素比、多重采样 |
| `hud=0` | 不显示界面 |

例如 `http://127.0.0.1:5173/?t=250&pause=1&cam=corner&autorotate=0` 会停在下面那张剖面全景的画面上。

## 成品介绍

### 剖面全景

![从街区一角看进去：街道、售票厅、1 号线站台和更深的 2 号线](docs/screenshots/cutaway.jpg)

从上到下四层：街道、带闸机的售票厅、浅层的 1 号线（橙红色，开往 Calder Wharf）、深层的 2 号线（绿色，开往 Mossbank Hill）。车站叫 Halden Cross。上面这一刻（循环第 250 秒）两条线的列车正好同时停在站台上。

### 剖切与切面

![正对一个切面：路面下的管线、楼板、土层和下方横穿的 2 号线](docs/screenshots/section.jpg)

街区四周用裁剪平面切开，切口用模板缓冲（stencil）封盖成实心。封盖着色器按世界坐标决定每个像素是什么：路面下埋着管道和电缆管沟，往下是混凝土楼板、砂砾、黏土和开裂的岩层（里面还埋着一块化石），切口边缘有一道更亮的细线。右下角的方洞是垂直穿过的 2 号线。

### 街道

| | |
|---|---|
| ![街道俯视](docs/screenshots/street.jpg) | ![路口近景](docs/screenshots/intersection.jpg) |

- 信号灯是两相位，周期 48 秒：每个方向绿灯 18 秒、黄灯 3.5 秒、全红清空 2.5 秒；行人信号和同向绿灯同时放行（通行 7 秒 + 闪烁 11 秒）。
- 小汽车、出租车、公交车用 IDM（Intelligent Driver Model）跟驰；红灯被当成停在停止线上的一辆静止的虚拟车，所以车是逐渐减速排成队，而不是瞬间定住。
- 车辆从街区边缘驶入、驶出。
- 街边的店铺、招牌、影院、小广场、行道树和路灯都是程序生成的，招牌文字画在运行时创建的 canvas 纹理上。

![俯视平面](docs/screenshots/top.jpg)

### 车站

| | |
|---|---|
| ![人行道上的楼梯和自动扶梯](docs/screenshots/entrance.jpg) | ![售票厅和闸机，下面是 1 号线站台](docs/screenshots/ticket-hall.jpg) |
| ![1 号线停站，乘客上下车](docs/screenshots/line1.jpg) | ![2 号线停站](docs/screenshots/line2.jpg) |

- 人行道上的楼梯和自动扶梯通到售票厅。扶梯的梯级是沿一条闭合路径运动的实例，在上下平台处走平，扶手带和梯级同速。
- 列车减速进站，停稳后开门，乘客先下后上，然后关门离站。1 号线每 72 秒一班、停站 26 秒；2 号线每 96 秒一班、停站 28 秒。
- 行人沿一张连接各层的路点图走：人行道 → 楼梯或扶梯 → 闸机 → 站台 → 车门，用转向行为（路径跟随 + 相互分离）避免重叠。

![1 号线列车带着车头灯光锥进站](docs/screenshots/arrival.jpg)

### 编排

循环周期 T 是信号周期和两条线发车间隔的最小公倍数：`lcm(48, 72, 96) = 288` 秒。信号、列车、扶梯以及每辆车、每个人的出发时刻都是「循环内时刻」的函数，自动旋转的速度也定成每个循环正好两圈。

一个循环里进站和出站、上车和下车的人数是平衡的；人只在临街建筑的门里和车厢里出现或消失，车只在街区边缘外，列车只在隧道里。跑完整一个循环核对过：在场人数在 171–234 之间，循环开始和结束时相同，看得见的地方没有出现或消失过任何人。

### 画面

- HDR 半浮点渲染目标 + 4× MSAA，ACES 色调映射，最后加暗角和抖动。
- 环境光来自程序化环境贴图：按夜间调过的 RoomEnvironment 经 PMREM 处理，街道、站厅、两条线各一张。
- 选择性泛光：只有招牌、车灯、信号灯这类发光体进泛光通道。
- 轻微的移轴景深，焦点跟着环绕目标走，所以看起来像一个小模型。
- 灯光没有用 three.js 自带的光源，而是按区域登记的自定义灯光；所有材质走同一个工厂，这样剖切、封盖和分区照明才能统一处理。

### 一些数字

| | |
|---|---|
| 源码 | `src/` 下 65 个 JavaScript 文件，约 1.94 万行，没有注释 |
| 场景模块 | 15 个，启动时按固定顺序加载 |
| 依赖 | three.js r187、Vite 8，没有别的 |
| 资源文件 | 0 |
| 主场景 | 约 130–180 次 draw call，约 46–50 万个三角形 |
| 帧率 | RTX 4070 Ti、2016×1964 窗口下 60 fps |
| 生产构建 | 主包约 845 kB（含 three.js） |

## 使用的模型

| 环节 | 模型 | 工具 |
|---|---|---|
| 把口语化的描述改写成 prompt（reframe） | Claude Opus 5.5（`claude-opus-5-5`） | Claude Code 桌面版，reframe 插件的 `/reframe` 技能 |
| 设计、写代码、评审、调试、验收 | Claude Fable 5.2（`claude-fable-5-2`） | Claude Code 桌面版，Workflow 多代理编排（会话开启了 Ultracode） |

构建阶段的主会话和它派出的 32 个子代理用的都是 Claude Fable 5.2。仓库里没有人写的代码；这份 README 和里面的截图也是同一个模型写的、拍的。

## Prompt

下面这段话就是交给 Claude Fable 5.2 的全部需求，原样照录。它是和 `/workflow-authoring` 一起发出的，会话开着 Ultracode（每个实质性任务都用多代理 workflow 来做）。

> Build a real-time WebGL (three.js) procedurally modelled city block at night, framed as a floating cutaway diorama from a three-quarter overhead view on a dark background. It runs with npm start (Vite), uses a fixed seed, and loads no image or model files. Lighting comes from a procedural environment map (night-tuned RoomEnvironment), with HDR, ACES tone mapping and selective bloom. The palette is a colour-temperature split: ~2,000 K sodium street light and shop glow above, ~6,500 K fluorescent station light below.
>
> Street: a signalised intersection with a two-phase signal cycle (green, yellow change, all-red clearance) and a concurrent pedestrian walk interval. Cars, buses and taxis use IDM car-following, with a red light acting as a stopped virtual car at the stop line. Vehicles enter and leave from the edges of the block.
>
> Underground: the block is cut open with clipping planes and stencil-capped section faces. The cap shader shows soil layers, concrete slabs, and utility pipes and cable trays by world position, with a crisp, lighter cut edge. From top to bottom: sidewalk stairs and escalators (instanced steps on a closed path, flat at the landings, handrail at the same speed), a ticket hall with fare gates, a shallow line 1 platform, and a deeper line 2 crossing underneath.
>
> Choreography: everything is driven by a timetable with loop period T, a common multiple of the signal cycle and the line 1 and line 2 headways. Trains brake in with headlight cones lighting the tunnel, then dwell with the doors open: people get off first, then board. They then leave. Pedestrians follow a waypoint graph between levels using steering behaviours (path following plus separation). People counts balance over T, and every spawn and despawn happens out of sight.
>
> Camera: OrbitControls with damping, a full 360° orbit, a clamped dolly distance, and touch support (one finger orbits, two fingers pinch). Auto-rotate eases back in after 4 s idle. Add light tilt-shift depth of field focused on the orbit target.
>
> Iterate by rendering and inspecting: crowd flow, escalator motion, train arrivals and departures, signal timing and queues, the warm/cold contrast, the cut edges and camera feel.

## reframe 前后对比

上面的 prompt 不是一开始就写成这样的。最初是一段用日常语言写的描述，先交给 `/reframe` 处理了一遍。

`/reframe` 是 reframe 插件里的一个技能（改编自 cursor/plugins 的 pstack/skills/reframe）。它不直接动手做东西，而是做四件事：教你这个问题在行内叫什么（8–12 个术语，每个都要给出真实出处并打开链接核实）；找两三个用别的名字解决过同类问题的相邻领域；指出你没提到但应该在意的事；最后用这些词把你的描述重写一遍。

这次 reframe 在另一个会话里做，用的是 Claude Opus 5.5，前后约 3 分钟。它先判断这段描述到底是哪一种问题——实时 WebGL 场景、离线电影级渲染，还是带 3D 画面的交通微观仿真——因为相机要能交互、画面要无缝循环，所以选了第一种，并把「photorealistic」理解为实时的基于物理的渲染，而不是路径追踪。它打开了引用的 23 个链接逐个核实，去掉了两处没能核实的引用（「poché」在维基百科上其实是另一个意思；「cut-and-cover」的条目没能确认）。

### 之前：原始描述

<details>
<summary>展开原文</summary>

> Build a cinematic, photorealistic 3D diorama of a city block cut open to show the subway station beneath it at night, shown as a floating cutaway block from a three-quarter overhead view on a dark background. You can use any files, libraries, and build tools you need, but the project must run with one command and generate everything through code, with no downloaded images or 3D models. On top, show a busy street with cars, buses, and taxis stopping at traffic lights, pedestrians crossing, and glowing shop fronts. Below, cut the ground open like a cross-section to reveal several layers: stairs and escalators leading down from the sidewalk, a ticket hall with turnstiles, a platform level where trains arrive, open their doors, swap crowds, and leave, and a deeper second line crossing underneath. Add pipes, cables, and soil layers in the cut walls. Everything runs in a seamless loop. Make the camera interactive: click and drag to orbit a full 360 degrees, scroll to zoom in and out, and resume the slow automatic orbit after a few seconds of no input. Support touch too (drag to orbit, pinch to zoom). Choose the techniques yourself, then render, inspect, and iteratively improve the crowds flowing between levels, the escalator motion, the train arrivals and departures with headlights in the tunnels, the street traffic and signal timing, the contrast between warm street lights and cold station lighting, the cross-section edges, and the camera movement until it feels convincing.

</details>

### 逐段对照

左边是原始描述里的原话，右边是 reframe 之后的对应段落，加粗的是 reframe 引入的术语。

| | 之前 | 之后 |
|---|---|---|
| 整&#8288;体 | Build a cinematic, photorealistic 3D diorama of a city block cut open to show the subway station beneath it at night, shown as a floating cutaway block from a three-quarter overhead view on a dark background. You can use any files, libraries, and build tools you need, but the project must run with one command and generate everything through code, with no downloaded images or 3D models. | Build a real-time WebGL (three.js) **procedurally modelled** city block at night, framed as a **floating cutaway** diorama from a three-quarter overhead view on a dark background. It runs with `npm start` (Vite), uses a fixed seed, and loads no image or model files. |
| 光&#8288;与&#8288;色 | cinematic, photorealistic … glowing shop fronts … the contrast between warm street lights and cold station lighting | Lighting comes from a **procedural environment map** (night-tuned RoomEnvironment), with **HDR, ACES tone mapping and selective bloom**. The palette is a **colour-temperature split**: ~2,000 K sodium street light and shop glow above, ~6,500 K fluorescent station light below. |
| 街&#8288;道 | On top, show a busy street with cars, buses, and taxis stopping at traffic lights, pedestrians crossing, and glowing shop fronts. | a signalised intersection with a two-phase **signal cycle** (green, yellow change, all-red clearance) and a concurrent **pedestrian walk interval**. Cars, buses and taxis use **IDM car-following**, with a red light acting as a stopped virtual car at the stop line. Vehicles enter and leave from the edges of the block. |
| 地&#8288;下 | Below, cut the ground open like a cross-section to reveal several layers: stairs and escalators leading down from the sidewalk, a ticket hall with turnstiles, a platform level where trains arrive, open their doors, swap crowds, and leave, and a deeper second line crossing underneath. Add pipes, cables, and soil layers in the cut walls. | the block is cut open with **clipping planes and stencil-capped section faces**. The cap shader shows soil layers, concrete slabs, and utility pipes and cable trays by world position, with a crisp, lighter cut edge. From top to bottom: sidewalk stairs and escalators (instanced steps on a closed path, flat at the landings, handrail at the same speed), a ticket hall with fare gates, a shallow line 1 platform, and a deeper line 2 crossing underneath. |
| 编&#8288;排 | trains arrive, open their doors, swap crowds, and leave … Everything runs in a seamless loop. | everything is driven by a **timetable** with loop period T, a common multiple of the signal cycle and the line 1 and line 2 **headways**. Trains brake in with headlight cones lighting the tunnel, then **dwell** with the doors open: people get off first, then board. They then leave. Pedestrians follow a **waypoint graph** between levels using **steering behaviours** (path following plus separation). People counts balance over T, and every spawn and despawn happens out of sight. |
| 相&#8288;机 | Make the camera interactive: click and drag to orbit a full 360 degrees, scroll to zoom in and out, and resume the slow automatic orbit after a few seconds of no input. Support touch too (drag to orbit, pinch to zoom). | OrbitControls with **damping**, a full 360° orbit, a clamped **dolly** distance, and touch support (one finger orbits, two fingers pinch). **Auto-rotate** eases back in after 4 s idle. Add light tilt-shift **depth of field** focused on the orbit target. |
| 迭&#8288;代 | Choose the techniques yourself, then render, inspect, and iteratively improve the crowds flowing between levels, the escalator motion, the train arrivals and departures with headlights in the tunnels, the street traffic and signal timing, the contrast between warm street lights and cold station lighting, the cross-section edges, and the camera movement until it feels convincing. | **Iterate by rendering and inspecting**: crowd flow, escalator motion, train arrivals and departures, signal timing and queues, the warm/cold contrast, the cut edges and camera feel. |

### 变了什么

- **形容词换成了可以照着做的技术。**「cinematic, photorealistic」变成 HDR、ACES 色调映射、选择性泛光和程序化环境贴图；「warm / cold」变成 2,000 K 和 6,500 K 两个数。
- **「自己选技术」变成了点名技术。** 原文说 Choose the techniques yourself；改写后剖切用裁剪平面加模板封盖，车流用 IDM，行人用路点图加转向行为。
- **「无缝循环」有了成立的条件。** 原文只说要循环；改写后要求循环周期是信号周期和两条线发车间隔的公倍数，人数在一个周期内平衡，出现和消失都在看不见的地方。
- **含糊的数量变成了具体的数量。**「a few seconds」变成 4 秒；「traffic lights」变成两相位加黄灯和全红清空；「swap crowds」变成先下后上。
- **篇幅多了四成多。** 原始描述 245 个英文单词，改写后 353 个；多出来的几乎都是原文里没有的具体条件。

### reframe 给出的术语，以及它们落在代码的哪里

| 术语 | 对应原描述里的话 | 在这个项目里 |
|---|---|---|
| Clipping planes + stencil capping（裁剪平面 + 模板封盖） | cut the ground open like a cross-section | `src/core/clip.js`、`src/core/section.js`，切面着色器在 `src/world/earth.js` |
| Cutaway drawing（剖视画法） | floating cutaway block | 切面有自己的色调和更亮的切边，四个方向都能看 |
| Procedural modeling（程序化建模） | generate everything through code | `src/world/`、`src/core/geo.js`，种子在 `src/config.js`（`SEED = 20261208`） |
| Instanced rendering（实例化渲染） | 人群、车辆、扶梯梯级 | `InstancedMesh`：`src/sim/people.js`、`crowdDraw.js`、`traffic.js`、`escalators.js` |
| Headway / dwell time（发车间隔 / 停站时间） | trains arrive, open their doors, swap crowds, and leave | `src/config.js` 里的 `LINES`，`src/sim/timetable.js` |
| Signal phases, cycle, clearance（相位、周期、清空时间） | stopping at traffic lights、signal timing | `SIGNAL` 常量，`src/sim/signals.js` |
| Intelligent Driver Model（智能驾驶员模型） | cars, buses, and taxis stopping | `IDM` 参数表，`src/sim/traffic.js` |
| Steering behaviours + path following（转向行为 + 路径跟随） | crowds flowing between levels | `src/sim/navGraph.js`、`src/sim/crowdSim.js` |
| HDR / tone mapping / bloom | cinematic、glowing shop fronts | `src/render/pipeline.js` |
| Colour temperature（色温） | warm street lights vs cold station lighting | `KELVIN` 常量，`src/core/palette.js` |
| Procedural environment map（程序化环境贴图） | photorealistic，同时 no downloaded images | `src/render/environment.js` |
| Orbit controls：damping、dolly、auto-rotate | click and drag to orbit … resume the slow automatic orbit | `src/camera/rig.js` |

### reframe 指出的「你没提到的事」

| 没提到的事 | 写进 prompt 了吗 | 成品里 |
|---|---|---|
| 一个循环里人数要平衡，否则人越来越多或越来越少 | 是 | 完整循环核对过：开始和结束时人数相同 |
| 出入口要藏起来，不能在画面里凭空出现 | 是 | 完整循环里可见处的出现 / 消失次数为 0 |
| 车头灯要有看得见的光束，光靠聚光灯在暗隧道里什么也看不到 | 是 | 叠加混合的光锥网格 |
| 扶梯的细节：平台处走平、扶手同速、梯级沿闭合路径 | 是 | 照做 |
| 切面不能一个平面一种颜色 | 是 | 按世界坐标着色的切面着色器 |
| 缩放要有上下限，别让相机穿进切面 | 是 | 距离钳制 |
| 两条线埋深不同才可信 | 是 | 浅层 1 号线 + 深层 2 号线 |
| 触屏设备的性能预算 | 否 | 引擎会限制像素比并自动降分辨率，但没有在手机上实测 |

另外有两条要求是从相邻领域带回来的：移轴景深来自微缩摄影（让场景读起来像模型），固定时间步长加固定种子来自游戏引擎（让每个循环重放得一模一样）。

### 说明

这个仓库只按 reframe **之后**的 prompt 生成过一次，没有用原始描述另做一版来对照。所以这里比较的是两段文字本身，以及成品里能逐条对上的实现，而不是两个成品。

## 生成过程

```mermaid
flowchart TD
  A["口语化的描述"] --> B["reframe<br/>Claude Opus 5.5，约 3 分钟"]
  B --> C["带术语的 prompt"]
  C --> D["主会话 Claude Fable 5.2<br/>引擎骨架、构建契约、13 份模块简报"]
  D --> E["评审 workflow<br/>9 个代理"]
  E --> F["修正 workflow<br/>6 个代理"]
  F --> G["构建 workflow<br/>13 个代理并行，每个模块一个"]
  G --> H["重试 workflow<br/>4 个代理，补完被限额打断的模块"]
  H --> I["整体验收<br/>完整循环 + 生产构建"]
```

整个构建在一天内完成（2026-12-08），reframe 是前一天晚上做的。以下是当地时间。

| 时间 | 阶段 | 谁在做 | 结果 |
|---|---|---|---|
| 12-07&nbsp;22:47 | reframe | Claude Opus 5.5，单个会话 | 术语表和改写后的 prompt |
| 08:00&nbsp;起 | 引擎 | 主会话 | 渲染管线、分区灯光、材质工厂、剖切与封盖、时刻表、相机、调试接口，外加一个占位用的简模模块 |
| 09:21&nbsp;前 | 契约 | 主会话 | 一份构建契约（世界布局、引擎接口、模块间的服务接口、代码规则）和 13 份模块简报 |
| 09:21&nbsp;起 | 评审 | 9 个代理 | 150 条意见，整理成 56 处文档修正、34 项要改引擎的决定、10 条驳回、20 条确认原设计没问题 |
| 13:17–&#8288;14:42 | 修正 | 6 个代理，按文件归属分工 | 按决定改完引擎 |
| 14:48–&#8288;15:50 | 构建 | 13 个代理并行 | 9 个模块完成，4 个被用量限额打断。61.8 分钟，子代理合计 3,169,936 token、1,299 次工具调用 |
| 15:52–&#8288;17:12 | 重试 | 4 个代理，带着交接说明接手 | 车流、列车、建筑三个模块完成；人群模块在已经可用时被提前叫停，由主会话收尾 |
| 约&nbsp;17:20 | 验收 | 主会话 | 15 个模块全部加载、没有报错；跑完整个 288 秒循环核对人数和上下车；生产构建通过 |

### 13 个代理怎么同时写一个项目

- **先有引擎和契约，再分工。** 主会话先把所有模块共用的东西做完：坐标和尺寸、时刻表、灯光和材质接口、模块之间互相调用的服务。每个模块代理拿到的是契约加上自己那一份简报。
- **按文件归属隔离。** 每个模块只动自己前缀的文件（例如车流模块只写 `src/sim/traffic*.js`），所以 13 个代理在同一个目录里同时写也不会互相覆盖。
- **可以单独加载。** 页面支持 `?only=` 和 `?skip=`，配合占位的简模模块，每个代理在别的模块还不存在时就能把自己的部分放进场景里看。
- **模块之间只通过服务和事件说话。** 比如人群模块向车流模块查询人行横道是否被车占着，车流模块反过来查询横道上有没有人，闸机收到人群模块发来的事件才开合。

### 「渲染出来看」是怎么做的

prompt 的最后一句是 Iterate by rendering and inspecting，这一句是照字面执行的：

- 主会话写了一个截图工具：用无头 Chrome（开 GPU）打开页面，停在指定的循环时刻和机位，确定性地推进模拟，导出单张截图和带标注的拼图。
- 每个代理改完都要自己截图、自己看图，再决定下一步改什么。模型是直接读这些图片的。
- 页面上有一个调试入口 `window.__city`，可以暂停、快进、切机位、读统计数字（人数、车数、draw call、报错）。
- 另有一个静态检查脚本，核对契约里的代码规则。

截图工具和检查脚本当时放在临时目录里，没有收进这个仓库；`window.__city` 在代码里。

### 人做了什么

写了最初那段描述，运行了 `/reframe`，把结果发给了构建会话。之后在对话里只说过几句话：问有没有卡住、还要多久；要求跳过文档同步和测试代码以加快进度；限额打断之后说再试一次；最后要求省掉不必要的步骤，尽快收尾。

因为这几句要求而省掉的步骤：修正之后的文档同步和 5 个验证代理、测试代码、额外的打磨和检查轮次、环境光遮蔽。

## 项目结构

```
index.html            页面和启动遮罩
vite.config.js        Vite 配置
src/
  main.js             入口
  config.js           所有尺寸、时刻表、信号、车辆、行人、相机和画质常量
  core/               引擎：主循环和模块加载（app）、分区灯光（lights）、材质工厂（materials）、
                      剖切与封盖（clip、section、voids）、几何工具（geo）、文字纹理（text）、
                      随机数（rng）、色温（palette）
  render/             程序化环境贴图（environment）、后期管线（pipeline）
  camera/rig.js       环绕相机、预设机位、空闲自动旋转
  world/              切面着色器（earth）、街道（street*）、建筑（buildings*）、小广场（park*）、
                      车站结构（station*）、车站陈设与闸机和标识（fitout*）
  sim/                时刻表（timetable）、信号灯（signals*）、车流（traffic*）、列车（trains*）、
                      扶梯（escalator*）、人物绘制（people*）、路点图（nav*）、人群（crowd*）
  ui/hud.js           界面：人数车数、视角切换、循环时间轴
docs/screenshots/     这份 README 用的截图
```

## 已知不足

- 偶尔有行人卡住，会被程序轻推一下脱困，一个循环大约 5 次。
- 右转车辆礼让行人的逻辑只确认了不报错，没有逐个路口看过效果。
- 相机的检查是在各模块做出来之前跑的，之后没有重跑。
- 车头灯会把车头前一两米的轨道照得过曝。
- 车辆驶出街区边缘被切开时，切面是一块纯色。
- 2 号线站台远侧的墙偏暗。
- `src/world/blockout.js` 是开发时占位用的简模模块，所有模块都加载时它什么也不画，留在仓库里没有删。
- 没有环境光遮蔽，没有在手机上实测过。
