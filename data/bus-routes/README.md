# 校车线路数据

邻校在私立学校详情里读取 `public/bus-routes.json`。当前文件是 2026-12-07 核对的大伦敦私立学校校车，按 GIAS URN 收录。没有坐标的站点会列在名单里，但不会画到地图上。定位到「地区」的点用空心圆表示，只是大约位置。

`data/bus-routes/example.json` 只说明格式。站点是编的，网站不会加载它。

## 文件形状

对象的键是学校 URN（字符串）。每所学校有 `routes` 数组。

```json
{
  "123456": {
    "routes": [
      {
        "name": "线路名称",
        "operator": "运营商",
        "notes": "补充说明，没有就留空字符串",
        "source_url": "https://example.com/route-source",
        "last_checked": "2026-12-07",
        "stops": [
          {
            "order": 1,
            "name": "站点名称",
            "lat": 51.5,
            "lng": -0.14,
            "am_time": "07:40",
            "pm_time": "16:05"
          }
        ]
      }
    ]
  }
}
```

| 字段 | 含义 |
| --- | --- |
| `name` | 线路名称 |
| `operator` | 运营商。未知就留空 |
| `notes` | 备注。未知就留空 |
| `source_url` | 这条信息的出处，须是 `http://` 或 `https://`。空字符串表示没有链接 |
| `last_checked` | 核对日期，建议 `YYYY-MM-DD` |
| `stops[].order` | 站序，从小到大 |
| `stops[].name` | 站名 |
| `stops[].lat` / `lng` | WGS84 十进制度。没有坐标的站会被丢掉，不会用学校坐标代替 |
| `stops[].am_time` / `pm_time` | 早上 / 下午时间，按来源原文填写。没有就留空 |

用户点开一条线路时，地图会按 `order` 把有坐标的站连成线，并标上站号。

只放核对过的线路。没有来源的站点不要写进去。
