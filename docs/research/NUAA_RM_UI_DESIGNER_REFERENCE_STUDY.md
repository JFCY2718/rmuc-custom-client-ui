# 南航 RM-UI-Designer 参考研究

> v5.4.2 — Operator HUD Layout Preview
>
> **⚠️ 只借鉴交互设计思想。禁止复制源码。禁止复制 GPL 文件。**

## 参考内容

### 交互设计思想

* 组件库面板：提供可拖拽的 UI 组件
* 画布区域：实时预览 HUD 布局
* 属性面板：编辑选中组件的属性
* Frame 切换：不同场景的布局切换
* 保存/读取：布局预设的持久化
* 模拟器：模拟比赛数据

### 不复制的内容

* 不复制 RM-UI-Designer 源码
* 不复制 GPL-3.0 文件
* 不复制下位机裁判 UI 代码
* 不复制裁判系统串口通信

## 本项目实现

* 组件库：纯前端 TypeScript 类型定义
* 画布：React 组件预览
* 属性面板：纯前端状态管理
* Frame 切换：纯前端场景模型
* 保存/读取：纯前端 JSON 序列化
* 模拟器：mock 数据，不真实联网

## 安全约束

* canConnectOfficial=false
* canOpenNetworkSockets=false
* canUseInCompetition=false
* OfficialLocked=true
* noRealNetwork=true
* 不真实联网
* 不比赛可用
* 不复制 GPL 代码
