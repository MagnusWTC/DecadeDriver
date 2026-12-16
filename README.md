# DECADRIVER CSM 3D — 假面骑士帝骑 1:1 仿真变身模拟器

基于 **Three.js + React + TypeScript + Web Audio API** 开发的 3D 假面骑士帝骑（Kamen Rider Decade）1:1 仿真变身器 Web 应用。

## 核心特性
- **1:1 仿真 3D 帝骑驱动器**：支持 **经典白 (2009)** 与 **品红 NEO (2019)** 双版本一键切换；还原顶部翡翠绿 O-Signal、四角黑银 X 扣、横向黑带与三灯珠护翼、10/20 骑士纹章刻环、中央水晶窗透视徽章及双镀铬滑轨联动 90° 旋转机构。
- **317 张官方剧版/CSM 真实卡面**：收录昭和全 15 骑士、平成旧十年、平成新十年、令和零一至泽兹（Zeztz）、二骑/剧场版，以及全部 `KAMEN RIDE` / `FORM RIDE` / `ATTACK RIDE` / `FINAL FORM RIDE` / `FINAL ATTACK RIDE` 真实卡面与卡背。
- **131 个真实剧版 / DX 原版音效**：原版拉合机械音、插卡锁止音、待机循环音、Mark Okita 唱名与变身/必杀爆发音、原版剧版 BGM，搭配实时频谱可视化。
- **丰富 3D 物理交互**：鼠标直接拖拽腰带左右拉手拉开/合拢、将卡盒卡片直接拖拽到 3D 腰带上插卡、双击插卡、3D 卡片正反面翻转鉴赏、5 视角切换与 10 卡次元踢全息隧道特效。

## 本地运行
```bash
npm install
npm run dev
```

## 免费部署到 GitHub Pages
本仓库已内置 `.github/workflows/deploy.yml`：
1. 将代码推送到 GitHub 的公开仓库（`main` 分支）。
2. 在仓库页面进入 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 等待 1 分钟自动构建完成后，即可通过 `https://<你的用户名>.github.io/<仓库名>/` 免费公开访问！
