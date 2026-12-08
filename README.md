# 邻校 Linxiao

按英国邮编查看英格兰公立学校和私立学校。界面是简体中文，校名保持英文。

这是一个静态演示：地图、距离和学校详情都在浏览器里完成。距离是直线距离，不是步行时间，也不是学区边界。私立学校不画半径圈，也不显示招生政策。

## 本地运行

```bash
npm install
npm run dev
```

开发服务器是 [http://127.0.0.1:4721](http://127.0.0.1:4721)。

GitHub Pages 地址是 [https://ivyisnotavailable.github.io/Linxiao/](https://ivyisnotavailable.github.io/Linxiao/)。构建使用 Vite `base: '/Linxiao/'`，静态文件通过 `import.meta.env.BASE_URL` 读取。推到 `main` 后，`.github/workflows/deploy.yml` 用 GitHub Actions 发布 `dist/`。仓库 Settings → Pages → Source 需要选 GitHub Actions。

静态站点：

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4721
```

`dist/` 就是全部文件。把它放到任意静态托管即可，不需要服务器端代码。站点会在浏览器里请求 `https://api.postcodes.io` 和 OpenFreeMap 的地图瓦片。

`public/schools.json` 已经生成，不重新下载原始表格也能打开网站。要更新数据：

```bash
python3 scripts/prepare_schools.py
```

脚本只用 Python 标准库。它会下载教育部 GIAS 全量 CSV，以及 Ofsted 公立学校督导管理信息，再写成 `public/schools.json`。

## 数据

| 数据 | 日期 | 用途 |
| --- | --- | --- |
| GIAS `edubasealldata20261207.csv` | 2026-12-07 | 校名、地址、学段、类型、年龄、学生人数、性别、宗教性质、寄宿、网站、坐标 |
| Ofsted state-funded schools inspections and outcomes，as at 31 October 2026 | 截至 2026-10-31 | 公立学校最近一次分级总评。只在 Ofsted 标明该次督导对应当前 URN 时使用 |
| [postcodes.io](https://postcodes.io/) | 查询时 | 把邮编换成坐标 |
| [OpenFreeMap](https://openfreemap.org/) / OpenStreetMap | 地图瓦片 | 底图 |

学生人数来自 GIAS 里的学校普查，这份名录中的普查日期是 2026-01-15。坐标由 Easting/Northing（OSGB36）换算成 WGS84。

Ofsted 总评代码沿用管理信息里的 1 杰出、2 良好、3 需要改进、4 不足。没有总评、或总评属于旧 URN 的，标为暂无。私立学校这份 Ofsted 文件里没有总评（本次合并结果是 0 所），页面保持「暂无总评」，不用 ISI 视察结论填上。Ofsted 自己的统计说明写明：从 2024 年 9 月 1 日起，公立学校的分级督导不再给出 overall effectiveness 这一项，更早的总评保留到下次督导。见 [methodology: state-funded schools inspections and outcomes](https://www.gov.uk/government/statistics/state-funded-schools-inspections-and-outcomes-as-at-31-december-2024/methodology-state-funded-schools-inspections-and-outcomes-as-at-31-december-2024)。

纳入的是英格兰仍在开办的公立学校（社区、志愿、基金会、学园、自由学校、特殊学校、UTC、工作室学校）和私立学校（Other independent school、Other independent special school）。不含幼儿园、学生转介单位、替代教育、16–19 院校、威尔士学校和海外学校。

Contains public sector information licensed under the Open Government Licence v3.0. Map data © OpenStreetMap contributors.

## 校车线路

私立学校详情里的「校车线路」来自 `public/bus-routes.json`：2026-12-07 核对的大伦敦 419 所私立学校。有坐标的站点才会画到地图上；没有坐标的仍按原顺序写在名单里。定位只到地区的点画成空心圆。时刻表可能是上一学年的，页面会提示向学校确认。格式说明在 `data/bus-routes/README.md`。`data/bus-routes/example.json` 仍是样例，网站不会加载它。
