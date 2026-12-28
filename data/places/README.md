# Provinces and communes of Vietnam

`vietnam.json` holds the 34 provinces and cities, the 3,321 communes (xã, phường,
đặc khu) under them, and the names used before 1 July 2025 with the communes that
replaced them. Codes follow Decision 19/2025/QĐ-TTg.

Source: [Địa Chỉ Việt](https://diachiviet.com/du-lieu-mo/), open data on
administrative units, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
reduced to the columns used here. Its list of units before 1 July 2025 comes from
[thanglequoc/vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database)
(MIT, Copyright (c) 2021 Thang Le Quoc).

To renew it after a resolution takes effect: `node scripts/update-places.mjs`,
which also compares the codes with provinces.open-api.vn.
